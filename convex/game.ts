// convex/game.ts
import { mutation, query, MutationCtx } from './_generated/server'
import { Doc } from './_generated/dataModel'
import { v, ConvexError } from 'convex/values'
import { buildDeck, shuffle, deriveNumDecks, dealHands } from './lib/deck'
import { CARDS_DEALT_BY_ROUND, TOTAL_ROUNDS } from './lib/rounds'

export const startGame = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) throw new ConvexError('Sala não encontrada.')
    if (room.status !== 'lobby') throw new ConvexError('O jogo já começou.')
    if (!room.hostPlayerId) throw new ConvexError('Sala sem anfitrião.')

    const host = await ctx.db.get('players', room.hostPlayerId)
    if (!host || host.token !== token) {
      throw new ConvexError('Só o anfitrião pode começar o jogo.')
    }

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    players.sort((a, b) => a.seatIndex - b.seatIndex)

    if (players.length < 2 || players.length > 6) {
      throw new ConvexError('São precisos entre 2 e 6 jogadores.')
    }

    const numDecks = deriveNumDecks(players.length)
    const fullDeck = shuffle(buildDeck(numDecks))
    const cardsPerPlayer = CARDS_DEALT_BY_ROUND[0]
    const { hands, remainingDeck, discardTop } = dealHands(fullDeck, players.length, cardsPerPlayer)

    for (let i = 0; i < players.length; i++) {
      await ctx.db.patch('players', players[i]._id, { hand: hands[i] })
    }

    await ctx.db.patch('rooms', room._id, {
      status: 'in_progress',
      roundIndex: 0,
      numDecks,
      deck: remainingDeck,
      discardTop,
      turnOrder: players.map((p) => p._id),
      currentTurnIndex: 0,
      hasDrawnThisTurn: false,
    })
  },
})

export const getMyHand = query({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) return null

    const player = await ctx.db
      .query('players')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (!player || player.roomId !== room._id) return null
    return player.hand
  },
})

async function loadRoomAndPlayer(ctx: MutationCtx, code: string, token: string) {
  const room = await ctx.db
    .query('rooms')
    .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
    .unique()
  if (!room) throw new ConvexError('Sala não encontrada.')

  const player = await ctx.db
    .query('players')
    .withIndex('by_token', (q) => q.eq('token', token))
    .unique()
  if (!player || player.roomId !== room._id) {
    throw new ConvexError('Jogador não encontrado nesta sala.')
  }

  return { room, player }
}

function assertMyTurn(room: Doc<'rooms'>, player: Doc<'players'>) {
  if (room.status !== 'in_progress') throw new ConvexError('Não é possível jogar agora.')
  if (room.turnOrder[room.currentTurnIndex] !== player._id) {
    throw new ConvexError('Não é a tua vez.')
  }
}

export const drawFromStock = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    if (room.hasDrawnThisTurn) throw new ConvexError('Já tiraste uma carta esta jogada.')
    if (room.deck.length === 0) {
      throw new ConvexError('Baralho esgotado — ainda não suportado nesta fase.')
    }

    const [drawn, ...restDeck] = room.deck
    await ctx.db.patch('players', player._id, { hand: [...player.hand, drawn] })
    await ctx.db.patch('rooms', room._id, { deck: restDeck, hasDrawnThisTurn: true })
  },
})

export const drawFromDiscard = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    if (room.hasDrawnThisTurn) throw new ConvexError('Já tiraste uma carta esta jogada.')
    if (!room.discardTop) throw new ConvexError('Não há carta no descarte.')

    await ctx.db.patch('players', player._id, { hand: [...player.hand, room.discardTop] })
    await ctx.db.patch('rooms', room._id, { discardTop: null, hasDrawnThisTurn: true })
  },
})

export const discardCard = mutation({
  args: { code: v.string(), token: v.string(), cardId: v.string() },
  handler: async (ctx, { code, token, cardId }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    if (!room.hasDrawnThisTurn) throw new ConvexError('Tens de tirar uma carta antes de descartar.')

    const cardIndex = player.hand.findIndex((c) => c.id === cardId)
    if (cardIndex === -1) throw new ConvexError('Essa carta não está na tua mão.')

    const discardedCard = player.hand[cardIndex]
    const newHand = [...player.hand.slice(0, cardIndex), ...player.hand.slice(cardIndex + 1)]
    await ctx.db.patch('players', player._id, { hand: newHand })

    const nextTurnIndex = (room.currentTurnIndex + 1) % room.turnOrder.length
    await ctx.db.patch('rooms', room._id, {
      discardTop: discardedCard,
      currentTurnIndex: nextTurnIndex,
      hasDrawnThisTurn: false,
    })
  },
})

export const declareRoundEnd = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const { room, player } = await loadRoomAndPlayer(ctx, code, token)
    assertMyTurn(room, player)
    if (!room.hasDrawnThisTurn) throw new ConvexError('Tens de tirar uma carta antes de terminar a ronda.')

    await ctx.db.patch('rooms', room._id, { status: 'round_ended' })
  },
})

export const getRevealedHands = query({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room || room.status !== 'round_ended' || !room.hostPlayerId) return null

    const host = await ctx.db.get('players', room.hostPlayerId)
    if (!host || host.token !== token) return null

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    players.sort((a, b) => a.seatIndex - b.seatIndex)

    return players.map((p) => ({ id: p._id, name: p.name, hand: p.hand }))
  },
})

export const startNextRound = mutation({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) throw new ConvexError('Sala não encontrada.')
    if (!room.hostPlayerId) throw new ConvexError('Sala sem anfitrião.')

    const host = await ctx.db.get('players', room.hostPlayerId)
    if (!host || host.token !== token) {
      throw new ConvexError('Só o anfitrião pode avançar a ronda.')
    }
    if (room.status !== 'round_ended') {
      return // já avançou (chamada redundante) — nada a fazer
    }

    const nextRoundIndex = room.roundIndex + 1
    if (nextRoundIndex >= TOTAL_ROUNDS) {
      await ctx.db.patch('rooms', room._id, { status: 'game_finished' })
      return
    }

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    players.sort((a, b) => a.seatIndex - b.seatIndex)

    const fullDeck = shuffle(buildDeck(room.numDecks))
    const cardsPerPlayer = CARDS_DEALT_BY_ROUND[nextRoundIndex]
    const { hands, remainingDeck, discardTop } = dealHands(fullDeck, players.length, cardsPerPlayer)

    for (let i = 0; i < players.length; i++) {
      await ctx.db.patch('players', players[i]._id, { hand: hands[i] })
    }

    await ctx.db.patch('rooms', room._id, {
      status: 'in_progress',
      roundIndex: nextRoundIndex,
      deck: remainingDeck,
      discardTop,
      currentTurnIndex: 0,
      hasDrawnThisTurn: false,
    })
  },
})
