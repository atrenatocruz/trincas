import { useEffect, useRef, useState } from 'react'
import { PlayingCard } from '../../../components/PlayingCard.jsx'
import { cardName } from './cards.js'

const CARD_WIDTH = 68
const MIN_VISIBLE = 22 // parte mínima de cada carta que fica à vista (área de toque)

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

/**
 * Mão em leque numa só linha: as cartas sobrepõem-se só o necessário para caber.
 * Tocar numa carta seleciona-a (sobe). `blockedIds`: não se podem descartar.
 */
export function Hand({ cards, selectedIds, onToggle, newCardId, blockedIds = [], disabled = false }) {
  const ref = useRef(null)
  const width = useWidth(ref)
  const n = cards.length
  const step =
    n > 1 && width ? Math.max(MIN_VISIBLE, Math.min(CARD_WIDTH + 4, (width - CARD_WIDTH) / (n - 1))) : 0
  const cardWidth =
    step === MIN_VISIBLE && width ? Math.min(CARD_WIDTH, width - MIN_VISIBLE * (n - 1)) : CARD_WIDTH

  return (
    <div ref={ref} className="flex justify-center px-3 pt-5">
      {cards.map((card, i) => {
        const selected = selectedIds.includes(card.id)
        return (
          <button
            key={card.id}
            type="button"
            disabled={disabled}
            onClick={() => onToggle(card.id)}
            aria-pressed={selected}
            aria-label={cardName(card)}
            style={{ marginLeft: i === 0 ? 0 : step - cardWidth, width: cardWidth }}
            className={`relative shrink-0 transition-transform duration-150 ${selected ? '-translate-y-4' : ''}`}
          >
            <PlayingCard
              card={card}
              className={`w-full rounded-md ${selected ? 'ring-2 ring-gold-light' : ''} ${
                blockedIds.includes(card.id) ? 'opacity-70' : ''
              }`}
            />
            {card.id === newCardId && (
              <span className="absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-gold-light shadow" />
            )}
          </button>
        )
      })}
    </div>
  )
}
