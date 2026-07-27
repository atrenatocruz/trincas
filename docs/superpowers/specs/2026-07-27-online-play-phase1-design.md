# Online Play — Phase 1: Foundation (rooms, dealing, turns, draw/discard, hidden hands)

## Context

Trincas is currently a local, pass-and-play score-tracker: players sit together with a physical deck, and one device is used to record each round's scores (`src/hooks/useGameState.js`, `src/data/storage.js`, all `localStorage`-backed). There is no deck/hand simulation in the app today — `src/data/rounds.js` only encodes the per-round meld requirement and dealt-hand-size (used for display/reference), and `src/data/instructions.js` holds the rulebook shown to players.

The goal of this project is to let friends who are physically apart play the actual card game together online, with the app itself dealing cards, enforcing turn order, and hiding each player's hand from everyone else.

This is a large project, so it is split into three phases, each independently playable and separately specced:

- **Phase 1 (this document):** rooms/joining, realtime dealing, turn order, draw/discard, hidden hands. Melds and scoring remain manual, same as local play today.
- **Phase 2:** full meld-validation rules engine (valid trios/sequências, joker limits, opening requirement, laying off onto open melds).
- **Phase 3:** automatic round-end/scoring detection, reconnect/disconnect handling and polish.

## Decisions made

- **Integration:** online play is a new, separate mode ("Jogar Online") alongside the existing local pass-and-play mode, which is untouched.
- **Backend:** [Convex](https://convex.dev) — chosen over Supabase (user has hit the 2-live-project cap on their Supabase org and can't pause either project) and over Firebase (Cloud Functions require the Blaze billing plan, i.e. a card on file, even at $0 actual usage). Convex provides a reactive document database plus server-authoritative mutations/queries, a generous free tier, and no project cap.
- **Joining:** room code + shareable link, no accounts/login. A per-player secret token is embedded in each player's personal join link and re-authenticates that seat if the tab is closed and reopened.
- **Rule enforcement (Phase 1 scope):** the server enforces deck/turn mechanics (whose turn it is, one draw per turn, hand visibility) but does **not** validate melds — that is Phase 2. Because melds are entirely manual and untracked by the server, a player's hand can never actually reach zero cards through drawing and discarding alone (draw +1, discard −1 nets to zero every turn) — going out always happens off-app, the same way it does in local play. Round-end is therefore a genuine self-declaration: on your turn, after drawing, you may call `declareRoundEnd` instead of discarding, and the server accepts it on trust (turn/draw-order still enforced, but hand contents are not) — the server does not and structurally cannot confirm your hand is empty. Scoring is then entered manually through the existing `ScoreEntryModal`/`scoring.js`, exactly as in local play.

## Architecture

- New route: `/play/:roomCode`, rendered by a new `OnlineGameScreen`. `App.jsx` gets one more top-level branch alongside `SetupScreen`/`GameScreen`/`ResultScreen`/`HistoryScreen`/`RulesScreen`; none of the existing local-mode components or storage are modified.
- Convex schema (`convex/schema.ts`):
  - `rooms`: `code` (unique, short, regenerated on collision), `status` (`"lobby" | "in_progress"`), `roundIndex` (0–6, indexes into `ROUNDS` from `rounds.js`), `numDecks` (1 for 2 players, 2 for 3–6 players — derived at start, reusing the rule already documented in `instructions.js`), `deck` (server-only remaining stock), `discardTop` + `discardCount`, `turnOrder` (seat-ordered player ids), `currentTurnIndex`, `hasDrawnThisTurn`.
  - `players`: `roomId`, `name`, `token` (secret, used to authenticate mutations/queries from that seat), `seatIndex`, `hand` (`Card[]`, server truth).
  - `Card = { id: nanoid, rank, suit | null }` — a per-card unique id (not just rank+suit) so React lists and two-deck duplicates both work cleanly.
- All state changes are **Convex mutations** (create room, join, start/deal, draw, discard, declare round end) — the only way to write data. Each mutation re-validates turn order and card ownership server-side before mutating, and Convex mutations are transactional, so two clients cannot race the same draw.
- All reads are **Convex queries**, which are reactive by default (React's `useQuery` hook re-renders on change — no separate realtime-channel wiring needed):
  - `getRoomState(roomCode)` — public info only: whose turn it is, discard pile top card, other players' hand *counts* (not contents), round index, room status (`"lobby" | "in_progress" | "round_ended"`), and which player id is the scorekeeper (the room's creator/host).
  - `getMyHand(roomCode, token)` — returns the calling player's own hand; the function simply never includes other players' hands in the result, so there is no separate access-control layer to maintain.
  - `getRevealedHands(roomCode, token)` — only returns data when `token` matches the scorekeeper's own token AND `room.status === "round_ended"`; otherwise returns nothing. Returns every player's id, name, and final hand for that round, letting the scorekeeper's client tally scores exactly as a human would with revealed physical cards at the end of a local round.

## Screen / UX flow

1. `SetupScreen` gains a "Jogar Online" button next to the existing "Começar jogo" button.
2. New lobby flow: **create** a room (enter your name → get a room code and your personal join link, which embeds your token) or **join** one (enter code + name → get your own personal link). A waiting-room view lists joined players reactively; the host starts the game once 2–6 players have joined.
3. `OnlineGameScreen`: shows your own hand, the discard pile's top card, other players as avatars with hand-count only, a whose-turn indicator, and draw (stock or discard) / discard actions that are only enabled on your turn and only once per turn.
4. Once you've gone out (melded/discarded everything, tracked off-app exactly like local play — e.g. by saying so on a voice call), on your turn, after drawing, you tap "Terminei a ronda" instead of discarding a card; this sets the room to `"round_ended"` (the server trusts the declaration — it has no way to verify hand contents since melds aren't tracked), and — since hands are hidden from other players by design — reveals every player's final hand for that round via a `getRevealedHands` query, but **only to the designated scorekeeper device** (the room host, exactly mirroring today's single-device local play, where one person tallies scores for the whole table). The scorekeeper's client uses those revealed hands to open the existing `ScoreEntryModal` and enter scores for everyone; other players just see cards/turns and have no scoreboard UI in Phase 1.
5. Once scores are saved, the scorekeeper's device calls a `startNextRound` mutation (idempotent/guarded so redundant calls are harmless) to deal the next round, or — after round 7 — the scorekeeper's device shows `ResultScreen` exactly as in local play, calling the existing `appendToHistory`. No server-side game/score history in Phase 1; the scoreboard lives only on the scorekeeper's device, same as today.

## Error handling

- Invalid/unknown room code: inline error, no navigation.
- Out-of-turn or stale actions (e.g. a race between two draw taps): rejected by the mutation with a clear error; client shows a toast and re-syncs from the live query rather than trusting optimistic local state.
- Room code collision at creation: server regenerates and retries, invisible to the user.
- Mid-game disconnect: **out of scope for Phase 1.** A player who closes their tab appears stalled to the others; reopening their personal join link restores their seat and hand via the token, but there is no auto-skip or turn timeout yet. This is a known, deliberate limitation — addressed in Phase 3, not an oversight.

## Testing

- Pure logic (deck construction/shuffling, per-round hand size and deck-count derivation) as Vitest unit tests, following the existing pattern in `src/logic/scoring.test.js`.
- Convex mutations (turn enforcement, atomic draw/discard, room-code collision handling) tested against Convex's local dev server (`npx convex dev`) using `convex-test`.
- Manual multi-player verification via multiple browser windows/incognito profiles against the same local Convex dev deployment before shipping.

## Explicitly out of scope for Phase 1

- Meld validation, opening rules, joker limits (Phase 2).
- Automatic round-end/score detection, reconnect/disconnect/timeout handling (Phase 3).
- Accounts, persistent player profiles, cross-device stats.
