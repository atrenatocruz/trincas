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
  expect(state.players).toEqual([
    { id: playerId, name: 'Ana', seatIndex: 0, handCount: 0, hasOpened: false, total: 0, imageUrl: null },
  ])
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

test('listRooms shows public rooms by status, hides private ones, and lists my unfinished games', async () => {
  const t = convexTest(schema, modules)
  const ana = await t.run(async (ctx: any) => ctx.db.insert('users', { name: 'Ana', username: 'ana' }))
  const asAna = t.withIdentity({ subject: `${ana}|s` })

  const open = await t.mutation(api.rooms.createRoom, { hostName: 'Bruno' })
  await t.mutation(api.rooms.createRoom, { hostName: 'Carla', isPublic: false })
  const started = await t.mutation(api.rooms.createRoom, { hostName: 'Duarte' })
  await t.mutation(api.rooms.joinRoom, { code: started.roomCode, name: 'Eva' })
  await t.mutation(api.game.startGame, { code: started.roomCode, token: started.token })
  const privateMine = await asAna.mutation(api.rooms.createRoom, { isPublic: false })

  const anon = await t.query(api.rooms.listRooms, {})
  expect(anon.waiting.map((r: any) => r.code)).toEqual([open.roomCode])
  expect(anon.playing).toMatchObject([{ code: started.roomCode, playerCount: 2, hostName: 'Duarte' }])
  expect(anon.mine).toEqual([])

  const mine = await asAna.query(api.rooms.listRooms, {})
  expect(mine.mine).toMatchObject([{ code: privateMine.roomCode, token: privateMine.token, hostName: 'Ana' }])
})

test('myLiveGames lists my unfinished seats by token and says whose turn it is', async () => {
  const t = convexTest(schema, modules)
  const ana = await t.mutation(api.rooms.createRoom, { hostName: 'Ana' })
  const bruno = await t.mutation(api.rooms.joinRoom, { code: ana.roomCode, name: 'Bruno' })

  let live = await t.query(api.rooms.myLiveGames, { tokens: [bruno.token, 'unknown'] })
  expect(live).toMatchObject([{ code: ana.roomCode, status: 'lobby', isMyTurn: false, isHost: false }])

  await t.mutation(api.game.startGame, { code: ana.roomCode, token: ana.token })
  live = await t.query(api.rooms.myLiveGames, { tokens: [ana.token] })
  expect(live).toMatchObject([{ status: 'in_progress', isMyTurn: true, isHost: true, currentPlayerName: 'Ana' }])
  live = await t.query(api.rooms.myLiveGames, { tokens: [bruno.token] })
  expect(live).toMatchObject([{ isMyTurn: false, currentPlayerName: 'Ana' }])
})
