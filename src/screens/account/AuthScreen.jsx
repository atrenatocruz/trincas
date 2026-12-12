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
  // null: ainda a escolher entre "já tenho conta" e "é a primeira vez".
  const [flow, setFlow] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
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
      setError('A palavra-passe tem de ter pelo menos 8 caracteres.')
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
            : 'Email ou palavra-passe errados. Se é a primeira vez, cria uma conta nova.',
        ),
      )
      setBusy(false)
    }
  }

  if (!flow) return <ChooseFlow onBack={onBack} onChoose={setFlow} />

  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-6 py-6">
      <div>
        <BackButton
          onClick={() => {
            setFlow(null)
            setError('')
            setDetail('')
          }}
        >
          Voltar
        </BackButton>
      </div>

      <div className="flex flex-1 flex-col justify-center py-8">
        <header className="mb-6 text-center">
          <TrincasMark className="mx-auto mb-3 h-14 w-14" />
          <h1 className="font-display text-3xl font-bold text-paper">
            {isSignUp ? 'Criar conta nova' : 'Entrar na tua conta'}
          </h1>
          <p className="mt-2 font-body text-paper/70">
            {isSignUp
              ? 'Escreve o teu email e escolhe uma palavra-passe nova.'
              : 'Escreve o email e a palavra-passe com que criaste a conta.'}
          </p>
        </header>

        <form onSubmit={handleSubmit} className="rounded-card bg-paper p-6 shadow-stack">
          <label className="block font-body text-base font-semibold text-ink" htmlFor="auth-email">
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

          <label className="mt-4 block font-body text-base font-semibold text-ink" htmlFor="auth-password">
            {isSignUp ? 'Escolhe uma palavra-passe' : 'Palavra-passe'}
          </label>
          <div className="relative mt-1">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              required
              minLength={isSignUp ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${INPUT} pr-20`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-2 my-auto h-9 rounded-md px-2 font-body text-sm font-semibold text-garnet"
            >
              {showPassword ? 'Esconder' : 'Mostrar'}
            </button>
          </div>
          {isSignUp && <p className="mt-1 font-body text-sm text-ink-soft">Pelo menos 8 letras ou números.</p>}

          {error && (
            <p role="alert" className="mt-3 font-body text-sm font-medium text-garnet">
              {error}
            </p>
          )}
          {detail && <p className="mt-1 break-words font-mono text-[11px] text-ink-soft/70">{detail}</p>}

          <button type="submit" disabled={busy} className="mt-6 btn-primary">
            {busy ? 'Aguarda…' : isSignUp ? 'Criar a minha conta' : 'Entrar'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setFlow(isSignUp ? 'signIn' : 'signUp')
            setError('')
            setDetail('')
          }}
          className="mx-auto mt-6 py-2 font-body text-base font-medium text-paper/85 underline underline-offset-4"
        >
          {isSignUp ? 'Afinal já tenho conta' : 'Ainda não tenho conta'}
        </button>
      </div>
    </div>
  )
}

/** Primeiro passo: uma pergunta simples, com dois caminhos bem diferentes. */
function ChooseFlow({ onBack, onChoose }) {
  const options = [
    {
      flow: 'signUp',
      title: 'É a primeira vez',
      text: 'Criar uma conta nova. É grátis e só precisas de um email.',
      className: 'bg-garnet text-paper',
      soft: 'text-paper/80',
    },
    {
      flow: 'signIn',
      title: 'Já tenho conta',
      text: 'Entrar com o email e a palavra-passe que já usei.',
      className: 'bg-paper text-ink',
      soft: 'text-ink-soft',
    },
  ]
  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-6 py-6">
      <div>
        <BackButton onClick={onBack}>Voltar</BackButton>
      </div>
      <div className="flex flex-1 flex-col justify-center py-8">
        <header className="mb-8 text-center">
          <TrincasMark className="mx-auto mb-3 h-14 w-14" />
          <h1 className="font-display text-3xl font-bold text-paper">Já tens conta no Trincas?</h1>
          <p className="mt-2 font-body text-paper/70">A conta guarda os teus jogos e estatísticas.</p>
        </header>
        <div className="space-y-4">
          {options.map((o) => (
            <button
              key={o.flow}
              type="button"
              onClick={() => onChoose(o.flow)}
              className={`flex w-full items-center gap-4 rounded-card p-5 text-left shadow-stack active:scale-[0.98] ${o.className}`}
            >
              <span className="flex-1">
                <span className="block font-display text-xl font-bold">{o.title}</span>
                <span className={`mt-1 block font-body text-base leading-snug ${o.soft}`}>{o.text}</span>
              </span>
              <span aria-hidden="true" className="font-display text-2xl">
                ›
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
