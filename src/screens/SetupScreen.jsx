import { useState } from 'react'
import { PlayerListEditor } from '../components/PlayerListEditor.jsx'

export function SetupScreen({ onStart, onViewHistory, onViewRules, onPlayOnline, hasHistory }) {
  const [names, setNames] = useState(['', ''])
  const [error, setError] = useState('')

  function handleStart() {
    const trimmed = names.map((n) => n.trim()).filter(Boolean)
    if (trimmed.length < 2) {
      setError('São precisos pelo menos 2 jogadores.')
      return
    }
    onStart(trimmed)
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-6 py-10">
      <header className="mb-8 text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold-light">
          Trincas
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold text-paper">Quem joga hoje?</h1>
        <p className="mt-2 font-body text-paper/70">7 rondas. Quem tiver menos pontos, ganha.</p>
      </header>

      <div className="rounded-card bg-paper p-6 shadow-stack">
        <PlayerListEditor names={names} onChange={setNames} />
        {error && <p className="mt-3 font-body text-sm font-medium text-garnet">{error}</p>}
        <button
          type="button"
          onClick={handleStart}
          className="mt-6 w-full rounded-full bg-garnet px-4 py-4 font-display text-lg font-semibold text-paper shadow-card"
        >
          Começar jogo
        </button>
        <button
          type="button"
          onClick={onPlayOnline}
          className="mt-3 w-full rounded-full border-2 border-garnet px-4 py-4 font-display text-lg font-semibold text-garnet"
        >
          Jogar online
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <button
          type="button"
          onClick={onViewRules}
          className="font-body text-sm font-medium text-paper/70 underline underline-offset-4"
        >
          Ver regras do jogo
        </button>
        {hasHistory && (
          <button
            type="button"
            onClick={onViewHistory}
            className="font-body text-sm font-medium text-paper/70 underline underline-offset-4"
          >
            Ver histórico de jogos
          </button>
        )}
      </div>
    </div>
  )
}
