import { useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { parseOnlineRoute } from '../../logic/onlineRoute.js'
import { OnlineLobbyScreen } from './OnlineLobbyScreen.jsx'

export function OnlinePlayScreen({ onExit }) {
  const initialRoute = parseOnlineRoute(window.location.pathname, window.location.hash)
  const [identity, setIdentity] = useState(
    initialRoute.roomCode && initialRoute.token
      ? { roomCode: initialRoute.roomCode, token: initialRoute.token, playerId: null }
      : null,
  )

  const resolvedPlayerId = useQuery(
    api.rooms.getMyPlayerId,
    identity && identity.playerId === null
      ? { code: identity.roomCode, token: identity.token }
      : 'skip',
  )

  const effectiveIdentity =
    identity && identity.playerId === null && resolvedPlayerId
      ? { ...identity, playerId: resolvedPlayerId }
      : identity

  const roomState = useQuery(
    api.rooms.getRoomState,
    effectiveIdentity ? { code: effectiveIdentity.roomCode } : 'skip',
  )

  if (!effectiveIdentity || !roomState || roomState.status === 'lobby') {
    return (
      <OnlineLobbyScreen
        identity={effectiveIdentity}
        roomState={roomState}
        initialRoomCode={initialRoute.roomCode ?? ''}
        onIdentityResolved={setIdentity}
      />
    )
  }

  // OnlineGameScreen is wired in here in Task 9.
  return <div className="p-6 text-center text-paper">Jogo a começar...</div>
}
