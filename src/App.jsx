import { useEffect, useState } from 'react'
import { useGameState } from './hooks/useGameState.js'
import { loadHistory } from './data/storage.js'
import { SetupScreen } from './screens/SetupScreen.jsx'
import { GameScreen } from './screens/GameScreen.jsx'
import { ResultScreen } from './screens/ResultScreen.jsx'
import { HistoryScreen } from './screens/HistoryScreen.jsx'
import { RulesScreen } from './screens/RulesScreen.jsx'
import { OnlinePlayScreen } from './screens/online/OnlinePlayScreen.jsx'
import { parseOnlineRoute } from './logic/onlineRoute.js'

function App() {
  const { game, startNewGame, discardGame, goToRound, submitRoundScores } = useGameState()
  const [showHistory, setShowHistory] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [history, setHistory] = useState(() => loadHistory())
  const [onlineActive, setOnlineActive] = useState(
    () =>
      parseOnlineRoute(window.location.pathname, window.location.hash, import.meta.env.BASE_URL)
        .roomCode !== null,
  )

  useEffect(() => {
    if (game?.status === 'finished') {
      setHistory(loadHistory())
    }
  }, [game?.status])

  if (onlineActive) {
    return (
      <OnlinePlayScreen
        onExit={() => {
          window.history.pushState(null, '', import.meta.env.BASE_URL)
          setOnlineActive(false)
        }}
      />
    )
  }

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
        onPlayOnline={() => {
          window.history.pushState(null, '', `${import.meta.env.BASE_URL}play`)
          setOnlineActive(true)
        }}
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
