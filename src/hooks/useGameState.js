import { useCallback, useState } from 'react'
import { createGame } from '../data/models.js'
import { TOTAL_ROUNDS } from '../data/rounds.js'
import {
  appendToHistory,
  clearCurrentGame,
  enqueueUpload,
  loadCurrentGame,
  saveCurrentGame,
} from '../data/storage.js'
import { isGameComplete } from '../logic/scoring.js'

function firstUnplayedRoundIndex(game) {
  for (let i = 0; i < TOTAL_ROUNDS; i++) {
    if (game.players.some((player) => player.scoresByRound[i] === null)) return i
  }
  return TOTAL_ROUNDS - 1
}

export function useGameState() {
  const [game, setGame] = useState(() => loadCurrentGame())

  /** @param {(string|import('../data/models.js').PlayerEntry)[]} players @param {string} [ownerUserId] */
  const startNewGame = useCallback((players, ownerUserId) => {
    const entries = players
      .map((p) => (typeof p === 'string' ? { name: p } : p))
      .map((p) => ({ ...p, name: p.name.trim() }))
      .filter((p) => p.name)
    const newGame = createGame(entries, ownerUserId)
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
        if (updated.ownerUserId) enqueueUpload(updated)
      } else {
        updated.currentRoundIndex = firstUnplayedRoundIndex(updated)
        saveCurrentGame(updated)
      }
      return updated
    })
  }, [])

  return { game, startNewGame, discardGame, goToRound, submitRoundScores }
}
