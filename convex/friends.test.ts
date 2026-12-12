// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api } from './_generated/api'

const modules = import.meta.glob('./**/*.ts')

async function person(t: any, name: string, username: string) {
  const id = await t.run((ctx: any) => ctx.db.insert('users', { name, username }))
  return { id, as: t.withIdentity({ subject: `${id}|s` }) }
}

test('pedido de amizade: aceitar faz amigos dos dois lados; recusar apaga', async () => {
  const t = convexTest(schema, modules)
  const ana = await person(t, 'Ana', 'ana')
  const rui = await person(t, 'Rui Silva', 'rui')
  const eva = await person(t, 'Eva', 'eva')

  await ana.as.mutation(api.friends.requestFriend, { userId: rui.id })
  expect((await rui.as.query(api.friends.myFriends, {})).incoming.map((u: any) => u.name)).toEqual(['Ana'])
  expect((await ana.as.query(api.friends.searchPeople, { text: 'rui' }))[0].relation).toBe('outgoing')

  await rui.as.mutation(api.friends.respondFriend, { userId: ana.id, accept: true })
  expect((await ana.as.query(api.friends.myFriends, {})).friends.map((u: any) => u.name)).toEqual([
    'Rui Silva',
  ])
  expect((await rui.as.query(api.friends.myFriends, {})).friends.map((u: any) => u.name)).toEqual(['Ana'])

  await eva.as.mutation(api.friends.requestFriend, { userId: ana.id })
  await ana.as.mutation(api.friends.respondFriend, { userId: eva.id, accept: false })
  expect((await ana.as.query(api.friends.myFriends, {})).incoming).toEqual([])
  expect((await eva.as.query(api.friends.searchPeople, { text: 'ana' }))[0].relation).toBe('none')
})

test('pedidos cruzados ficam logo amigos; pesquisa por nome; remover', async () => {
  const t = convexTest(schema, modules)
  const ana = await person(t, 'Ana', 'ana')
  const rui = await person(t, 'Rui Silva', 'rui')
  await ana.as.mutation(api.friends.requestFriend, { userId: rui.id })
  await rui.as.mutation(api.friends.requestFriend, { userId: ana.id })
  expect((await ana.as.query(api.friends.searchPeople, { text: 'Silva' }))[0].relation).toBe('friend')
  await ana.as.mutation(api.friends.removeFriend, { userId: rui.id })
  expect((await rui.as.query(api.friends.myFriends, {})).friends).toEqual([])
})

test('convite para a sala: aparece a quem foi convidado e some ao entrar', async () => {
  const t = convexTest(schema, modules)
  const ana = await person(t, 'Ana', 'ana')
  const rui = await person(t, 'Rui', 'rui')
  const room = await ana.as.mutation(api.rooms.createRoom, { isPublic: false })

  await ana.as.mutation(api.friends.inviteToRoom, { code: room.roomCode, token: room.token, userId: rui.id })
  await ana.as.mutation(api.friends.inviteToRoom, { code: room.roomCode, token: room.token, userId: rui.id })
  expect(await t.query(api.friends.roomInviteState, { code: room.roomCode })).toEqual({
    invited: [rui.id],
    seated: [ana.id],
  })
  const invites = await rui.as.query(api.friends.myInvites, {})
  expect(invites).toMatchObject([{ code: room.roomCode, fromName: 'Ana', hostName: 'Ana', playerCount: 1 }])

  await rui.as.mutation(api.rooms.joinRoom, { code: room.roomCode })
  expect(await rui.as.query(api.friends.myInvites, {})).toEqual([])
})

test('só quem está na sala convida; cancelar a sala apaga os convites', async () => {
  const t = convexTest(schema, modules)
  const ana = await person(t, 'Ana', 'ana')
  const rui = await person(t, 'Rui', 'rui')
  const room = await ana.as.mutation(api.rooms.createRoom, {})
  await expect(
    rui.as.mutation(api.friends.inviteToRoom, { code: room.roomCode, token: 'x', userId: ana.id }),
  ).rejects.toThrow('Não estás')
  await ana.as.mutation(api.friends.inviteToRoom, { code: room.roomCode, token: room.token, userId: rui.id })
  await t.mutation(api.rooms.cancelRoom, { code: room.roomCode, token: room.token })
  expect(await rui.as.query(api.friends.myInvites, {})).toEqual([])
  expect(await t.run((ctx: any) => ctx.db.query('roomInvites').collect())).toEqual([])
})

test('bloquear: deixam de ser amigos, não se encontram, não se convidam; desbloquear', async () => {
  const t = convexTest(schema, modules)
  const ana = await person(t, 'Ana', 'ana')
  const rui = await person(t, 'Rui', 'rui')
  await ana.as.mutation(api.friends.requestFriend, { userId: rui.id })
  await rui.as.mutation(api.friends.respondFriend, { userId: ana.id, accept: true })
  const room = await rui.as.mutation(api.rooms.createRoom, {})
  await rui.as.mutation(api.friends.inviteToRoom, { code: room.roomCode, token: room.token, userId: ana.id })

  await ana.as.mutation(api.friends.blockUser, { userId: rui.id })
  expect((await ana.as.query(api.friends.myFriends, {})).friends).toEqual([])
  expect(await ana.as.query(api.friends.myInvites, {})).toEqual([])
  expect(await rui.as.query(api.friends.searchPeople, { text: 'ana' })).toEqual([])
  await expect(rui.as.mutation(api.friends.requestFriend, { userId: ana.id })).rejects.toThrow()
  await expect(
    rui.as.mutation(api.friends.inviteToRoom, { code: room.roomCode, token: room.token, userId: ana.id }),
  ).rejects.toThrow()
  expect((await ana.as.query(api.friends.myBlocked, {})).map((u: any) => u.name)).toEqual(['Rui'])

  await ana.as.mutation(api.friends.unblockUser, { userId: rui.id })
  expect(await rui.as.query(api.friends.searchPeople, { text: 'ana' })).toHaveLength(1)
})

test('denunciar guarda a denúncia com motivo válido', async () => {
  const t = convexTest(schema, modules)
  const ana = await person(t, 'Ana', 'ana')
  const rui = await person(t, 'Rui', 'rui')
  await expect(ana.as.mutation(api.friends.reportUser, { userId: rui.id, reason: 'x' })).rejects.toThrow()
  await ana.as.mutation(api.friends.reportUser, {
    userId: rui.id,
    reason: 'Comportamento abusivo',
    details: ' insultos ',
  })
  const reports = await t.run((ctx: any) => ctx.db.query('reports').collect())
  expect(reports).toMatchObject([
    { reporterId: ana.id, reportedId: rui.id, reason: 'Comportamento abusivo', details: 'insultos' },
  ])
})
