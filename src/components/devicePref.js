import { useSyncExternalStore } from 'react'

/**
 * Preferência ligado/desligado, guardada neste aparelho e partilhada por todos os ecrãs.
 * Com sessão iniciada, o AccountProvider também a guarda na conta (ver `onUserChange`).
 */
export function devicePref(key, onChange = () => {}) {
  const listeners = new Set()
  const userListeners = new Set()
  let value = false
  try {
    value = localStorage.getItem(key) === '1'
  } catch {
    // sem localStorage: começa desligado
  }
  onChange(value)

  function apply(next) {
    if (next === value) return
    value = next
    try {
      localStorage.setItem(key, value ? '1' : '0')
    } catch {
      // sem localStorage: fica só nesta sessão
    }
    onChange(value)
    listeners.forEach((l) => l())
  }

  return {
    get: () => value,
    /** Mudança vinda da conta: aplica sem a voltar a enviar. */
    set: apply,
    /** Escolha do jogador: aplica e avisa quem guarda na conta. */
    choose(next) {
      apply(next)
      userListeners.forEach((l) => l(value))
    },
    toggle() {
      this.choose(!value)
    },
    onUserChange(listener) {
      userListeners.add(listener)
      return () => userListeners.delete(listener)
    },
    use() {
      return useSyncExternalStore(
        (l) => {
          listeners.add(l)
          return () => listeners.delete(l)
        },
        () => value,
      )
    },
  }
}
