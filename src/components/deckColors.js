import { devicePref } from './devicePref.js'

// Baralho de 4 cores (ouros azul, paus verde): ajuda quem confunde os naipes.
export const fourColorPref = devicePref('trincas:v1:fourColorDeck')
export const toggleFourColor = () => fourColorPref.toggle()
export const useFourColor = fourColorPref.use
