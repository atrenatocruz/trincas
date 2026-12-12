import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { Avatar } from '../account/Avatar.jsx'
import { useAccount } from '../account/useAccount.js'

const REASONS = ['Nome ou foto ofensivos', 'Comportamento abusivo', 'Spam ou conta falsa', 'Outro']

/** Só mostra o "⋯" se a pessoa tem conta e não sou eu. */
export function useCanModerate(userId) {
  const { me } = useAccount()
  return Boolean(userId && me?._id && me._id !== userId)
}

/** Botão "⋯" que abre as opções de uma pessoa (denunciar, bloquear). */
export function MoreButton({ onClick, dark = false, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
        dark ? 'text-paper/60 active:bg-paper/10' : 'text-ink-soft active:bg-ink/5'
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </svg>
    </button>
  )
}

function SheetButton({ children, onClick, danger, disabled }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`w-full rounded-xl bg-white px-4 py-3.5 text-left font-display text-base font-semibold shadow-card active:bg-ink/5 disabled:opacity-50 ${
        danger ? 'text-garnet' : 'text-ink'
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Folha com as opções de uma pessoa: denunciar, bloquear e (se forem amigos) remover.
 * `person`: { userId, name, imageUrl, username? }.
 */
export function PersonSheet({ person, isFriend = false, onClose }) {
  const blockUser = useMutation(api.friends.blockUser)
  const reportUser = useMutation(api.friends.reportUser)
  const removeFriend = useMutation(api.friends.removeFriend)
  const [view, setView] = useState('menu') // menu | report | confirmBlock | reported | blocked
  const [reason, setReason] = useState(null)
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action, next) {
    setBusy(true)
    setError('')
    try {
      await action()
      setView(next)
    } catch {
      setError('Não foi possível. Tenta outra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={person.name}
    >
      <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-t-[1.75rem] bg-paper px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-stack">
        <div className="flex items-center gap-3">
          <Avatar name={person.name} imageUrl={person.imageUrl} size="md" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-lg font-bold text-ink">{person.name}</span>
            {person.username && (
              <span className="block truncate font-body text-sm text-ink-soft">@{person.username}</span>
            )}
          </span>
        </div>

        <div className="mt-5 space-y-2">
          {view === 'menu' && (
            <>
              {isFriend && (
                <SheetButton
                  disabled={busy}
                  onClick={() => run(() => removeFriend({ userId: person.userId }), 'removed')}
                >
                  Remover dos amigos
                </SheetButton>
              )}
              <SheetButton onClick={() => setView('report')}>Denunciar</SheetButton>
              <SheetButton danger onClick={() => setView('confirmBlock')}>
                Bloquear
              </SheetButton>
            </>
          )}

          {view === 'report' && (
            <>
              <p className="font-body text-sm text-ink-soft">Porque estás a denunciar esta conta?</p>
              {REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  aria-pressed={reason === r}
                  className={`w-full rounded-xl px-4 py-3 text-left font-body text-base font-medium shadow-card ${
                    reason === r ? 'bg-garnet text-paper' : 'bg-white text-ink'
                  }`}
                >
                  {r}
                </button>
              ))}
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Mais detalhes (opcional)"
                className="w-full rounded-xl border border-ink/15 bg-white px-4 py-3 font-body text-base text-ink placeholder:text-ink-soft/60 focus:border-garnet focus:outline-none"
              />
              <button
                type="button"
                disabled={!reason || busy}
                onClick={() => run(() => reportUser({ userId: person.userId, reason, details }), 'reported')}
                className="w-full rounded-full bg-garnet py-3.5 font-display font-semibold text-paper shadow-card disabled:opacity-40"
              >
                Enviar denúncia
              </button>
            </>
          )}

          {view === 'confirmBlock' && (
            <>
              <p className="font-body text-base text-ink">
                {person.name} deixa de te encontrar, convidar ou pedir amizade. Se forem amigos, deixam de
                ser.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => blockUser({ userId: person.userId }), 'blocked')}
                className="w-full rounded-full bg-garnet py-3.5 font-display font-semibold text-paper shadow-card disabled:opacity-40"
              >
                Bloquear {person.name}
              </button>
            </>
          )}

          {view === 'reported' && (
            <>
              <p className="font-body text-base text-ink">
                Obrigado. Vamos rever a denúncia nas próximas 24 horas.
              </p>
              <SheetButton danger onClick={() => setView('confirmBlock')}>
                Bloquear também
              </SheetButton>
            </>
          )}
          {view === 'blocked' && <p className="font-body text-base text-ink">{person.name} foi bloqueado.</p>}
          {view === 'removed' && <p className="font-body text-base text-ink">Deixaram de ser amigos.</p>}

          {error && (
            <p role="alert" className="font-body text-sm font-medium text-garnet">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 font-display font-semibold text-ink-soft"
          >
            {view === 'menu' ? 'Cancelar' : 'Fechar'}
          </button>
        </div>
      </div>
    </div>
  )
}
