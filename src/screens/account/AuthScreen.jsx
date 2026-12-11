import { TrincasMark } from '../../components/TrincasLogo.jsx'
import { BackButton } from '../../components/BackButton.jsx'
import { useState } from 'react'
import { useAuthActions } from '@convex-dev/auth/react'
import { useConvex } from 'convex/react'
import { friendlyError } from '../../account/errors.js'

const INPUT =
  'w-full rounded-lg border border-ink/15 bg-white px-4 py-3 font-body text-base text-ink placeholder:text-ink-soft/50 focus:border-garnet focus:outline-none'

export function AuthScreen({ onBack }) {
  const { signIn } = useAuthActions()
  const [flow, setFlow] = useState('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Detalhe técnico do último erro (para percebermos falhas na app iOS).
  const [detail, setDetail] = useState('')
  const convex = useConvex()
  const isSignUp = flow === 'signUp'

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setDetail('')
    if (isSignUp && password.length < 8) {
      setError('A password tem de ter pelo menos 8 caracteres.')
      return
    }
    setBusy(true)
    try {
      await signIn('password', { email: email.trim().toLowerCase(), password, flow })
      // O App passa para o perfil quando a sessão fica ativa.
    } catch (err) {
      const link = convex.connectionState()
      setDetail(
        `${link.hasEverConnected ? 'ligado ao servidor' : 'SEM ligação ao servidor'} · ${String(
          err?.message ?? err,
        ).slice(0, 160)}`,
      )
      setError(
        friendlyError(
          err,
          isSignUp
            ? 'Não foi possível criar a conta. Talvez esse email já esteja registado.'
            : 'Email ou password errados.',
        ),
      )
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-6 py-6">
      <div>
        <BackButton onClick={onBack}>Voltar</BackButton>
      </div>

      <div className="flex flex-1 flex-col justify-center py-8">
        <header className="mb-6 text-center">
          <TrincasMark className="mx-auto mb-3 h-14 w-14" />
          <h1 className="font-display text-3xl font-bold text-paper">
            {isSignUp ? 'Criar conta' : 'Entrar'}
          </h1>
          <p className="mt-2 font-body text-paper/70">Guarda os teus jogos e vê as tuas estatísticas.</p>
        </header>

        <form onSubmit={handleSubmit} className="rounded-card bg-paper p-6 shadow-stack">
          <label className="block font-body text-sm font-medium text-ink-soft" htmlFor="auth-email">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`mt-1 ${INPUT}`}
          />

          <label className="mt-4 block font-body text-sm font-medium text-ink-soft" htmlFor="auth-password">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            required
            minLength={isSignUp ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`mt-1 ${INPUT}`}
          />
          {isSignUp && <p className="mt-1 font-body text-xs text-ink-soft">Mínimo 8 caracteres.</p>}

          {error && (
            <p role="alert" className="mt-3 font-body text-sm font-medium text-garnet">
              {error}
            </p>
          )}
          {detail && <p className="mt-1 break-words font-mono text-[11px] text-ink-soft/70">{detail}</p>}

          <button type="submit" disabled={busy} className="mt-6 btn-primary">
            {busy ? 'Aguarda…' : isSignUp ? 'Criar conta' : 'Entrar'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setFlow(isSignUp ? 'signIn' : 'signUp')
            setError('')
          }}
          className="mx-auto mt-6 py-2 font-body text-sm font-medium text-paper/80 underline underline-offset-4"
        >
          {isSignUp ? 'Já tens conta? Entrar' : 'Ainda não tens conta? Criar conta'}
        </button>
      </div>
    </div>
  )
}
