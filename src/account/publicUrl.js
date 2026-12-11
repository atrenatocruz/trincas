const PUBLIC_CONVEX_URL = (import.meta.env.VITE_CONVEX_URL ?? '').replace(/\/$/, '')
const LOCAL_BACKEND = /^https?:\/\/(127\.0\.0\.1|localhost):3210/

/**
 * O servidor Convex local dá endereços de ficheiros (upload e fotos) em 127.0.0.1,
 * que só existem neste PC. Quando a app fala com ele por um endereço público
 * (ex.: túnel para testar com amigos), troca-os por esse endereço.
 */
export function publicUrl(url) {
  if (!url || !PUBLIC_CONVEX_URL || LOCAL_BACKEND.test(PUBLIC_CONVEX_URL)) return url
  return url.replace(LOCAL_BACKEND, PUBLIC_CONVEX_URL)
}
