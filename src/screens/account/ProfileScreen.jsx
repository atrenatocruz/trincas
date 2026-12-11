import { useState } from 'react'
import { BackButton } from '../../components/BackButton.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { privacyUrl } from '../../data/links.js'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { PillButton } from '../../components/PillButton.jsx'
import { Avatar } from '../../account/Avatar.jsx'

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

export function ProfileScreen({ me, onBack, onEdit, onSignOut, onDeleteAccount }) {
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
