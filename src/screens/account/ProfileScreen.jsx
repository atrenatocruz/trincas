import { useState } from 'react'
import { BackButton } from '../../components/BackButton.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { privacyUrl } from '../../data/links.js'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { PillButton } from '../../components/PillButton.jsx'
import { Avatar } from '../../account/Avatar.jsx'
import { appLockPref, useBiometryAvailable, verifyFaceId } from '../../account/appLock.jsx'

function formatNumber(value, digits = 0) {
  if (value === null || value === undefined) return '—'
  return value.toLocaleString('pt-PT', { maximumFractionDigits: digits })
}

function StatTile({ label, value }) {
  return (
    <div className="rounded-card bg-paper/10 px-3 py-4 text-center">
      <p className="font-display text-2xl font-bold tabular-nums text-paper">{value}</p>
      <p className="mt-1 font-body text-xs font-medium uppercase tracking-wide text-paper/70">{label}</p>
    </div>
  )
}

function HistoryItem({ entry }) {
  const date = new Date(entry.finishedAt).toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const won = entry.place === 1
  return (
    <li className="rounded-card bg-paper p-4 shadow-card">
      <div className="flex items-center justify-between">
        <p className="font-body text-xs font-medium uppercase tracking-wide text-ink-soft">{date}</p>
        <span
          className={`rounded-full px-2.5 py-0.5 font-display text-xs font-semibold ${
            won ? 'bg-gold text-felt-dark' : 'bg-ink/10 text-ink-soft'
          }`}
        >
          {won ? 'Vitória 🏆' : `${entry.place}.º lugar`}
        </span>
      </div>
      <ul className="mt-3 space-y-2">
        {entry.players.map((p, i) => (
          <li key={i} className="flex items-center gap-2 font-body text-sm">
            <Avatar name={p.name} imageUrl={p.profile?.imageUrl} size="sm" />
            <span className={`flex-1 truncate ${p.isMe ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
              {p.name}
              {p.profile?.username && <span className="ml-1 text-ink-soft/70">@{p.profile.username}</span>}
            </span>
            <span className="font-semibold tabular-nums text-ink">{p.total}</span>
          </li>
        ))}
      </ul>
    </li>
  )
}

/** "Abrir com Face ID": só aparece num iPhone com Face ID. Para ligar, pede o Face ID uma vez. */
function FaceIdToggle() {
  const available = useBiometryAvailable()
  const on = appLockPref.use()
  if (!available) return null
  return (
    <label className="mt-3 flex w-full items-center gap-3 rounded-card bg-paper/[0.07] px-4 py-3.5 ring-1 ring-paper/10">
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-bold text-paper">Abrir com Face ID</span>
        <span className="block font-body text-sm text-paper/60">
          Pede o Face ID sempre que abres o Trincas.
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={async (e) => {
          const next = e.target.checked
          if (next && !(await verifyFaceId('Ligar o Face ID no Trincas'))) return
          appLockPref.choose(next)
        }}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-8 w-[3.25rem] shrink-0 rounded-full bg-paper/20 transition-colors after:absolute after:left-1 after:top-1 after:h-6 after:w-6 after:rounded-full after:bg-paper after:shadow after:transition-transform peer-checked:bg-[#34C759] peer-checked:after:translate-x-5"
      />
    </label>
  )
}

/** Resumo dos amigos no perfil: fotos, quantos são e pedidos por responder. Abre o ecrã de amigos. */
function FriendsSummary({ onOpen }) {
  const data = useQuery(api.friends.myFriends, {})
  const friends = data?.friends ?? []
  const pending = data?.incoming.length ?? 0
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mt-6 flex w-full items-center gap-3 rounded-card bg-paper/[0.07] px-4 py-3.5 text-left ring-1 ring-paper/10 transition-colors active:bg-paper/15"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-display text-lg font-bold text-paper">
          Amigos
          {data && <span className="font-body text-sm font-medium text-paper/60">{friends.length}</span>}
          {pending > 0 && (
            <span className="rounded-full bg-[#FF5A5F] px-2 py-0.5 font-body text-xs font-bold text-paper">
              {pending} {pending === 1 ? 'pedido' : 'pedidos'}
            </span>
          )}
        </span>
        {friends.length > 0 ? (
          <span className="mt-2 flex -space-x-2">
            {friends.slice(0, 7).map((f) => (
              <Avatar
                key={f._id}
                name={f.name}
                imageUrl={f.imageUrl}
                size="sm"
                className="ring-2 ring-felt"
              />
            ))}
          </span>
        ) : (
          <span className="mt-0.5 block font-body text-sm text-paper/60">
            Adiciona amigos para os convidares.
          </span>
        )}
      </span>
      <span aria-hidden="true" className="text-2xl text-paper/40">
        ›
      </span>
    </button>
  )
}

export function ProfileScreen({ me, onBack, onEdit, onFriends, onSignOut, onDeleteAccount }) {
  const stats = useQuery(api.games.profileStats, {})
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  return (
    <div className="mx-auto min-h-screen-safe max-w-md px-5 py-6">
      <div className="flex items-center justify-between">
        <BackButton onClick={onBack}>Voltar</BackButton>
        <PillButton onClick={onEdit}>Editar perfil</PillButton>
      </div>

      <header className="mt-6 flex flex-col items-center text-center">
        <Avatar name={me.name} imageUrl={me.imageUrl} size="lg" />
        <h1 className="mt-3 font-display text-2xl font-bold text-paper">{me.name}</h1>
        <p className="font-body text-paper/70">@{me.username}</p>
      </header>

      <FriendsSummary onOpen={onFriends} />
      <FaceIdToggle />

      {stats === undefined ? (
        <p className="mt-8 text-center font-body text-paper/70">A carregar…</p>
      ) : (
        <>
          <section className="mt-6 grid grid-cols-2 gap-3">
            <StatTile label="Jogos" value={formatNumber(stats.played)} />
            <StatTile label="Vitórias" value={formatNumber(stats.won)} />
            <StatTile
              label="% vitórias"
              value={stats.played ? `${formatNumber(stats.winRate * 100)}%` : '—'}
            />
            <StatTile label="Melhor total" value={formatNumber(stats.bestTotal)} />
            <div className="col-span-2">
              <StatTile label="Média de pontos por jogo" value={formatNumber(stats.averageTotal, 1)} />
            </div>
          </section>

          <section className="mt-8">
            <h2 className="font-display text-xl font-bold text-paper">Histórico</h2>
            {stats.history.length === 0 ? (
              <p className="mt-3 font-body text-sm text-paper/70">
                Ainda não tens jogos. Os jogos que terminares com sessão iniciada aparecem aqui.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {stats.history.map((entry) => (
                  <HistoryItem key={entry.gameId} entry={entry} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <button
        type="button"
        onClick={onSignOut}
        className="mx-auto mt-10 block py-2 font-body text-sm font-medium text-paper/70 underline underline-offset-4"
      >
        Terminar sessão
      </button>

      <div className="mt-6 flex flex-col items-center gap-1 border-t border-paper/10 pt-6">
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="py-2 font-body text-sm font-medium text-[#F2B0B0] underline underline-offset-4"
        >
          Apagar conta
        </button>
        {deleteError && <p className="font-body text-xs text-[#F2B0B0]">{deleteError}</p>}
        <a
          href={privacyUrl()}
          target="_blank"
          rel="noreferrer"
          className="py-2 font-body text-xs text-paper/60 underline underline-offset-4"
        >
          Política de privacidade
        </a>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Apagar a conta?"
          message="Apaga para sempre o teu perfil, foto, login, estatísticas e jogos guardados. Nos jogos a decorrer o teu lugar fica sem conta. Não dá para desfazer."
          confirmLabel="Apagar para sempre"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            setConfirmDelete(false)
            setDeleteError('')
            try {
              await onDeleteAccount()
            } catch {
              setDeleteError('Não foi possível apagar a conta. Tenta outra vez.')
            }
          }}
        />
      )}
    </div>
  )
}
