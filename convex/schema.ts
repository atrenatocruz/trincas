import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

const card = v.object({
  id: v.string(),
  rank: v.string(),
  suit: v.union(v.string(), v.null()),
})

export default defineSchema({
  rooms: defineTable({
    code: v.string(),
    status: v.union(
      v.literal('lobby'),
      v.literal('in_progress'),
      v.literal('round_ended'),
      v.literal('game_finished'),
    ),
    roundIndex: v.number(),
    numDecks: v.union(v.literal(1), v.literal(2)),
    deck: v.array(card),
    discardTop: v.union(card, v.null()),
    turnOrder: v.array(v.id('players')),
    currentTurnIndex: v.number(),
    hasDrawnThisTurn: v.boolean(),
    hostPlayerId: v.union(v.id('players'), v.null()),
  }).index('by_code', ['code']),

  players: defineTable({
    roomId: v.id('rooms'),
    name: v.string(),
    token: v.string(),
    seatIndex: v.number(),
    hand: v.array(card),
  })
    .index('by_room', ['roomId'])
    .index('by_token', ['token']),
})
