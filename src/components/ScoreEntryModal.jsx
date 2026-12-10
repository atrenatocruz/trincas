import { useEffect, useState } from 'react'
import { ROUNDS } from '../data/rounds.js'

export function ScoreEntryModal({ game, roundIndex, onCancel, onSave }) {
  const round = ROUNDS[roundIndex]
  const [values, setValues] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    setValues(
      Object.fromEntries(
        game.players.map((player) => [player.id, player.scoresByRound[roundIndex] ?? '']),
      ),
    )
    setError('')
  }, [roundIndex, game])

  function handleChange(playerId, raw) {
    setValues((prev) => ({ ...prev, [playerId]: raw.replace(/[^0-9]/g, '') }))
  }

  function handleSave() {
    if (Object.values(values).some((v) => v === '')) {
      setError('Introduz os pontos de todos os jogadores.')
      return
    }
    const zeroCount = Object.values(values).filter((v) => Number(v) === 0).length
    if (zeroCount === 0) {
      setError('Tem de haver um jogador com 0 pontos — quem venceu a ronda.')
      return
    }
    if (zeroCount > 1) {
      setError('Só pode haver um jogador com 0 pontos — o vencedor da ronda.')
      return
    }
    const scoresByPlayerId = Object.fromEntries(
      Object.entries(values).map(([id, v]) => [id, Number(v)]),
    )
    onSave(scoresByPlayerId)
  }

  const hasHighValue = Object.values(values).some((v) => v !== '' && Number(v) > 100)

  return (
    <div
      className="fixed inset-0 z-50 overscroll-contain flex items-end justify-center bg-ink/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pontos da ronda ${round.number}`}
    >
      <div className="w-full max-w-md rounded-t-card bg-paper p-6 shadow-stack sm:rounded-card">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-garnet">
          Ronda {round.number} · {round.combination}
        </p>
        <h3 className="mt-1 font-display text-xl font-semibold text-ink">Pontos na mão</h3>

        <div className="mt-4 space-y-3">
          {game.players.map((player) => (
            <label key={player.id} className="flex items-center justify-between gap-3">
              <span className="font-body font-medium text-ink">{player.name}</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={values[player.id] ?? ''}
                onChange={(e) => handleChange(player.id, e.target.value)}
                placeholder="0"
                className="w-20 rounded-lg border border-ink/15 bg-white px-3 py-2 text-right font-body text-lg tabular-nums text-ink focus:border-garnet focus:outline-none"
              />
            </label>
          ))}
        </div>

        {error && <p className="mt-3 font-body text-sm font-medium text-garnet">{error}</p>}
        {!error && hasHighValue && (
          <p className="mt-3 font-body text-sm text-ink-soft">
            Valor invulgarmente alto — confirma que está correto.
          </p>
        )}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-full border border-ink/20 px-4 py-3 font-display font-semibold text-ink"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 rounded-full bg-garnet px-4 py-3 font-display font-semibold text-paper shadow-card"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  )
}
