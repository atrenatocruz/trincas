import { TOTAL_ROUNDS } from './rounds.js'

/**
 * @typedef {Object} Player
 * @property {string} id
 * @property {string} name
 * @property {string} [userId] conta ligada (Convex), se o jogador tiver perfil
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
 * @property {string} [ownerUserId] conta com sessão iniciada quando o jogo foi criado
 */

/** @typedef {{ name: string, userId?: string }} PlayerEntry */

function createId() {
  return crypto.randomUUID()
}

/** @param {string|PlayerEntry} entry @returns {Player} */
export function createPlayer(entry) {
  const { name, userId } = typeof entry === 'string' ? { name: entry } : entry
  return {
    id: createId(),
    name: name.trim(),
    ...(userId ? { userId } : {}),
    scoresByRound: Array(TOTAL_ROUNDS).fill(null),
  }
}

/** @param {(string|PlayerEntry)[]} players @param {string} [ownerUserId] @returns {GameState} */
export function createGame(players, ownerUserId) {
  const now = new Date().toISOString()
  return {
    id: createId(),
    status: 'in_progress',
    ...(ownerUserId ? { ownerUserId } : {}),
    players: players.map(createPlayer),
    currentRoundIndex: 0,
    createdAt: now,
    updatedAt: now,
    finishedAt: null,
  }
}
