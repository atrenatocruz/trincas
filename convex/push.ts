import { getAuthUserId } from '@convex-dev/auth/server'
import { ConvexError, v } from 'convex/values'
import { internalMutation, internalQuery, mutation, type MutationCtx } from './_generated/server'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'

/** Guarda o token de notificações deste iPhone na conta com sessão iniciada. */
export const savePushToken = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const userId = await getAuthUserId(ctx)
    if (userId === null) throw new ConvexError('Sessão não iniciada.')
    const existing = await ctx.db
      .query('pushTokens')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (existing) {
      await ctx.db.patch(existing._id, { userId, updatedAt: Date.now() })
    } else {
      await ctx.db.insert('pushTokens', { userId, token, platform: 'ios', updatedAt: Date.now() })
    }
  },
})

/** Agenda a notificação "É a tua vez" (só se o servidor tiver as chaves da Apple). */
export async function notifyTurn(ctx: MutationCtx, playerId: Id<'players'>, roomCode: string) {
  if (!process.env.APNS_KEY) return
  await ctx.scheduler.runAfter(0, internal.pushSend.sendTurn, { playerId, roomCode })
}

/** Para quem vai a notificação: só se ainda for a vez desse jogador. */
export const turnTarget = internalQuery({
  args: { playerId: v.id('players'), roomCode: v.string() },
  handler: async (ctx, { playerId, roomCode }) => {
    const player = await ctx.db.get(playerId)
    if (!player?.userId) return null
    const room = await ctx.db.get(player.roomId)
    if (!room || room.status !== 'in_progress' || room.turnOrder[room.currentTurnIndex] !== playerId)
      return null
    const tokens = await ctx.db
      .query('pushTokens')
      .withIndex('by_user', (q) => q.eq('userId', player.userId!))
      .collect()
    const others = room.turnOrder.length - 1
    return { tokens: tokens.map((t) => t.token), roomCode, round: room.roundIndex + 1, others }
  },
})

/** A Apple diz que o token já não serve (app apagada, etc.). */
export const removePushToken = internalMutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const row = await ctx.db
      .query('pushTokens')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (row) await ctx.db.delete(row._id)
  },
})
