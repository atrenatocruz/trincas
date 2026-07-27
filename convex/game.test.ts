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
