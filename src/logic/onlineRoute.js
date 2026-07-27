const ROOM_PATH_RE = /^\/play\/([A-Za-z0-9]{4,8})$/
const TOKEN_HASH_RE = /^#t=(.+)$/

export function parseOnlineRoute(pathname, hash, base = '/') {
  const relativePath = pathname.startsWith(base) ? `/${pathname.slice(base.length)}` : pathname
  const pathMatch = ROOM_PATH_RE.exec(relativePath)
  const roomCode = pathMatch ? pathMatch[1].toUpperCase() : null

  const hashMatch = TOKEN_HASH_RE.exec(hash)
  let token = null
  if (hashMatch) {
    try {
      token = decodeURIComponent(hashMatch[1])
    } catch {
      token = null
    }
  }

  return { roomCode, token }
}

export function buildInviteLink(origin, roomCode, base = '/') {
  return `${origin}${base}play/${roomCode}`
}
