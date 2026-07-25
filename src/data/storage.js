const CURRENT_GAME_KEY = 'trincas:v1:currentGame'
const HISTORY_KEY = 'trincas:v1:history'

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
