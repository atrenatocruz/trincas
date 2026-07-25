import { useEffect, useState } from 'react'
import { useGameState } from './hooks/useGameState.js'
import { loadHistory } from './data/storage.js'
import { SetupScreen } from './screens/SetupScreen.jsx'
import { GameScreen } from './screens/GameScreen.jsx'
import { ResultScreen } from './screens/ResultScreen.jsx'
import { HistoryScreen } from './screens/HistoryScreen.jsx'

function App() {
  const { game, startNewGame, discardGame, goToRound, submitRoundScores } = useGameState()
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState(() => loadHistory())

  useEffect(() => {
    if (game?.status === 'finished') {
      setHistory(loadHistory())
    }
  }, [game?.status])

  if (showHistory) {
    return <HistoryScreen history={history} onBack={() => setShowHistory(false)} />
  }

  if (!game) {
    return (
      <SetupScreen
        onStart={startNewGame}
        onViewHistory={() => setShowHistory(true)}
        hasHistory={history.length > 0}
      />
    )
  }

  if (game.status === 'in_progress') {
    return (
      <GameScreen
        game={game}
        onSubmitRoundScores={submitRoundScores}
        onGoToRound={goToRound}
        onDiscardGame={discardGame}
        onViewHistory={() => setShowHistory(true)}
      />
    )
  }

  return <ResultScreen game={game} onNewGame={discardGame} onViewHistory={() => setShowHistory(true)} />
}

export default App
