import { useState } from 'react'
import { ROUNDS } from '../data/rounds.js'
import { RoundHeader } from '../components/RoundHeader.jsx'
import { ScoreTable } from '../components/ScoreTable.jsx'
import { ScoreEntryModal } from '../components/ScoreEntryModal.jsx'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'
import { PillButton } from '../components/PillButton.jsx'
import { BackButton } from '../components/BackButton.jsx'

export function GameScreen({ game, onSubmitRoundScores, onGoToRound, onDiscardGame, onMenu, onViewRules }) {
  const [entryOpen, setEntryOpen] = useState(false)
  const [confirmingNewGame, setConfirmingNewGame] = useState(false)

  const roundIndex = game.currentRoundIndex
  const round = ROUNDS[roundIndex]
  const roundPlayed = game.players.every((p) => p.scoresByRound[roundIndex] !== null)

  return (
    <div className="mx-auto min-h-screen-safe max-w-md px-5 pb-8 pt-6">
      <header className="flex items-center justify-between gap-3">
        <BackButton onClick={onMenu} />
        <PillButton onClick={onViewRules}>Regras</PillButton>
      </header>

      <div className="mt-8 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onGoToRound(roundIndex - 1)}
          disabled={roundIndex === 0}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-3xl text-paper/80 active:bg-paper/10 disabled:opacity-25"
          aria-label="Ronda anterior"
        >
          ‹
        </button>
        <RoundHeader round={round} />
        <button
          type="button"
          onClick={() => onGoToRound(roundIndex + 1)}
          disabled={roundIndex === ROUNDS.length - 1}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-3xl text-paper/80 active:bg-paper/10 disabled:opacity-25"
          aria-label="Ronda seguinte"
        >
          ›
        </button>
      </div>

      <button type="button" onClick={() => setEntryOpen(true)} className="btn-primary mt-6">
        {roundPlayed ? 'Editar pontos da ronda' : 'Registar pontos da ronda'}
      </button>

      <div className="mt-8">
        <ScoreTable game={game} />
      </div>

      <div className="mt-8 text-center">
        <button type="button" onClick={() => setConfirmingNewGame(true)} className="btn-link">
          Abandonar este jogo
        </button>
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
          title="Abandonar este jogo?"
          message="Os pontos deste jogo perdem-se e não vão para o histórico."
          confirmLabel="Abandonar"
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
