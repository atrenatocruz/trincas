import { useEffect, useState } from 'react'
import { PlayerListEditor } from '../components/PlayerListEditor.jsx'
import { BackButton } from '../components/BackButton.jsx'

const NO_ACCOUNT = { enabled: false, isLoading: false, me: null }

export function SetupScreen({ onStart, onBack, account = NO_ACCOUNT }) {
  const [players, setPlayers] = useState([{ name: '' }, { name: '' }])
  const [error, setError] = useState('')
  const me = account.me?.username ? account.me : null
  const lockedPlayer = me ? { name: me.name, userId: me._id, imageUrl: me.imageUrl } : null

  // Com sessão iniciada, "Tu" já é um jogador: basta um campo vazio. Sem sessão, dois.
  const meId = me?._id
  useEffect(() => {
    const emptySlots = meId ? 1 : 2
    setPlayers((prev) =>
      prev.every((p) => !p.name) ? Array.from({ length: emptySlots }, () => ({ name: '' })) : prev,
    )
  }, [meId])

  function handleStart() {
    const filled = players.map((p) => ({ ...p, name: p.name.trim() })).filter((p) => p.name)
    const unresolved = filled.find((p) => !p.userId && p.name.startsWith('@'))
    if (unresolved) {
      setError(`Escolhe a conta ${unresolved.name} na lista, ou escreve só o nome.`)
      return
    }
    const entries = [...(lockedPlayer ? [lockedPlayer] : []), ...filled].map(({ name, userId }) =>
      userId ? { name, userId } : { name },
    )
    if (entries.length < 2) {
      setError('São precisos pelo menos 2 jogadores.')
      return
    }
    onStart(entries, me?._id)
  }

  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-6 py-6">
      <div>
        <BackButton onClick={onBack} />
      </div>

      <div className="flex flex-1 flex-col justify-center py-4">
        <header className="mb-8 text-center">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold-light">
            Marcar pontos
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold text-paper">Quem joga hoje?</h1>
          <p className="mt-2 font-body text-paper/70">Joguem à mesa; a app conta os pontos das 7 rondas.</p>
        </header>

        <div className="rounded-card bg-paper p-6 shadow-stack">
          <PlayerListEditor
            players={players}
            onChange={(next) => {
              setPlayers(next)
              setError('')
            }}
            lockedPlayer={lockedPlayer}
            canSearch={Boolean(me)}
          />
          {error && <p className="mt-3 font-body text-sm font-medium text-garnet">{error}</p>}
          <button type="button" onClick={handleStart} className="btn-primary mt-6">
            Começar jogo
          </button>
        </div>
      </div>
    </div>
  )
}
