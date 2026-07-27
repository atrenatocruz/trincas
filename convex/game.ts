// convex/game.ts
import { mutation, query } from './_generated/server'
import { v, ConvexError } from 'convex/values'
import { buildDeck, shuffle, deriveNumDecks, dealHands } from './lib/deck'
import { CARDS_DEALT_BY_ROUND } from './lib/rounds'

export const startGame = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) throw new ConvexError('Sala não encontrada.')
    if (room.status !== 'lobby') throw new ConvexError('O jogo já começou.')
    if (!room.hostPlayerId) throw new ConvexError('Sala sem anfitrião.')

    const host = await ctx.db.get('players', room.hostPlayerId)
    if (!host || host.token !== token) {
      throw new ConvexError('Só o anfitrião pode começar o jogo.')
    }

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    players.sort((a, b) => a.seatIndex - b.seatIndex)

    if (players.length < 2 || players.length > 6) {
      throw new ConvexError('São precisos entre 2 e 6 jogadores.')
    }

    const numDecks = deriveNumDecks(players.length)
    const fullDeck = shuffle(buildDeck(numDecks))
    const cardsPerPlayer = CARDS_DEALT_BY_ROUND[0]
    const { hands, remainingDeck, discardTop } = dealHands(fullDeck, players.length, cardsPerPlayer)

    for (let i = 0; i < players.length; i++) {
      await ctx.db.patch('players', players[i]._id, { hand: hands[i] })
    }

    await ctx.db.patch('rooms', room._id, {
      status: 'in_progress',
      roundIndex: 0,
      numDecks,
      deck: remainingDeck,
      discardTop,
      turnOrder: players.map((p) => p._id),
      currentTurnIndex: 0,
      hasDrawnThisTurn: false,
    })
  },
})

export const getMyHand = query({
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
    return player.hand
  },
})
