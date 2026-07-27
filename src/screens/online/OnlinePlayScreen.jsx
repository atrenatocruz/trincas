import { useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { parseOnlineRoute } from '../../logic/onlineRoute.js'
import { OnlineLobbyScreen } from './OnlineLobbyScreen.jsx'
import { OnlineGameScreen } from './OnlineGameScreen.jsx'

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

  return (
    <OnlineGameScreen
      roomCode={effectiveIdentity.roomCode}
      token={effectiveIdentity.token}
      myPlayerId={effectiveIdentity.playerId}
      isHost={roomState.hostPlayerId === effectiveIdentity.playerId}
      onExit={onExit}
    />
  )
}
