// convex/game.ts
import { mutation, query, MutationCtx, QueryCtx } from './_generated/server'
import { Doc } from './_generated/dataModel'
import { v, ConvexError } from 'convex/values'
import { buildDeck, shuffle, deriveNumDecks, dealHands, Card } from './lib/deck'
import { CARDS_DEALT_BY_ROUND, TOTAL_ROUNDS } from './lib/rounds'
import { recordGame } from './games'
import { notifyTurn } from './push'
import { applyLayOff, cardPoints, isDiscardBlocked, ROUND_REQUIREMENTS, validateOpening } from './lib/melds'

async function findRoom(ctx: QueryCtx, code: string) {
  return await ctx.db
    .query('rooms')
    .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
    .unique()
}

async function roomPlayers(ctx: QueryCtx, room: Doc<'rooms'>) {
  const players = await ctx.db
    .query('players')
    .withIndex('by_room', (q) => q.eq('roomId', room._id))
    .collect()
  return players.sort((a, b) => a.seatIndex - b.seatIndex)
}

async function requireHost(ctx: QueryCtx, room: Doc<'rooms'>, token: string, message: string) {
  if (!room.hostPlayerId) throw new ConvexError('Sala sem anfitrião.')
  const host = await ctx.db.get('players', room.hostPlayerId)
  if (!host || host.token !== token) throw new ConvexError(message)
}

/** Dá as cartas da ronda. Começa o jogador seguinte ao da ronda anterior. */
async function dealRound(
  ctx: MutationCtx,
  room: Doc<'rooms'>,
  players: Doc<'players'>[],
  roundIndex: number,
) {
  const numDecks = room.status === 'lobby' ? deriveNumDecks(players.length) : room.numDecks
  const { hands, remainingDeck, discardTop } = dealHands(
    shuffle(buildDeck(numDecks)),
    players.length,
    CARDS_DEALT_BY_ROUND[roundIndex],
  )
  for (let i = 0; i < players.length; i++) {
    await ctx.db.patch('players', players[i]._id, { hand: hands[i], hasOpened: false })
  }
  await ctx.db.patch('rooms', room._id, {
    status: 'in_progress',
    roundIndex,
    numDecks,
    deck: remainingDeck,
    discardTop,
    discardPile: [],
    melds: [],
    turnOrder: players.map((p) => p._id),
    currentTurnIndex: roundIndex % players.length,
    hasDrawnThisTurn: false,
    openedThisTurn: false,
    roundWinnerId: undefined,
    discardTopOwnerId: undefined,
    claimOpen: false,
    claims: [],
    lastClaim: undefined,
  })
  await notifyTurn(ctx, players[roundIndex % players.length]._id, room.code)
}

export const startGame = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await findRoom(ctx, code)
    if (!room) throw new ConvexError('Sala não encontrada.')
    if (room.status !== 'lobby') throw new ConvexError('O jogo já começou.')
    await requireHost(ctx, room, token, 'Só o anfitrião pode começar o jogo.')

    const players = await roomPlayers(ctx, room)
    if (players.length < 2 || players.length > 6) {
      throw new ConvexError('São precisos entre 2 e 6 jogadores.')
    }
    for (const p of players) await ctx.db.patch('players', p._id, { scores: [] })
    await dealRound(ctx, room, players, 0)
  },
})

export const getMyHand = query({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await findRoom(ctx, code)
    if (!room) return null
    const player = await ctx.db
      .query('players')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (!player || player.roomId !== room._id) return null
    return player.hand
  },
})

async function loadRoomAndPlayer(ctx: MutationCtx, code: string, token: string) {
  const room = await findRoom(ctx, code)
  if (!room) throw new ConvexError('Sala não encontrada.')
  const player = await ctx.db
    .query('players')
    .withIndex('by_token', (q) => q.eq('token', token))
    .unique()
  if (!player || player.roomId !== room._id) {
    throw new ConvexError('Jogador não encontrado nesta sala.')
  }
  return { room, player }
}

function assertMyTurn(room: Doc<'rooms'>, player: Doc<'players'>) {
  if (room.status !== 'in_progress') throw new ConvexError('Não é possível jogar agora.')
  if (room.turnOrder[room.currentTurnIndex] !== player._id) {
    throw new ConvexError('Não é a tua vez.')
  }
}

function assertDrawn(room: Doc<'rooms'>) {
  if (!room.hasDrawnThisTurn) throw new ConvexError('Primeiro tira uma carta.')
}

/** Tira cartas da mão por id; falha se alguma não estiver lá ou se repetir. */
function takeFromHand(hand: Card[], cardIds: string[]) {
  const ids = new Set(cardIds)
  if (ids.size !== cardIds.length) throw new ConvexError('Carta repetida.')
  const taken = cardIds.map((id) => {
    const card = hand.find((c) => c.id === id)
    if (!card) throw new ConvexError('Essa carta não está na tua mão.')
    return card
  })
  return { taken, rest: hand.filter((c) => !ids.has(c.id)) }
}

export const drawFromStock = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    if (room.hasDrawnThisTurn) throw new ConvexError('Já tiraste uma carta esta jogada.')

    let deck = room.deck
    let discardPile = room.discardPile ?? []
    if (deck.length === 0) {
      // Baralho esgotado: volta a baralhar o descarte (menos a carta do topo).
      deck = shuffle(discardPile)
      discardPile = []
    }
    if (deck.length === 0) throw new ConvexError('Não há mais cartas para tirar.')

    const [drawn, ...restDeck] = deck
    await ctx.db.patch('players', player._id, { hand: [...player.hand, drawn] })
    await ctx.db.patch('rooms', room._id, {
      deck: restDeck,
      discardPile,
      hasDrawnThisTurn: true,
      // Recusou o descarte: os outros passam a poder pedi-lo.
      claimOpen: room.discardTop !== null,
      claims: [],
    })
  },
})

export const drawFromDiscard = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    if (room.hasDrawnThisTurn) throw new ConvexError('Já tiraste uma carta esta jogada.')
    if (!room.discardTop) throw new ConvexError('Não há carta no descarte.')
    if (player.hasOpened) throw new ConvexError('Depois de abrires só podes tirar do baralho.')

    const pile = room.discardPile ?? []
    await ctx.db.patch('players', player._id, { hand: [...player.hand, room.discardTop] })
    await ctx.db.patch('rooms', room._id, {
      discardTop: pile.length ? pile[pile.length - 1] : null,
      discardPile: pile.slice(0, -1),
      discardTopOwnerId: undefined,
      hasDrawnThisTurn: true,
    })
  },
})

/** Abrir jogo: baixar de uma vez as combinações exigidas pela ronda. */
export const openMelds = mutation({
  args: {
    code: v.string(),
    token: v.string(),
    groups: v.array(v.array(v.string())),
    // Para cada grupo: em que ponta fica o Joker que sobra numa sequência (null = alta).
    jokerEnds: v.optional(v.array(v.union(v.literal('low'), v.literal('high'), v.null()))),
  },
  handler: async (ctx, { code, token, groups, jokerEnds }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    assertDrawn(room)
    if (player.hasOpened) throw new ConvexError('Já abriste jogo nesta ronda.')

    const { rest } = takeFromHand(player.hand, groups.flat())
    if (rest.length === 0) throw new ConvexError('Tens de ficar com uma carta para descartar.')
    const cardGroups = groups.map((ids) => ids.map((id) => player.hand.find((c) => c.id === id)!))

    const result = validateOpening(cardGroups, ROUND_REQUIREMENTS[room.roundIndex], jokerEnds)
    if ('error' in result) throw new ConvexError(result.error)

    const melds = room.melds ?? []
    const newMelds = result.melds.map((m, i) => ({
      id: `${player._id}-${room.roundIndex}-${melds.length + i}`,
      ownerId: player._id,
      kind: m.kind,
      cards: m.cards,
    }))
    await ctx.db.patch('players', player._id, { hand: rest, hasOpened: true })
    await ctx.db.patch('rooms', room._id, { melds: [...melds, ...newMelds], openedThisTurn: true })
  },
})

/** Encaixar uma carta numa sequência da mesa (só depois de ter aberto, noutra jogada). */
export const layOff = mutation({
  args: {
    code: v.string(),
    token: v.string(),
    cardId: v.string(),
    meldId: v.string(),
    end: v.optional(v.union(v.literal('low'), v.literal('high'))),
  },
  handler: async (ctx, { code, token, cardId, meldId, end }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    assertDrawn(room)
    if (!player.hasOpened) throw new ConvexError('Só podes encaixar depois de abrir jogo.')

    const { taken, rest } = takeFromHand(player.hand, [cardId])
    if (rest.length === 0) throw new ConvexError('Tens de ficar com uma carta para descartar.')
    const melds = room.melds ?? []
    const meld = melds.find((m) => m.id === meldId)
    if (!meld) throw new ConvexError('Combinação não encontrada.')

    const result = applyLayOff(meld, taken[0], meld.ownerId === player._id, end)
    if ('error' in result) throw new ConvexError(result.error)
    await ctx.db.patch('players', player._id, { hand: rest })
    await ctx.db.patch('rooms', room._id, {
      melds: melds.map((m) => (m.id === meldId ? { ...m, cards: result.cards } : m)),
    })
  },
})

export const discardCard = mutation({
  args: { code: v.string(), token: v.string(), cardId: v.string() },
  handler: async (ctx, { code, token, cardId }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    assertDrawn(room)

    const { taken, rest } = takeFromHand(player.hand, [cardId])
    const discarded = taken[0]
    if (isDiscardBlocked(discarded, player.hand, room.melds ?? [])) {
      throw new ConvexError('Essa carta encaixa numa combinação da mesa — não a podes descartar.')
    }

    await ctx.db.patch('players', player._id, { hand: rest })
    let discardPile = room.discardTop ? [...(room.discardPile ?? []), room.discardTop] : room.discardPile

    if (rest.length === 0) {
      // Fechou: quem fica com cartas soma os pontos da mão.
      for (const p of await roomPlayers(ctx, room)) {
        const points = p._id === player._id ? 0 : p.hand.reduce((sum, c) => sum + cardPoints(c), 0)
        await ctx.db.patch('players', p._id, { scores: [...(p.scores ?? []), points] })
      }
      await ctx.db.patch('rooms', room._id, {
        discardTop: discarded,
        discardPile,
        status: 'round_ended',
        roundWinnerId: player._id,
      })
      return
    }

    // Prioridade do descarte: a carta recusada vai para quem a pediu e está mais perto.
    let lastClaim: Doc<'rooms'>['lastClaim'] = undefined
    const winnerId = room.claimOpen && room.discardTop ? claimWinner(room) : null
    if (winnerId && room.discardTop) {
      const winner = await ctx.db.get('players', winnerId)
      if (winner) {
        await ctx.db.patch('players', winnerId, { hand: [...winner.hand, room.discardTop] })
        discardPile = room.discardPile
        lastClaim = { playerId: winnerId, card: room.discardTop }
      }
    }

    const nextTurnIndex = (room.currentTurnIndex + 1) % room.turnOrder.length
    // Se quem ficou com a carta pedida é o próximo a jogar, essa carta conta como a carta que tira:
    // não volta a tirar (nem do baralho nem do descarte), só descarta. A carta agora descartada fica
    // recusada por ele, por isso os outros já a podem pedir.
    const nextAlreadyDrew =
      winnerId !== null && lastClaim !== undefined && winnerId === room.turnOrder[nextTurnIndex]
    await notifyTurn(ctx, room.turnOrder[nextTurnIndex], room.code)
    await ctx.db.patch('rooms', room._id, {
      discardTop: discarded,
      discardPile,
      discardTopOwnerId: player._id,
      currentTurnIndex: nextTurnIndex,
      hasDrawnThisTurn: nextAlreadyDrew,
      openedThisTurn: false,
      claimOpen: nextAlreadyDrew,
      claims: [],
      lastClaim,
    })
  },
})

/** Quem pediu o descarte e está mais perto do jogador da vez, no sentido dos ponteiros do relógio. */
function claimWinner(room: Doc<'rooms'>) {
  const claims = room.claims ?? []
  const n = room.turnOrder.length
  for (let step = 1; step < n; step++) {
    const id = room.turnOrder[(room.currentTurnIndex + step) % n]
    if (claims.includes(id)) return id
  }
  return null
}

/** Pedir (ou deixar de pedir) a carta do descarte fora da vez. */
export const toggleDiscardClaim = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    if (room.status !== 'in_progress' || !room.claimOpen || !room.discardTop) {
      throw new ConvexError('Agora não podes pedir a carta do descarte.')
    }
    if (room.turnOrder[room.currentTurnIndex] === player._id) {
      throw new ConvexError('Na tua vez tira do descarte diretamente.')
    }
    if (player.hasOpened) throw new ConvexError('Depois de abrires só podes tirar do baralho.')

    const claims = room.claims ?? []
    await ctx.db.patch('rooms', room._id, {
      claims: claims.includes(player._id)
        ? claims.filter((id) => id !== player._id)
        : [...claims, player._id],
    })
  },
})

/** Mãos e pontos de todos, revelados só no fim da ronda. */
export const getRoundResult = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const room = await findRoom(ctx, code)
    if (!room || (room.status !== 'round_ended' && room.status !== 'game_finished')) return null
    const players = await roomPlayers(ctx, room)
    return {
      roundIndex: room.roundIndex,
      winnerId: room.roundWinnerId ?? null,
      players: players.map((p) => {
        const scores = p.scores ?? []
        return {
          id: p._id,
          name: p.name,
          hand: p.hand,
          roundPoints: scores[room.roundIndex] ?? 0,
          scores,
          total: scores.reduce((a, b) => a + b, 0),
        }
      }),
    }
  },
})

export const startNextRound = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await findRoom(ctx, code)
    if (!room) throw new ConvexError('Sala não encontrada.')
    await requireHost(ctx, room, token, 'Só o anfitrião pode avançar a ronda.')
    if (room.status !== 'round_ended') return // chamada repetida — nada a fazer

    const nextRoundIndex = room.roundIndex + 1
    if (nextRoundIndex >= TOTAL_ROUNDS) {
      await ctx.db.patch('rooms', room._id, { status: 'game_finished' })
      await recordOnlineGame(ctx, room, await roomPlayers(ctx, room))
      return
    }
    await dealRound(ctx, room, await roomPlayers(ctx, room), nextRoundIndex)
  },
})

/**
 * Jogo online terminado: conta para as stats de quem tem conta. O "dono" é o
 * anfitrião se tiver conta, senão o primeiro jogador com conta; sem contas, nada a gravar.
 */
async function recordOnlineGame(ctx: MutationCtx, room: Doc<'rooms'>, players: Doc<'players'>[]) {
  const withAccount = players.filter((p) => p.userId)
  if (withAccount.length === 0) return
  const host = players.find((p) => p._id === room.hostPlayerId)
  const ownerId = host?.userId ?? withAccount[0].userId!
  await recordGame(ctx, {
    ownerId,
    localId: `room:${room._id}`,
    createdAt: room._creationTime,
    finishedAt: Date.now(),
    players: players.map((p) => ({
      name: p.name,
      ...(p.userId ? { userId: p.userId } : {}),
      scores: p.scores ?? [],
    })),
  })
}

/** Reações rápidas permitidas durante o jogo. */
export const REACTIONS = ['😂', '👏', '😤', '😱', '🔥', '💩', '🖕']

/** Mostra um emoji junto ao teu nome durante uns segundos (para todos). */
export const react = mutation({
  args: { code: v.string(), token: v.string(), emoji: v.string() },
  handler: async (ctx, { code, token, emoji }) => {
    if (!REACTIONS.includes(emoji)) throw new ConvexError('Reação inválida.')
    const { player } = await loadRoomAndPlayer(ctx, code, token)
    const now = Date.now()
    if (player.reaction && now - player.reaction.at < 1000) return // evita enxurradas
    await ctx.db.patch('players', player._id, { reaction: { emoji, at: now } })
  },
})
