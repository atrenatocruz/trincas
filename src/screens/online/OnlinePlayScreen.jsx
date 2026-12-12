import { useEffect, useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { parseOnlineRoute } from '../../logic/onlineRoute.js'
import { rememberOnlineSeat } from '../../data/storage.js'
import { OnlineLobbyScreen } from './OnlineLobbyScreen.jsx'
import { OnlineGameScreen } from './OnlineGameScreen.jsx'
import { OnlineTutorial, tutorialDone } from './OnlineTutorial.jsx'

export function OnlinePlayScreen({ onExit }) {
  const initialRoute = parseOnlineRoute(
    window.location.pathname,
    window.location.hash,
    import.meta.env.BASE_URL,
  )
  const [identity, setIdentity] = useState(
    initialRoute.roomCode && initialRoute.token
      ? { roomCode: initialRoute.roomCode, token: initialRoute.token, playerId: null }
      : null,
  )

  const [showTutorial, setShowTutorial] = useState(() => !tutorialDone())

  const resolvedPlayerId = useQuery(
    api.rooms.getMyPlayerId,
    identity && identity.playerId === null ? { code: identity.roomCode, token: identity.token } : 'skip',
  )

  const effectiveIdentity =
    identity && identity.playerId === null && resolvedPlayerId
      ? { ...identity, playerId: resolvedPlayerId }
      : identity

  // Guarda o lugar neste aparelho, para o menu principal mostrar os jogos a decorrer.
  const seatKey = identity ? `${identity.roomCode}|${identity.token}` : null
  useEffect(() => {
    if (!seatKey) return
    const [roomCode, token] = seatKey.split('|')
    rememberOnlineSeat(roomCode, token)
  }, [seatKey])

  const roomState = useQuery(
    api.rooms.getRoomState,
    effectiveIdentity ? { code: effectiveIdentity.roomCode } : 'skip',
  )

  // Na primeira vez no online (neste aparelho), o tutorial guiado é obrigatório.
  if (showTutorial) return <OnlineTutorial onDone={() => setShowTutorial(false)} onExit={onExit} />

  if (!effectiveIdentity || !roomState || roomState.status === 'lobby') {
    return (
      <OnlineLobbyScreen
        identity={effectiveIdentity}
        roomState={roomState}
        initialRoomCode={initialRoute.roomCode ?? ''}
        onIdentityResolved={setIdentity}
        onExit={onExit}
        onTutorial={() => setShowTutorial(true)}
      />
    )
  }

  return (
    <OnlineGameScreen
      roomCode={effectiveIdentity.roomCode}
      token={effectiveIdentity.token}
      myPlayerId={effectiveIdentity.playerId}
      isHost={roomState.hostPlayerId === effectiveIdentity.playerId}
      onExit={onExit}
      onSwitchRoom={({ roomCode, token, playerId }) => {
        // Revanche: passa para a sala nova (em espera) com o lugar novo.
        window.history.replaceState(
          null,
          '',
          `${import.meta.env.BASE_URL}play/${roomCode}#t=${encodeURIComponent(token)}`,
        )
        setIdentity({ roomCode, token, playerId })
      }}
    />
  )
}
