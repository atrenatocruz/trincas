import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { authTables } from '@convex-dev/auth/server'

const card = v.object({
  id: v.string(),
  rank: v.string(),
  suit: v.union(v.string(), v.null()),
})

export default defineSchema({
  ...authTables,

  // Tabela de utilizadores do Convex Auth, com campos de perfil.
  users: defineTable({
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    username: v.optional(v.string()),
    imageId: v.optional(v.id('_storage')),
    // Preferências de visualização (seguem a conta para qualquer telemóvel).
    prefs: v.optional(v.object({ fourColorDeck: v.optional(v.boolean()), largeText: v.optional(v.boolean()) })),
  })
    .index('email', ['email'])
    .index('by_username', ['username'])
    .searchIndex('search_name', { searchField: 'name' }),

  // Amizades: pedido de `fromId` para `toId`; ficam amigos quando o outro aceita.
  friendships: defineTable({
    fromId: v.id('users'),
    toId: v.id('users'),
    status: v.union(v.literal('pending'), v.literal('accepted')),
  })
    .index('by_from', ['fromId', 'status'])
    .index('by_to', ['toId', 'status'])
    .index('by_pair', ['fromId', 'toId']),

  // Bloqueios: `blockerId` não quer ver nem ser contactado por `blockedId` (vale nos dois sentidos).
  blocks: defineTable({
    blockerId: v.id('users'),
    blockedId: v.id('users'),
  })
    .index('by_blocker', ['blockerId', 'blockedId'])
    .index('by_blocked', ['blockedId']),

  // Denúncias de contas (nome, foto ou comportamento), para rever no painel do Convex.
  reports: defineTable({
    reporterId: v.id('users'),
    reportedId: v.id('users'),
    reason: v.string(),
    details: v.optional(v.string()),
  }).index('by_reported', ['reportedId']),

  // Convites para uma sala em espera, de um jogador para outra conta.
  roomInvites: defineTable({
    roomId: v.id('rooms'),
    fromUserId: v.id('users'),
    toUserId: v.id('users'),
  })
    .index('by_to', ['toUserId'])
    .index('by_room_to', ['roomId', 'toUserId'])
    .index('by_from', ['fromUserId']),

  // Jogo local (cartas físicas) terminado, guardado pelo dono da sessão.
  games: defineTable({
    ownerId: v.id('users'),
    localId: v.string(),
    createdAt: v.number(),
    finishedAt: v.number(),
    players: v.array(
      v.object({
        name: v.string(),
        userId: v.optional(v.id('users')),
        scores: v.array(v.number()),
        total: v.number(),
      }),
    ),
  }).index('by_owner_localId', ['ownerId', 'localId']),

  // Uma linha por jogador com conta em cada jogo — base das stats e histórico.
  gameParticipants: defineTable({
    gameId: v.id('games'),
    userId: v.id('users'),
    total: v.number(),
    place: v.number(),
    finishedAt: v.number(),
  }).index('by_user_finishedAt', ['userId', 'finishedAt']),

  rooms: defineTable({
    code: v.string(),
    status: v.union(
      v.literal('lobby'),
      v.literal('in_progress'),
      v.literal('round_ended'),
      v.literal('game_finished'),
    ),
    roundIndex: v.number(),
    numDecks: v.union(v.literal(1), v.literal(2), v.literal(3)),
    deck: v.array(card),
    discardTop: v.union(card, v.null()),
    turnOrder: v.array(v.id('players')),
    currentTurnIndex: v.number(),
    hasDrawnThisTurn: v.boolean(),
    hostPlayerId: v.union(v.id('players'), v.null()),
    // Cartas por baixo do topo do descarte (para voltar a baralhar quando o baralho acaba).
    discardPile: v.optional(v.array(card)),
    // Combinações na mesa, desta ronda.
    melds: v.optional(
      v.array(
        v.object({
          id: v.string(),
          ownerId: v.id('players'),
          kind: v.union(v.literal('trio'), v.literal('seq')),
          cards: v.array(card),
        }),
      ),
    ),
    // Quem abriu nesta jogada (não pode encaixar na mesma jogada).
    openedThisTurn: v.optional(v.boolean()),
    roundWinnerId: v.optional(v.id('players')),
    // Quem descartou a carta do topo (não a pode pedir de volta).
    discardTopOwnerId: v.optional(v.id('players')),
    // Prioridade do descarte: o jogador da vez recusou o descarte (tirou do baralho);
    // os outros podem pedi-lo. Resolve-se quando ele descartar, por ordem dos ponteiros do relógio.
    claimOpen: v.optional(v.boolean()),
    claims: v.optional(v.array(v.id('players'))),
    lastClaim: v.optional(v.object({ playerId: v.id('players'), card })),
    isPublic: v.optional(v.boolean()),
    // Revanche: código da sala nova criada no fim deste jogo.
    rematchCode: v.optional(v.string()),
  })
    .index('by_code', ['code'])
    .index('by_public_status', ['isPublic', 'status']),

  players: defineTable({
    roomId: v.id('rooms'),
    name: v.string(),
    token: v.string(),
    seatIndex: v.number(),
    hand: v.array(card),
    // Conta ligada (se o jogador tiver sessão iniciada).
    userId: v.optional(v.id('users')),
    hasOpened: v.optional(v.boolean()),
    // Pontos por ronda já terminada.
    scores: v.optional(v.array(v.number())),
    // Última reação rápida (emoji), mostrada uns segundos junto ao nome.
    reaction: v.optional(v.object({ emoji: v.string(), at: v.number() })),
  })
    .index('by_room', ['roomId'])
    .index('by_token', ['token'])
    .index('by_user', ['userId']),

  // Aparelhos (iOS) que recebem a notificação "É a tua vez".
  pushTokens: defineTable({
    userId: v.id('users'),
    token: v.string(),
    platform: v.literal('ios'),
    updatedAt: v.number(),
  })
    .index('by_user', ['userId'])
    .index('by_token', ['token']),
})
