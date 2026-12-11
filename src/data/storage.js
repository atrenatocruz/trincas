const CURRENT_GAME_KEY = 'trincas:v1:currentGame'
const HISTORY_KEY = 'trincas:v1:history'
const PENDING_UPLOADS_KEY = 'trincas:v1:pendingUploads'
const ONLINE_SEATS_KEY = 'trincas:v1:onlineSeats'
const MAX_ONLINE_SEATS = 10

function safeParse(raw, fallback) {
  if (!raw) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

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
    // localStorage indisponível (ex. modo privado) — o jogo continua em memória.
  }
}

/** @returns {import('./models.js').GameState|null} */
export function loadCurrentGame() {
  return safeParse(safeGetItem(CURRENT_GAME_KEY), null)
}

/** @param {import('./models.js').GameState} game */
export function saveCurrentGame(game) {
  safeSetItem(CURRENT_GAME_KEY, JSON.stringify(game))
}

export function clearCurrentGame() {
  try {
    localStorage.removeItem(CURRENT_GAME_KEY)
  } catch {
    // ignora
  }
}

/** @returns {import('./models.js').GameState[]} */
export function loadHistory() {
  return safeParse(safeGetItem(HISTORY_KEY), [])
}

/** @param {import('./models.js').GameState} game */
export function appendToHistory(game) {
  const history = loadHistory()
  history.unshift(game)
  safeSetItem(HISTORY_KEY, JSON.stringify(history))
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY)
  } catch {
    // ignora
  }
}

/**
 * Fila de jogos terminados por enviar para a conta (funciona offline:
 * só sai da fila depois de o servidor confirmar).
 * @returns {import('./models.js').GameState[]}
 */
export function loadPendingUploads() {
  return safeParse(safeGetItem(PENDING_UPLOADS_KEY), [])
}

/** @param {import('./models.js').GameState} game */
export function enqueueUpload(game) {
  const pending = loadPendingUploads().filter((g) => g.id !== game.id)
  pending.push(game)
  safeSetItem(PENDING_UPLOADS_KEY, JSON.stringify(pending))
  window.dispatchEvent(new Event(PENDING_UPLOADS_EVENT))
}

/** @param {string} gameId */
export function removePendingUpload(gameId) {
  safeSetItem(PENDING_UPLOADS_KEY, JSON.stringify(loadPendingUploads().filter((g) => g.id !== gameId)))
}

export const PENDING_UPLOADS_EVENT = 'trincas:pending-uploads'

/** Lugares em salas online neste aparelho (para o menu mostrar jogos a decorrer, mesmo sem conta). */
export function loadOnlineSeatTokens() {
  return safeParse(safeGetItem(ONLINE_SEATS_KEY), []).map((seat) => seat.token)
}

/** Token do lugar guardado neste aparelho para uma sala (ou null). */
export function seatTokenFor(roomCode) {
  const seat = safeParse(safeGetItem(ONLINE_SEATS_KEY), []).find((s) => s.roomCode === roomCode)
  return seat?.token ?? null
}

export function rememberOnlineSeat(roomCode, token) {
  const seats = safeParse(safeGetItem(ONLINE_SEATS_KEY), []).filter((seat) => seat.token !== token)
  const next = [{ roomCode, token }, ...seats].slice(0, MAX_ONLINE_SEATS)
  safeSetItem(ONLINE_SEATS_KEY, JSON.stringify(next))
}

/** Arrumação da mão online (ordem e grupos) por sala e ronda, só neste aparelho. */
const handLayoutKey = (roomCode, roundIndex) => `trincas:v1:hand:${roomCode}:${roundIndex}`

export function loadHandLayout(roomCode, roundIndex) {
  return safeParse(safeGetItem(handLayoutKey(roomCode, roundIndex)), null)
}

export function saveHandLayout(roomCode, roundIndex, layout) {
  safeSetItem(handLayoutKey(roomCode, roundIndex), JSON.stringify(layout))
  // A ronda anterior desta sala já não interessa.
  if (roundIndex > 0) {
    try {
      localStorage.removeItem(handLayoutKey(roomCode, roundIndex - 1))
    } catch {
      // sem armazenamento: ignora
    }
  }
}
