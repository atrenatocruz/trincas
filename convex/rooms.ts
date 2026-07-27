// convex/rooms.ts
import { mutation, query, MutationCtx } from './_generated/server'
import { v, ConvexError } from 'convex/values'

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

export const createRoom = mutation({
  args: { hostName: v.string() },
  handler: async (ctx, { hostName }) => {
    const name = hostName.trim()
    if (!name) throw new ConvexError('É preciso um nome.')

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
    })

    const playerId = await ctx.db.insert('players', {
      roomId,
      name,
      token,
      seatIndex: 0,
      hand: [],
    })

    await ctx.db.patch('rooms', roomId, { hostPlayerId: playerId })

    return { roomCode: code, token, playerId }
  },
})

export const joinRoom = mutation({
  args: { code: v.string(), name: v.string() },
  handler: async (ctx, { code, name }) => {
    const trimmedName = name.trim()
    if (!trimmedName) throw new ConvexError('É preciso um nome.')

    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) throw new ConvexError('Sala não encontrada.')
    if (room.status !== 'lobby') throw new ConvexError('Este jogo já começou.')

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    if (players.length >= 6) throw new ConvexError('Sala cheia (máximo 6 jogadores).')

    const token = crypto.randomUUID()
    const playerId = await ctx.db.insert('players', {
      roomId: room._id,
      name: trimmedName,
      token,
      seatIndex: players.length,
      hand: [],
    })

    return { roomCode: room.code, token, playerId }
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
      discardTop: room.discardTop,
      stockCount: room.deck.length,
      players: players.map((p) => ({
        id: p._id,
        name: p.name,
        seatIndex: p.seatIndex,
        handCount: p.hand.length,
      })),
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
