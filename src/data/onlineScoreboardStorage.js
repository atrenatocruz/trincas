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
