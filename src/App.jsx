import { useEffect, useState } from 'react'
import { useGameState } from './hooks/useGameState.js'
import { loadHistory } from './data/storage.js'
import { HomeScreen } from './screens/HomeScreen.jsx'
import { SetupScreen } from './screens/SetupScreen.jsx'
import { GameScreen } from './screens/GameScreen.jsx'
import { ResultScreen } from './screens/ResultScreen.jsx'
import { HistoryScreen } from './screens/HistoryScreen.jsx'
import { RulesScreen } from './screens/RulesScreen.jsx'
import { OnlinePlayScreen } from './screens/online/OnlinePlayScreen.jsx'
import { ConfirmDialog } from './components/ConfirmDialog.jsx'
import { parseOnlineRoute } from './logic/onlineRoute.js'
import { useAccount } from './account/useAccount.js'
import { AccountScreens } from './screens/account/AccountScreens.jsx'
import { SignInRequired } from './screens/online/SignInRequired.jsx'

const currentOnlineRoute = () =>
  parseOnlineRoute(window.location.pathname, window.location.hash, import.meta.env.BASE_URL)
const isOnlineRoute = () => currentOnlineRoute().roomCode !== null

function App() {
  const { game, startNewGame, discardGame, goToRound, submitRoundScores } = useGameState()
  const account = useAccount()
  const needsOnboarding = Boolean(account.me && !account.me.username)
  const [history, setHistory] = useState(() => loadHistory())
  // home | setup | local | rules | history | account | online
  const [screen, setScreen] = useState(() => (isOnlineRoute() ? 'online' : 'home'))
  // Ecrã para onde voltar das regras (o menu, ou o jogo de onde se abriram).
  const [rulesReturn, setRulesReturn] = useState('home')
  const [confirmReplace, setConfirmReplace] = useState(false)
  // Foi entrar/registar a partir do online: volta para lá quando tiver perfil.
  const [returnToOnline, setReturnToOnline] = useState(false)

  useEffect(() => {
    if (returnToOnline && account.me?.username) {
      setReturnToOnline(false)
      setScreen('online')
    }
  }, [returnToOnline, account.me?.username])

  useEffect(() => {
    if (game?.status === 'finished') setHistory(loadHistory())
  }, [game?.status])

  const goHome = () => setScreen('home')
  const openRules = (from) => {
    setRulesReturn(from)
    setScreen('rules')
  }

  if (screen === 'online') {
    // Jogar online exige conta. Exceção: quem já tem lugar numa sala (link pessoal) continua a jogar.
    const route = currentOnlineRoute()
    if (account.enabled && !account.me && !route.token) {
      if (account.isLoading) return <p className="pt-24 text-center font-body text-paper/70">A carregar…</p>
      return (
        <SignInRequired
          invited={route.roomCode !== null}
          onSignIn={() => {
            setReturnToOnline(true)
            setScreen('account')
          }}
          onBack={() => {
            window.history.pushState(null, '', import.meta.env.BASE_URL)
            goHome()
          }}
        />
      )
    }
    return (
      <OnlinePlayScreen
        onExit={() => {
          window.history.pushState(null, '', import.meta.env.BASE_URL)
          goHome()
        }}
      />
    )
  }

  if (account.enabled && (screen === 'account' || needsOnboarding)) {
    return (
      <AccountScreens
        onExit={() => {
          if (returnToOnline) {
            setReturnToOnline(false)
            window.history.pushState(null, '', import.meta.env.BASE_URL)
          }
          goHome()
        }}
      />
    )
  }

  if (screen === 'rules') return <RulesScreen onBack={() => setScreen(rulesReturn)} />
  if (screen === 'history') return <HistoryScreen history={history} onBack={goHome} />

  if (screen === 'setup') {
    return (
      <SetupScreen
        onBack={goHome}
        onStart={(players, ownerUserId) => {
          startNewGame(players, ownerUserId)
          setScreen('local')
        }}
        account={account}
      />
    )
  }

  if (screen === 'local' && game) {
    if (game.status === 'in_progress') {
      return (
        <GameScreen
          game={game}
          onSubmitRoundScores={submitRoundScores}
          onGoToRound={goToRound}
          onDiscardGame={() => {
            discardGame()
            goHome()
          }}
          onMenu={goHome}
          onViewRules={() => openRules('local')}
        />
      )
    }
    return (
      <ResultScreen
        game={game}
        onNewGame={() => {
          discardGame()
          setScreen('setup')
        }}
        onMenu={() => {
          discardGame()
          goHome()
        }}
      />
    )
  }

  return (
    <>
      <HomeScreen
        localGame={game}
        onContinueLocal={() => setScreen('local')}
        onNewLocal={() => (game?.status === 'in_progress' ? setConfirmReplace(true) : setScreen('setup'))}
        onPlayOnline={() => {
          window.history.pushState(null, '', `${import.meta.env.BASE_URL}play`)
          setScreen('online')
        }}
        onOpenLiveGame={(live) => {
          window.history.pushState(
            null,
            '',
            `${import.meta.env.BASE_URL}play/${live.code}#t=${encodeURIComponent(live.token)}`,
          )
          setScreen('online')
        }}
        onViewRules={() => openRules('home')}
        onViewHistory={() => setScreen('history')}
        account={account}
        onOpenAccount={() => setScreen('account')}
      />
      {confirmReplace && (
        <ConfirmDialog
          title="Começar outro jogo?"
          message="Já tens um jogo a decorrer. Se começares outro, esse perde-se."
          confirmLabel="Começar outro"
          onCancel={() => setConfirmReplace(false)}
          onConfirm={() => {
            setConfirmReplace(false)
            discardGame()
            setScreen('setup')
          }}
        />
      )}
    </>
  )
}

export default App
