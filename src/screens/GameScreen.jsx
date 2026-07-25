import { useState } from 'react'
import { ROUNDS } from '../data/rounds.js'
import { RoundHeader } from '../components/RoundHeader.jsx'
import { ScoreTable } from '../components/ScoreTable.jsx'
import { ScoreEntryModal } from '../components/ScoreEntryModal.jsx'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'

export function GameScreen({
  game,
  onSubmitRoundScores,
  onGoToRound,
  onDiscardGame,
  onViewHistory,
  onViewRules,
}) {
  const [entryOpen, setEntryOpen] = useState(false)
  const [confirmingNewGame, setConfirmingNewGame] = useState(false)

  const roundIndex = game.currentRoundIndex
  const round = ROUNDS[roundIndex]
  const roundPlayed = game.players.every((p) => p.scoresByRound[roundIndex] !== null)

  return (
    <div className="mx-auto min-h-svh max-w-md px-5 py-8">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={onViewRules}
          className="font-body text-sm font-medium text-paper/70 underline underline-offset-4"
        >
          Regras
        </button>
        <button
          type="button"
          onClick={onViewHistory}
          className="font-body text-sm font-medium text-paper/70 underline underline-offset-4"
        >
          Histórico
        </button>
        <button
          type="button"
          onClick={() => setConfirmingNewGame(true)}
          className="font-body text-sm font-medium text-paper/70 underline underline-offset-4"
        >
          Novo jogo
        </button>
      </header>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onGoToRound(roundIndex - 1)}
          disabled={roundIndex === 0}
          className="rounded-full p-2 text-2xl text-paper/60 disabled:opacity-30"
          aria-label="Ronda anterior"
        >
          ‹
        </button>
        <RoundHeader round={round} />
        <button
          type="button"
          onClick={() => onGoToRound(roundIndex + 1)}
          disabled={roundIndex === ROUNDS.length - 1}
          className="rounded-full p-2 text-2xl text-paper/60 disabled:opacity-30"
          aria-label="Ronda seguinte"
        >
          ›
        </button>
      </div>

      <button
        type="button"
        onClick={() => setEntryOpen(true)}
        className="mt-6 w-full rounded-full bg-garnet px-4 py-4 font-display text-lg font-semibold text-paper shadow-card"
      >
        {roundPlayed ? 'Editar pontos da ronda' : 'Registar pontos da ronda'}
      </button>

      <div className="mt-8">
        <ScoreTable game={game} />
      </div>

      {entryOpen && (
        <ScoreEntryModal
          game={game}
          roundIndex={roundIndex}
          onCancel={() => setEntryOpen(false)}
          onSave={(scores) => {
            onSubmitRoundScores(roundIndex, scores)
            setEntryOpen(false)
          }}
        />
      )}

      {confirmingNewGame && (
        <ConfirmDialog
          title="Começar um novo jogo?"
          message="O jogo atual em curso será perdido."
          confirmLabel="Sim, começar de novo"
          onCancel={() => setConfirmingNewGame(false)}
          onConfirm={() => {
            setConfirmingNewGame(false)
            onDiscardGame()
          }}
        />
      )}
    </div>
  )
}
