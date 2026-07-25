import { useEffect, useState } from 'react'
import { useGameState } from './hooks/useGameState.js'
import { loadHistory } from './data/storage.js'
import { SetupScreen } from './screens/SetupScreen.jsx'
import { GameScreen } from './screens/GameScreen.jsx'
import { ResultScreen } from './screens/ResultScreen.jsx'
import { HistoryScreen } from './screens/HistoryScreen.jsx'
import { RulesScreen } from './screens/RulesScreen.jsx'

function App() {
  const { game, startNewGame, discardGame, goToRound, submitRoundScores } = useGameState()
  const [showHistory, setShowHistory] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [history, setHistory] = useState(() => loadHistory())

  useEffect(() => {
    if (game?.status === 'finished') {
      setHistory(loadHistory())
    }
  }, [game?.status])

  if (showRules) {
    return <RulesScreen onBack={() => setShowRules(false)} />
  }

  if (showHistory) {
    return <HistoryScreen history={history} onBack={() => setShowHistory(false)} />
  }

  if (!game) {
    return (
      <SetupScreen
        onStart={startNewGame}
        onViewHistory={() => setShowHistory(true)}
        onViewRules={() => setShowRules(true)}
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
        onViewRules={() => setShowRules(true)}
      />
    )
  }

  return (
    <ResultScreen
      game={game}
      onNewGame={discardGame}
      onViewHistory={() => setShowHistory(true)}
      onViewRules={() => setShowRules(true)}
    />
  )
}

export default App
