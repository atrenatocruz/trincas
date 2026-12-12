import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { NativeBiometric } from '@capgo/capacitor-native-biometric'
import { devicePref } from '../components/devicePref.js'

/** "Pedir Face ID ao abrir": só neste aparelho (não vai para a conta). */
export const appLockPref = devicePref('trincas:v1:appLock')

/** Volta a pedir o Face ID se a app esteve fechada/em segundo plano mais do que isto. */
const RELOCK_AFTER_MS = 5 * 60 * 1000

/** Verdadeiro se este iPhone tem Face ID/Touch ID (ou código) para desbloquear. */
export function useBiometryAvailable() {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    NativeBiometric.isAvailable({ useFallback: true })
      .then((r) => setAvailable(r.isAvailable))
      .catch(() => {})
  }, [])
  return available
}

/** Pede o Face ID. Se falhar, deixa usar o código do iPhone. Devolve true se correu bem. */
export async function verifyFaceId(reason = 'Abrir o Trincas') {
  try {
    await NativeBiometric.verifyIdentity({ reason, useFallback: true, fallbackTitle: 'Usar código' })
    return true
  } catch {
    return false
  }
}

/** Tapa a app até o Face ID passar, ao abrir e ao voltar depois de uns minutos fora. */
export function AppLock() {
  const enabled = appLockPref.use()
  const active = enabled && Capacitor.isNativePlatform()
  const [locked, setLocked] = useState(active)

  async function unlock() {
    if (await verifyFaceId()) setLocked(false)
  }

  useEffect(() => {
    if (!active) return
    unlock()
    let hiddenAt = 0
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > RELOCK_AFTER_MS) {
        setLocked(true)
        unlock()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [active])

  if (!active || !locked) return null
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-felt px-8 text-center">
      <svg
        viewBox="0 0 24 24"
        className="h-16 w-16 text-gold-light"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
        <path d="M9 9v1.5M15 9v1.5M12 9v4h-1M9.5 16a3.5 3.5 0 0 0 5 0" />
      </svg>
      <h1 className="mt-5 font-display text-2xl font-bold text-paper">Trincas bloqueado</h1>
      <button
        type="button"
        onClick={unlock}
        className="mt-8 rounded-full bg-garnet px-8 py-3.5 font-display text-lg font-semibold text-paper shadow-stack"
      >
        Desbloquear com Face ID
      </button>
    </div>
  )
}
