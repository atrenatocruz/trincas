// convex/rooms.ts
import { mutation, query, MutationCtx, QueryCtx } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { v, ConvexError } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { clearRoomInvites } from './friends'

/** Com sessão iniciada, o nome vem do perfil; sem sessão, é preciso escrever um. */
/** Jogar online exige conta: o nome do lugar vem sempre do perfil. */
async function resolveSeatIdentity(ctx: MutationCtx) {
  const userId = await getAuthUserId(ctx)
  const user = userId ? await ctx.db.get('users', userId) : null
  if (!user) throw new ConvexError('Para jogar online precisas de conta. Entra ou regista-te.')
  const name = (user.name ?? '').trim()
  if (!name) throw new ConvexError('Completa o teu perfil (nome) antes de jogar online.')
  return { userId: user._id, name }
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function randomCode(length = 5) {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  }
  return code
}

async function generateUniqueCode(ctx: MutationCtx) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomCode()
    const existing = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code))
      .unique()
    if (!existing) return code
  }
  throw new ConvexError('Não foi possível gerar um código de sala. Tenta novamente.')
}

/** Sala nova em espera, com quem a cria como anfitrião. */
async function createLobby(ctx: MutationCtx, userId: Id<'users'>, name: string, isPublic: boolean) {
  const code = await generateUniqueCode(ctx)
  const token = crypto.randomUUID()

  const roomId = await ctx.db.insert('rooms', {
    code,
    status: 'lobby',
    roundIndex: 0,
    numDecks: 1,
    deck: [],
    discardTop: null,
    turnOrder: [],
    currentTurnIndex: 0,
    hasDrawnThisTurn: false,
    hostPlayerId: null,
    isPublic,
  })

  const playerId = await ctx.db.insert('players', {
    roomId,
    name,
    token,
    seatIndex: 0,
    hand: [],
    ...(userId ? { userId } : {}),
  })

  await ctx.db.patch('rooms', roomId, { hostPlayerId: playerId })

  return { roomCode: code, token, playerId }
}

export const createRoom = mutation({
  // hostName já não se usa (o nome vem da conta); fica aceite para versões antigas da app.
  args: { hostName: v.optional(v.string()), isPublic: v.optional(v.boolean()) },
  handler: async (ctx, { isPublic = true }) => {
    const { userId, name } = await resolveSeatIdentity(ctx)
    return await createLobby(ctx, userId, name, isPublic)
  },
})

/**
 * Revanche no fim do jogo: o primeiro a pedir cria a sala nova (e fica anfitrião);
 * os outros entram nela. Devolve o lugar na sala nova.
 */
export const rematch = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const { userId, name } = await resolveSeatIdentity(ctx)
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) throw new ConvexError('Sala não encontrada.')
    const seat = await ctx.db
      .query('players')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (!seat || seat.roomId !== room._id) throw new ConvexError('Não estavas neste jogo.')
    if (room.status !== 'game_finished') throw new ConvexError('O jogo ainda não terminou.')

    if (!room.rematchCode) {
      const created = await createLobby(ctx, userId, name, room.isPublic ?? false)
      await ctx.db.patch('rooms', room._id, { rematchCode: created.roomCode })
      return created
    }
    const next = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', room.rematchCode!))
      .unique()
    if (!next) throw new ConvexError('A sala da revanche já não existe.')
    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', next._id))
      .collect()
    const mine = players.find((p) => p.userId === userId)
    if (mine) return { roomCode: next.code, token: mine.token, playerId: mine._id }
    if (next.status !== 'lobby') throw new ConvexError('A revanche já começou.')
    if (players.length >= 6) throw new ConvexError('Sala cheia (máximo 6 jogadores).')
    const newToken = crypto.randomUUID()
    const playerId = await ctx.db.insert('players', {
      roomId: next._id,
      name,
      token: newToken,
      seatIndex: players.length,
      hand: [],
      userId,
    })
    return { roomCode: next.code, token: newToken, playerId }
  },
})

export const joinRoom = mutation({
  // name já não se usa (o nome vem da conta); fica aceite para versões antigas da app.
  args: { code: v.string(), name: v.optional(v.string()) },
  handler: async (ctx, { code }) => {
    const { userId, name: seatName } = await resolveSeatIdentity(ctx)

    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.trim().toUpperCase()))
      .unique()
    if (!room) throw new ConvexError('Sala não encontrada.')

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()

    // Quem tem conta e já está na sala recupera o lugar (mesmo sem o link pessoal).
    const mine = players.find((p) => p.userId === userId)
    if (mine) return { roomCode: room.code, token: mine.token, playerId: mine._id }

    if (room.status !== 'lobby') throw new ConvexError('Este jogo já começou.')
    if (players.length >= 6) throw new ConvexError('Sala cheia (máximo 6 jogadores).')

    const token = crypto.randomUUID()
    const playerId = await ctx.db.insert('players', {
      roomId: room._id,
      name: seatName,
      token,
      seatIndex: players.length,
      hand: [],
      userId,
    })
    await clearRoomInvites(ctx, room._id, userId)

    return { roomCode: room.code, token, playerId }
  },
})

/** O anfitrião cancela a sala antes do jogo começar: a sala e os lugares desaparecem. */
export const cancelRoom = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.trim().toUpperCase()))
      .unique()
    if (!room) return
    const host = room.hostPlayerId ? await ctx.db.get('players', room.hostPlayerId) : null
    if (!host || host.token !== token) throw new ConvexError('Só o anfitrião pode cancelar a sala.')
    if (room.status !== 'lobby') throw new ConvexError('O jogo já começou.')
    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    for (const p of players) await ctx.db.delete('players', p._id)
    await clearRoomInvites(ctx, room._id)
    await ctx.db.delete('rooms', room._id)
  },
})

export const getRoomState = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) return null

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    players.sort((a, b) => a.seatIndex - b.seatIndex)

    return {
      status: room.status,
      roundIndex: room.roundIndex,
      hostPlayerId: room.hostPlayerId,
      turnOrder: room.turnOrder,
      currentTurnIndex: room.currentTurnIndex,
      hasDrawnThisTurn: room.hasDrawnThisTurn,
      openedThisTurn: room.openedThisTurn ?? false,
      discardTop: room.discardTop,
      stockCount: room.deck.length + (room.deck.length === 0 ? (room.discardPile ?? []).length : 0),
      melds: room.melds ?? [],
      roundWinnerId: room.roundWinnerId ?? null,
      discardTopOwnerId: room.discardTopOwnerId ?? null,
      claimOpen: room.claimOpen ?? false,
      claims: room.claims ?? [],
      lastClaim: room.lastClaim ?? null,
      isPublic: room.isPublic ?? false,
      rematchCode: room.rematchCode ?? null,
      players: await Promise.all(
        players.map(async (p) => {
          const user = p.userId ? await ctx.db.get('users', p.userId) : null
          return {
            id: p._id,
            name: p.name,
            seatIndex: p.seatIndex,
            handCount: p.hand.length,
            hasOpened: p.hasOpened ?? false,
            total: (p.scores ?? []).reduce((a, b) => a + b, 0),
            userId: p.userId ?? null,
            imageUrl: user?.imageId ? await ctx.storage.getUrl(user.imageId) : null,
            reaction: p.reaction ?? null,
          }
        }),
      ),
    }
  },
})

export const getMyPlayerId = query({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) return null

    const player = await ctx.db
      .query('players')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (!player || player.roomId !== room._id) return null
    return player._id
  },
})

const LIST_LIMIT = 20

/** Resumo de uma sala para as listas do "Jogar online". */
async function roomSummary(ctx: QueryCtx, room: Doc<'rooms'>) {
  const players = await ctx.db
    .query('players')
    .withIndex('by_room', (q) => q.eq('roomId', room._id))
    .collect()
  const host = players.find((p) => p._id === room.hostPlayerId)
  return {
    code: room.code,
    status: room.status,
    roundIndex: room.roundIndex,
    hostName: host?.name ?? '…',
    playerCount: players.length,
    playerNames: players.map((p) => p.name),
    createdAt: room._creationTime,
  }
}

/**
 * Listas do ecrã "Jogar online": salas públicas à espera, jogos públicos a decorrer
 * e (com sessão) os meus jogos por acabar.
 */
export const listRooms = query({
  args: {},
  handler: async (ctx) => {
    const publicRooms = async (status: Doc<'rooms'>['status']) =>
      ctx.db
        .query('rooms')
        .withIndex('by_public_status', (q) => q.eq('isPublic', true).eq('status', status))
        .order('desc')
        .take(LIST_LIMIT)

    const waiting = await Promise.all((await publicRooms('lobby')).map((r) => roomSummary(ctx, r)))
    const playingRooms = [...(await publicRooms('in_progress')), ...(await publicRooms('round_ended'))]
      .sort((a, b) => b._creationTime - a._creationTime)
      .slice(0, LIST_LIMIT)
    const playing = await Promise.all(playingRooms.map((r) => roomSummary(ctx, r)))

    const userId = await getAuthUserId(ctx)
    const mine: (Awaited<ReturnType<typeof roomSummary>> & {
      token: string
      playerId: Doc<'players'>['_id']
    })[] = []
    if (userId) {
      const seats = await ctx.db
        .query('players')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .order('desc')
        .take(LIST_LIMIT)
      for (const seat of seats) {
        const room = await ctx.db.get('rooms', seat.roomId)
        if (!room || room.status === 'game_finished') continue
        mine.push({ ...(await roomSummary(ctx, room)), token: seat.token, playerId: seat._id })
      }
    }
    const mineCodes = new Set(mine.map((r) => r.code))
    return {
      mine,
      waiting: waiting.filter((r) => !mineCodes.has(r.code)),
      playing: playing.filter((r) => !mineCodes.has(r.code)),
    }
  },
})

const LIVE_LOBBY_MAX_AGE_MS = 6 * 60 * 60 * 1000

/**
 * Jogos online por acabar onde estou sentado, para o menu principal ("ao vivo"):
 * os lugares guardados neste aparelho (tokens) e, com sessão, os da minha conta.
 * Diz se é a minha vez, e de quem é. Salas à espera só contam nas primeiras 6 horas.
 */
export const myLiveGames = query({
  args: { tokens: v.array(v.string()) },
  handler: async (ctx, { tokens }) => {
    const seats = new Map<string, Doc<'players'>>()
    for (const token of tokens.slice(0, LIST_LIMIT)) {
      const seat = await ctx.db
        .query('players')
        .withIndex('by_token', (q) => q.eq('token', token))
        .unique()
      if (seat) seats.set(seat._id, seat)
    }
    const userId = await getAuthUserId(ctx)
    if (userId) {
      const mine = await ctx.db
        .query('players')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .order('desc')
        .take(LIST_LIMIT)
      for (const seat of mine) seats.set(seat._id, seat)
    }

    const games = []
    for (const seat of seats.values()) {
      const room = await ctx.db.get('rooms', seat.roomId)
      if (!room || room.status === 'game_finished') continue
      if (room.status === 'lobby' && Date.now() - room._creationTime > LIVE_LOBBY_MAX_AGE_MS) continue
      const currentId = room.turnOrder[room.currentTurnIndex]
      const current =
        room.status === 'in_progress' && currentId ? await ctx.db.get('players', currentId) : null
      games.push({
        ...(await roomSummary(ctx, room)),
        token: seat.token,
        playerId: seat._id,
        isHost: room.hostPlayerId === seat._id,
        isMyTurn: room.status === 'in_progress' && currentId === seat._id,
        currentPlayerName: current?.name ?? null,
      })
    }
    return games.sort((a, b) => b.createdAt - a.createdAt)
  },
})
