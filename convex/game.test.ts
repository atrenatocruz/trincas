// convex/game.test.ts
// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api } from './_generated/api'

const modules = import.meta.glob('./**/*.ts')

async function createRoomWithPlayers(t: any, names: string[]) {
  const host = await t.mutation(api.rooms.createRoom, { hostName: names[0] })
  const rest = []
  for (const name of names.slice(1)) {
    rest.push(await t.mutation(api.rooms.joinRoom, { code: host.roomCode, name }))
  }
  return { roomCode: host.roomCode, host, rest }
}

test('startGame deals 1 deck and 7 cards each for 2 players', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('in_progress')
  expect(state.players.every((p) => p.handCount === 7)).toBe(true)
  expect(state.stockCount).toBe(54 - 14 - 1)

  const myHand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  expect(myHand).toHaveLength(7)
})

test('startGame deals 2 decks for 4 players', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['A', 'B', 'C', 'D'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.stockCount).toBe(108 - 28 - 1)
})

test('startGame rejects a non-host caller', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await expect(
    t.mutation(api.game.startGame, { code: roomCode, token: rest[0].token }),
  ).rejects.toThrow()
})

test('getMyHand never reveals another player hand', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const hostHand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  const guestHand = await t.query(api.game.getMyHand, { code: roomCode, token: rest[0].token })
  const hostIds = new Set(hostHand.map((c) => c.id))
  expect(guestHand.some((c) => hostIds.has(c.id))).toBe(false)
})

test('drawFromStock adds a card to hand, blocks a second draw same turn, and out-of-turn callers', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  await expect(
    t.mutation(api.game.drawFromStock, { code: roomCode, token: rest[0].token }),
  ).rejects.toThrow() // not their turn

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  const hand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  expect(hand).toHaveLength(8)

  await expect(
    t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token }),
  ).rejects.toThrow() // already drawn this turn
})

test('discardCard requires a prior draw, then advances the turn', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const beforeDraw = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  await expect(
    t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: beforeDraw[0].id }),
  ).rejects.toThrow() // must draw first

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  const afterDraw = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: afterDraw[0].id })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.currentTurnIndex).toBe(1)
  expect(state.hasDrawnThisTurn).toBe(false)
  expect(state.discardTop.id).toBe(afterDraw[0].id)
})

test('declareRoundEnd requires a prior draw and requires it be the caller turn, then ends the round', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  await expect(
    t.mutation(api.game.declareRoundEnd, { code: roomCode, token: host.token }),
  ).rejects.toThrow() // must draw first

  await expect(
    t.mutation(api.game.declareRoundEnd, { code: roomCode, token: rest[0].token }),
  ).rejects.toThrow() // not their turn

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.declareRoundEnd, { code: roomCode, token: host.token })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('round_ended')
})

test('getRevealedHands only returns data to the host, and only once the round has ended', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  expect(await t.query(api.game.getRevealedHands, { code: roomCode, token: host.token })).toBeNull()
  expect(await t.query(api.game.getRevealedHands, { code: roomCode, token: rest[0].token })).toBeNull()

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.declareRoundEnd, { code: roomCode, token: host.token })

  const revealed = await t.query(api.game.getRevealedHands, { code: roomCode, token: host.token })
  expect(revealed.map((p) => p.name)).toEqual(['Ana', 'Bruno'])
  expect(await t.query(api.game.getRevealedHands, { code: roomCode, token: rest[0].token })).toBeNull()
})

async function endRoundViaHost(t: any, roomCode: string, host: any) {
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.declareRoundEnd, { code: roomCode, token: host.token })
}

test('startNextRound deals round 2 with 8 cards each, rejects non-host', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await endRoundViaHost(t, roomCode, host)

  await expect(
    t.mutation(api.game.startNextRound, { code: roomCode, token: rest[0].token }),
  ).rejects.toThrow()

  await t.mutation(api.game.startNextRound, { code: roomCode, token: host.token })
  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('in_progress')
  expect(state.roundIndex).toBe(1)
  expect(state.players.every((p) => p.handCount === 8)).toBe(true)
})

test('startNextRound is a no-op if called again before the round ends', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await endRoundViaHost(t, roomCode, host)
  await t.mutation(api.game.startNextRound, { code: roomCode, token: host.token })

  const before = await t.query(api.rooms.getRoomState, { code: roomCode })
  await t.mutation(api.game.startNextRound, { code: roomCode, token: host.token }) // status is in_progress now
  const after = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(after.roundIndex).toBe(before.roundIndex)
})

test('startNextRound after the final round marks the game finished instead of dealing', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  for (let round = 0; round < 7; round++) {
    await endRoundViaHost(t, roomCode, host)
    await t.mutation(api.game.startNextRound, { code: roomCode, token: host.token })
  }

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('game_finished')
})
