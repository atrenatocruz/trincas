import { useLayoutEffect, useRef, useState } from 'react'
import { PlayingCard } from '../../../components/PlayingCard.jsx'

// Animações das cartas: quando o estado muda (tirar, descartar, dar cartas, pousar na mesa),
// uma cópia da carta voa da origem para o destino e só aí aparece a carta verdadeira.

const DURATION = 580
// Curva tipo iOS: arranca depressa e pousa devagar.
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const KEEP_RECTS_MS = 3000

const q = (selector) => document.querySelector(selector)
const rectOf = (el) => (el ? el.getBoundingClientRect() : null)
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Cartas largadas com o dedo (no descarte ou na mão): ficam onde foram largadas até o servidor
// responder, e a animação parte desse sítio. Chave: id da carta, ou 'draw' para a próxima carta tirada.
const held = new Map()
export function holdCard(key, rect, release) {
  releaseHold(key)
  const timer = setTimeout(() => releaseHold(key), 3000)
  held.set(key, { rect, release, timer })
}
export function releaseHold(key) {
  const h = held.get(key)
  if (!h) return null
  held.delete(key)
  clearTimeout(h.timer)
  h.release?.()
  return h.rect
}

/** Carta pequena no centro da etiqueta de um jogador (para onde vão as cartas dos outros). */
function chipRect(playerId) {
  const r = rectOf(q(`[data-player-chip="${playerId}"]`))
  if (!r) return null
  const w = 26
  return {
    left: r.left + r.width / 2 - w / 2,
    top: r.top + r.height / 2 - (w * 1.4) / 2,
    width: w,
    height: w * 1.4,
  }
}

/** Esconde a carta verdadeira enquanto a cópia voa; quando chega, mostra-a com um pequeno assentar. */
function hideUntil(el) {
  if (!el) return () => {}
  el.style.visibility = 'hidden'
  return () => {
    el.style.visibility = ''
    // Carta da mão: anima a caixa da carta; descarte/mesa: o botão à volta (nunca o SVG).
    land(el.tagName === 'svg' ? el.closest('[data-pile]') : el.querySelector('[data-card-face]'))
  }
}

function land(el) {
  el?.animate(
    [{ transform: 'scale(1.07) translateY(-3px)' }, { transform: 'scale(0.985)' }, { transform: 'none' }],
    { duration: 260, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' },
  )
}

/** A etiqueta do jogador "recebe" a carta: um pulo curto. */
function bump(playerId) {
  q(`[data-player-chip="${playerId}"]`)?.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
    { duration: 300, easing: 'ease-out' },
  )
}

export function useCardFlights(roomState, myHand, myPlayerId) {
  const [flights, setFlights] = useState([])
  const prev = useRef(null)
  const handRects = useRef(new Map()) // id -> { rect, gone }
  const discards = useRef(new Map()) // cartas que já estiveram no topo do descarte nesta ronda

  useLayoutEffect(() => {
    if (!roomState || !myHand) return
    const round = roomState.roundIndex
    if (prev.current?.round !== round) discards.current = new Map()
    const top = roomState.discardTop
    const topIsNew = top && !discards.current.has(top.id)
    if (top) discards.current.set(top.id, top)

    const snap = {
      round,
      handIds: new Set(myHand.map((c) => c.id)),
      discardId: top?.id ?? null,
      discardCard: top ?? null,
      counts: new Map(roomState.players.map((p) => [p.id, p.handCount])),
      tableIds: new Set(roomState.melds.flatMap((m) => m.cards.map((c) => c.id))),
    }
    const p = prev.current
    prev.current = snap
    const now = Date.now()

    const next = []
    const add = (f) => next.push({ ...f, id: `${now}-${next.length}-${Math.random()}` })

    if (p && roomState.status === 'in_progress' && !reducedMotion()) {
      const sameRound = p.round === round
      const stock = rectOf(q('[data-pile="stock"] svg'))
      const discardEl = q('[data-pile="discard"] svg')
      const discardRect = rectOf(discardEl) ?? rectOf(q('[data-pile="discard"]'))

      // 1. Cartas novas na minha mão: do descarte (se lá estiveram) ou do baralho, a virar.
      const added = myHand.filter((c) => !p.handIds.has(c.id))
      added.forEach((card, i) => {
        const el = q(`[data-hand-card="${card.id}"]`)
        const to = rectOf(el)
        const fromDiscard = sameRound && discards.current.has(card.id)
        const dropped = i === 0 && added.length <= 2 ? releaseHold('draw') : null
        const from = dropped ?? (fromDiscard ? discardRect : stock)
        if (!to || !from) return
        add({ card, flip: !fromDiscard, from, to, delay: i * 70, onDone: hideUntil(el) })
      })

      // 2. Carta nova no descarte: da minha mão, da etiqueta de quem descartou, ou do baralho (início da ronda).
      if (topIsNew && discardEl) {
        const owner = roomState.discardTopOwnerId
        const live = rectOf(q(`[data-hand-card="${top.id}"]`))
        const dropped = releaseHold(top.id)
        const from =
          owner === myPlayerId
            ? (dropped ?? live ?? handRects.current.get(top.id)?.rect)
            : owner
              ? chipRect(owner)
              : stock
        if (from) add({ card: top, flip: !owner, from, to: discardRect, onDone: hideUntil(discardEl) })
      }

      // 3. Os outros tiram cartas: do descarte ou do baralho para a etiqueta deles.
      if (sameRound) {
        const discardTaken = p.discardId && snap.discardId !== p.discardId && !topIsNew
        let takenShown = false
        for (const player of roomState.players) {
          if (player.id === myPlayerId) continue
          const gained = player.handCount - (p.counts.get(player.id) ?? player.handCount)
          if (gained <= 0) continue
          const to = chipRect(player.id)
          if (!to) continue
          for (let k = 0; k < gained; k++) {
            const fromDiscard = discardTaken && !takenShown
            if (fromDiscard) takenShown = true
            const from = fromDiscard ? discardRect : stock
            if (!from) continue
            add({
              card: fromDiscard ? p.discardCard : null,
              from,
              to,
              delay: k * 90,
              fade: true,
              onDone: () => bump(player.id),
            })
          }
        }

        // 4. Cartas novas na mesa: das minhas cartas (onde estavam) ou da etiqueta de quem as pousou.
        for (const meld of roomState.melds) {
          meld.cards.forEach((card, i) => {
            if (p.tableIds.has(card.id)) return
            const el = q(`[data-table-card="${card.id}"]`)
            const to = rectOf(el)
            const from =
              meld.ownerId === myPlayerId
                ? (handRects.current.get(card.id)?.rect ?? null)
                : chipRect(meld.ownerId)
            if (!to || !from) return
            add({ card, from, to, delay: i * 50, onDone: hideUntil(el) })
          })
        }
      }
    }

    // Onde estão as minhas cartas agora (as que saíram ficam uns segundos, para saber de onde voam).
    const rects = new Map()
    for (const card of myHand) {
      const r = rectOf(q(`[data-hand-card="${card.id}"]`))
      if (r) rects.set(card.id, { rect: r, gone: null })
    }
    for (const [id, v] of handRects.current) {
      if (rects.has(id)) continue
      const gone = v.gone ?? now
      if (now - gone < KEEP_RECTS_MS) rects.set(id, { ...v, gone })
    }
    handRects.current = rects

    if (next.length) setFlights((fs) => [...fs, ...next])
  }, [roomState, myHand, myPlayerId])

  const done = (id) => setFlights((fs) => fs.filter((f) => f.id !== id))
  return <FlightLayer flights={flights} onDone={done} />
}

function FlightLayer({ flights, onDone }) {
  return flights.map((f) => <Flight key={f.id} flight={f} onDone={onDone} />)
}

function Flight({ flight, onDone }) {
  const outer = useRef(null)
  const lift = useRef(null)
  const inner = useRef(null)
  const { from, to, delay = 0, flip, fade, card } = flight

  useLayoutEffect(() => {
    const dx = from.left - to.left
    const dy = from.top - to.top
    const s = from.width / to.width
    const distance = Math.hypot(dx, dy)
    const timing = { duration: DURATION, delay, fill: 'both' }

    // Caminho: da origem ao destino, com a curva suave (e a mudar de tamanho).
    const move = outer.current.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 1 },
        ...(fade ? [{ opacity: 1, offset: 0.6 }] : []),
        { transform: 'translate(0, 0) scale(1)', opacity: fade ? 0 : 1 },
      ],
      { ...timing, easing: EASE },
    )
    // Por cima do caminho: a carta levanta (arco), inclina e endireita ao pousar.
    const height = Math.min(70, 14 + distance * 0.12) / Math.max(s, 1)
    lift.current.animate(
      [
        { transform: 'translateY(0) rotate(-7deg) scale(1)', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
        {
          transform: `translateY(${-height}px) rotate(3deg) scale(1.06)`,
          offset: 0.38,
          easing: 'cubic-bezier(0.5, 0, 0.3, 1)',
        },
        { transform: 'translateY(0) rotate(0deg) scale(1)' },
      ],
      timing,
    )
    if (flip) {
      inner.current.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], {
        ...timing,
        easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
      })
    }
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      flight.onDone?.()
      onDone(flight.id)
    }
    move.onfinish = finish
    // Se a aba ficar em segundo plano a animação pode não acabar: garante que a carta aparece.
    const safety = setTimeout(finish, DURATION + delay + 600)
    return () => clearTimeout(safety)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      ref={outer}
      aria-hidden="true"
      className="pointer-events-none fixed z-40"
      style={{
        left: to.left,
        top: to.top,
        width: to.width,
        transformOrigin: 'top left',
        willChange: 'transform',
      }}
    >
      <div ref={lift} style={{ perspective: 700, willChange: 'transform' }}>
        <div ref={inner} className="relative" style={{ transformStyle: 'preserve-3d' }}>
          {card ? (
            <div style={{ backfaceVisibility: 'hidden' }}>
              <PlayingCard card={card} className="w-full drop-shadow-xl" />
            </div>
          ) : (
            <PlayingCard faceDown className="w-full drop-shadow-xl" />
          )}
          {card && flip && (
            <div
              className="absolute inset-0"
              style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
            >
              <PlayingCard faceDown className="w-full" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
