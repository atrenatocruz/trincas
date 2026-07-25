import { TOTAL_ROUNDS } from './rounds.js'

/**
 * @typedef {Object} Player
 * @property {string} id
 * @property {string} name
 * @property {(number|null)[]} scoresByRound
 */

/**
 * @typedef {Object} GameState
 * @property {string} id
 * @property {'in_progress'|'finished'} status
 * @property {Player[]} players
 * @property {number} currentRoundIndex
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {string|null} finishedAt
 */

function createId() {
  return crypto.randomUUID()
}

/** @param {string} name @returns {Player} */
export function createPlayer(name) {
  return {
    id: createId(),
    name: name.trim(),
    scoresByRound: Array(TOTAL_ROUNDS).fill(null),
  }
}

/** @param {string[]} playerNames @returns {GameState} */
export function createGame(playerNames) {
  const now = new Date().toISOString()
  return {
    id: createId(),
    status: 'in_progress',
    players: playerNames.map(createPlayer),
    currentRoundIndex: 0,
    createdAt: now,
    updatedAt: now,
    finishedAt: null,
  }
}
