import { computeStandings, getWinners } from '../logic/scoring.js'

export function HistoryScreen({ history, onBack }) {
  return (
    <div className="mx-auto min-h-svh max-w-md px-5 py-10">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-paper">Histórico</h1>
        <button
          type="button"
          onClick={onBack}
          className="font-body text-sm font-medium text-paper/70 underline underline-offset-4"
        >
          Voltar
        </button>
      </div>

      {history.length === 0 ? (
        <p className="mt-8 font-body text-paper/70">Ainda não há jogos terminados.</p>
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
