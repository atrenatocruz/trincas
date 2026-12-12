import { devicePref } from './devicePref.js'

// Texto maior: aumenta a letra da página (tudo o que é medido em rem cresce) e as cartas da mão.
export const largeTextPref = devicePref('trincas:v1:largeText', (on) =>
  document.documentElement.classList.toggle('large-text', on),
)
export const toggleLargeText = () => largeTextPref.toggle()
export const useLargeText = largeTextPref.use
