import { TrincasMark } from '../components/TrincasLogo.jsx'
import { WinnerBanner } from '../components/WinnerBanner.jsx'
import { ScoreTable } from '../components/ScoreTable.jsx'
import { getWinners } from '../logic/scoring.js'

export function ResultScreen({ game, onNewGame, onMenu }) {
  const winners = getWinners(game)

  return (
    <div className="mx-auto min-h-screen-safe max-w-md px-5 py-10">
      <p className="text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold-light">
        Fim do jogo
      </p>
      <TrincasMark className="mx-auto mt-3 h-14 w-14" />

      <div className="mt-6">
        <WinnerBanner winners={winners} />
      </div>

      <div className="mt-6">
        <ScoreTable game={game} />
      </div>

      <div className="mt-8 flex flex-col items-center gap-4">
        <button type="button" onClick={onNewGame} className="btn-primary">
          Novo jogo
        </button>
        <button type="button" onClick={onMenu} className="btn-link">
          Voltar ao menu
        </button>
      </div>
    </div>
  )
}
