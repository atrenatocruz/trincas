// convex/rooms.test.ts
// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api } from './_generated/api'

/** Jogador com conta (jogar online exige conta). */
async function as(t: any, name: string) {
  const id = await t.run(async (ctx: any) =>
    ctx.db.insert('users', { name, username: name.toLowerCase().replace(/[^a-z0-9]/g, '') }),
  )
  return t.withIdentity({ subject: `${id}|s` })
}

const modules = import.meta.glob('./**/*.ts')

test('createRoom creates a room with the host as seat 0', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, token, playerId } = await (await as(t, 'Ana')).mutation(api.rooms.createRoom, {})
  expect(roomCode).toHaveLength(5)
  expect(token).toBeTruthy()

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('lobby')
  expect(state.hostPlayerId).toBe(playerId)
  expect(state.players).toEqual([
    {
      id: playerId,
      name: 'Ana',
      seatIndex: 0,
      handCount: 0,
      hasOpened: false,
      total: 0,
      userId: expect.anything(),
      imageUrl: null,
      reaction: null,
    },
  ])
})

test('joinRoom assigns incrementing seats', async () => {
  const t = convexTest(schema, modules)
  const { roomCode } = await (await as(t, 'Ana')).mutation(api.rooms.createRoom, {})
  await (await as(t, 'Bruno')).mutation(api.rooms.joinRoom, { code: roomCode })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.players.map((p) => p.name)).toEqual(['Ana', 'Bruno'])
  expect(state.players[1].seatIndex).toBe(1)
})

test('joinRoom rejects a 7th player', async () => {
  const t = convexTest(schema, modules)
  const { roomCode } = await (await as(t, 'P0')).mutation(api.rooms.createRoom, {})
  for (let i = 1; i < 6; i++) {
    await (await as(t, `P${i}`)).mutation(api.rooms.joinRoom, { code: roomCode })
  }
  await expect((await as(t, 'P6')).mutation(api.rooms.joinRoom, { code: roomCode })).rejects.toThrow()
})

test('joinRoom rejects an unknown code', async () => {
  const t = convexTest(schema, modules)
  await expect((await as(t, 'Ana')).mutation(api.rooms.joinRoom, { code: 'ZZZZZ' })).rejects.toThrow()
})

test('getMyPlayerId resolves a token to its player, or null', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, token, playerId } = await (await as(t, 'Ana')).mutation(api.rooms.createRoom, {})
  expect(await t.query(api.rooms.getMyPlayerId, { code: roomCode, token })).toBe(playerId)
  expect(await t.query(api.rooms.getMyPlayerId, { code: roomCode, token: 'wrong' })).toBeNull()
})

test('listRooms shows public rooms by status, hides private ones, and lists my unfinished games', async () => {
  const t = convexTest(schema, modules)
  const ana = await t.run(async (ctx: any) => ctx.db.insert('users', { name: 'Ana', username: 'ana' }))
  const asAna = t.withIdentity({ subject: `${ana}|s` })

  const open = await (await as(t, 'Bruno')).mutation(api.rooms.createRoom, {})
  await (await as(t, 'Carla')).mutation(api.rooms.createRoom, { isPublic: false })
  const started = await (await as(t, 'Duarte')).mutation(api.rooms.createRoom, {})
  await (await as(t, 'Eva')).mutation(api.rooms.joinRoom, { code: started.roomCode })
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
  const ana = await (await as(t, 'Ana')).mutation(api.rooms.createRoom, {})
  const bruno = await (await as(t, 'Bruno')).mutation(api.rooms.joinRoom, { code: ana.roomCode })

  let live = await t.query(api.rooms.myLiveGames, { tokens: [bruno.token, 'unknown'] })
  expect(live).toMatchObject([{ code: ana.roomCode, status: 'lobby', isMyTurn: false, isHost: false }])

  await t.mutation(api.game.startGame, { code: ana.roomCode, token: ana.token })
  live = await t.query(api.rooms.myLiveGames, { tokens: [ana.token] })
  expect(live).toMatchObject([
    { status: 'in_progress', isMyTurn: true, isHost: true, currentPlayerName: 'Ana' },
  ])
  live = await t.query(api.rooms.myLiveGames, { tokens: [bruno.token] })
  expect(live).toMatchObject([{ isMyTurn: false, currentPlayerName: 'Ana' }])
})

test('online play needs an account: guests cannot create or join rooms', async () => {
  const t = convexTest(schema, modules)
  await expect(t.mutation(api.rooms.createRoom, { hostName: 'Ana' })).rejects.toThrow(/conta/)
  const room = await (await as(t, 'Ana')).mutation(api.rooms.createRoom, {})
  await expect(t.mutation(api.rooms.joinRoom, { code: room.roomCode, name: 'Bruno' })).rejects.toThrow(
    /conta/,
  )
})

test('cancelRoom: só o anfitrião, só antes de começar; apaga a sala e os lugares', async () => {
  const t = convexTest(schema, modules)
  const host = await (await as(t, 'Ana')).mutation(api.rooms.createRoom, {})
  const guest = await (await as(t, 'Bruno')).mutation(api.rooms.joinRoom, { code: host.roomCode })

  await expect(
    t.mutation(api.rooms.cancelRoom, { code: host.roomCode, token: guest.token }),
  ).rejects.toThrow('anfitrião')

  await t.mutation(api.rooms.cancelRoom, { code: host.roomCode, token: host.token })
  expect(await t.query(api.rooms.getRoomState, { code: host.roomCode })).toBeNull()
  expect(await t.run((ctx: any) => ctx.db.query('players').collect())).toEqual([])
})

test('cancelRoom recusa um jogo já começado', async () => {
  const t = convexTest(schema, modules)
  const host = await (await as(t, 'Ana')).mutation(api.rooms.createRoom, {})
  await (await as(t, 'Bruno')).mutation(api.rooms.joinRoom, { code: host.roomCode })
  await t.mutation(api.game.startGame, { code: host.roomCode, token: host.token })
  await expect(
    t.mutation(api.rooms.cancelRoom, { code: host.roomCode, token: host.token }),
  ).rejects.toThrow('começou')
})
