import { useRef, useState } from 'react'
import { PlayingCard } from '../../../components/PlayingCard.jsx'
import { holdCard, releaseHold } from './cardFlights.jsx'

const THRESHOLD = 8

function handZoneHit(y) {
  const zone = document.querySelector('[data-hand-zone]')
  return Boolean(zone && y > zone.getBoundingClientRect().top - 40)
}
function markHand(on) {
  document.querySelector('[data-hand-zone]')?.toggleAttribute('data-drop-hover', on)
}

/**
 * Arrastar uma carta do baralho ou do descarte e largá-la na mão para a tirar.
 * Um toque simples continua a funcionar como antes (o onClick do monte).
 * `canDrag(kind)` diz se se pode tirar desse monte agora; `onDrop(kind)` tira a carta (devolve true/false).
 */
export function usePileDrag({ canDrag, onDrop }) {
  const [ghost, setGhost] = useState(null) // { kind, card, left, top, width, phase: 'drag' | 'held' | 'back' }
  const drag = useRef(null)
  const suppressClick = useRef(false)

  function reset() {
    drag.current = null
    markHand(false)
  }

  const handlers = (kind, card) => ({
    onPointerDown(e) {
      suppressClick.current = false
      if (!canDrag(kind) || e.button > 0) return
      const r = (e.currentTarget.querySelector('svg') ?? e.currentTarget).getBoundingClientRect()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { kind, card, r, sx: e.clientX, sy: e.clientY, active: false }
    },
    onPointerMove(e) {
      const d = drag.current
      if (!d) return
      const dx = e.clientX - d.sx
      const dy = e.clientY - d.sy
      if (!d.active && Math.hypot(dx, dy) < THRESHOLD) return
      d.active = true
      d.left = d.r.left + dx
      d.top = d.r.top + dy
      const over = handZoneHit(e.clientY)
      markHand(over)
      setGhost({ kind, card, left: d.left, top: d.top, width: d.r.width, phase: 'drag', over })
    },
    async onPointerUp(e) {
      const d = drag.current
      reset()
      if (!d?.active) return
      suppressClick.current = true
      if (!handZoneHit(e.clientY)) {
        // Largou fora da mão: a carta volta para o monte.
        setGhost((g) => g && { ...g, left: d.r.left, top: d.r.top, phase: 'back' })
        setTimeout(() => setGhost(null), 260)
        return
      }
      setGhost((g) => g && { ...g, phase: 'held' })
      const rect = { left: d.left, top: d.top, width: d.r.width, height: d.r.height }
      holdCard('draw', rect, () => setGhost(null))
      const ok = await onDrop(kind)
      if (!ok) releaseHold('draw')
    },
    onPointerCancel() {
      reset()
      setGhost(null)
    },
    onClickCapture(e) {
      if (!suppressClick.current) return
      suppressClick.current = false
      e.preventDefault()
      e.stopPropagation()
    },
    style: canDrag(kind) ? { touchAction: 'none' } : undefined,
  })

  const layer = ghost && (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-40"
      style={{
        left: ghost.left,
        top: ghost.top,
        width: ghost.width,
        transform: ghost.phase === 'back' ? 'none' : `rotate(-5deg) scale(${ghost.over ? 0.92 : 1.06})`,
        transition:
          ghost.phase === 'back'
            ? 'left 240ms cubic-bezier(0.32, 0.72, 0, 1), top 240ms cubic-bezier(0.32, 0.72, 0, 1), transform 240ms'
            : 'transform 160ms ease-out',
      }}
    >
      <PlayingCard
        card={ghost.kind === 'discard' ? ghost.card : undefined}
        faceDown={ghost.kind === 'stock'}
        className="w-full drop-shadow-2xl"
      />
    </div>
  )

  return {
    handlers,
    layer,
    draggingKind: ghost?.phase === 'drag' || ghost?.phase === 'held' ? ghost.kind : null,
  }
}

/** Carta da mão largada no descarte, parada onde foi largada até o servidor responder. */
export function HeldCard({ held }) {
  if (!held) return null
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-40"
      style={{ left: held.rect.left, top: held.rect.top, width: held.rect.width }}
    >
      <PlayingCard card={held.card} className="w-full drop-shadow-2xl" />
    </div>
  )
}
