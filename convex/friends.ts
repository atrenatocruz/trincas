import { ConvexError, v } from 'convex/values'
import { internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import { normalizeUsername, publicProfile, requireUserId } from './users'

type Relation = 'friend' | 'outgoing' | 'incoming' | 'none'

/** A amizade entre duas contas, nos dois sentidos (há no máximo uma). */
async function pairRow(ctx: QueryCtx, a: Id<'users'>, b: Id<'users'>) {
  return (
    (await ctx.db
      .query('friendships')
      .withIndex('by_pair', (q) => q.eq('fromId', a).eq('toId', b))
      .unique()) ??
    (await ctx.db
      .query('friendships')
      .withIndex('by_pair', (q) => q.eq('fromId', b).eq('toId', a))
      .unique())
  )
}

/** Verdadeiro se uma das contas bloqueou a outra. */
export async function isBlocked(ctx: QueryCtx, a: Id<'users'>, b: Id<'users'>) {
  const ab = await ctx.db
    .query('blocks')
    .withIndex('by_blocker', (q) => q.eq('blockerId', a).eq('blockedId', b))
    .unique()
  if (ab) return true
  const ba = await ctx.db
    .query('blocks')
    .withIndex('by_blocker', (q) => q.eq('blockerId', b).eq('blockedId', a))
    .unique()
  return ba !== null
}

function relationOf(row: Doc<'friendships'> | null, me: Id<'users'>): Relation {
  if (!row) return 'none'
  if (row.status === 'accepted') return 'friend'
  return row.fromId === me ? 'outgoing' : 'incoming'
}

/** Procura pessoas por @username (início) ou pelo nome. */
export const searchPeople = query({
  args: { text: v.string() },
  handler: async (ctx, { text }) => {
    const me = await requireUserId(ctx)
    const clean = text.trim()
    if (clean.length < 2) return []
    const prefix = normalizeUsername(clean)
    const byUsername = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.gte('username', prefix).lt('username', prefix + '￿'))
      .take(8)
    const byName = await ctx.db
      .query('users')
      .withSearchIndex('search_name', (q) => q.search('name', clean))
      .take(8)
    const seen = new Set<string>()
    const people = []
    for (const user of [...byUsername, ...byName]) {
      if (user._id === me || !user.username || seen.has(user._id)) continue
      seen.add(user._id)
      if (await isBlocked(ctx, me, user._id)) continue
      people.push({
        ...(await publicProfile(ctx, user)),
        relation: relationOf(await pairRow(ctx, me, user._id), me),
      })
    }
    return people.slice(0, 10)
  },
})

/** Os meus amigos e os pedidos que recebi. */
export const myFriends = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUserId(ctx)
    const rows = [
      ...(await ctx.db
        .query('friendships')
        .withIndex('by_from', (q) => q.eq('fromId', me).eq('status', 'accepted'))
        .collect()),
      ...(await ctx.db
        .query('friendships')
        .withIndex('by_to', (q) => q.eq('toId', me).eq('status', 'accepted'))
        .collect()),
    ]
    const friends = []
    for (const row of rows) {
      const user = await ctx.db.get(row.fromId === me ? row.toId : row.fromId)
      if (user) friends.push(await publicProfile(ctx, user))
    }
    friends.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'pt'))

    const incoming = []
    for (const row of await ctx.db
      .query('friendships')
      .withIndex('by_to', (q) => q.eq('toId', me).eq('status', 'pending'))
      .collect()) {
      const user = await ctx.db.get(row.fromId)
      if (user) incoming.push(await publicProfile(ctx, user))
    }
    return { friends, incoming }
  },
})

/** Pede amizade. Se o outro já me tinha pedido, ficamos logo amigos. */
export const requestFriend = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const me = await requireUserId(ctx)
    if (userId === me) throw new ConvexError('Não te podes adicionar a ti próprio.')
    if (!(await ctx.db.get(userId))) throw new ConvexError('Conta não encontrada.')
    if (await isBlocked(ctx, me, userId)) throw new ConvexError('Não é possível adicionar esta conta.')
    const row = await pairRow(ctx, me, userId)
    if (!row) await ctx.db.insert('friendships', { fromId: me, toId: userId, status: 'pending' })
    else if (row.status === 'pending' && row.toId === me) await ctx.db.patch(row._id, { status: 'accepted' })
  },
})

/** Aceitar ou recusar um pedido que recebi. */
export const respondFriend = mutation({
  args: { userId: v.id('users'), accept: v.boolean() },
  handler: async (ctx, { userId, accept }) => {
    const me = await requireUserId(ctx)
    const row = await ctx.db
      .query('friendships')
      .withIndex('by_pair', (q) => q.eq('fromId', userId).eq('toId', me))
      .unique()
    if (!row || row.status !== 'pending') return
    if (accept) await ctx.db.patch(row._id, { status: 'accepted' })
    else await ctx.db.delete(row._id)
  },
})

/** Deixar de ser amigo (ou cancelar um pedido que fiz). */
export const removeFriend = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const me = await requireUserId(ctx)
    const row = await pairRow(ctx, me, userId)
    if (row) await ctx.db.delete(row._id)
  },
})

/** Bloquear: deixam de ser amigos, saem os pedidos e convites entre os dois, e não se encontram mais. */
export const blockUser = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const me = await requireUserId(ctx)
    if (userId === me) throw new ConvexError('Não te podes bloquear a ti próprio.')
    const existing = await ctx.db
      .query('blocks')
      .withIndex('by_blocker', (q) => q.eq('blockerId', me).eq('blockedId', userId))
      .unique()
    if (!existing) await ctx.db.insert('blocks', { blockerId: me, blockedId: userId })
    const row = await pairRow(ctx, me, userId)
    if (row) await ctx.db.delete(row._id)
    for (const [from, to] of [
      [me, userId],
      [userId, me],
    ]) {
      const invites = await ctx.db
        .query('roomInvites')
        .withIndex('by_from', (q) => q.eq('fromUserId', from))
        .collect()
      for (const invite of invites) if (invite.toUserId === to) await ctx.db.delete(invite._id)
    }
  },
})

export const unblockUser = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const me = await requireUserId(ctx)
    const row = await ctx.db
      .query('blocks')
      .withIndex('by_blocker', (q) => q.eq('blockerId', me).eq('blockedId', userId))
      .unique()
    if (row) await ctx.db.delete(row._id)
  },
})

/** Contas que bloqueei (para as poder desbloquear). */
export const myBlocked = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUserId(ctx)
    const rows = await ctx.db
      .query('blocks')
      .withIndex('by_blocker', (q) => q.eq('blockerId', me))
      .collect()
    const people = []
    for (const row of rows) {
      const user = await ctx.db.get(row.blockedId)
      if (user) people.push(await publicProfile(ctx, user))
    }
    return people
  },
})

export const REPORT_REASONS = [
  'Nome ou foto ofensivos',
  'Comportamento abusivo',
  'Spam ou conta falsa',
  'Outro',
]

/** Denunciar uma conta. Fica guardada para revermos (no painel do Convex, tabela `reports`). */
export const reportUser = mutation({
  args: { userId: v.id('users'), reason: v.string(), details: v.optional(v.string()) },
  handler: async (ctx, { userId, reason, details }) => {
    const me = await requireUserId(ctx)
    if (userId === me) throw new ConvexError('Não te podes denunciar a ti próprio.')
    if (!REPORT_REASONS.includes(reason)) throw new ConvexError('Escolhe um motivo.')
    if (!(await ctx.db.get(userId))) throw new ConvexError('Conta não encontrada.')
    await ctx.db.insert('reports', {
      reporterId: me,
      reportedId: userId,
      reason,
      details: details?.trim().slice(0, 500) || undefined,
    })
  },
})

async function lobbyByCode(ctx: QueryCtx, code: string) {
  return await ctx.db
    .query('rooms')
    .withIndex('by_code', (q) => q.eq('code', code.trim().toUpperCase()))
    .unique()
}

/** Convida uma conta para a sala em espera (quem convida tem de estar sentado nela). */
export const inviteToRoom = mutation({
  args: { code: v.string(), token: v.string(), userId: v.id('users') },
  handler: async (ctx, { code, token, userId }) => {
    const me = await requireUserId(ctx)
    const room = await lobbyByCode(ctx, code)
    if (!room) throw new ConvexError('Sala não encontrada.')
    if (room.status !== 'lobby') throw new ConvexError('O jogo já começou.')
    const seat = await ctx.db
      .query('players')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (!seat || seat.roomId !== room._id) throw new ConvexError('Não estás nesta sala.')
    if (!(await ctx.db.get(userId))) throw new ConvexError('Conta não encontrada.')
    if (await isBlocked(ctx, me, userId)) throw new ConvexError('Não é possível convidar esta conta.')
    const seated = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    if (seated.some((p) => p.userId === userId)) return
    const existing = await ctx.db
      .query('roomInvites')
      .withIndex('by_room_to', (q) => q.eq('roomId', room._id).eq('toUserId', userId))
      .unique()
    if (existing) return
    const inviteId = await ctx.db.insert('roomInvites', {
      roomId: room._id,
      fromUserId: me,
      toUserId: userId,
    })
    if (process.env.APNS_KEY) await ctx.scheduler.runAfter(0, internal.pushSend.sendInvite, { inviteId })
  },
})

/** Quem já está sentado e quem já foi convidado nesta sala (contas), para os botões de convite. */
export const roomInviteState = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const room = await lobbyByCode(ctx, code)
    if (!room) return { invited: [], seated: [] }
    const invites = await ctx.db
      .query('roomInvites')
      .withIndex('by_room_to', (q) => q.eq('roomId', room._id))
      .collect()
    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    return {
      invited: invites.map((r) => r.toUserId),
      seated: players.flatMap((p) => (p.userId ? [p.userId] : [])),
    }
  },
})

/** Convites que recebi para salas ainda em espera. */
export const myInvites = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUserId(ctx)
    const invites = []
    for (const invite of await ctx.db
      .query('roomInvites')
      .withIndex('by_to', (q) => q.eq('toUserId', me))
      .order('desc')
      .take(20)) {
      const room = await ctx.db.get(invite.roomId)
      if (!room || room.status !== 'lobby') continue
      const players = await ctx.db
        .query('players')
        .withIndex('by_room', (q) => q.eq('roomId', room._id))
        .collect()
      if (players.some((p) => p.userId === me)) continue
      if (await isBlocked(ctx, me, invite.fromUserId)) continue
      const from = await ctx.db.get(invite.fromUserId)
      const host = players.find((p) => p._id === room.hostPlayerId)
      invites.push({
        id: invite._id,
        code: room.code,
        fromName: from?.name ?? '…',
        fromImageUrl: from?.imageId ? await ctx.storage.getUrl(from.imageId) : null,
        hostName: host?.name ?? '…',
        playerCount: players.length,
      })
    }
    return invites
  },
})

/** Recusar um convite. */
export const dismissInvite = mutation({
  args: { inviteId: v.id('roomInvites') },
  handler: async (ctx, { inviteId }) => {
    const me = await requireUserId(ctx)
    const invite = await ctx.db.get(inviteId)
    if (invite && invite.toUserId === me) await ctx.db.delete(inviteId)
  },
})

/** Apaga os convites de uma sala (ou só os de uma conta nessa sala). */
export async function clearRoomInvites(ctx: MutationCtx, roomId: Id<'rooms'>, userId?: Id<'users'>) {
  const rows = await ctx.db
    .query('roomInvites')
    .withIndex('by_room_to', (q) =>
      userId ? q.eq('roomId', roomId).eq('toUserId', userId) : q.eq('roomId', roomId),
    )
    .collect()
  for (const row of rows) await ctx.db.delete(row._id)
}

/** Apaga amizades e convites de uma conta (ao apagar a conta). */
export async function clearSocial(ctx: MutationCtx, userId: Id<'users'>) {
  const rows = [
    ...(await ctx.db
      .query('friendships')
      .withIndex('by_from', (q) => q.eq('fromId', userId))
      .collect()),
    ...(await ctx.db
      .query('friendships')
      .withIndex('by_to', (q) => q.eq('toId', userId))
      .collect()),
  ]
  for (const row of rows) await ctx.db.delete(row._id)
  const invites = [
    ...(await ctx.db
      .query('roomInvites')
      .withIndex('by_from', (q) => q.eq('fromUserId', userId))
      .collect()),
    ...(await ctx.db
      .query('roomInvites')
      .withIndex('by_to', (q) => q.eq('toUserId', userId))
      .collect()),
  ]
  for (const row of invites) await ctx.db.delete(row._id)
  const blocks = [
    ...(await ctx.db
      .query('blocks')
      .withIndex('by_blocker', (q) => q.eq('blockerId', userId))
      .collect()),
    ...(await ctx.db
      .query('blocks')
      .withIndex('by_blocked', (q) => q.eq('blockedId', userId))
      .collect()),
  ]
  for (const row of blocks) await ctx.db.delete(row._id)
  const reports = await ctx.db
    .query('reports')
    .withIndex('by_reported', (q) => q.eq('reportedId', userId))
    .collect()
  for (const row of reports) await ctx.db.delete(row._id)
}

/** Para a notificação de convite: tokens de quem foi convidado e o texto. */
export const inviteTarget = internalQuery({
  args: { inviteId: v.id('roomInvites') },
  handler: async (ctx, { inviteId }) => {
    const invite = await ctx.db.get(inviteId)
    if (!invite) return null
    const room = await ctx.db.get(invite.roomId)
    if (!room || room.status !== 'lobby') return null
    const from = await ctx.db.get(invite.fromUserId)
    const tokens = await ctx.db
      .query('pushTokens')
      .withIndex('by_user', (q) => q.eq('userId', invite.toUserId))
      .collect()
    return { tokens: tokens.map((t) => t.token), roomCode: room.code, fromName: from?.name ?? 'Alguém' }
  },
})
