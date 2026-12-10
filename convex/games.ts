import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { mutation, query, type MutationCtx } from './_generated/server'
import type { Id } from './_generated/dataModel'
import { TOTAL_ROUNDS } from './lib/rounds'
import { publicProfile } from './users'

const HISTORY_LIMIT = 50

/**
 * Guarda um jogo local terminado. Idempotente por (dono, localId), para a fila
 * offline poder reenviar sem duplicar.
 */
export const saveFinished = mutation({
  args: {
    localId: v.string(),
    createdAt: v.number(),
    finishedAt: v.number(),
    players: v.array(
      v.object({
        name: v.string(),
        userId: v.optional(v.id('users')),
        scores: v.array(v.number()),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const ownerId = await getAuthUserId(ctx)
    if (ownerId === null) throw new ConvexError('Sessão não iniciada.')
    return await recordGame(ctx, { ownerId, ...args })
  },
})

type GameInput = {
  ownerId: Id<'users'>
  localId: string
  createdAt: number
  finishedAt: number
  players: { name: string; userId?: Id<'users'>; scores: number[] }[]
}

/** Grava um jogo terminado e as linhas de stats de cada jogador com conta. Idempotente por (dono, localId). */
export async function recordGame(ctx: MutationCtx, args: GameInput) {
  const { ownerId } = args
  const existing = await ctx.db
    .query('games')
    .withIndex('by_owner_localId', (q) => q.eq('ownerId', ownerId).eq('localId', args.localId))
    .first()
  if (existing) return existing._id

  if (args.players.length < 2) throw new ConvexError('São precisos pelo menos 2 jogadores.')
  const linked = new Set<Id<'users'>>()
  for (const p of args.players) {
    if (p.scores.length !== TOTAL_ROUNDS) throw new ConvexError('Pontuações incompletas.')
    if (p.userId) {
      if (linked.has(p.userId)) throw new ConvexError('Jogador repetido.')
      if (!(await ctx.db.get(p.userId))) throw new ConvexError('Conta de jogador inexistente.')
      linked.add(p.userId)
    }
  }

  const players = args.players.map((p) => ({
    name: p.name.trim(),
    userId: p.userId,
    scores: p.scores,
    total: p.scores.reduce((sum, s) => sum + s, 0),
  }))
  const gameId = await ctx.db.insert('games', {
    ownerId,
    localId: args.localId,
    createdAt: args.createdAt,
    finishedAt: args.finishedAt,
    players,
  })

  for (const p of players) {
    if (!p.userId) continue
    const place = 1 + players.filter((o) => o.total < p.total).length
    await ctx.db.insert('gameParticipants', {
      gameId,
      userId: p.userId,
      total: p.total,
      place,
      finishedAt: args.finishedAt,
    })
  }
  return gameId
}

/** Stats e histórico de um utilizador (o próprio, por omissão). */
export const profileStats = query({
  args: { userId: v.optional(v.id('users')) },
  handler: async (ctx, args) => {
    const viewerId = await getAuthUserId(ctx)
    if (viewerId === null) return null
    const userId = args.userId ?? viewerId

    const rows = await ctx.db
      .query('gameParticipants')
      .withIndex('by_user_finishedAt', (q) => q.eq('userId', userId))
      .order('desc')
      .collect()

    const played = rows.length
    const won = rows.filter((r) => r.place === 1).length
    const totals = rows.map((r) => r.total)

    const history = await Promise.all(
      rows.slice(0, HISTORY_LIMIT).map(async (r) => {
        const game = await ctx.db.get(r.gameId)
        const players = await Promise.all(
          (game?.players ?? []).map(async (p) => {
            const user = p.userId ? await ctx.db.get(p.userId) : null
            return {
              name: user?.name ?? p.name,
              total: p.total,
              profile: user ? await publicProfile(ctx, user) : null,
              isMe: p.userId === userId,
            }
          }),
        )
        players.sort((a, b) => a.total - b.total)
        return { gameId: r.gameId, finishedAt: r.finishedAt, place: r.place, total: r.total, players }
      }),
    )

    return {
      played,
      won,
      winRate: played ? won / played : 0,
      averageTotal: played ? totals.reduce((a, b) => a + b, 0) / played : null,
      bestTotal: played ? Math.min(...totals) : null,
      history,
    }
  },
})
