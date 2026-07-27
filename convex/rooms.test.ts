// convex/rooms.test.ts
// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api } from './_generated/api'

const modules = import.meta.glob('./**/*.ts')

test('createRoom creates a room with the host as seat 0', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, token, playerId } = await t.mutation(api.rooms.createRoom, { hostName: 'Ana' })
  expect(roomCode).toHaveLength(5)
  expect(token).toBeTruthy()

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('lobby')
  expect(state.hostPlayerId).toBe(playerId)
  expect(state.players).toEqual([{ id: playerId, name: 'Ana', seatIndex: 0, handCount: 0 }])
})

test('joinRoom assigns incrementing seats', async () => {
  const t = convexTest(schema, modules)
  const { roomCode } = await t.mutation(api.rooms.createRoom, { hostName: 'Ana' })
  await t.mutation(api.rooms.joinRoom, { code: roomCode, name: 'Bruno' })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.players.map((p) => p.name)).toEqual(['Ana', 'Bruno'])
  expect(state.players[1].seatIndex).toBe(1)
})

test('joinRoom rejects a 7th player', async () => {
  const t = convexTest(schema, modules)
  const { roomCode } = await t.mutation(api.rooms.createRoom, { hostName: 'P0' })
  for (let i = 1; i < 6; i++) {
    await t.mutation(api.rooms.joinRoom, { code: roomCode, name: `P${i}` })
  }
  await expect(t.mutation(api.rooms.joinRoom, { code: roomCode, name: 'P6' })).rejects.toThrow()
})

test('joinRoom rejects an unknown code', async () => {
  const t = convexTest(schema, modules)
  await expect(t.mutation(api.rooms.joinRoom, { code: 'ZZZZZ', name: 'Ana' })).rejects.toThrow()
})

test('getMyPlayerId resolves a token to its player, or null', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, token, playerId } = await t.mutation(api.rooms.createRoom, { hostName: 'Ana' })
  expect(await t.query(api.rooms.getMyPlayerId, { code: roomCode, token })).toBe(playerId)
  expect(await t.query(api.rooms.getMyPlayerId, { code: roomCode, token: 'wrong' })).toBeNull()
})
