import { useState } from 'react'
import { PlayingCard } from '../../../components/PlayingCard.jsx'

/** Combinação em grande, num popup (tocar fora ou em "Fechar" fecha). */
function MeldViewer({ meld, ownerName, mine, onClose }) {
  const kind = meld.kind === 'seq' ? 'Sequência' : 'Trio'
  const title = mine ? (meld.kind === 'seq' ? 'A tua sequência' : 'O teu trio') : `${kind} de ${ownerName}`
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-ink/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-card bg-felt p-4 shadow-stack ring-1 ring-paper/20"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-baseline justify-between">
          <p className="font-display text-lg font-semibold text-paper">{title}</p>
          <p className="font-body text-xs text-paper/60">{meld.cards.length} cartas</p>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {meld.cards.map((card) => (
            <PlayingCard key={card.id} card={card} className="w-[4.5rem]" />
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 min-h-11 w-full rounded-full border-2 border-paper/40 py-2.5 font-display font-semibold text-paper active:bg-paper/10"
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
