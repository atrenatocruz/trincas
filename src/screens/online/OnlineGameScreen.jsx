import { useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { PillButton } from '../../components/PillButton.jsx'
import { ScoreEntryModal } from '../../components/ScoreEntryModal.jsx'
import { ResultScreen } from '../ResultScreen.jsx'
import { useOnlineScoreboard } from '../../hooks/useOnlineScoreboard.js'

export function OnlineGameScreen({ roomCode, token, myPlayerId, isHost, onExit }) {
  const roomState = useQuery(api.rooms.getRoomState, { code: roomCode })
  const myHand = useQuery(api.game.getMyHand, { code: roomCode, token })
  const revealedHands = useQuery(
    api.game.getRevealedHands,
    isHost ? { code: roomCode, token } : 'skip',
  )
  const drawFromStock = useMutation(api.game.drawFromStock)
  const drawFromDiscard = useMutation(api.game.drawFromDiscard)
  const discardCard = useMutation(api.game.discardCard)
  const declareRoundEnd = useMutation(api.game.declareRoundEnd)

  if (!roomState || myHand === undefined) {
    return <div className="p-6 text-center text-paper">A carregar...</div>
  }

  if (myHand === null) {
    return (
      <div className="p-6 text-center text-paper">
        <p>Não encontrámos o teu lugar nesta sala.</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-full border-2 border-paper px-4 py-3 font-display font-semibold text-paper"
        >
          Sair
        </button>
      </div>
    )
  }

  if (roomState.status === 'round_ended' || roomState.status === 'game_finished') {
    if (!isHost) {
      return (
        <div className="p-6 text-center text-paper">
          {roomState.status === 'round_ended'
            ? 'Ronda terminada — o anfitrião está a registar os pontos.'
            : 'Jogo terminado — os resultados estão no dispositivo do anfitrião.'}
        </div>
      )
    }
    return (
      <HostRoundEndPanel
        roomCode={roomCode}
        token={token}
        roomState={roomState}
        revealedHands={revealedHands}
        onExit={onExit}
      />
    )
  }

  const isMyTurn = roomState.turnOrder[roomState.currentTurnIndex] === myPlayerId
  const canDraw = roomState.status === 'in_progress' && isMyTurn && !roomState.hasDrawnThisTurn
  const canDiscard = roomState.status === 'in_progress' && isMyTurn && roomState.hasDrawnThisTurn

  async function handleDraw(source) {
    try {
      if (source === 'stock') await drawFromStock({ code: roomCode, token })
      else await drawFromDiscard({ code: roomCode, token })
    } catch (err) {
      window.alert(err.data ?? err.message)
    }
  }

  async function handleDiscard(cardId) {
    try {
      await discardCard({ code: roomCode, token, cardId })
    } catch (err) {
      window.alert(err.data ?? err.message)
    }
  }

  async function handleDeclareRoundEnd() {
    try {
      await declareRoundEnd({ code: roomCode, token })
    } catch (err) {
      window.alert(err.data ?? err.message)
    }
  }

  return (
    <div className="mx-auto min-h-svh max-w-md px-5 pb-8 pt-10">
      <header className="flex items-center justify-between gap-3">
        <PillButton onClick={onExit}>Sair</PillButton>
        <PillButton disabled>Ronda {roomState.roundIndex + 1}</PillButton>
        <PillButton disabled>{isMyTurn ? 'A tua vez' : 'Aguarda a tua vez'}</PillButton>
      </header>

      <div className="mt-6 flex items-center justify-center gap-6">
        <button
          type="button"
          disabled={!canDraw}
          onClick={() => handleDraw('stock')}
          className="rounded-card bg-ink px-6 py-8 font-display text-paper disabled:opacity-40"
        >
          Baralho ({roomState.stockCount})
        </button>
        <button
          type="button"
          disabled={!canDraw || !roomState.discardTop}
          onClick={() => handleDraw('discard')}
          className="rounded-card bg-paper px-6 py-8 font-display text-ink disabled:opacity-40"
        >
          {roomState.discardTop ? roomState.discardTop.rank : 'Descarte vazio'}
        </button>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-2">
        {roomState.players
          .filter((p) => p.id !== myPlayerId)
          .map((p) => (
            <div key={p.id} className="rounded-lg bg-paper/10 p-3 text-center text-paper">
              <p className="font-display font-semibold">{p.name}</p>
              <p className="text-sm text-paper/70">{p.handCount} cartas</p>
            </div>
          ))}
      </div>

      <div className="mt-8">
        <p className="font-display text-sm font-semibold text-paper">A tua mão</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {myHand.map((card) => (
            <button
              key={card.id}
              type="button"
              disabled={!canDiscard}
              onClick={() => handleDiscard(card.id)}
              className="rounded-lg bg-paper px-3 py-4 font-display text-ink disabled:opacity-60"
            >
              {card.rank}
              {card.suit ? ` de ${card.suit}` : ''}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={!canDiscard}
        onClick={handleDeclareRoundEnd}
        className="mt-6 w-full rounded-full border-2 border-garnet px-4 py-3 font-display font-semibold text-garnet disabled:opacity-40"
      >
        Terminei a ronda
      </button>
    </div>
  )
}

function HostRoundEndPanel({ roomCode, token, roomState, revealedHands, onExit }) {
  const playerNames = roomState.players.map((p) => p.name)
  const { game, submitRoundScores } = useOnlineScoreboard(roomCode, playerNames)
  const [entryOpen, setEntryOpen] = useState(true)
  const startNextRound = useMutation(api.game.startNextRound)

  if (roomState.status === 'game_finished') {
    if (!game) return <div className="p-6 text-center text-paper">A calcular resultados...</div>
    return <ResultScreen game={game} onNewGame={onExit} onViewHistory={onExit} onViewRules={onExit} />
  }

  if (!game || !revealedHands) {
    return <div className="p-6 text-center text-paper">A revelar as mãos...</div>
  }

  return (
    <div className="mx-auto min-h-svh max-w-md px-5 pb-8 pt-10">
      <h2 className="font-display text-xl font-semibold text-paper">Mãos reveladas</h2>
      <ul className="mt-4 space-y-2">
        {revealedHands.map((p) => (
          <li key={p.id} className="rounded-lg bg-paper/10 p-3 text-paper">
            <p className="font-display font-semibold">{p.name}</p>
            <p className="text-sm text-paper/70">
              {p.hand.map((c) => `${c.rank}${c.suit ? ` de ${c.suit}` : ''}`).join(', ') || 'Sem cartas'}
            </p>
          </li>
        ))}
      </ul>

      {!entryOpen && (
        <button
          type="button"
          onClick={() => setEntryOpen(true)}
          className="mt-6 w-full rounded-full bg-garnet px-4 py-4 font-display font-semibold text-paper"
        >
          Registar pontos
        </button>
      )}

      {entryOpen && (
        <ScoreEntryModal
          game={game}
          roundIndex={roomState.roundIndex}
          onCancel={() => setEntryOpen(false)}
          onSave={async (scores) => {
            submitRoundScores(roomState.roundIndex, scores)
            setEntryOpen(false)
            try {
              await startNextRound({ code: roomCode, token })
            } catch (err) {
              window.alert(err.data ?? err.message)
            }
          }}
        />
      )}
    </div>
  )
}
