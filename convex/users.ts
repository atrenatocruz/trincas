import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { mutation, query, type QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'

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

async function requireUserId(ctx: QueryCtx) {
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
    return { ...(await publicProfile(ctx, user)), email: user.email ?? null }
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
