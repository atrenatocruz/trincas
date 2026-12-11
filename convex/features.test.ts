/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api } from './_generated/api'

const modules = import.meta.glob('./**/*.ts')

async function signUp(t: any, name: string) {
  const id = await t.run(async (ctx: any) =>
    ctx.db.insert('users', { name, username: name.toLowerCase(), email: `${name}@x.test` }),
  )
  return { id, as: t.withIdentity({ subject: `${id}|s` }) }
}

async function finishedRoom(t: any) {
  const ana = await signUp(t, 'Ana')
  const bruno = await signUp(t, 'Bruno')
  const host = await ana.as.mutation(api.rooms.createRoom, {})
  const guest = await bruno.as.mutation(api.rooms.joinRoom, { code: host.roomCode })
  await t.run(async (ctx: any) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q: any) => q.eq('code', host.roomCode))
      .unique()
    await ctx.db.patch(room._id, { status: 'game_finished' })
  })
  return { ana, bruno, host, guest }
}

test('rematch: the first player creates the new room, the next one joins it', async () => {
  const t = convexTest(schema, modules)
  const { ana, bruno, host, guest } = await finishedRoom(t)

  const first = await bruno.as.mutation(api.rooms.rematch, { code: host.roomCode, token: guest.token })
  const second = await ana.as.mutation(api.rooms.rematch, { code: host.roomCode, token: host.token })
  expect(second.roomCode).toBe(first.roomCode)
  expect(second.roomCode).not.toBe(host.roomCode)

  const next = await t.query(api.rooms.getRoomState, { code: first.roomCode })
  expect(next.status).toBe('lobby')
  expect(next.hostPlayerId).toBe(first.playerId)
  expect(next.players.map((p: any) => p.name)).toEqual(['Bruno', 'Ana'])
  const old = await t.query(api.rooms.getRoomState, { code: host.roomCode })
  expect(old.rematchCode).toBe(first.roomCode)

  // Pedir outra vez devolve o mesmo lugar.
  const again = await ana.as.mutation(api.rooms.rematch, { code: host.roomCode, token: host.token })
  expect(again.playerId).toBe(second.playerId)
})

test('reactions show next to the player and only allowed emojis are accepted', async () => {
  const t = convexTest(schema, modules)
  const { host } = await finishedRoom(t)
  await t.mutation(api.game.react, { code: host.roomCode, token: host.token, emoji: '👏' })
  const state = await t.query(api.rooms.getRoomState, { code: host.roomCode })
  expect(state.players[0].reaction.emoji).toBe('👏')
  await expect(
    t.mutation(api.game.react, { code: host.roomCode, token: host.token, emoji: 'x' }),
  ).rejects.toThrow('Reação inválida')
})

test('deleting the account removes the user, its sign-in data and its history', async () => {
  const t = convexTest(schema, modules)
  const { ana, bruno, host } = await finishedRoom(t)
  await t.run(async (ctx: any) => {
    const gameId = await ctx.db.insert('games', {
      ownerId: ana.id,
      localId: 'x',
      createdAt: 1,
      finishedAt: 2,
      players: [
        { name: 'Ana', userId: ana.id, scores: [1], total: 1 },
        { name: 'Bruno', userId: bruno.id, scores: [5], total: 5 },
      ],
    })
    await ctx.db.insert('gameParticipants', { gameId, userId: ana.id, total: 1, place: 1, finishedAt: 2 })
    await ctx.db.insert('gameParticipants', { gameId, userId: bruno.id, total: 5, place: 2, finishedAt: 2 })
    await ctx.db.insert('authAccounts', {
      userId: ana.id,
      provider: 'password',
      providerAccountId: 'ana@x.test',
    })
    await ctx.db.insert('pushTokens', { userId: ana.id, token: 'abc', platform: 'ios', updatedAt: 1 })
  })

  await ana.as.mutation(api.users.deleteAccount, {})

  const left = await t.run(async (ctx: any) => ({
    user: await ctx.db.get(ana.id),
    accounts: await ctx.db.query('authAccounts').collect(),
    tokens: await ctx.db.query('pushTokens').collect(),
    games: await ctx.db.query('games').collect(),
    participants: await ctx.db.query('gameParticipants').collect(),
    seat: await ctx.db.get(host.playerId),
  }))
  expect(left.user).toBeNull()
  expect(left.accounts).toEqual([])
  expect(left.tokens).toEqual([])
  expect(left.games).toEqual([])
  expect(left.participants).toEqual([])
  expect(left.seat.userId).toBeUndefined()
  expect(left.seat.name).toBe('Ana')
})
