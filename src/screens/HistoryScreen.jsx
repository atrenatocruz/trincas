import { computeStandings, getWinners } from '../logic/scoring.js'
import { BackButton } from '../components/BackButton.jsx'

export function HistoryScreen({ history, onBack }) {
  return (
    <div className="mx-auto min-h-screen-safe max-w-md px-5 pb-10 pt-6">
      <BackButton onClick={onBack}>Voltar</BackButton>
      <h1 className="mt-5 font-display text-3xl font-bold text-paper">Histórico</h1>

      {history.length === 0 ? (
        <p className="mt-6 font-body text-paper/70">
          Os jogos que marcares neste telemóvel aparecem aqui quando terminarem.
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {history.map((game) => {
            const winners = getWinners(game)
            const standings = computeStandings(game)
            const date = new Date(game.finishedAt ?? game.updatedAt)

            return (
              <li key={game.id} className="rounded-card bg-paper p-5 shadow-card">
                <p className="font-body text-xs font-medium uppercase tracking-wide text-ink-soft">
                  {date.toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' })}
                </p>
                <p className="mt-1 font-display text-lg font-semibold text-ink">
                  {winners.length > 1 ? `Empate: ${winners.join(' & ')}` : `${winners[0]} venceu`} 🏆
                </p>
                <ul className="mt-3 space-y-1">
                  {standings.map(({ player, total }) => (
                    <li key={player.id} className="flex justify-between font-body text-sm text-ink-soft">
                      <span>{player.name}</span>
                      <span className="font-semibold tabular-nums text-ink">{total}</span>
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
