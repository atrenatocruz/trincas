import { useEffect, useRef, useState } from 'react'

// Sons curtos e discretos, gerados com Web Audio (sem ficheiros).
const KEY = 'trincas:v1:sound'
let ctx = null

function audio() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctx = window.AudioContext ?? window.webkitAudioContext
    if (!Ctx) return null
    ctx = new Ctx()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

// O iPhone só deixa tocar som depois de um toque: o primeiro toque na página "desbloqueia" o áudio.
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => audio(), { once: true, capture: true })
}

// Ruído branco partilhado (o "ar" dos swooshes).
let noiseBuffer = null
function noiseSource(ac) {
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const src = ac.createBufferSource()
  src.buffer = noiseBuffer
  return src
}

/**
 * Swoosh: ruído filtrado com o filtro a deslizar (from → to Hz), a entrar e sair devagar.
 * Sem ataques secos, para soar a carta a deslizar no feltro.
 */
function swoosh(ac, { from, to, dur = 0.28, gain = 0.16, start = 0, q = 1.2 }) {
  const t = ac.currentTime + start
  const src = noiseSource(ac)
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.exponentialRampToValueAtTime(to, t + dur)
  const vol = ac.createGain()
  vol.gain.setValueAtTime(0.0001, t)
  vol.gain.linearRampToValueAtTime(gain, t + dur * 0.4)
  vol.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(filter).connect(vol).connect(ac.destination)
  src.start(t, Math.random() * 0.5)
  src.stop(t + dur + 0.05)
}

/** Nota suave (seno), com entrada e cauda longas, sem estalido. */
function softTone(ac, { freq, start = 0, dur = 0.5, gain = 0.06 }) {
  const t = ac.currentTime + start
  const osc = ac.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, t)
  const vol = ac.createGain()
  vol.gain.setValueAtTime(0.0001, t)
  vol.gain.linearRampToValueAtTime(gain, t + 0.03)
  vol.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(vol).connect(ac.destination)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

const SOUNDS = {
  // A tua vez: duas notas suaves e redondas, a subir.
  turn: (ac) => {
    softTone(ac, { freq: 587, dur: 0.6, gain: 0.07 })
    softTone(ac, { freq: 880, start: 0.12, dur: 0.8, gain: 0.06 })
  },
  // Tirar carta: swoosh a subir (a carta vem para a mão).
  draw: (ac) => swoosh(ac, { from: 500, to: 2600, dur: 0.3, gain: 0.18 }),
  // Descartar: swoosh a descer, a pousar na mesa.
  discard: (ac) => swoosh(ac, { from: 2400, to: 450, dur: 0.32, gain: 0.18 }),
  // Abrir / encaixar: swoosh largo e uma nota leve por cima.
  meld: (ac) => {
    swoosh(ac, { from: 700, to: 1800, dur: 0.42, gain: 0.15, q: 0.8 })
    softTone(ac, { freq: 784, start: 0.18, dur: 0.6, gain: 0.04 })
  },
}

/** Som ligado/desligado (guardado neste aparelho) e função para tocar. */
export function useSound() {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(KEY) !== '0')
  const enabledRef = useRef(enabled)
  useEffect(() => {
    enabledRef.current = enabled
    localStorage.setItem(KEY, enabled ? '1' : '0')
  }, [enabled])
  const play = useRef((name) => {
    if (!enabledRef.current) return
    const ac = audio()
    if (ac && SOUNDS[name]) SOUNDS[name](ac)
  }).current
  return { enabled, toggle: () => setEnabled((e) => !e), play }
}

/** Toca `name` quando `value` muda (não na primeira vez que aparece). */
export function useSoundOnChange(value, name, play, when = () => true) {
  const previous = useRef(undefined)
  useEffect(() => {
    if (value === undefined || value === null) return
    if (previous.current !== undefined && previous.current !== value && when(previous.current, value))
      play(name)
    previous.current = value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
}
