import { useQuery } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import { PlayingCard } from '../../../components/PlayingCard.jsx'
import { WinnerBanner } from '../../../components/WinnerBanner.jsx'
import { ROUNDS, TOTAL_ROUNDS } from '../../../data/rounds.js'
import { BackButton } from '../../../components/BackButton.jsx'

/** Fim de ronda (todos veem as mãos e os pontos) e fim de jogo. */
export function RoundEnd({ roomCode, isHost, finished, onNext, busy, onExit, rematchCode, onRematch }) {
  const result = useQuery(api.game.getRoundResult, { code: roomCode })
  if (!result) return <p className="pt-24 text-center font-body text-paper/70">A contar pontos…</p>

  const winner = result.players.find((p) => p.id === result.winnerId)
  const standings = [...result.players].sort((a, b) => a.total - b.total)
  const isLastRound = result.roundIndex + 1 >= TOTAL_ROUNDS

  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-5 pt-6">
      <div className="mb-4">
        <BackButton onClick={onExit} />
      </div>
      {finished ? (
        <>
          <p className="text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold-light">
            Fim do jogo
          </p>
          <div className="mt-4">
            <WinnerBanner
              winners={standings.filter((p) => p.total === standings[0].total).map((p) => p.name)}
            />
          </div>
        </>
      ) : (
        <header className="text-center">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold-light">
            Ronda {result.roundIndex + 1} · {ROUNDS[result.roundIndex].combination}
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold text-paper">
            {winner?.name ?? 'Alguém'} fechou! 🎉
          </h1>
        </header>
      )}

      <ul className="mt-6 space-y-2">
        {standings.map((p) => (
          <li key={p.id} className="rounded-card bg-paper p-3 shadow-card">
            <div className="flex items-baseline justify-between">
              <span className="font-display font-semibold text-ink">{p.name}</span>
              <span className="font-body text-sm text-ink-soft">
                {!finished && (
                  <span className={p.roundPoints === 0 ? 'font-semibold text-felt' : 'text-garnet'}>
                    +{p.roundPoints}
                  </span>
                )}
                <span className="ml-3 font-semibold tabular-nums text-ink">{p.total} pts</span>
              </span>
            </div>
            {!finished && p.hand.length > 0 && (
              <div className="mt-2 flex">
                {p.hand.map((c, i) => (
                  <PlayingCard key={c.id} card={c} className={`w-8 ${i === 0 ? '' : '-ml-3'}`} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* Fica sempre visível em baixo, mesmo com muitos jogadores na lista. */}
      <div className="sticky bottom-0 -mx-5 mt-auto bg-gradient-to-t from-felt via-felt/95 to-transparent px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
        {finished ? (
          <div className="space-y-3">
            <button type="button" disabled={busy} onClick={onRematch} className="btn-primary">
              {rematchCode ? 'Entrar na revanche' : 'Jogar outra vez'}
            </button>
            {rematchCode && (
              <p className="text-center font-body text-sm text-gold-light">
                Já há uma revanche à vossa espera (sala {rematchCode}).
              </p>
            )}
            <button type="button" onClick={onExit} className="btn-secondary border-paper/40 text-paper">
              Sair
            </button>
          </div>
        ) : isHost ? (
          <button type="button" disabled={busy} onClick={onNext} className="btn-primary">
            {isLastRound ? 'Ver resultado final' : `Começar ronda ${result.roundIndex + 2}`}
          </button>
        ) : (
          <p className="text-center font-body text-paper/70">À espera do anfitrião para continuar…</p>
        )}
      </div>
    </div>
  )
}
