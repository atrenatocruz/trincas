import { useCallback, useEffect, useState } from 'react'
import { createGame } from '../data/models.js'
import { appendToHistory } from '../data/storage.js'
import { isGameComplete } from '../logic/scoring.js'
import {
  clearOnlineScoreboard,
  loadOnlineScoreboard,
  saveOnlineScoreboard,
} from '../data/onlineScoreboardStorage.js'

export function useOnlineScoreboard(roomCode, playerNames) {
  const [game, setGame] = useState(() => loadOnlineScoreboard(roomCode))

  useEffect(() => {
    if (!game && playerNames.length > 0) {
      const newGame = createGame(playerNames)
      saveOnlineScoreboard(roomCode, newGame)
      setGame(newGame)
    }
  }, [game, playerNames, roomCode])

  const submitRoundScores = useCallback(
    (roundIndex, scoresByPlayerId) => {
      setGame((prev) => {
        if (!prev) return prev
        const updatedPlayers = prev.players.map((player) => {
          if (!(player.id in scoresByPlayerId)) return player
          const scoresByRound = [...player.scoresByRound]
          scoresByRound[roundIndex] = scoresByPlayerId[player.id]
          return { ...player, scoresByRound }
        })
        let updated = { ...prev, players: updatedPlayers, updatedAt: new Date().toISOString() }
        if (isGameComplete(updated)) {
          updated = { ...updated, status: 'finished', finishedAt: new Date().toISOString() }
          appendToHistory(updated)
          clearOnlineScoreboard(roomCode)
        } else {
          updated = { ...updated, currentRoundIndex: roundIndex + 1 }
          saveOnlineScoreboard(roomCode, updated)
        }
        return updated
      })
    },
    [roomCode],
  )

  return { game, submitRoundScores }
}
