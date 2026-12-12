import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PlayingCard } from '../../../components/PlayingCard.jsx'
import { cardName } from './cards.js'
import { useLargeText } from '../../../components/largeText.js'

const CARD_WIDTH = 68
const CARD_WIDTH_LARGE = 80 // modo texto maior
const MIN_VISIBLE = 22 // parte mínima de cada carta que fica à vista (área de toque)
const MAX_PER_ROW = 11 // a partir de 12 cartas, 2 filas: cartas mais à vista em telemóveis pequenos
const DRAG_THRESHOLD = 8 // px na horizontal antes de começar a arrastar (abaixo disso é um toque)

function useWidth(ref) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return width
}

/** Quantas filas e quantas cartas por fila: numa fila só cabem cartas com pelo menos MIN_VISIBLE à vista. */
function rowLayout(n, width, cardWidth) {
  if (!width || n === 0) return { perRow: Math.max(n, 1), rows: 1 }
  const fit = Math.max(1, Math.min(MAX_PER_ROW, Math.floor((width - cardWidth) / MIN_VISIBLE) + 1))
  const rows = Math.ceil(n / fit)
  return { perRow: Math.ceil(n / rows), rows }
}

/**
 * Mão em leque: as cartas sobrepõem-se só o necessário para caber; com muitas cartas, passa a 2 (ou mais) filas.
 * Tocar numa carta seleciona-a (sobe). Arrastar para os lados muda a ordem (`onMove`).
 * `blockedIds`: não se podem descartar.
 */
/** Está o dedo em cima do descarte? (com uma margem, para ser fácil acertar) */
function overDiscard(x, y) {
  const r = document.querySelector('[data-pile="discard"]')?.getBoundingClientRect()
  return Boolean(r && x > r.left - 24 && x < r.right + 24 && y > r.top - 24 && y < r.bottom + 24)
}
function markDiscard(on) {
  document.querySelector('[data-pile="discard"]')?.toggleAttribute('data-drop-hover', on)
}

export function Hand({
  cards,
  selectedIds,
  onToggle,
  onMove,
  onDropDiscard,
  newCardId,
  blockedIds = [],
  disabled = false,
}) {
  const ref = useRef(null)
  const width = useWidth(ref)
  const largeText = useLargeText()
  const [drag, setDrag] = useState(null) // { id, from, startX, startY, dx, dy, active }
  // Ao largar: a carta parte de onde o dedo a deixou (sem salto) e desliza para o lugar novo.
  const [settle, setSettle] = useState(null) // { id, x, y }
  const suppressClick = useRef(false)
  // Carta largada no descarte: fica escondida enquanto o servidor responde (a animação mostra-a a voar).
  const [droppedId, setDroppedId] = useState(null)
  const dragActive = useRef(false)

  // Enquanto se arrasta, o browser não pode começar a fazer scroll (isso cancelava o arrasto).
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const block = (e) => dragActive.current && e.cancelable && e.preventDefault()
    el.addEventListener('touchmove', block, { passive: false })
    return () => el.removeEventListener('touchmove', block)
  }, [])

  // Quando entram, saem ou se reordenam cartas, as outras deslizam para o lugar novo (em vez de saltar).
  const lastPos = useRef(new Map())
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const next = new Map()
    const animate = !drag && !settle && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    for (const button of el.querySelectorAll('[data-hand-card]')) {
      const id = button.dataset.handCard
      const pos = { x: button.offsetLeft, y: button.offsetTop }
      next.set(id, pos)
      const before = lastPos.current.get(id)
      if (!animate || !before) continue
      const dx = before.x - pos.x
      const dy = before.y - pos.y
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
      button
        .querySelector('[data-card-face]')
        ?.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
          duration: 340,
          easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
        })
    }
    lastPos.current = next
  })

  useEffect(() => {
    if (!settle) return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setSettle(null)))
    return () => cancelAnimationFrame(id)
  }, [settle])
  const n = cards.length
  const cardWidth = largeText ? CARD_WIDTH_LARGE : CARD_WIDTH
  const { perRow } = rowLayout(n, width, cardWidth)
  // As filas têm todas o mesmo espaçamento (o da fila mais cheia), para as cartas alinharem.
  const step =
    perRow > 1 && width
      ? Math.max(MIN_VISIBLE, Math.min(cardWidth + 4, (width - cardWidth) / (perRow - 1)))
      : 0
  const rowOf = (i) => Math.floor(i / perRow)
  const rows = []
  for (let start = 0; start < n; start += perRow)
    rows.push(cards.slice(start, start + perRow).map((c, k) => [c, start + k]))

  const multiRow = rows.length > 1
  // Arrastar em qualquer direção: com várias filas, ou quando se pode largar a carta no descarte.
  const freeDrag = multiRow || Boolean(onDropDiscard)
  const rowHeight = cardWidth * 1.4 + 4 // altura da carta (100×140) + espaço entre filas
  // Posição de cada lugar (relativa), para mover cartas entre filas. Filas mais curtas ficam centradas.
  function pos(i) {
    const row = rowOf(i)
    const len = Math.min(perRow, n - row * perRow)
    return { x: ((perRow - len) * step) / 2 + (i - row * perRow) * step, y: row * rowHeight }
  }

  // Lugar onde a carta cai: o mais perto de onde ela está (em qualquer direção, também noutra fila).
  let target = null
  if (drag?.active && step && onMove) {
    const start = pos(drag.from)
    const row = Math.max(0, Math.min(rows.length - 1, Math.round((start.y + drag.dy) / rowHeight)))
    const len = Math.min(perRow, n - row * perRow)
    const offset = ((perRow - len) * step) / 2
    const col = Math.max(0, Math.min(len - 1, Math.round((start.x + drag.dx - offset) / step)))
    target = Math.max(0, Math.min(n - 1, row * perRow + col))
  }

  function onPointerDown(e, index, id) {
    suppressClick.current = false // um toque novo nunca é o fim de um arrasto antigo
    if (disabled || (!onMove && !onDropDiscard) || e.button > 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setSettle(null)
    setDrag({ id, from: index, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0, active: false })
  }
  function onPointerMove(e) {
    if (!drag) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    // Numa fila só, o arrasto começa na horizontal (o vertical continua a fazer scroll); com várias filas, em qualquer direção.
    const moved = freeDrag ? Math.hypot(dx, dy) : Math.abs(dx)
    if (!drag.active && moved < DRAG_THRESHOLD) return
    dragActive.current = true
    if (onDropDiscard) markDiscard(overDiscard(e.clientX, e.clientY))
    setDrag({ ...drag, dx, dy: freeDrag ? dy : Math.max(-40, Math.min(12, dy)), active: true })
  }
  function endDrag() {
    dragActive.current = false
    markDiscard(false)
    setDrag(null)
  }
  function onPointerUp(e) {
    if (!drag) return
    if (drag.active && onDropDiscard && overDiscard(e.clientX, e.clientY)) {
      suppressClick.current = true
      const id = drag.id
      const rect = e.currentTarget.querySelector('[data-card-face]').getBoundingClientRect()
      setDroppedId(id)
      endDrag()
      onDropDiscard(id, rect).then((ok) => {
        if (!ok) setDroppedId(null)
      })
      return
    }
    if (drag.active) {
      suppressClick.current = true
      if (!onMove) {
        endDrag()
        return
      }
      const to = target ?? drag.from
      // No sítio novo, a carta começa exatamente onde estava no ecrã e desliza para o lugar.
      const a = pos(drag.from)
      const b = pos(to)
      setSettle({ id: drag.id, x: a.x + drag.dx - b.x, y: a.y + drag.dy - 10 - b.y })
      if (to !== drag.from) onMove(drag.id, to)
    }
    endDrag()
  }

  // Durante o arrasto, as outras cartas abrem espaço onde a carta vai cair.
  function shiftFor(i) {
    const none = { x: 0, y: 0 }
    if (target === null || i === drag.from) return none
    let next = i
    if (drag.from < target && i > drag.from && i <= target) next = i - 1
    else if (drag.from > target && i < drag.from && i >= target) next = i + 1
    if (next === i) return none
    const a = pos(i)
    const b = pos(next)
    return { x: b.x - a.x, y: b.y - a.y }
  }

  return (
    <div ref={ref} data-hand-zone className="hand-zone space-y-1 px-3 pt-5">
      {rows.map((row, r) => (
        <div key={r} className="flex justify-center">
          {row.map(([card, i], k) => {
            const selected = selectedIds.includes(card.id)
            const dragging = drag?.active && drag.id === card.id
            const settling = settle?.id === card.id
            const restY = selected ? -16 : 0
            const shift = dragging || settling ? null : shiftFor(i)
            const x = dragging ? drag.dx : settling ? settle.x : shift.x
            const y = dragging ? drag.dy - 10 : settling ? settle.y : restY + shift.y
            return (
              <button
                key={card.id}
                data-hand-card={card.id}
                type="button"
                disabled={disabled}
                onPointerDown={(e) => onPointerDown(e, i, card.id)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={endDrag}
                onClick={() => {
                  if (suppressClick.current) {
                    suppressClick.current = false
                    return
                  }
                  onToggle(card.id)
                }}
                aria-pressed={selected}
                aria-label={cardName(card)}
                style={{
                  marginLeft: k === 0 ? 0 : step - cardWidth,
                  width: cardWidth,
                  transform: `translate(${x}px, ${y}px)${dragging ? ' scale(1.06)' : ''}`,
                  // Ao largar, tudo fica no sítio num frame sem animação; depois só a carta largada desliza.
                  transition: dragging || settle ? 'none' : 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                  zIndex: dragging || settling ? 50 : undefined,
                  willChange: drag ? 'transform' : undefined,
                  touchAction: onMove || onDropDiscard ? (freeDrag ? 'none' : 'pan-y') : undefined,
                  visibility: card.id === droppedId ? 'hidden' : undefined,
                }}
                className="relative shrink-0 select-none"
              >
                {/* As animações mexem nesta caixa, nunca no SVG: no iPhone, animar o SVG
                    diretamente às vezes deixa a carta por pintar (só o contorno). */}
                <div data-card-face className="pointer-events-none">
                  <PlayingCard
                    card={card}
                    className={`w-full rounded-md ${selected ? 'ring-2 ring-gold-light' : ''} ${
                      blockedIds.includes(card.id) ? 'opacity-70' : ''
                    } ${dragging ? 'shadow-stack' : ''}`}
                  />
                </div>
                {card.id === newCardId && (
                  <span className="absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-gold-light shadow" />
                )}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
