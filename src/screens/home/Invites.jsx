import { useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Avatar } from '../../account/Avatar.jsx'
import { useAccount } from '../../account/useAccount.js'

/** Convites que recebi: quem convidou, para que sala, e Entrar / recusar. `onOpen({ code, token, playerId })`. */
export function Invites({ onOpen }) {
  const { me } = useAccount()
  const invites = useQuery(api.friends.myInvites, me?.username ? {} : 'skip')
  const joinRoom = useMutation(api.rooms.joinRoom)
  const dismiss = useMutation(api.friends.dismissInvite)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  if (!invites?.length) return null

  async function enter(invite) {
    setError('')
    setBusy(invite.id)
    try {
      const { roomCode, token, playerId } = await joinRoom({ code: invite.code })
      onOpen({ code: roomCode, token, playerId })
    } catch (err) {
      setError(err?.data ?? 'Não foi possível entrar. Tenta outra vez.')
      setBusy(null)
    }
  }

  return (
    <section aria-label="Convites para jogar" className="space-y-2">
      {invites.map((invite) => (
        <div
          key={invite.id}
          className="flex items-center gap-3 rounded-card bg-paper p-3.5 pr-2 shadow-card ring-2 ring-gold-light"
        >
          <Avatar name={invite.fromName} imageUrl={invite.fromImageUrl} size="md" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-base font-bold text-ink">
              {invite.fromName} convidou-te
            </span>
            <span className="block truncate font-body text-sm text-ink-soft">
              Sala de {invite.hostName} · {invite.playerCount} {invite.playerCount === 1 ? 'jogador' : 'jogadores'}
            </span>
          </span>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => enter(invite)}
            className="shrink-0 rounded-full bg-garnet px-4 py-2 font-display text-sm font-semibold text-paper shadow-card disabled:opacity-50"
          >
            {busy === invite.id ? '…' : 'Entrar'}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => dismiss({ inviteId: invite.id })}
            aria-label={`Recusar convite de ${invite.fromName}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-ink-soft active:bg-ink/5"
          >
            ×
          </button>
        </div>
      ))}
      {error && <p className="px-1 font-body text-sm font-medium text-[#F2A7AE]">{error}</p>}
    </section>
  )
}
