# Online Play — Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let 2–6 friends play Trincas together remotely — the app deals cards, enforces turn order, and hides each player's hand from everyone else — while melds and scoring remain manual (self-declared round end, one designated scorekeeper device), exactly as documented in `docs/superpowers/specs/2026-07-27-online-play-phase1-design.md`.

**Architecture:** A new Convex backend (`convex/`) holds server-authoritative room/player state — deck, hands, turn order — behind mutations (writes) and reactive queries (reads); no player's own client ever receives another player's hand. The existing React app gains a new `/play/:code` mode alongside, not replacing, the current local pass-and-play flow. One player (whoever created the room) is the scorekeeper: when a round ends, only their device gets the revealed hands and reuses the existing `ScoreEntryModal`/`ResultScreen` exactly as local play does today.

**Tech Stack:** React 19 + Vite (existing), Convex (new: reactive DB + mutations/queries), Vitest (existing, extended to `convex/lib/*.test.ts` and `convex/*.test.ts` via `convex-test`).

## Global Constraints

- Existing local pass-and-play mode (`src/hooks/useGameState.js`, `src/data/storage.js`, `SetupScreen`/`GameScreen`/`ResultScreen`/`HistoryScreen`/`RulesScreen`) is **not modified**, except `SetupScreen.jsx` gaining one new button.
- 2 players → 1 deck (54 cards incl. 2 jokers); 3–6 players → 2 decks (108 cards incl. 4 jokers) — per `src/data/instructions.js` and this project's existing rules.
- Per-round hand sizes come from `ROUNDS[i].cardsDealt` in `src/data/rounds.js` on the frontend; the Convex backend keeps its own small mirror (`convex/lib/rounds.ts`) rather than importing across the `convex/`/`src/` boundary — call out in code review if these two ever drift, since there's no automated check tying them together.
- No accounts/login. Identity is a per-player secret token that lives only in that player's own browser URL (`/play/<code>#t=<token>`) — never shared with other players. The **room code** (no token) is what gets shared with friends.
- No meld validation, no automatic scoring, no reconnect/disconnect handling — all explicitly out of scope per the spec (Phases 2–3).
- All new Convex mutations must re-validate turn order / caller identity server-side; never trust client-sent state.
- Convex's own guidelines (`convex/_generated/ai/guidelines.md`) generally steer away from `.collect()` in favor of `.take()`/pagination for tables that can grow large. Every `players`-by-room `.collect()` in this plan is on a table this app's own `joinRoom` mutation caps at 6 rows — a structurally bounded, tiny read, not the unbounded-growth case that guidance warns about — so `.collect()` stays; don't flag it as a guideline violation.

---

### Task 1: Install and initialize Convex; define the schema

**Files:**
- Modify: `package.json` (add `convex` dependency)
- Modify: `.gitignore` (confirm `.env.local` is covered — it already is, via the existing `*.local` pattern)
- Modify: `src/main.jsx` (wrap app in `ConvexProvider`)
- Create: `convex/schema.ts`

**Interfaces:**
- Produces: the `rooms` and `players` tables every later Convex task reads/writes.

- [ ] **Step 1: Install the Convex package**

Run: `npm install convex`

- [ ] **Step 2: Initialize the Convex project (requires your own browser login)**

Run: `npx convex dev`

This is interactive — it will open a browser tab for you to log in / create a Convex account and a new project, then it writes `.env.local` (with `VITE_CONVEX_URL`) and scaffolds `convex/_generated/`. **You'll need to run this yourself**, since it requires an interactive login this session can't complete unattended. Leave it running in a terminal (it watches `convex/` and pushes changes) while you work through the rest of this plan, or re-run it after each task that touches `convex/`.

- [ ] **Step 3: Write the schema**

```ts
// convex/schema.ts
import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

const card = v.object({
  id: v.string(),
  rank: v.string(),
  suit: v.union(v.string(), v.null()),
})

export default defineSchema({
  rooms: defineTable({
    code: v.string(),
    status: v.union(
      v.literal('lobby'),
      v.literal('in_progress'),
      v.literal('round_ended'),
      v.literal('game_finished'),
    ),
    roundIndex: v.number(),
    numDecks: v.union(v.literal(1), v.literal(2)),
    deck: v.array(card),
    discardTop: v.union(card, v.null()),
    turnOrder: v.array(v.id('players')),
    currentTurnIndex: v.number(),
    hasDrawnThisTurn: v.boolean(),
    hostPlayerId: v.union(v.id('players'), v.null()),
  }).index('by_code', ['code']),

  players: defineTable({
    roomId: v.id('rooms'),
    name: v.string(),
    token: v.string(),
    seatIndex: v.number(),
    hand: v.array(card),
  })
    .index('by_room', ['roomId'])
    .index('by_token', ['token']),
})
```

- [ ] **Step 4: Verify the schema deploys**

With `npx convex dev` running (Step 2), confirm the terminal shows the schema pushed with no errors, and that `convex/_generated/api.d.ts` and `convex/_generated/dataModel.d.ts` now exist.

- [ ] **Step 5: Wrap the app in ConvexProvider**

```jsx
// src/main.jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ConvexProvider, ConvexReactClient } from 'convex/react'
import './index.css'
import App from './App.jsx'

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ConvexProvider client={convex}>
      <App />
    </ConvexProvider>
  </StrictMode>,
)
```

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json convex/schema.ts src/main.jsx
git commit -m "Adiciona e inicializa o Convex, define o esquema de salas e jogadores"
```

---

### Task 2: Deck and rounds utilities (pure logic)

**Files:**
- Create: `convex/lib/deck.ts`
- Create: `convex/lib/rounds.ts`
- Test: `convex/lib/deck.test.ts`

**Interfaces:**
- Produces: `buildDeck(numDecks: 1 | 2): Card[]`, `shuffle(cards: Card[], rng?: () => number): Card[]`, `deriveNumDecks(numPlayers: number): 1 | 2`, `dealHands(deck: Card[], numPlayers: number, cardsPerPlayer: number): { hands: Card[][], remainingDeck: Card[], discardTop: Card }`, `CARDS_DEALT_BY_ROUND: number[]`, `TOTAL_ROUNDS: number`. `Card = { id: string, rank: string, suit: string | null }`.
- Consumes: nothing (leaf module).

- [ ] **Step 1: Write the failing tests**

```ts
// convex/lib/deck.test.ts
import { describe, expect, test } from 'vitest'
import { buildDeck, deriveNumDecks, dealHands, shuffle } from './deck'

describe('buildDeck', () => {
  test('one deck has 54 cards (52 + 2 jokers) with unique ids', () => {
    const deck = buildDeck(1)
    expect(deck).toHaveLength(54)
    expect(new Set(deck.map((c) => c.id)).size).toBe(54)
  })

  test('two decks have 108 cards with unique ids', () => {
    const deck = buildDeck(2)
    expect(deck).toHaveLength(108)
    expect(new Set(deck.map((c) => c.id)).size).toBe(108)
  })
})

describe('deriveNumDecks', () => {
  test('2 players use 1 deck', () => {
    expect(deriveNumDecks(2)).toBe(1)
  })

  test('3 to 6 players use 2 decks', () => {
    expect(deriveNumDecks(3)).toBe(2)
    expect(deriveNumDecks(6)).toBe(2)
  })

  test('throws outside 2-6 players', () => {
    expect(() => deriveNumDecks(1)).toThrow()
    expect(() => deriveNumDecks(7)).toThrow()
  })
})

describe('shuffle', () => {
  test('returns the same multiset of cards, possibly reordered', () => {
    const deck = buildDeck(1)
    const shuffled = shuffle(deck, () => 0.999999)
    expect(shuffled.map((c) => c.id).sort()).toEqual(deck.map((c) => c.id).sort())
  })
})

describe('dealHands', () => {
  test('deals the right hand size per player and flips a discard card', () => {
    const deck = buildDeck(1) // 54 cards
    const { hands, remainingDeck, discardTop } = dealHands(deck, 2, 7)
    expect(hands).toHaveLength(2)
    expect(hands[0]).toHaveLength(7)
    expect(hands[1]).toHaveLength(7)
    expect(discardTop).toBeDefined()
    expect(remainingDeck).toHaveLength(54 - 14 - 1)
  })

  test('throws when the deck is too small', () => {
    const deck = buildDeck(1).slice(0, 5)
    expect(() => dealHands(deck, 2, 7)).toThrow()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run convex/lib/deck.test.ts`
Expected: FAIL — `./deck` has no exports yet.

- [ ] **Step 3: Implement the utilities**

```ts
// convex/lib/deck.ts
export type Card = { id: string; rank: string; suit: string | null }

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs']
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

export function buildDeck(numDecks: 1 | 2): Card[] {
  const cards: Card[] = []
  for (let d = 0; d < numDecks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ id: `${d}-${suit}-${rank}`, rank, suit })
      }
    }
    cards.push({ id: `${d}-joker-1`, rank: 'JOKER', suit: null })
    cards.push({ id: `${d}-joker-2`, rank: 'JOKER', suit: null })
  }
  return cards
}

export function shuffle(cards: Card[], rng: () => number = Math.random): Card[] {
  const result = [...cards]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function deriveNumDecks(numPlayers: number): 1 | 2 {
  if (numPlayers === 2) return 1
  if (numPlayers >= 3 && numPlayers <= 6) return 2
  throw new Error('Número de jogadores inválido (2 a 6).')
}

export function dealHands(deck: Card[], numPlayers: number, cardsPerPlayer: number) {
  const needed = numPlayers * cardsPerPlayer + 1
  if (deck.length < needed) {
    throw new Error('Baralho insuficiente para esta distribuição.')
  }
  const hands: Card[][] = []
  for (let p = 0; p < numPlayers; p++) {
    hands.push(deck.slice(p * cardsPerPlayer, (p + 1) * cardsPerPlayer))
  }
  const rest = deck.slice(numPlayers * cardsPerPlayer)
  const discardTop = rest[0]
  const remainingDeck = rest.slice(1)
  return { hands, remainingDeck, discardTop }
}
```

```ts
// convex/lib/rounds.ts
export const CARDS_DEALT_BY_ROUND = [7, 8, 9, 10, 11, 12, 13]
export const TOTAL_ROUNDS = CARDS_DEALT_BY_ROUND.length
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run convex/lib/deck.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add convex/lib/deck.ts convex/lib/rounds.ts convex/lib/deck.test.ts
git commit -m "Adiciona logica pura de baralho e distribuicao de cartas"
```

---

### Task 3: Room creation and joining

**Files:**
- Create: `convex/rooms.ts`
- Test: `convex/rooms.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks besides the schema.
- Produces: `createRoom({ hostName }) -> { roomCode, token, playerId }`, `joinRoom({ code, name }) -> { roomCode, token, playerId }`, `getRoomState({ code }) -> RoomStateView | null`, `getMyPlayerId({ code, token }) -> Id<'players'> | null`, where `RoomStateView = { status, roundIndex, hostPlayerId, turnOrder, currentTurnIndex, hasDrawnThisTurn, discardTop, stockCount, players: [{ id, name, seatIndex, handCount }] }`.

First, install the test harness. Convex's own testing guidelines (`convex/_generated/ai/guidelines.md`, written by the Convex CLI itself during setup) call for `convex-test` plus `@edge-runtime/vm`, with test files run under the `edge-runtime` Vitest environment and a `modules` map from `import.meta.glob` passed into `convexTest`. This project already configures Vitest's `test` block inside `vite.config.js` (environment `"node"`, used by the existing `src/**/*.test.js` files) — rather than add a separate `vitest.config.ts` that would silently override that whole-project config, every `convex/*.test.ts` file in this plan sets its environment individually via a per-file `// @vitest-environment edge-runtime` pragma comment, which Vitest supports natively and which leaves the existing frontend tests untouched.

- [ ] **Step 1: Install convex-test and its edge-runtime dependency**

Run: `npm install -D convex-test @edge-runtime/vm`

- [ ] **Step 2: Write the failing tests**

```ts
// convex/rooms.test.ts
// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api } from './_generated/api'

const modules = import.meta.glob('./**/*.ts')

test('createRoom creates a room with the host as seat 0', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, token, playerId } = await t.mutation(api.rooms.createRoom, { hostName: 'Ana' })
  expect(roomCode).toHaveLength(5)
  expect(token).toBeTruthy()

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('lobby')
  expect(state.hostPlayerId).toBe(playerId)
  expect(state.players).toEqual([{ id: playerId, name: 'Ana', seatIndex: 0, handCount: 0 }])
})

test('joinRoom assigns incrementing seats', async () => {
  const t = convexTest(schema, modules)
  const { roomCode } = await t.mutation(api.rooms.createRoom, { hostName: 'Ana' })
  await t.mutation(api.rooms.joinRoom, { code: roomCode, name: 'Bruno' })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.players.map((p) => p.name)).toEqual(['Ana', 'Bruno'])
  expect(state.players[1].seatIndex).toBe(1)
})

test('joinRoom rejects a 7th player', async () => {
  const t = convexTest(schema, modules)
  const { roomCode } = await t.mutation(api.rooms.createRoom, { hostName: 'P0' })
  for (let i = 1; i < 6; i++) {
    await t.mutation(api.rooms.joinRoom, { code: roomCode, name: `P${i}` })
  }
  await expect(t.mutation(api.rooms.joinRoom, { code: roomCode, name: 'P6' })).rejects.toThrow()
})

test('joinRoom rejects an unknown code', async () => {
  const t = convexTest(schema, modules)
  await expect(t.mutation(api.rooms.joinRoom, { code: 'ZZZZZ', name: 'Ana' })).rejects.toThrow()
})

test('getMyPlayerId resolves a token to its player, or null', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, token, playerId } = await t.mutation(api.rooms.createRoom, { hostName: 'Ana' })
  expect(await t.query(api.rooms.getMyPlayerId, { code: roomCode, token })).toBe(playerId)
  expect(await t.query(api.rooms.getMyPlayerId, { code: roomCode, token: 'wrong' })).toBeNull()
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run convex/rooms.test.ts`
Expected: FAIL — `convex/rooms.ts` doesn't exist yet.

- [ ] **Step 4: Implement rooms.ts**

```ts
// convex/rooms.ts
import { mutation, query, MutationCtx } from './_generated/server'
import { v, ConvexError } from 'convex/values'

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function randomCode(length = 5) {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  }
  return code
}

async function generateUniqueCode(ctx: MutationCtx) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomCode()
    const existing = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code))
      .unique()
    if (!existing) return code
  }
  throw new ConvexError('Não foi possível gerar um código de sala. Tenta novamente.')
}

export const createRoom = mutation({
  args: { hostName: v.string() },
  handler: async (ctx, { hostName }) => {
    const name = hostName.trim()
    if (!name) throw new ConvexError('É preciso um nome.')

    const code = await generateUniqueCode(ctx)
    const token = crypto.randomUUID()

    const roomId = await ctx.db.insert('rooms', {
      code,
      status: 'lobby',
      roundIndex: 0,
      numDecks: 1,
      deck: [],
      discardTop: null,
      turnOrder: [],
      currentTurnIndex: 0,
      hasDrawnThisTurn: false,
      hostPlayerId: null,
    })

    const playerId = await ctx.db.insert('players', {
      roomId,
      name,
      token,
      seatIndex: 0,
      hand: [],
    })

    await ctx.db.patch('rooms', roomId, { hostPlayerId: playerId })

    return { roomCode: code, token, playerId }
  },
})

export const joinRoom = mutation({
  args: { code: v.string(), name: v.string() },
  handler: async (ctx, { code, name }) => {
    const trimmedName = name.trim()
    if (!trimmedName) throw new ConvexError('É preciso um nome.')

    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) throw new ConvexError('Sala não encontrada.')
    if (room.status !== 'lobby') throw new ConvexError('Este jogo já começou.')

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    if (players.length >= 6) throw new ConvexError('Sala cheia (máximo 6 jogadores).')

    const token = crypto.randomUUID()
    const playerId = await ctx.db.insert('players', {
      roomId: room._id,
      name: trimmedName,
      token,
      seatIndex: players.length,
      hand: [],
    })

    return { roomCode: room.code, token, playerId }
  },
})

export const getRoomState = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const room = await ctx.db
      .query('rooms')
      .withIndex('by_code', (q) => q.eq('code', code.toUpperCase()))
      .unique()
    if (!room) return null

    const players = await ctx.db
      .query('players')
      .withIndex('by_room', (q) => q.eq('roomId', room._id))
      .collect()
    players.sort((a, b) => a.seatIndex - b.seatIndex)

    return {
      status: room.status,
      roundIndex: room.roundIndex,
      hostPlayerId: room.hostPlayerId,
      turnOrder: room.turnOrder,
      currentTurnIndex: room.currentTurnIndex,
      hasDrawnThisTurn: room.hasDrawnThisTurn,
      discardTop: room.discardTop,
      stockCount: room.deck.length,
      players: players.map((p) => ({
        id: p._id,
        name: p.name,
        seatIndex: p.seatIndex,
        handCount: p.hand.length,
      })),
    }
  },
})

export const getMyPlayerId = query({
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
    return player._id
  },
})
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run convex/rooms.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 6: Commit**

```bash
git add convex/rooms.ts convex/rooms.test.ts package.json package-lock.json
git commit -m "Adiciona criacao e entrada em salas com estado publico da sala"
```

---

### Task 4: Start game (dealing) and hidden hands

**Files:**
- Create: `convex/game.ts`
- Test: `convex/game.test.ts`

**Interfaces:**
- Consumes: `buildDeck`, `shuffle`, `deriveNumDecks`, `dealHands` from `./lib/deck`; `CARDS_DEALT_BY_ROUND` from `./lib/rounds`.
- Produces: `startGame({ code, token }) -> void`, `getMyHand({ code, token }) -> Card[] | null`.

- [ ] **Step 1: Write the failing tests**

```ts
// convex/game.test.ts
// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import schema from './schema'
import { api } from './_generated/api'

const modules = import.meta.glob('./**/*.ts')

async function createRoomWithPlayers(t: any, names: string[]) {
  const host = await t.mutation(api.rooms.createRoom, { hostName: names[0] })
  const rest = []
  for (const name of names.slice(1)) {
    rest.push(await t.mutation(api.rooms.joinRoom, { code: host.roomCode, name }))
  }
  return { roomCode: host.roomCode, host, rest }
}

test('startGame deals 1 deck and 7 cards each for 2 players', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('in_progress')
  expect(state.players.every((p) => p.handCount === 7)).toBe(true)
  expect(state.stockCount).toBe(54 - 14 - 1)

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
  await expect(
    t.mutation(api.game.startGame, { code: roomCode, token: rest[0].token }),
  ).rejects.toThrow()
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run convex/game.test.ts`
Expected: FAIL — `convex/game.ts` doesn't exist yet.

- [ ] **Step 3: Implement game.ts (start game + hand query)**

```ts
// convex/game.ts
import { mutation, query } from './_generated/server'
import { v, ConvexError } from 'convex/values'
import { buildDeck, shuffle, deriveNumDecks, dealHands } from './lib/deck'
import { CARDS_DEALT_BY_ROUND } from './lib/rounds'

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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run convex/game.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add convex/game.ts convex/game.test.ts
git commit -m "Adiciona distribuicao inicial de cartas e consulta da mao de cada jogador"
```

---

### Task 5: Draw, discard, and self-declared round end

**Files:**
- Modify: `convex/game.ts` (add mutations/query)
- Modify: `convex/game.test.ts` (add tests)

**Interfaces:**
- Produces: `drawFromStock({ code, token }) -> void`, `drawFromDiscard({ code, token }) -> void`, `discardCard({ code, token, cardId }) -> void`, `declareRoundEnd({ code, token }) -> void`, `getRevealedHands({ code, token }) -> { id, name, hand }[] | null`.
- Note: a hand can never actually reach zero cards through `drawFromStock`/`drawFromDiscard` + `discardCard` alone — drawing adds one card and discarding removes one, so hand size is invariant across ordinary turns (melds, which would shrink it, are entirely manual and untracked in Phase 1 — see the design spec). Round-end is therefore always an explicit, separate self-declaration: on your turn, once you've drawn, you may call `declareRoundEnd` *instead of* `discardCard` to end the round. The server enforces turn order and the same "must have drawn" precondition as discarding, but — since it has no concept of melds — cannot and does not verify your hand is actually empty; it trusts the declaration, exactly as local play trusts whatever a player reports.

- [ ] **Step 1: Write the failing tests**

Append to `convex/game.test.ts`:

```ts
test('drawFromStock adds a card to hand, blocks a second draw same turn, and out-of-turn callers', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  await expect(
    t.mutation(api.game.drawFromStock, { code: roomCode, token: rest[0].token }),
  ).rejects.toThrow() // not their turn

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  const hand = await t.query(api.game.getMyHand, { code: roomCode, token: host.token })
  expect(hand).toHaveLength(8)

  await expect(
    t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token }),
  ).rejects.toThrow() // already drawn this turn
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

test('declareRoundEnd requires a prior draw and requires it be the caller turn, then ends the round', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  await expect(
    t.mutation(api.game.declareRoundEnd, { code: roomCode, token: host.token }),
  ).rejects.toThrow() // must draw first

  await expect(
    t.mutation(api.game.declareRoundEnd, { code: roomCode, token: rest[0].token }),
  ).rejects.toThrow() // not their turn

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.declareRoundEnd, { code: roomCode, token: host.token })

  const state = await t.query(api.rooms.getRoomState, { code: roomCode })
  expect(state.status).toBe('round_ended')
})

test('getRevealedHands only returns data to the host, and only once the round has ended', async () => {
  const t = convexTest(schema, modules)
  const { roomCode, host, rest } = await createRoomWithPlayers(t, ['Ana', 'Bruno'])
  await t.mutation(api.game.startGame, { code: roomCode, token: host.token })

  expect(await t.query(api.game.getRevealedHands, { code: roomCode, token: host.token })).toBeNull()
  expect(await t.query(api.game.getRevealedHands, { code: roomCode, token: rest[0].token })).toBeNull()

  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.declareRoundEnd, { code: roomCode, token: host.token })

  const revealed = await t.query(api.game.getRevealedHands, { code: roomCode, token: host.token })
  expect(revealed.map((p) => p.name)).toEqual(['Ana', 'Bruno'])
  expect(await t.query(api.game.getRevealedHands, { code: roomCode, token: rest[0].token })).toBeNull()
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run convex/game.test.ts`
Expected: FAIL — the new mutations/query don't exist yet.

- [ ] **Step 3: Implement draw/discard/reveal**

Append to `convex/game.ts`:

Update the top-of-file `./_generated/server` import to also bring in `MutationCtx`, and add a new import for the `Doc` type:

```ts
import { mutation, query, MutationCtx } from './_generated/server'
import { Doc } from './_generated/dataModel'
```

```ts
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run convex/game.test.ts`
Expected: PASS (8 tests total in this file)

- [ ] **Step 5: Commit**

```bash
git add convex/game.ts convex/game.test.ts
git commit -m "Adiciona tirar/descartar cartas, fim de ronda auto-declarado e revelacao de maos"
```

---

### Task 6: Start next round

**Files:**
- Modify: `convex/game.ts` (add mutation)
- Modify: `convex/game.test.ts` (add tests)

**Interfaces:**
- Consumes: `TOTAL_ROUNDS`, `CARDS_DEALT_BY_ROUND` from `./lib/rounds`; `buildDeck`, `shuffle`, `dealHands` from `./lib/deck`.
- Produces: `startNextRound({ code, token }) -> void`.

- [ ] **Step 1: Write the failing tests**

Append to `convex/game.test.ts`:

```ts
async function endRoundViaHost(t: any, roomCode: string, host: any) {
  await t.mutation(api.game.drawFromStock, { code: roomCode, token: host.token })
  await t.mutation(api.game.declareRoundEnd, { code: roomCode, token: host.token })
}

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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run convex/game.test.ts`
Expected: FAIL — `startNextRound` doesn't exist yet.

- [ ] **Step 3: Implement startNextRound**

Append to `convex/game.ts` (update the import line at the top to include `TOTAL_ROUNDS`):

```ts
import { CARDS_DEALT_BY_ROUND, TOTAL_ROUNDS } from './lib/rounds'
```

```ts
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
```

Note: every round starts with seat 0 (the host), same as `startGame` — deliberately not rotating who starts each round. An earlier version of this plan rotated it (`nextRoundIndex % players.length`), but that breaks as soon as more than one round is played: the room's *current* turn after round N depends on how many discards happened during round N (an even or odd number), which this mutation has no way to know, so `nextRoundIndex % players.length` was never actually tracking "whose turn is next" — it was guessing. Round-to-round dealer rotation was never an actual requirement (dealing is automatic in this app; there's no human dealer role to rotate), so it's dropped rather than built correctly.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run convex/game.test.ts`
Expected: PASS (11 tests total in this file)

- [ ] **Step 5: Commit**

```bash
git add convex/game.ts convex/game.test.ts
git commit -m "Adiciona avanco para a ronda seguinte e deteccao de fim de jogo"
```

---

### Task 7: Route parsing for `/play/:code` links

**Files:**
- Create: `src/logic/onlineRoute.js`
- Test: `src/logic/onlineRoute.test.js`

**Interfaces:**
- Produces: `parseOnlineRoute(pathname: string, hash: string): { roomCode: string | null, token: string | null }`, `buildInviteLink(origin: string, roomCode: string): string`.

- [ ] **Step 1: Write the failing tests**

```js
// src/logic/onlineRoute.test.js
import { describe, expect, test } from 'vitest'
import { buildInviteLink, parseOnlineRoute } from './onlineRoute.js'

describe('parseOnlineRoute', () => {
  test('parses a room code and token from a full online URL', () => {
    expect(parseOnlineRoute('/play/AB3XQ', '#t=secret-token')).toEqual({
      roomCode: 'AB3XQ',
      token: 'secret-token',
    })
  })

  test('uppercases the room code', () => {
    expect(parseOnlineRoute('/play/ab3xq', '')).toEqual({ roomCode: 'AB3XQ', token: null })
  })

  test('returns nulls for a non-matching pathname', () => {
    expect(parseOnlineRoute('/', '')).toEqual({ roomCode: null, token: null })
  })

  test('returns a null token when the hash has no token', () => {
    expect(parseOnlineRoute('/play/AB3XQ', '')).toEqual({ roomCode: 'AB3XQ', token: null })
  })
})

describe('buildInviteLink', () => {
  test('builds a bare link with no token', () => {
    expect(buildInviteLink('https://trincas.app', 'AB3XQ')).toBe('https://trincas.app/play/AB3XQ')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/logic/onlineRoute.test.js`
Expected: FAIL — `./onlineRoute.js` doesn't exist yet.

- [ ] **Step 3: Implement onlineRoute.js**

```js
// src/logic/onlineRoute.js
const ROOM_PATH_RE = /^\/play\/([A-Za-z0-9]{4,8})$/
const TOKEN_HASH_RE = /^#t=(.+)$/

export function parseOnlineRoute(pathname, hash) {
  const pathMatch = ROOM_PATH_RE.exec(pathname)
  const roomCode = pathMatch ? pathMatch[1].toUpperCase() : null

  const hashMatch = TOKEN_HASH_RE.exec(hash)
  const token = hashMatch ? decodeURIComponent(hashMatch[1]) : null

  return { roomCode, token }
}

export function buildInviteLink(origin, roomCode) {
  return `${origin}/play/${roomCode}`
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/logic/onlineRoute.test.js`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/logic/onlineRoute.js src/logic/onlineRoute.test.js
git commit -m "Adiciona interpretacao do URL para salas e links de convite online"
```

---

### Task 8: Routing entry point and the online lobby screen

**Files:**
- Modify: `src/App.jsx`
- Modify: `src/screens/SetupScreen.jsx`
- Create: `src/screens/online/OnlinePlayScreen.jsx`
- Create: `src/screens/online/OnlineLobbyScreen.jsx`

**Interfaces:**
- Consumes: `parseOnlineRoute`, `buildInviteLink` from `../../logic/onlineRoute.js`; Convex functions `api.rooms.createRoom`, `api.rooms.joinRoom`, `api.rooms.getRoomState`, `api.rooms.getMyPlayerId`.
- Produces: `OnlinePlayScreen({ onExit })` — the orchestrator later tasks plug the game screen into; `OnlineLobbyScreen({ identity, roomState, initialRoomCode, onIdentityResolved })`.

- [ ] **Step 1: Add the "Jogar Online" entry point to SetupScreen**

```jsx
// src/screens/SetupScreen.jsx — add the onPlayOnline prop and button
export function SetupScreen({ onStart, onViewHistory, onViewRules, onPlayOnline, hasHistory }) {
  // ...unchanged state...

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-6 py-10">
      {/* ...unchanged header... */}

      <div className="rounded-card bg-paper p-6 shadow-stack">
        <PlayerListEditor names={names} onChange={setNames} />
        {error && <p className="mt-3 font-body text-sm font-medium text-garnet">{error}</p>}
        <button
          type="button"
          onClick={handleStart}
          className="mt-6 w-full rounded-full bg-garnet px-4 py-4 font-display text-lg font-semibold text-paper shadow-card"
        >
          Começar jogo
        </button>
        <button
          type="button"
          onClick={onPlayOnline}
          className="mt-3 w-full rounded-full border-2 border-garnet px-4 py-4 font-display text-lg font-semibold text-garnet"
        >
          Jogar online
        </button>
      </div>

      {/* ...unchanged footer links... */}
    </div>
  )
}
```

- [ ] **Step 2: Write the online lobby screen**

```jsx
// src/screens/online/OnlineLobbyScreen.jsx
import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { buildInviteLink } from '../../logic/onlineRoute.js'

export function OnlineLobbyScreen({ identity, roomState, initialRoomCode, onIdentityResolved }) {
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? '')
  const [error, setError] = useState('')

  const createRoom = useMutation(api.rooms.createRoom)
  const joinRoom = useMutation(api.rooms.joinRoom)
  const startGame = useMutation(api.game.startGame)

  function resolveIdentity(roomCode, token, playerId) {
    window.history.replaceState(null, '', `/play/${roomCode}#t=${encodeURIComponent(token)}`)
    onIdentityResolved({ roomCode, token, playerId })
  }

  if (!identity) {
    return (
      <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-6 py-10">
        <h1 className="text-center font-display text-3xl font-bold text-paper">Jogar online</h1>

        <div className="mt-8 rounded-card bg-paper p-6 shadow-stack">
          <label className="block font-body text-sm font-medium text-ink">O teu nome</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 font-body text-ink"
            placeholder="Ex: Ana"
          />

          <button
            type="button"
            onClick={async () => {
              setError('')
              try {
                const { roomCode, token, playerId } = await createRoom({ hostName: name })
                resolveIdentity(roomCode, token, playerId)
              } catch (err) {
                setError(err.data ?? err.message)
              }
            }}
            className="mt-4 w-full rounded-full bg-garnet px-4 py-4 font-display font-semibold text-paper"
          >
            Criar sala
          </button>

          <div className="mt-6 border-t border-ink/10 pt-6">
            <label className="block font-body text-sm font-medium text-ink">Código da sala</label>
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 font-body uppercase text-ink"
              placeholder="Ex: AB3XQ"
            />
            <button
              type="button"
              onClick={async () => {
                setError('')
                try {
                  const { roomCode, token, playerId } = await joinRoom({ code: joinCode, name })
                  resolveIdentity(roomCode, token, playerId)
                } catch (err) {
                  setError(err.data ?? err.message)
                }
              }}
              className="mt-3 w-full rounded-full border-2 border-garnet px-4 py-4 font-display font-semibold text-garnet"
            >
              Juntar-me à sala
            </button>
          </div>

          {error && <p className="mt-3 font-body text-sm font-medium text-garnet">{error}</p>}
        </div>
      </div>
    )
  }

  const isHost = roomState?.hostPlayerId === identity.playerId

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-6 py-10">
      <h1 className="text-center font-display text-3xl font-bold text-paper">Sala {identity.roomCode}</h1>
      <p className="mt-2 text-center font-body text-paper/70">
        Partilha este código com os teus amigos: {buildInviteLink(window.location.origin, identity.roomCode)}
      </p>

      <div className="mt-8 rounded-card bg-paper p-6 shadow-stack">
        <ul className="space-y-2">
          {roomState?.players.map((p) => (
            <li key={p.id} className="font-body text-ink">
              {p.name} {p.id === roomState.hostPlayerId ? '(anfitrião)' : ''}
            </li>
          ))}
        </ul>

        {isHost && (
          <button
            type="button"
            disabled={!roomState || roomState.players.length < 2}
            onClick={() => startGame({ code: identity.roomCode, token: identity.token })}
            className="mt-6 w-full rounded-full bg-garnet px-4 py-4 font-display font-semibold text-paper disabled:opacity-40"
          >
            Iniciar jogo
          </button>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Write the orchestrator screen**

```jsx
// src/screens/online/OnlinePlayScreen.jsx
import { useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { parseOnlineRoute } from '../../logic/onlineRoute.js'
import { OnlineLobbyScreen } from './OnlineLobbyScreen.jsx'

export function OnlinePlayScreen({ onExit }) {
  const initialRoute = parseOnlineRoute(window.location.pathname, window.location.hash)
  const [identity, setIdentity] = useState(
    initialRoute.roomCode && initialRoute.token
      ? { roomCode: initialRoute.roomCode, token: initialRoute.token, playerId: null }
      : null,
  )

  const resolvedPlayerId = useQuery(
    api.rooms.getMyPlayerId,
    identity && identity.playerId === null
      ? { code: identity.roomCode, token: identity.token }
      : 'skip',
  )

  const effectiveIdentity =
    identity && identity.playerId === null && resolvedPlayerId
      ? { ...identity, playerId: resolvedPlayerId }
      : identity

  const roomState = useQuery(
    api.rooms.getRoomState,
    effectiveIdentity ? { code: effectiveIdentity.roomCode } : 'skip',
  )

  if (!effectiveIdentity || !roomState || roomState.status === 'lobby') {
    return (
      <OnlineLobbyScreen
        identity={effectiveIdentity}
        roomState={roomState}
        initialRoomCode={initialRoute.roomCode ?? ''}
        onIdentityResolved={setIdentity}
      />
    )
  }

  // OnlineGameScreen is wired in here in Task 9.
  return <div className="p-6 text-center text-paper">Jogo a começar...</div>
}
```

- [ ] **Step 4: Wire the new mode into App.jsx**

```jsx
// src/App.jsx
import { useEffect, useState } from 'react'
import { useGameState } from './hooks/useGameState.js'
import { loadHistory } from './data/storage.js'
import { SetupScreen } from './screens/SetupScreen.jsx'
import { GameScreen } from './screens/GameScreen.jsx'
import { ResultScreen } from './screens/ResultScreen.jsx'
import { HistoryScreen } from './screens/HistoryScreen.jsx'
import { RulesScreen } from './screens/RulesScreen.jsx'
import { OnlinePlayScreen } from './screens/online/OnlinePlayScreen.jsx'
import { parseOnlineRoute } from './logic/onlineRoute.js'

function App() {
  const { game, startNewGame, discardGame, goToRound, submitRoundScores } = useGameState()
  const [showHistory, setShowHistory] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [history, setHistory] = useState(() => loadHistory())
  const [onlineActive, setOnlineActive] = useState(
    () => parseOnlineRoute(window.location.pathname, window.location.hash).roomCode !== null,
  )

  useEffect(() => {
    if (game?.status === 'finished') {
      setHistory(loadHistory())
    }
  }, [game?.status])

  if (onlineActive) {
    return (
      <OnlinePlayScreen
        onExit={() => {
          window.history.pushState(null, '', '/')
          setOnlineActive(false)
        }}
      />
    )
  }

  if (showRules) {
    return <RulesScreen onBack={() => setShowRules(false)} />
  }

  if (showHistory) {
    return <HistoryScreen history={history} onBack={() => setShowHistory(false)} />
  }

  if (!game) {
    return (
      <SetupScreen
        onStart={startNewGame}
        onViewHistory={() => setShowHistory(true)}
        onViewRules={() => setShowRules(true)}
        onPlayOnline={() => {
          window.history.pushState(null, '', '/play')
          setOnlineActive(true)
        }}
        hasHistory={history.length > 0}
      />
    )
  }

  if (game.status === 'in_progress') {
    return (
      <GameScreen
        game={game}
        onSubmitRoundScores={submitRoundScores}
        onGoToRound={goToRound}
        onDiscardGame={discardGame}
        onViewRules={() => setShowRules(true)}
      />
    )
  }

  return (
    <ResultScreen
      game={game}
      onNewGame={discardGame}
      onViewHistory={() => setShowHistory(true)}
      onViewRules={() => setShowRules(true)}
    />
  )
}

export default App
```

- [ ] **Step 5: Manual verification**

With `npx convex dev` and `npm run dev` both running:
1. Open the app, click "Jogar online", enter a name, click "Criar sala" — you should land on a waiting-room screen showing your own name and an invite string.
2. Copy the room code, open a second browser window (or incognito), click "Jogar online", enter a different name and the same code, click "Juntar-me à sala" — the first window's player list should update live to show both names within about a second.
3. Reload the first (host) window — you should stay on the same waiting room as the same player, not get bounced back to the create/join form (this confirms the URL-based identity recovery works).

- [ ] **Step 6: Commit**

```bash
git add src/App.jsx src/screens/SetupScreen.jsx src/screens/online/OnlinePlayScreen.jsx src/screens/online/OnlineLobbyScreen.jsx
git commit -m "Adiciona modo de jogo online com sala de espera e entrada por codigo"
```

---

### Task 9: Online game screen — hand, turn, draw, discard

**Files:**
- Create: `src/screens/online/OnlineGameScreen.jsx`
- Modify: `src/screens/online/OnlinePlayScreen.jsx` (render it once the room is no longer in `lobby`)

**Interfaces:**
- Consumes: `api.rooms.getRoomState`, `api.game.getMyHand`, `api.game.drawFromStock`, `api.game.drawFromDiscard`, `api.game.discardCard`.
- Produces: `OnlineGameScreen({ roomCode, token, myPlayerId, isHost, onExit })`. (`isHost` and the round-end/game-finished branches are used starting in Task 10; this task only needs to render correctly while `status === 'in_progress'`.)

- [ ] **Step 1: Write the game screen**

```jsx
// src/screens/online/OnlineGameScreen.jsx
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { PillButton } from '../../components/PillButton.jsx'

export function OnlineGameScreen({ roomCode, token, myPlayerId, isHost, onExit }) {
  const roomState = useQuery(api.rooms.getRoomState, { code: roomCode })
  const myHand = useQuery(api.game.getMyHand, { code: roomCode, token })
  const drawFromStock = useMutation(api.game.drawFromStock)
  const drawFromDiscard = useMutation(api.game.drawFromDiscard)
  const discardCard = useMutation(api.game.discardCard)
  const declareRoundEnd = useMutation(api.game.declareRoundEnd)

  if (!roomState || myHand === undefined) {
    return <div className="p-6 text-center text-paper">A carregar...</div>
  }

  const isMyTurn = roomState.turnOrder[roomState.currentTurnIndex] === myPlayerId
  const canDraw = roomState.status === 'in_progress' && isMyTurn && !roomState.hasDrawnThisTurn
  const canDiscard = roomState.status === 'in_progress' && isMyTurn && roomState.hasDrawnThisTurn

  async function handleDraw(source) {
    try {
      if (source === 'stock') await drawFromStock({ code: roomCode, token })
      else await drawFromDiscard({ code: roomCode, token })
    } catch (err) {
      window.alert(err.data ?? err.message)
    }
  }

  async function handleDiscard(cardId) {
    try {
      await discardCard({ code: roomCode, token, cardId })
    } catch (err) {
      window.alert(err.data ?? err.message)
    }
  }

  async function handleDeclareRoundEnd() {
    try {
      await declareRoundEnd({ code: roomCode, token })
    } catch (err) {
      window.alert(err.data ?? err.message)
    }
  }

  return (
    <div className="mx-auto min-h-svh max-w-md px-5 pb-8 pt-10">
      <header className="flex items-center justify-between gap-3">
        <PillButton onClick={onExit}>Sair</PillButton>
        <PillButton disabled>Ronda {roomState.roundIndex + 1}</PillButton>
        <PillButton disabled>{isMyTurn ? 'A tua vez' : 'Aguarda a tua vez'}</PillButton>
      </header>

      <div className="mt-6 flex items-center justify-center gap-6">
        <button
          type="button"
          disabled={!canDraw}
          onClick={() => handleDraw('stock')}
          className="rounded-card bg-ink px-6 py-8 font-display text-paper disabled:opacity-40"
        >
          Baralho ({roomState.stockCount})
        </button>
        <button
          type="button"
          disabled={!canDraw || !roomState.discardTop}
          onClick={() => handleDraw('discard')}
          className="rounded-card bg-paper px-6 py-8 font-display text-ink disabled:opacity-40"
        >
          {roomState.discardTop ? roomState.discardTop.rank : 'Descarte vazio'}
        </button>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-2">
        {roomState.players
          .filter((p) => p.id !== myPlayerId)
          .map((p) => (
            <div key={p.id} className="rounded-lg bg-paper/10 p-3 text-center text-paper">
              <p className="font-display font-semibold">{p.name}</p>
              <p className="text-sm text-paper/70">{p.handCount} cartas</p>
            </div>
          ))}
      </div>

      <div className="mt-8">
        <p className="font-display text-sm font-semibold text-paper">A tua mão</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {myHand.map((card) => (
            <button
              key={card.id}
              type="button"
              disabled={!canDiscard}
              onClick={() => handleDiscard(card.id)}
              className="rounded-lg bg-paper px-3 py-4 font-display text-ink disabled:opacity-60"
            >
              {card.rank}
              {card.suit ? ` de ${card.suit}` : ''}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={!canDiscard}
        onClick={handleDeclareRoundEnd}
        className="mt-6 w-full rounded-full border-2 border-garnet px-4 py-3 font-display font-semibold text-garnet disabled:opacity-40"
      >
        Terminei a ronda
      </button>
    </div>
  )
}
```

Note: `declareRoundEnd` is enabled under the exact same condition as discarding (`canDiscard`) because it's a genuine alternative to `discardCard` on your turn, not a follow-up to it — per Task 5, a hand can never actually reach zero through drawing and discarding alone, so this button is how a player who has finished melding (tracked off-app) actually signals it.

- [ ] **Step 2: Render it from the orchestrator**

```jsx
// src/screens/online/OnlinePlayScreen.jsx — replace the placeholder from Task 8, Step 3
import { OnlineGameScreen } from './OnlineGameScreen.jsx'
// ...
  if (!effectiveIdentity || !roomState || roomState.status === 'lobby') {
    return (
      <OnlineLobbyScreen
        identity={effectiveIdentity}
        roomState={roomState}
        initialRoomCode={initialRoute.roomCode ?? ''}
        onIdentityResolved={setIdentity}
      />
    )
  }

  return (
    <OnlineGameScreen
      roomCode={effectiveIdentity.roomCode}
      token={effectiveIdentity.token}
      myPlayerId={effectiveIdentity.playerId}
      isHost={roomState.hostPlayerId === effectiveIdentity.playerId}
      onExit={onExit}
    />
  )
```

- [ ] **Step 3: Manual verification**

With both dev servers running and two browser windows already in a waiting room from Task 8's verification:
1. In the host window, click "Iniciar jogo" — both windows should transition to the game screen, each showing only their own 7 (or however many for the player count) cards.
2. In whichever window's turn indicator says "A tua vez", tap the deck to draw — your hand grows to 8 cards, and the other window's "cartas" count for you updates live.
3. Tap one of your cards to discard it — the turn indicator flips to the other player, and the discard button now shows that card's rank on both windows.
4. Attempt to draw from the window that is NOT your turn — the draw buttons should be disabled; if you inspect via curl/manual call it should also be rejected server-side (already covered by Task 5's tests).

- [ ] **Step 4: Commit**

```bash
git add src/screens/online/OnlineGameScreen.jsx src/screens/online/OnlinePlayScreen.jsx
git commit -m "Adiciona o tabuleiro de jogo online: mao, vez, tirar e descartar"
```

---

### Task 10: Round-end scorekeeping and game completion

**Files:**
- Create: `src/data/onlineScoreboardStorage.js`
- Create: `src/hooks/useOnlineScoreboard.js`
- Modify: `src/screens/online/OnlineGameScreen.jsx` (render round-end / game-finished branches)
- Test: `src/data/onlineScoreboardStorage.test.js`

**Interfaces:**
- Consumes: `createGame` from `../data/models.js`; `isGameComplete` from `../logic/scoring.js`; `appendToHistory` from `../data/storage.js` (all existing, unmodified); `api.game.getRevealedHands`, `api.game.startNextRound`.
- Produces: `loadOnlineScoreboard(roomCode)`, `saveOnlineScoreboard(roomCode, game)`, `clearOnlineScoreboard(roomCode)`; `useOnlineScoreboard(roomCode, playerNames) -> { game, submitRoundScores }`.

- [ ] **Step 1: Write the failing storage tests**

```js
// src/data/onlineScoreboardStorage.test.js
import { beforeEach, describe, expect, test } from 'vitest'
import {
  clearOnlineScoreboard,
  loadOnlineScoreboard,
  saveOnlineScoreboard,
} from './onlineScoreboardStorage.js'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  }
}

beforeEach(() => {
  globalThis.localStorage = createMemoryStorage()
})

describe('onlineScoreboardStorage', () => {
  test('round-trips a scoreboard for a room code', () => {
    saveOnlineScoreboard('ABCDE', { id: 'g1', players: [] })
    expect(loadOnlineScoreboard('ABCDE')).toEqual({ id: 'g1', players: [] })
  })

  test('returns null when nothing is stored for that room code', () => {
    expect(loadOnlineScoreboard('ZZZZZ')).toBeNull()
  })

  test('clear removes the stored scoreboard', () => {
    saveOnlineScoreboard('ABCDE', { id: 'g1', players: [] })
    clearOnlineScoreboard('ABCDE')
    expect(loadOnlineScoreboard('ABCDE')).toBeNull()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/data/onlineScoreboardStorage.test.js`
Expected: FAIL — the module doesn't exist yet.

- [ ] **Step 3: Implement the storage helper**

```js
// src/data/onlineScoreboardStorage.js
const PREFIX = 'trincas:v1:onlineScoreboard:'

function safeGetItem(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetItem(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // localStorage indisponível — o marcador continua só em memória.
  }
}

export function loadOnlineScoreboard(roomCode) {
  const raw = safeGetItem(PREFIX + roomCode)
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function saveOnlineScoreboard(roomCode, game) {
  safeSetItem(PREFIX + roomCode, JSON.stringify(game))
}

export function clearOnlineScoreboard(roomCode) {
  try {
    localStorage.removeItem(PREFIX + roomCode)
  } catch {
    // ignora
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/data/onlineScoreboardStorage.test.js`
Expected: PASS (3 tests)

- [ ] **Step 5: Write the scoreboard hook**

```js
// src/hooks/useOnlineScoreboard.js
import { useCallback, useEffect, useState } from 'react'
import { createGame } from '../data/models.js'
import { appendToHistory } from '../data/storage.js'
import { isGameComplete } from '../logic/scoring.js'
import {
  clearOnlineScoreboard,
  loadOnlineScoreboard,
  saveOnlineScoreboard,
} from '../data/onlineScoreboardStorage.js'

export function useOnlineScoreboard(roomCode, playerNames) {
  const [game, setGame] = useState(() => loadOnlineScoreboard(roomCode))

  useEffect(() => {
    if (!game && playerNames.length > 0) {
      const newGame = createGame(playerNames)
      saveOnlineScoreboard(roomCode, newGame)
      setGame(newGame)
    }
  }, [game, playerNames, roomCode])

  const submitRoundScores = useCallback(
    (roundIndex, scoresByPlayerId) => {
      setGame((prev) => {
        if (!prev) return prev
        const updatedPlayers = prev.players.map((player) => {
          if (!(player.id in scoresByPlayerId)) return player
          const scoresByRound = [...player.scoresByRound]
          scoresByRound[roundIndex] = scoresByPlayerId[player.id]
          return { ...player, scoresByRound }
        })
        let updated = { ...prev, players: updatedPlayers, updatedAt: new Date().toISOString() }
        if (isGameComplete(updated)) {
          updated = { ...updated, status: 'finished', finishedAt: new Date().toISOString() }
          appendToHistory(updated)
          clearOnlineScoreboard(roomCode)
        } else {
          updated = { ...updated, currentRoundIndex: roundIndex + 1 }
          saveOnlineScoreboard(roomCode, updated)
        }
        return updated
      })
    },
    [roomCode],
  )

  return { game, submitRoundScores }
}
```

- [ ] **Step 6: Wire round-end and game-finished UI into OnlineGameScreen**

```jsx
// src/screens/online/OnlineGameScreen.jsx — add these imports at the top
import { useState } from 'react'
import { ScoreEntryModal } from '../../components/ScoreEntryModal.jsx'
import { ResultScreen } from '../ResultScreen.jsx'
import { useOnlineScoreboard } from '../../hooks/useOnlineScoreboard.js'
```

```jsx
// src/screens/online/OnlineGameScreen.jsx — add below the existing `myHand` query, still inside
// the OnlineGameScreen function, before the early "A carregar..." return:
const revealedHands = useQuery(
  api.game.getRevealedHands,
  isHost ? { code: roomCode, token } : 'skip',
)
```

Then, after the existing `if (!roomState || myHand === undefined) { ... }` guard and before the main `return (...)` of the in-progress board, add the branch for the two new statuses:

```jsx
if (roomState.status === 'round_ended' || roomState.status === 'game_finished') {
  if (!isHost) {
    return (
      <div className="p-6 text-center text-paper">
        {roomState.status === 'round_ended'
          ? 'Ronda terminada — o anfitrião está a registar os pontos.'
          : 'Jogo terminado — os resultados estão no dispositivo do anfitrião.'}
      </div>
    )
  }
  return (
    <HostRoundEndPanel
      roomCode={roomCode}
      token={token}
      roomState={roomState}
      revealedHands={revealedHands}
      onExit={onExit}
    />
  )
}
```

Finally, add the host-only panel as a second component in the same file (it owns its own hooks, only ever mounted for the host, so there's no conditional-hooks issue):

```jsx
function HostRoundEndPanel({ roomCode, token, roomState, revealedHands, onExit }) {
  const playerNames = roomState.players.map((p) => p.name)
  const { game, submitRoundScores } = useOnlineScoreboard(roomCode, playerNames)
  const [entryOpen, setEntryOpen] = useState(true)
  const startNextRound = useMutation(api.game.startNextRound)

  if (roomState.status === 'game_finished') {
    if (!game) return <div className="p-6 text-center text-paper">A calcular resultados...</div>
    return <ResultScreen game={game} onNewGame={onExit} onViewHistory={onExit} onViewRules={onExit} />
  }

  if (!game || !revealedHands) {
    return <div className="p-6 text-center text-paper">A revelar as mãos...</div>
  }

  return (
    <div className="mx-auto min-h-svh max-w-md px-5 pb-8 pt-10">
      <h2 className="font-display text-xl font-semibold text-paper">Mãos reveladas</h2>
      <ul className="mt-4 space-y-2">
        {revealedHands.map((p) => (
          <li key={p.id} className="rounded-lg bg-paper/10 p-3 text-paper">
            <p className="font-display font-semibold">{p.name}</p>
            <p className="text-sm text-paper/70">
              {p.hand.map((c) => `${c.rank}${c.suit ? ` de ${c.suit}` : ''}`).join(', ') || 'Sem cartas'}
            </p>
          </li>
        ))}
      </ul>

      {entryOpen && (
        <ScoreEntryModal
          game={game}
          roundIndex={game.currentRoundIndex}
          onCancel={() => setEntryOpen(false)}
          onSave={(scores) => {
            submitRoundScores(game.currentRoundIndex, scores)
            setEntryOpen(false)
            startNextRound({ code: roomCode, token })
          }}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 7: Manual verification**

Continuing from Task 9's two-window session:
1. On the host's turn, draw a card, then tap "Terminei a ronda" instead of discarding (a hand can never actually reach zero cards through drawing and discarding alone — see Task 5 — so this button is how going out is declared in Phase 1). Your window should immediately show the "Mãos reveladas" panel with a `ScoreEntryModal` pre-opened, while the guest window shows "Ronda terminada — o anfitrião está a registar os pontos."
2. Enter valid scores (exactly one 0) in the host window and save — the guest window should transition back to a normal game board for round 2 with 8 cards each within about a second.
3. Repeat through round 7; after the final round's scores are saved, the host window should show the existing `ResultScreen` with the winner banner and full score table, while the guest window shows "Jogo terminado — os resultados estão no dispositivo do anfitrião."
4. Confirm a new entry appears in "Ver histórico" from the local pass-and-play `SetupScreen` on the host's browser (it uses the same `appendToHistory`/`loadHistory` as local games).

- [ ] **Step 8: Commit**

```bash
git add src/data/onlineScoreboardStorage.js src/data/onlineScoreboardStorage.test.js src/hooks/useOnlineScoreboard.js src/screens/online/OnlineGameScreen.jsx
git commit -m "Adiciona registo de pontos pelo anfitriao e fim de jogo no modo online"
```

---

### Task 11: Full multi-round end-to-end verification

**Files:** none (verification-only task; fix whatever it finds in the files touched by Tasks 1–10).

- [ ] **Step 1: Run the full automated test suite**

Run: `npm test`
Expected: all Convex (`convex/**/*.test.ts`) and frontend (`src/**/*.test.js`) tests pass.

- [ ] **Step 2: Full manual playtest with 3 simulated players**

With `npx convex dev` and `npm run dev` running, open three browser windows (host + 2 guests), create a room, join with all three, and play a full 7-round game end to end:
- Confirm 2 decks are used for 3 players (discard/stock counts match `108 - 3*cardsPerPlayer - 1` at the start of each round).
- Confirm turn order rotates correctly within a round (advancing by one seat per discard) and that the host (seat 0) always starts each new round.
- Confirm hands are never visible to anyone but their owner at any point before a round ends.
- Confirm the host's revealed-hands panel only ever appears on the host's own window.
- Confirm the final `ResultScreen` shows correct totals/winner matching what was entered each round.

- [ ] **Step 3: Fix any issues found**

If a bug surfaces, fix it in the relevant task's file, add a regression test in that task's existing test file if the bug was in Convex/pure logic, and re-run Step 1.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Corrige problemas encontrados no playtest completo do modo online (fase 1)"
```

(Skip this commit if Step 3 found nothing to fix.)
