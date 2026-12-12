'use node'
// Envia notificações iOS diretamente pela Apple (APNs, HTTP/2, chave .p8).
// Variáveis no Convex: APNS_KEY (conteúdo do .p8), APNS_KEY_ID, APNS_TEAM_ID,
// APNS_TOPIC (bundle id, por omissão com.atrenatocruz.trincas), APNS_HOST (por omissão produção).
import http2 from 'node:http2'
import { SignJWT, importPKCS8 } from 'jose'
import { v } from 'convex/values'
import { internalAction, type ActionCtx } from './_generated/server'
import { internal } from './_generated/api'
import { turnMessage } from './lib/turnMessage'

// Se a pessoa não jogar nada em 3 minutos, recebe um (só um) lembrete.
const REMINDER_MS = 3 * 60 * 1000

async function apnsJwt() {
  const key = await importPKCS8(process.env.APNS_KEY!.replace(/\\n/g, '\n'), 'ES256')
  return await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: process.env.APNS_KEY_ID! })
    .setIssuer(process.env.APNS_TEAM_ID!)
    .setIssuedAt()
    .sign(key)
}

function send(
  client: http2.ClientHttp2Session,
  jwt: string,
  token: string,
  payload: object,
  roomCode: string,
) {
  return new Promise<{ status: number; reason?: string }>((resolve) => {
    const req = client.request({
      ':method': 'POST',
      ':path': `/3/device/${token}`,
      authorization: `bearer ${jwt}`,
      'apns-topic': process.env.APNS_TOPIC ?? 'com.atrenatocruz.trincas',
      'apns-push-type': 'alert',
      'apns-priority': '10',
      // Uma notificação nova com o mesmo id substitui a anterior, em vez de acumular.
      'apns-collapse-id': collapseId,
    })
    let body = ''
    req.setEncoding('utf8')
    req.on('response', (headers) => {
      const status = Number(headers[':status'])
      req.on('data', (chunk) => (body += chunk))
      req.on('end', () => {
        let reason: string | undefined
        try {
          reason = body ? JSON.parse(body).reason : undefined
        } catch {
          reason = body
        }
        resolve({ status, reason })
      })
    })
    req.on('error', (err) => resolve({ status: 0, reason: String(err) }))
    req.end(JSON.stringify(payload))
  })
}

/** Envia para todos os tokens; apaga os que a Apple diz que já não servem. */
async function deliver(ctx: ActionCtx, tokens: string[], payload: object, collapseId: string) {
  const jwt = await apnsJwt()
  const client = http2.connect(`https://${process.env.APNS_HOST ?? 'api.push.apple.com'}`)
  try {
    for (const token of tokens) {
      const { status, reason } = await send(client, jwt, token, payload, collapseId)
      if (status === 410 || reason === 'BadDeviceToken' || reason === 'Unregistered') {
        await ctx.runMutation(internal.push.removePushToken, { token })
      } else if (status !== 200) {
        console.warn('APNs falhou', status, reason)
      }
    }
  } finally {
    client.close()
  }
}

export const sendTurn = internalAction({
  args: {
    playerId: v.id('players'),
    roomCode: v.string(),
    reminderFor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!process.env.APNS_KEY || !process.env.APNS_KEY_ID || !process.env.APNS_TEAM_ID) return
    const target = await ctx.runQuery(internal.push.turnTarget, args)
    if (!target || target.tokens.length === 0) return

    const payload = {
      aps: {
        alert: turnMessage(target.message),
        sound: 'default',
        'thread-id': target.roomCode,
      },
      roomCode: target.roomCode,
    }
    await deliver(ctx, target.tokens, payload, `turn-${target.roomCode}`)
    if (args.reminderFor === undefined) {
      await ctx.scheduler.runAfter(REMINDER_MS, internal.pushSend.sendTurn, {
        playerId: args.playerId,
        roomCode: args.roomCode,
        reminderFor: target.stamp,
      })
    }
  },
})

/** "X convidou-te para jogar" — abre a sala ao tocar. */
export const sendInvite = internalAction({
  args: { inviteId: v.id('roomInvites') },
  handler: async (ctx, { inviteId }) => {
    if (!process.env.APNS_KEY || !process.env.APNS_KEY_ID || !process.env.APNS_TEAM_ID) return
    const target = await ctx.runQuery(internal.friends.inviteTarget, { inviteId })
    if (!target || target.tokens.length === 0) return
    const payload = {
      aps: {
        alert: { title: 'Convite para jogar 🃏', body: `${target.fromName} convidou-te para um jogo de Trincas.` },
        sound: 'default',
        'thread-id': target.roomCode,
      },
      roomCode: target.roomCode,
    }
    await deliver(ctx, target.tokens, payload, `invite-${target.roomCode}`)
  },
})
