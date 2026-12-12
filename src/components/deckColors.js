import { useSyncExternalStore } from 'react'

// Baralho de 4 cores (ouros azul, paus verde): ajuda quem confunde os naipes. Guardado neste aparelho.
const KEY = 'trincas:v1:fourColorDeck'
const listeners = new Set()

function read() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

let fourColor = read()

export function toggleFourColor() {
  fourColor = !fourColor
  try {
    localStorage.setItem(KEY, fourColor ? '1' : '0')
  } catch {
    // sem localStorage: fica só nesta sessão
  }
  listeners.forEach((l) => l())
}

export function useFourColor() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => fourColor,
  )
}
