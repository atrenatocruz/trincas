import { useCallback, useState } from 'react'
import { createGame } from '../data/models.js'
import { TOTAL_ROUNDS } from '../data/rounds.js'
import { appendToHistory, clearCurrentGame, loadCurrentGame, saveCurrentGame } from '../data/storage.js'
import { isGameComplete } from '../logic/scoring.js'

function firstUnplayedRoundIndex(game) {
  for (let i = 0; i < TOTAL_ROUNDS; i++) {
    if (game.players.some((player) => player.scoresByRound[i] === null)) return i
  }
  return TOTAL_ROUNDS - 1
}

export function useGameState() {
  const [game, setGame] = useState(() => loadCurrentGame())

  const startNewGame = useCallback((playerNames) => {
    const names = playerNames.map((name) => name.trim()).filter(Boolean)
    const newGame = createGame(names)
    saveCurrentGame(newGame)
    setGame(newGame)
  }, [])

  const discardGame = useCallback(() => {
    clearCurrentGame()
    setGame(null)
  }, [])

  const goToRound = useCallback((roundIndex) => {
    setGame((prev) => {
      if (!prev) return prev
      const clamped = Math.max(0, Math.min(roundIndex, TOTAL_ROUNDS - 1))
      const updated = { ...prev, currentRoundIndex: clamped }
      saveCurrentGame(updated)
      return updated
    })
  }, [])

  const submitRoundScores = useCallback((roundIndex, scoresByPlayerId) => {
    setGame((prev) => {
      if (!prev) return prev
      const updatedPlayers = prev.players.map((player) => {
        if (!(player.id in scoresByPlayerId)) return player
        const scoresByRound = [...player.scoresByRound]
        scoresByRound[roundIndex] = scoresByPlayerId[player.id]
        return { ...player, scoresByRound }
      })
      let updated = {
        ...prev,
        players: updatedPlayers,
        updatedAt: new Date().toISOString(),
      }

      if (isGameComplete(updated)) {
        updated = { ...updated, status: 'finished', finishedAt: new Date().toISOString() }
        saveCurrentGame(updated)
        appendToHistory(updated)
      } else {
        updated.currentRoundIndex = firstUnplayedRoundIndex(updated)
        saveCurrentGame(updated)
      }
      return updated
    })
  }, [])

  return { game, startNewGame, discardGame, goToRound, submitRoundScores }
}
