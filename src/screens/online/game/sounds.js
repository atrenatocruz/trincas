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

function tone(ac, { freq, start = 0, dur = 0.12, type = 'sine', gain = 0.12, slideTo }) {
  const t = ac.currentTime + start
  const osc = ac.createOscillator()
  const vol = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  vol.gain.setValueAtTime(0.0001, t)
  vol.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  vol.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(vol).connect(ac.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function noise(ac, { dur = 0.08, gain = 0.08, freq = 2500 }) {
  const t = ac.currentTime
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
  const src = ac.createBufferSource()
  src.buffer = buffer
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  const vol = ac.createGain()
  vol.gain.value = gain
  src.connect(filter).connect(vol).connect(ac.destination)
  src.start(t)
}

const SOUNDS = {
  // A tua vez: dois toques a subir.
  turn: (ac) => {
    tone(ac, { freq: 660, dur: 0.16, gain: 0.14 })
    tone(ac, { freq: 990, start: 0.13, dur: 0.22, gain: 0.14 })
  },
  // Tirar carta: deslizar de papel.
  draw: (ac) => noise(ac, { dur: 0.1, gain: 0.12, freq: 3200 }),
  // Descartar: carta a bater na mesa.
  discard: (ac) => {
    noise(ac, { dur: 0.06, gain: 0.14, freq: 1400 })
    tone(ac, { freq: 180, dur: 0.08, gain: 0.08, type: 'triangle', slideTo: 120 })
  },
  // Abrir / encaixar: acorde curto.
  meld: (ac) => {
    tone(ac, { freq: 523, dur: 0.18, gain: 0.09, type: 'triangle' })
    tone(ac, { freq: 659, start: 0.06, dur: 0.18, gain: 0.09, type: 'triangle' })
    tone(ac, { freq: 784, start: 0.12, dur: 0.24, gain: 0.09, type: 'triangle' })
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
