import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { mutation, query, type QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { clearSocial } from './friends'

const USERNAME_RE = /^[a-z0-9_.]{3,20}$/
const MAX_PHOTO_BYTES = 2 * 1024 * 1024

export function normalizeUsername(raw: string) {
  return raw.trim().replace(/^@/, '').toLowerCase()
}

/** Perfil público (sem email). */
export async function publicProfile(ctx: QueryCtx, user: Doc<'users'>) {
  return {
    _id: user._id,
    name: user.name ?? null,
    username: user.username ?? null,
    imageUrl: user.imageId ? await ctx.storage.getUrl(user.imageId) : null,
  }
}

export async function requireUserId(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  if (userId === null) throw new ConvexError('Sessão não iniciada.')
  return userId
}

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    if (userId === null) return null
    const user = await ctx.db.get(userId)
    if (!user) return null
    return { ...(await publicProfile(ctx, user)), email: user.email ?? null, prefs: user.prefs ?? {} }
  },
})

export const updateProfile = mutation({
  args: { name: v.string(), username: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const name = args.name.trim()
    const username = normalizeUsername(args.username)
    if (name.length < 1 || name.length > 40) {
      throw new ConvexError('O nome tem de ter entre 1 e 40 caracteres.')
    }
    if (!USERNAME_RE.test(username)) {
      throw new ConvexError('O username tem 3–20 caracteres: letras, números, "_" ou ".".')
    }
    const taken = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.eq('username', username))
      .first()
    if (taken && taken._id !== userId) {
      throw new ConvexError('Esse username já está ocupado.')
    }
    await ctx.db.patch(userId, { name, username })
  },
})

/** Guarda preferências de visualização (só as que vierem). */
export const setPrefs = mutation({
  args: { fourColorDeck: v.optional(v.boolean()), largeText: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const user = await ctx.db.get(userId)
    await ctx.db.patch(userId, { prefs: { ...user?.prefs, ...args } })
  },
})

export const generatePhotoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUserId(ctx)
    return await ctx.storage.generateUploadUrl()
  },
})

export const setPhoto = mutation({
  args: { storageId: v.id('_storage') },
  handler: async (ctx, { storageId }) => {
    const userId = await requireUserId(ctx)
    const meta = await ctx.db.system.get(storageId)
    if (!meta || !meta.contentType?.startsWith('image/') || meta.size > MAX_PHOTO_BYTES) {
      await ctx.storage.delete(storageId)
      throw new ConvexError('A foto tem de ser uma imagem até 2 MB.')
    }
    const user = await ctx.db.get(userId)
    if (user?.imageId) await ctx.storage.delete(user.imageId)
    await ctx.db.patch(userId, { imageId: storageId })
  },
})

/** Procura contas por prefixo de username, para juntar a um jogo. */
export const searchByUsername = query({
  args: { prefix: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const prefix = normalizeUsername(args.prefix)
    if (prefix.length < 2) return []
    const users = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.gte('username', prefix).lt('username', prefix + '￿'))
      .take(8)
    const others = users.filter((u) => u._id !== userId)
    return await Promise.all(others.map((u) => publicProfile(ctx, u)))
  },
})

/**
 * Apaga a conta e os dados pessoais (exigido pela App Store). Nos jogos que ainda
 * decorrem o lugar fica, sem ligação à conta. Os jogos guardados por esta conta
 * saem do histórico de todos; nos jogos de outros, o nome fica mas sem ligação.
 */
export const deleteAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const user = await ctx.db.get(userId)

    // Histórico: participações próprias e jogos guardados por esta conta.
    const participations = await ctx.db
      .query('gameParticipants')
      .withIndex('by_user_finishedAt', (q) => q.eq('userId', userId))
      .collect()
    for (const part of participations) {
      const game = await ctx.db.get(part.gameId)
      if (game && game.ownerId !== userId) {
        await ctx.db.patch(game._id, {
          players: game.players.map(({ userId: id, ...rest }) =>
            id === userId ? rest : { ...rest, userId: id },
          ),
        })
      }
      await ctx.db.delete(part._id)
    }
    const owned = await ctx.db
      .query('games')
      .withIndex('by_owner_localId', (q) => q.eq('ownerId', userId))
      .collect()
    for (const game of owned) {
      for (const p of game.players) {
        if (!p.userId) continue
        const rows = await ctx.db
          .query('gameParticipants')
          .withIndex('by_user_finishedAt', (q) => q.eq('userId', p.userId!))
          .collect()
        for (const row of rows) if (row.gameId === game._id) await ctx.db.delete(row._id)
      }
      await ctx.db.delete(game._id)
    }

    // Lugares em salas: ficam, mas sem a conta.
    const seats = await ctx.db
      .query('players')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
    for (const seat of seats) await ctx.db.patch(seat._id, { userId: undefined })

    // Amigos e convites.
    await clearSocial(ctx, userId)

    for (const t of await ctx.db
      .query('pushTokens')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect())
      await ctx.db.delete(t._id)

    // Sessão e credenciais (tabelas do Convex Auth).
    for (const session of await ctx.db
      .query('authSessions')
      .withIndex('userId', (q) => q.eq('userId', userId))
      .collect()) {
      for (const rt of await ctx.db
        .query('authRefreshTokens')
        .withIndex('sessionId', (q) => q.eq('sessionId', session._id))
        .collect())
        await ctx.db.delete(rt._id)
      await ctx.db.delete(session._id)
    }
    for (const account of await ctx.db
      .query('authAccounts')
      .withIndex('userIdAndProvider', (q) => q.eq('userId', userId))
      .collect()) {
      for (const code of await ctx.db
        .query('authVerificationCodes')
        .withIndex('accountId', (q) => q.eq('accountId', account._id))
        .collect())
        await ctx.db.delete(code._id)
      await ctx.db.delete(account._id)
    }

    if (user?.imageId) await ctx.storage.delete(user.imageId)
    await ctx.db.delete(userId)
  },
})
