// convex/game.test.ts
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

async function createRoomWithPlayers(t: any, names: string[]) {
  const host = await (await as(t, names[0])).mutation(api.rooms.createRoom, {})
  const rest = []
  for (const name of names.slice(1)) {
    rest.push(await (await as(t, name)).mutation(api.rooms.joinRoom, { code: host.roomCode }))
  }
  return { roomCode: host.roomCode, host, rest }
}

test('startGame deals 2 decks and 7 cards each, even for 2 players', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('in_progress')
  expect(state.players.every((p) => p.handCount === 7)).toBe(true)
  expect(state.stockCount).toBe(108 - 14 - 1)

  const myHand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  expect(myHand).toHaveLength(7)
})

test('startGame deals 2 decks for 4 players', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['A', 'B', 'C', 'D'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.stockCount).toBe(108 - 28 - 1)
})

test('startGame rejects a non-host caller', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await expect(t.mutation(api.game.startGame, { code: roomCode, token: rest[0].token })).rejects.toThrow()
})

test('getMyHand never reveals another player hand', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const hostHand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  const guestHand = await t.query(api.game.getMyHand, { code: roomCode, token: rest[0].token })
  const hostIds = new Set(hostHand.map((c) => c.id))
  expect(guestHand.some((c) => hostIds.has(c.id))).toBe(false)
})

test('drawFromStock adds a card to hand, blocks a second draw same turn, and out-of-turn callers', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  await expect(t.mutation(api.game.drawFromStock, { code: roomCode, token: rest[0].token })).rejects.toThrow() // not their turn

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  const hand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  expect(hand).toHaveLength(8)

  await expect(t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })).rejects.toThrow() // already drawn this turn
})

test('discardCard requires a prior draw, then advances the turn', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const beforeDraw = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  await expect(
    t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: beforeDraw[0].id }),
  ).rejects.toThrow() // must draw first

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  const afterDraw = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: afterDraw[0].id })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.currentTurnIndex).toBe(1)
  expect(state.hasDrawnThisTurn).toBe(false)
  expect(state.discardTop.id).toBe(afterDraw[0].id)
})

type Card = { id: string; rank: string; suit: string | null }
const SUITS: Record<string, string> = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' }
/** card('7H') → 7 de copas; card('JK') → Joker. O sufixo distingue duplicados. */
function card(code: string, dup = 0): Card {
  if (code === 'JK') return { id: `t-jk-${dup}`, rank: 'JOKER', suit: null }
  return { id: `t-${code}-${dup}`, rank: code.slice(0, -1), suit: SUITS[code.slice(-1)] }
}

/** Prepara a mão de um jogador e dá-lhe a vez (sem ter tirado carta). */
async function rig(
  t: any,
  roomCode: string,
  playerId: string,
  hand: Card[],
  room: Record<string, unknown> = {},
) {
  await t.run(async (ctx: any) => {
    const r = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q: any) => q.eq('code', roomCode))
      .unique()
    await ctx.db.patch(r._id, {
      currentTurnIndex: r.turnOrder.indexOf(playerId),
      hasDrawnThisTurn: false,
      openedThisTurn: false,
      ...room,
    })
    await ctx.db.patch(playerId, { hand })
  })
}

/** Fecha a ronda legitimamente: mão vazia, tira uma carta e descarta-a. */
async function endRoundViaHost(t: any, roomCode: string, host: any) {
  await rig(t, roomCode, host.playerId, [])
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  const [only] = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: only.id })
}

test('opening round 1 with two trios, then laying off on a later turn and closing scores the round', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  const bruno = rest[0]
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const trios = [card('7S'), card('7H'), card('7D'), card('KS'), card('KH'), card('KC')]
  await rig(t, roomCode, host.playerId, [...trios, card('2C')], { deck: [card('9C')] })
  const ids = (cards: Card[]) => cards.map((c) => c.id)

  // Não pode abrir antes de tirar carta.
  await expect(
    t.mutation(api.game.openMelds, { code: roomCode, token: host.token, groups: [ids(trios.slice(0, 3))] }),
  ).rejects.toThrow('Primeiro tira')
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })

  // Ronda 1 exige 2 trios.
  await expect(
    t.mutation(api.game.openMelds, { code: roomCode, token: host.token, groups: [ids(trios.slice(0, 3))] }),
  ).rejects.toThrow('2 trios')

  await t.mutation(api.game.openMelds, {
    code: roomCode,
    token: host.token,
    groups: [ids(trios.slice(0, 3)), ids(trios.slice(3))],
  })
  let state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.melds.map((m: any) => m.kind)).toEqual(['trio', 'trio'])
  expect(state.players[0]).toMatchObject({ hasOpened: true, handCount: 2 })

  // Ana descarta; Bruno joga com uma sequência já na mesa (montada à mão para o teste).
  await t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: card('2C').id })
  const seq = {
    id: 'seq1',
    ownerId: host.playerId,
    kind: 'seq',
    cards: [card('3H'), card('4H'), card('5H'), card('6H')],
  }
  await rig(t, roomCode, bruno.playerId, [card('7H'), card('QD'), card('JK')], {
    melds: [...state.melds, seq],
    deck: [card('AS')],
  })
  await t.run(async (ctx: any) => ctx.db.patch(bruno.playerId, { hasOpened: true }))
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: bruno.token })

  // 7♥ encaixa na mesa: não a pode descartar, mas pode encaixá-la.
  await expect(
    t.mutation(api.game.discardCard, { code: roomCode, token: bruno.token, cardId: card('7H').id }),
  ).rejects.toThrow('encaixa')
  await t.mutation(api.game.layOff, {
    code: roomCode,
    token: bruno.token,
    cardId: card('7H').id,
    meldId: 'seq1',
  })
  state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.melds.find((m: any) => m.id === 'seq1').cards.map((c: Card) => c.rank)).toEqual([
    '3',
    '4',
    '5',
    '6',
    '7',
  ])

  // Trios não crescem.
  await expect(
    t.mutation(api.game.layOff, {
      code: roomCode,
      token: bruno.token,
      cardId: card('QD').id,
      meldId: state.melds[0].id,
    }),
  ).rejects.toThrow('não encaixa')

  // O Joker só vai para combinações próprias: a sequência é da Ana.
  await expect(
    t.mutation(api.game.layOff, {
      code: roomCode,
      token: bruno.token,
      cardId: card('JK').id,
      meldId: 'seq1',
    }),
  ).rejects.toThrow('tuas combinações')
  await t.run(async (ctx: any) => {
    const room = await ctx.db.query('rooms').first()
    await ctx.db.patch(room._id, {
      melds: room.melds.map((m: any) => (m.id === 'seq1' ? { ...m, ownerId: bruno.playerId } : m)),
    })
  })
  await expect(
    t.mutation(api.game.layOff, {
      code: roomCode,
      token: bruno.token,
      cardId: card('JK').id,
      meldId: 'seq1',
    }),
  ).rejects.toThrow('Escolhe a ponta')
  await t.mutation(api.game.layOff, {
    code: roomCode,
    token: bruno.token,
    cardId: card('JK').id,
    meldId: 'seq1',
    end: 'high',
  })
  state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.melds.find((m: any) => m.id === 'seq1').cards.at(-1).rank).toBe('JOKER')

  // Não pode encaixar a última carta: tem de ficar uma para descartar.
  await t.mutation(api.game.discardCard, { code: roomCode, token: bruno.token, cardId: card('QD').id })
  const hand = await t.query(api.game.getMyHand, { code: roomCode, token: bruno.token })
  expect(hand.map((c: Card) => c.rank)).toEqual(['A'])
})

test('closing the round scores everyone else by the cards left in hand', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await t.run(async (ctx: any) =>
    ctx.db.patch(rest[0].playerId, { hand: [card('KS'), card('5D'), card('JK')] }),
  )

  await endRoundViaHost(t, roomCode, host)

  const result = await t.query(api.game.getRoundResult, { code: roomCode })
  expect(result.winnerId).toBe(host.playerId)
  expect(result.players.map((p: any) => [p.name, p.roundPoints])).toEqual([
    ['Ana', 0],
    ['Bruno', 75],
  ])
  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('round_ended')
})

test('opening allows at most one joker and needs a card left to discard', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  const hand = [card('7S'), card('JK', 1), card('7D'), card('KS'), card('JK', 2), card('KC')]
  await rig(t, roomCode, host.playerId, hand, { deck: [card('2C')] })
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await expect(
    t.mutation(api.game.openMelds, {
      code: roomCode,
      token: host.token,
      groups: [hand.slice(0, 3).map((c) => c.id), hand.slice(3).map((c) => c.id)],
    }),
  ).rejects.toThrow('1 Joker')
})

test('after opening, a player may only draw from the stock', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await rig(t, roomCode, host.playerId, [card('2C')], { discardTop: card('9H') })
  await t.run(async (ctx: any) => ctx.db.patch(host.playerId, { hasOpened: true }))
  await expect(t.mutation(api.game.drawFromDiscard, { code: roomCode, token: host.token })).rejects.toThrow(
    'só podes tirar do baralho',
  )
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
})

test('drawing from the discard pile reveals the card underneath', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await rig(t, roomCode, host.playerId, [card('2C')], { discardTop: card('9H'), discardPile: [card('4S')] })
  await t.mutation(api.game.drawFromDiscard, { code: roomCode, token: host.token })
  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.discardTop.id).toBe(card('4S').id)
})

test('startNextRound deals round 2 with 8 cards each, rejects non-host', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await endRoundViaHost(t, roomCode, host)

  await expect(
    t.mutation(api.game.startNextRound, { code: roomCode, token: rest[0].token }),
  ).rejects.toThrow()

  await t.mutation(api.game.startNextRound, { code: roomCode, token: host.token })
  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('in_progress')
  expect(state.roundIndex).toBe(1)
  expect(state.players.every((p) => p.handCount === 8)).toBe(true)
})

test('startNextRound is a no-op if called again before the round ends', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await endRoundViaHost(t, roomCode, host)
  await t.mutation(api.game.startNextRound, { code: roomCode, token: host.token })

  const before = await t.query(api.rooms.getRoomState, { code: roomCode })
  await t.mutation(api.game.startNextRound, { code: roomCode, token: host.token }) // status is in_progress now
  const after = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(after.roundIndex).toBe(before.roundIndex)
})

test('startNextRound after the final round marks the game finished instead of dealing', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  for (let round = 0; round < 7; round++) {
    await endRoundViaHost(t, roomCode, host)
    await t.mutation(api.game.startNextRound, { code: roomCode, token: host.token })
  }

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('game_finished')
})

test('signed-in players join with their profile name, recover their seat, and the finished game counts in their stats', async () => {
  const t = convexTest(schema, modules)
  const [ana, bruno] = await t.run(async (ctx: any) => [
    await ctx.db.insert('users', { name: 'Ana Perfil', username: 'ana' }),
    await ctx.db.insert('users', { name: 'Bruno Perfil', username: 'bruno' }),
  ])
  const asAna = t.withIdentity({ subject: `${ana}|s` })
  const asBruno = t.withIdentity({ subject: `${bruno}|s` })

  const host = await asAna.mutation(api.rooms.createRoom, {})
  const guest = await asBruno.mutation(api.rooms.joinRoom, { code: host.roomCode.toLowerCase() })
  await (await as(t, 'Carla')).mutation(api.rooms.joinRoom, { code: host.roomCode })
  let state = await t.query(api.rooms.getRoomState, { code: host.roomCode })
  expect(state.players.map((p: any) => p.name)).toEqual(['Ana Perfil', 'Bruno Perfil', 'Carla'])

  await t.mutation(api.game.startGame, { code: host.roomCode, token: host.token })
  // Bruno perdeu o link: volta a entrar com o código e recupera o mesmo lugar.
  const again = await asBruno.mutation(api.rooms.joinRoom, { code: host.roomCode })
  expect(again).toEqual(guest)

  for (let round = 0; round < 7; round++) {
    await endRoundViaHost(t, host.roomCode, host)
    await t.mutation(api.game.startNextRound, { code: host.roomCode, token: host.token })
  }
  state = await t.query(api.rooms.getRoomState, { code: host.roomCode })
  expect(state.status).toBe('game_finished')

  const anaStats = await asAna.query(api.games.profileStats, {})
  expect(anaStats).toMatchObject({ played: 1, won: 1, bestTotal: 0 })
  expect(anaStats!.history[0].players.map((p: any) => p.name)).toContain('Carla')
  const brunoStats = await asBruno.query(api.games.profileStats, {})
  expect(brunoStats).toMatchObject({ played: 1 })
})

test('discard priority: after the next player declines, the closest claimant clockwise gets the card', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno', 'Carla', 'Duarte'])
  const [bruno, carla, duarte] = rest
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  // Ana descarta o 9♥; é a vez do Bruno.
  await rig(t, roomCode, host.playerId, [card('9H'), card('2C')], {
    deck: [card('KS'), card('KH'), card('KD')],
  })
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: card('9H').id })

  // Antes de o Bruno decidir, ninguém pode pedir.
  await expect(
    t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: carla.token }),
  ).rejects.toThrow()

  // Bruno recusa (tira do baralho): Duarte, Carla e a própria Ana (que descartou) pedem; Bruno não pode.
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: bruno.token })
  await t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: duarte.token })
  await t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: carla.token })
  await t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: host.token })
  await expect(
    t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: bruno.token }),
  ).rejects.toThrow('Na tua vez')

  const carlaBefore = (await t.query(api.game.getMyHand, { code: roomCode, token: carla.token })).length
  const duarteBefore = (await t.query(api.game.getMyHand, { code: roomCode, token: duarte.token })).length
  const [brunoCard] = await t.query(api.game.getMyHand, { code: roomCode, token: bruno.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: bruno.token, cardId: brunoCard.id })

  // Carla está mais perto do Bruno do que o Duarte: fica com o 9♥, sem castigo.
  const carlaHand = await t.query(api.game.getMyHand, { code: roomCode, token: carla.token })
  expect(carlaHand).toHaveLength(carlaBefore + 1)
  expect(carlaHand.some((c: Card) => c.id === card('9H').id)).toBe(true)
  expect(await t.query(api.game.getMyHand, { code: roomCode, token: duarte.token })).toHaveLength(
    duarteBefore,
  )

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.lastClaim).toMatchObject({ playerId: carla.playerId })
  expect(state.discardTop.id).toBe(brunoCard.id)

  // A Carla é a próxima a jogar: o 9♥ conta como a carta que tirou. Não tira outra, só descarta;
  // a carta do Bruno fica recusada por ela, por isso os outros já a podem pedir.
  expect(state.hasDrawnThisTurn).toBe(true)
  expect(state.claimOpen).toBe(true)
  await expect(t.mutation(api.game.drawFromStock, { code: roomCode, token: carla.token })).rejects.toThrow(
    'Já tiraste',
  )
  await expect(t.mutation(api.game.drawFromDiscard, { code: roomCode, token: carla.token })).rejects.toThrow(
    'Já tiraste',
  )
  await t.mutation(api.game.discardCard, { code: roomCode, token: carla.token, cardId: card('9H').id })
})

test('discard priority: a claimant who is not next keeps playing normally on their turn', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno', 'Carla', 'Duarte'])
  const [bruno, carla, duarte] = rest
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  await rig(t, roomCode, host.playerId, [card('9H'), card('2C')], {
    deck: [card('KS'), card('KH'), card('KD')],
  })
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: card('9H').id })

  // Bruno recusa; só o Duarte pede (não é o próximo, a Carla é).
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: bruno.token })
  await t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: duarte.token })
  const [brunoCard] = await t.query(api.game.getMyHand, { code: roomCode, token: bruno.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: bruno.token, cardId: brunoCard.id })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.lastClaim).toMatchObject({ playerId: duarte.playerId })
  expect(state.hasDrawnThisTurn).toBe(false)
  expect(state.claimOpen).toBe(false)
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: carla.token })
})

test('discard priority: a claim can be withdrawn, and players who opened cannot claim', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno', 'Carla'])
  const [bruno, carla] = rest
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await rig(t, roomCode, bruno.playerId, [card('2C')], { discardTop: card('9H'), deck: [card('KS')] })
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: bruno.token })

  await t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: carla.token })
  await t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: carla.token })
  let state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.claims).toEqual([])

  await t.run(async (ctx: any) => ctx.db.patch(host.playerId, { hasOpened: true }))
  await expect(
    t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: host.token }),
  ).rejects.toThrow('só podes tirar do baralho')

  // Sem pedidos, a carta fica no monte do descarte.
  await t.mutation(api.game.discardCard, { code: roomCode, token: bruno.token, cardId: card('2C').id })
  state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.lastClaim).toBeNull()
})

test("after opening, a player swaps a joker in another player's sequence for the real card", async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  const [bruno] = rest
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  const seq = {
    id: 'seq1',
    ownerId: host.playerId,
    kind: 'seq',
    cards: [card('5H'), card('6H'), card('JK'), card('8H')],
  }
  await rig(t, roomCode, bruno.playerId, [card('7H'), card('2C')], { melds: [seq], deck: [card('KS')] })
  await t.run(async (ctx: any) => ctx.db.patch(bruno.playerId, { hasOpened: true }))
  await t.run(async (ctx: any) => {
    const room = await ctx.db.query('rooms').first()
    await ctx.db.patch(room._id, { currentTurnIndex: room.turnOrder.indexOf(bruno.playerId) })
  })
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: bruno.token })
  await t.mutation(api.game.layOff, {
    code: roomCode,
    token: bruno.token,
    cardId: card('7H').id,
    meldId: 'seq1',
    end: 'low',
  })
  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.melds[0].cards.map((c: Card) => c.rank)).toEqual(['JOKER', '5', '6', '7', '8'])
})

test('when the stock runs out, the discard pile is reshuffled into it except the last discarded card', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  const under = [card('2S'), card('3S'), card('4S')]
  await rig(t, roomCode, host.playerId, [card('2C')], {
    deck: [],
    discardPile: under,
    discardTop: card('9H'),
  })

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })

  const hand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  const drawn = hand.find((c: Card) => c.id !== card('2C').id)!
  expect(under.map((c) => c.id)).toContain(drawn.id)
  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.discardTop.id).toBe(card('9H').id)
  expect(state.stockCount).toBe(2)
})

test('right after opening you can lay off the cards that fit, in the same turn', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  const trio = [card('7S'), card('7C'), card('7D')]
  const seq = [card('4H'), card('5H'), card('6H'), card('7H')]
  await rig(t, roomCode, host.playerId, [...trio, ...seq, card('8H'), card('2C')], {
    roundIndex: 1, // 1 trio + 1 sequência
    deck: [card('9C')],
  })
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.openMelds, {
    code: roomCode,
    token: host.token,
    groups: [trio.map((c) => c.id), seq.map((c) => c.id)],
  })
  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  const seqMeld = state.melds.find((m: any) => m.kind === 'seq')
  await t.mutation(api.game.layOff, {
    code: roomCode,
    token: host.token,
    cardId: card('8H').id,
    meldId: seqMeld.id,
  })
  const hand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  expect(hand.map((c: Card) => c.id).sort()).toEqual([card('2C').id, card('9C').id].sort())
})

test('if nobody else wants it, whoever discarded a card can take it back', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  const bruno = rest[0]
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  await rig(t, roomCode, host.playerId, [card('9H'), card('2C')], { deck: [card('KS'), card('KH')] })
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: host.token, cardId: card('9H').id })

  // Bruno não quer (tira do baralho); Ana pede a sua carta de volta e fica com ela.
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: bruno.token })
  await t.mutation(api.game.toggleDiscardClaim, { code: roomCode, token: host.token })
  const [brunoCard] = await t.query(api.game.getMyHand, { code: roomCode, token: bruno.token })
  await t.mutation(api.game.discardCard, { code: roomCode, token: bruno.token, cardId: brunoCard.id })
  const anaHand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  expect(anaHand.map((c: Card) => c.id)).toContain(card('9H').id)
})

test('a trio only takes a card whose suit is already in it, and only that one blocks the discard', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  const bruno = rest[0]
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })
  const trio = { id: 't1', ownerId: host.playerId, kind: 'trio', cards: [card('KD'), card('KH'), card('KH')] }
  await rig(t, roomCode, bruno.playerId, [card('KS'), card('KD'), card('2C')], {
    melds: [trio],
    deck: [card('9C')],
  })
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: bruno.token })
  await expect(
    t.mutation(api.game.discardCard, { code: roomCode, token: bruno.token, cardId: card('KD').id }),
  ).rejects.toThrow('encaixa')
  await t.mutation(api.game.discardCard, { code: roomCode, token: bruno.token, cardId: card('KS').id })
})
