import { WinnerBanner } from '../components/WinnerBanner.jsx'
import { ScoreTable } from '../components/ScoreTable.jsx'
import { getWinners } from '../logic/scoring.js'

export function ResultScreen({ game, onNewGame, onViewHistory, onViewRules }) {
  const winners = getWinners(game)

  return (
    <div className="mx-auto min-h-svh max-w-md px-5 py-10">
      <p className="text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold-light">
        Fim do jogo
      </p>
      <h1 className="mt-1 text-center font-display text-3xl font-bold text-paper">Trincas</h1>

      <div className="mt-6">
        <WinnerBanner winners={winners} />
      </div>

      <div className="mt-6">
        <ScoreTable game={game} />
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <button
          type="button"
          onClick={onNewGame}
          className="w-full rounded-full bg-garnet px-4 py-4 font-display text-lg font-semibold text-paper shadow-card"
        >
          Novo jogo
        </button>
        <div className="flex items-center justify-center gap-5">
          <button
            type="button"
            onClick={onViewHistory}
            className="font-body text-sm font-medium text-paper/70 underline underline-offset-4"
          >
            Ver histórico
          </button>
          <button
            type="button"
            onClick={onViewRules}
            className="font-body text-sm font-medium text-paper/70 underline underline-offset-4"
          >
            Ver regras
          </button>
        </div>
      </div>
    </div>
  )
}
