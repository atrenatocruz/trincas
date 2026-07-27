import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { buildInviteLink } from '../../logic/onlineRoute.js'

export function OnlineLobbyScreen({ identity, roomState, initialRoomCode, onIdentityResolved }) {
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? '')
  const [error, setError] = useState('')

  const createRoom = useMutation(api.rooms.createRoom)
  const joinRoom = useMutation(api.rooms.joinRoom)
  const startGame = useMutation(api.game.startGame)

  function resolveIdentity(roomCode, token, playerId) {
    const base = import.meta.env.BASE_URL
    window.history.replaceState(
      null,
      '',
      `${base}play/${roomCode}#t=${encodeURIComponent(token)}`,
    )
    onIdentityResolved({ roomCode, token, playerId })
  }

  if (!identity) {
    return (
      <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-6 py-10">
        <h1 className="text-center font-display text-3xl font-bold text-paper">Jogar online</h1>

        <div className="mt-8 rounded-card bg-paper p-6 shadow-stack">
          <label className="block font-body text-sm font-medium text-ink">O teu nome</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 font-body text-ink"
            placeholder="Ex: Ana"
          />

          <button
            type="button"
            onClick={async () => {
              setError('')
              try {
                const { roomCode, token, playerId } = await createRoom({ hostName: name })
                resolveIdentity(roomCode, token, playerId)
              } catch (err) {
                setError(err.data ?? err.message)
              }
            }}
            className="mt-4 w-full rounded-full bg-garnet px-4 py-4 font-display font-semibold text-paper"
          >
            Criar sala
          </button>

          <div className="mt-6 border-t border-ink/10 pt-6">
            <label className="block font-body text-sm font-medium text-ink">Código da sala</label>
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 font-body uppercase text-ink"
              placeholder="Ex: AB3XQ"
            />
            <button
              type="button"
              onClick={async () => {
                setError('')
                try {
                  const { roomCode, token, playerId } = await joinRoom({ code: joinCode, name })
                  resolveIdentity(roomCode, token, playerId)
                } catch (err) {
                  setError(err.data ?? err.message)
                }
              }}
              className="mt-3 w-full rounded-full border-2 border-garnet px-4 py-4 font-display font-semibold text-garnet"
            >
              Juntar-me à sala
            </button>
          </div>

          {error && <p className="mt-3 font-body text-sm font-medium text-garnet">{error}</p>}
        </div>
      </div>
    )
  }

  const isHost = roomState?.hostPlayerId === identity.playerId

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-6 py-10">
      <h1 className="text-center font-display text-3xl font-bold text-paper">Sala {identity.roomCode}</h1>
      <p className="mt-2 text-center font-body text-paper/70">
        Partilha este código com os teus amigos:{' '}
        {buildInviteLink(window.location.origin, identity.roomCode, import.meta.env.BASE_URL)}
      </p>

      <div className="mt-8 rounded-card bg-paper p-6 shadow-stack">
        <ul className="space-y-2">
          {roomState?.players.map((p) => (
            <li key={p.id} className="font-body text-ink">
              {p.name} {p.id === roomState.hostPlayerId ? '(anfitrião)' : ''}
            </li>
          ))}
        </ul>

        {isHost && (
          <button
            type="button"
            disabled={!roomState || roomState.players.length < 2}
            onClick={async () => {
              setError('')
              try {
                await startGame({ code: identity.roomCode, token: identity.token })
              } catch (err) {
                setError(err.data ?? err.message)
              }
            }}
            className="mt-6 w-full rounded-full bg-garnet px-4 py-4 font-display font-semibold text-paper disabled:opacity-40"
          >
            Iniciar jogo
          </button>
        )}
      </div>
    </div>
  )
}
