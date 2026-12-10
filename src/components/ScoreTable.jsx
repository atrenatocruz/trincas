import { ROUNDS } from '../data/rounds.js'
import { totalForPlayer } from '../logic/scoring.js'

export function ScoreTable({ game }) {
  return (
    <div className="overflow-x-auto rounded-card bg-paper shadow-card">
      <table className="w-full min-w-[420px] text-left font-body text-sm">
        <thead>
          <tr className="border-b border-ink/10 text-ink-soft">
            <th className="sticky left-0 border-r border-ink/10 bg-paper px-3 py-2 font-semibold">Jogador</th>
            {ROUNDS.map((round) => (
              <th
                key={round.number}
                className={`px-2 py-2 text-center font-semibold ${
                  round.number - 1 === game.currentRoundIndex ? 'text-garnet' : ''
                }`}
              >
                R{round.number}
              </th>
            ))}
            <th className="sticky right-0 border-l border-ink/10 bg-paper px-3 py-2 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody>
          {game.players.map((player) => (
            <tr key={player.id} className="border-b border-ink/5 last:border-0">
              <td className="sticky left-0 max-w-[7rem] truncate border-r border-ink/10 bg-paper px-3 py-2 font-semibold text-ink">
                {player.name}
              </td>
              {player.scoresByRound.map((score, i) => (
                <td
                  key={i}
                  className={`px-2 py-2 text-center tabular-nums ${
                    i === game.currentRoundIndex ? 'font-semibold text-garnet' : 'text-ink-soft'
                  }`}
                >
                  {score === null ? '–' : score}
                </td>
              ))}
              <td className="sticky right-0 border-l border-ink/10 bg-paper px-3 py-2 text-right font-display font-semibold tabular-nums text-ink">
                {totalForPlayer(player)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
