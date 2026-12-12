// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api } from './_generated/api'

const modules = import.meta.glob('./**/*.ts')

async function setup() {
  const t = convexTest(schema, modules)
  const [ana, bruno] = await t.run(async (ctx) => [
    await ctx.db.insert('users', { name: 'Ana', username: 'ana' }),
    await ctx.db.insert('users', { name: 'Bruno', username: 'bruno' }),
  ])
  const asAna = t.withIdentity({ subject: `${ana}|session` })
  const asBruno = t.withIdentity({ subject: `${bruno}|session` })
  return { t, ana, bruno, asAna, asBruno }
}

const seven = (n: number) => Array(7).fill(n)

test('saveFinished stores the game and stats for every linked player', async () => {
  const { ana, bruno, asAna, asBruno } = await setup()
  await asAna.mutation(api.games.saveFinished, {
    localId: 'g1',
    createdAt: 1,
    finishedAt: 2,
    players: [
      { name: 'Ana', userId: ana, scores: seven(1) },
      { name: 'Bruno', userId: bruno, scores: seven(3) },
      { name: 'Carla', scores: seven(2) },
    ],
  })

  const anaStats = await asAna.query(api.games.profileStats, {})
  expect(anaStats).toMatchObject({ played: 1, won: 1, bestTotal: 7, winRate: 1 })
  expect(anaStats!.history[0].players.map((p) => p.name)).toEqual(['Ana', 'Carla', 'Bruno'])

  const brunoStats = await asBruno.query(api.games.profileStats, {})
  expect(brunoStats).toMatchObject({ played: 1, won: 0, bestTotal: 21 })
  expect(brunoStats!.history[0].place).toBe(3)
})

test('saveFinished is idempotent per localId', async () => {
  const { ana, asAna } = await setup()
  const game = {
    localId: 'g1',
    createdAt: 1,
    finishedAt: 2,
    players: [
      { name: 'Ana', userId: ana, scores: seven(1) },
      { name: 'Zé', scores: seven(1) },
    ],
  }
  const first = await asAna.mutation(api.games.saveFinished, game)
  const second = await asAna.mutation(api.games.saveFinished, game)
  expect(second).toBe(first)
  const stats = await asAna.query(api.games.profileStats, {})
  // Empate conta como vitória.
  expect(stats).toMatchObject({ played: 1, won: 1 })
})

test('saveFinished rejects anonymous callers and repeated players', async () => {
  const { t, ana, asAna } = await setup()
  const players = [
    { name: 'Ana', userId: ana, scores: seven(1) },
    { name: 'Ana outra vez', userId: ana, scores: seven(1) },
  ]
  await expect(
    t.mutation(api.games.saveFinished, { localId: 'x', createdAt: 1, finishedAt: 2, players }),
  ).rejects.toThrow()
  await expect(
    asAna.mutation(api.games.saveFinished, { localId: 'x', createdAt: 1, finishedAt: 2, players }),
  ).rejects.toThrow('Jogador repetido')
})

test('setPrefs guarda as preferências na conta, sem apagar as outras', async () => {
  const { asAna } = await setup()
  await asAna.mutation(api.users.setPrefs, { fourColorDeck: true })
  await asAna.mutation(api.users.setPrefs, { largeText: true })
  expect((await asAna.query(api.users.me, {}))?.prefs).toEqual({ fourColorDeck: true, largeText: true })
  await asAna.mutation(api.users.setPrefs, { fourColorDeck: false })
  expect((await asAna.query(api.users.me, {}))?.prefs).toEqual({ fourColorDeck: false, largeText: true })
})

test('updateProfile enforces unique, valid usernames', async () => {
  const { asAna, asBruno } = await setup()
  await expect(asBruno.mutation(api.users.updateProfile, { name: 'B', username: '@ANA' })).rejects.toThrow(
    'ocupado',
  )
  await expect(asBruno.mutation(api.users.updateProfile, { name: 'B', username: 'a b' })).rejects.toThrow()
  await asBruno.mutation(api.users.updateProfile, { name: 'Bruno S', username: '@Bruno.s' })
  const results = await asAna.query(api.users.searchByUsername, { prefix: 'br' })
  expect(results.map((u) => u.username)).toEqual(['bruno.s'])
})
