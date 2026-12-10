import { PlayingCard } from '../../../components/PlayingCard.jsx'

/** Combinações na mesa, agrupadas por jogador. As que aceitam a carta selecionada ficam realçadas. */
export function Table({ melds, players, myPlayerId, highlightIds = [], onPickMeld, requirementText }) {
  if (melds.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <p className="font-display text-lg font-semibold text-paper/80">Ainda ninguém abriu</p>
        <p className="mt-1 font-body text-sm text-paper/60">Para abrir nesta ronda: {requirementText}.</p>
      </div>
    )
  }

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
                  disabled={!highlighted}
                  onClick={() => onPickMeld(meld.id)}
                  className={`flex rounded-lg p-1.5 pr-3 transition ${
                    highlighted ? 'bg-gold/30 ring-2 ring-gold-light animate-pulse' : 'bg-felt-dark/50'
                  }`}
                  aria-label={
                    highlighted ? `Encaixar aqui (${meld.kind === 'seq' ? 'sequência' : 'trio'})` : undefined
                  }
                >
                  {meld.cards.map((card, i) => (
                    <PlayingCard key={card.id} card={card} className={`w-11 ${i === 0 ? '' : '-ml-6'}`} />
                  ))}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
