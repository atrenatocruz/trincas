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
