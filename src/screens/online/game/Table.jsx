import { useState } from 'react'
import { PlayingCard } from '../../../components/PlayingCard.jsx'

const CARD_W = 78

/** Combinação em grande, num popup ao centro (tocar fora ou em "Fechar" fecha). */
function MeldViewer({ meld, ownerName, mine, onClose }) {
  const [closing, setClosing] = useState(false)
  const close = () => {
    if (closing) return
    setClosing(true)
    setTimeout(onClose, 220)
  }
  const kind = meld.kind === 'seq' ? 'Sequência' : 'Trio'
  const title = mine ? (meld.kind === 'seq' ? 'A tua sequência' : 'O teu trio') : `${kind} de ${ownerName}`
  const n = meld.cards.length
  // As cartas ficam numa fila; se não couberem, sobrepõem-se (como uma mão aberta).
  const width = Math.min(window.innerWidth - 32, 448) - 40
  const step = n > 1 ? Math.min(CARD_W + 8, (width - CARD_W) / (n - 1)) : 0

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overscroll-contain p-4 ${closing ? 'sheet-backdrop-out' : 'sheet-backdrop'}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={close}
    >
      <div
        className={`relative w-full max-w-md rounded-[1.75rem] border border-paper/15 bg-felt-dark/90 p-5 shadow-stack backdrop-blur-xl ${closing ? 'sheet-out' : 'sheet-in'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Fechar"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-paper/10 text-paper/80 transition-colors active:bg-paper/20"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <p className="pr-10 font-display text-xl font-bold text-paper">{title}</p>
        <p className="font-body text-xs font-medium uppercase tracking-wider text-gold-light/80">
          {n} cartas
        </p>
        <div className="mt-5 flex justify-center" style={{ height: CARD_W * 1.4 + 8 }}>
          {meld.cards.map((card, i) => (
            <div
              key={card.id}
              className="sheet-card shrink-0"
              style={{
                width: CARD_W,
                marginLeft: i === 0 ? 0 : step - CARD_W,
                animationDelay: `${120 + i * 40}ms`,
              }}
            >
              <PlayingCard card={card} className="w-full drop-shadow-lg" />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={close}
          className="mt-5 min-h-12 w-full rounded-full bg-paper/10 py-3 font-display font-semibold text-paper transition-colors active:bg-paper/20"
        >
          Fechar
        </button>
      </div>
    </div>
  )
}

/** Combinações na mesa, agrupadas por jogador. As que aceitam a carta selecionada ficam realçadas. */
export function Table({ melds, players, myPlayerId, highlightIds = [], onPickMeld, requirementText }) {
  const [viewingId, setViewingId] = useState(null)
  if (melds.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <p className="font-display text-lg font-semibold text-paper/80">Ainda ninguém abriu</p>
        <p className="mt-1 font-body text-sm text-paper/60">Para abrir nesta ronda: {requirementText}.</p>
      </div>
    )
  }

  const viewing = melds.find((m) => m.id === viewingId)
  const byOwner = players
    .map((p) => ({ player: p, melds: melds.filter((m) => m.ownerId === p.id) }))
    .filter((g) => g.melds.length > 0)

  return (
    <div className="space-y-3 px-4 py-3">
      {byOwner.map(({ player, melds: own }) => (
        <section key={player.id}>
          <p className="font-body text-xs font-semibold uppercase tracking-wide text-paper/60">
            {player.id === myPlayerId ? 'Tu' : player.name}
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            {own.map((meld) => {
              const highlighted = highlightIds.includes(meld.id)
              return (
                <button
                  key={meld.id}
                  type="button"
                  onClick={() => (highlighted ? onPickMeld(meld.id) : setViewingId(meld.id))}
                  className={`flex rounded-lg p-1.5 pr-3 transition ${
                    highlighted ? 'bg-gold/30 ring-2 ring-gold-light animate-pulse' : 'bg-felt-dark/50'
                  }`}
                  aria-label={
                    highlighted
                      ? `Encaixar aqui (${meld.kind === 'seq' ? 'sequência' : 'trio'})`
                      : `Ver ${meld.kind === 'seq' ? 'sequência' : 'trio'} em grande`
                  }
                >
                  {meld.cards.map((card, i) => (
                    <PlayingCard
                      key={card.id}
                      data-table-card={card.id}
                      card={card}
                      className={`w-11 ${i === 0 ? '' : '-ml-6'}`}
                    />
                  ))}
                </button>
              )
            })}
          </div>
        </section>
      ))}
      {viewing && (
        <MeldViewer
          meld={viewing}
          mine={viewing.ownerId === myPlayerId}
          ownerName={players.find((p) => p.id === viewing.ownerId)?.name ?? '…'}
          onClose={() => setViewingId(null)}
        />
      )}
    </div>
  )
}
