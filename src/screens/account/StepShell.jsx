import { BackButton } from '../../components/BackButton.jsx'

export const SIGNUP_STEPS = 6

export const STEP_INPUT =
  'w-full rounded-xl border-2 border-paper/20 bg-paper px-4 py-4 font-body text-lg text-ink placeholder:text-ink-soft/50 focus:border-gold-light focus:outline-none'

/**
 * Um passo do registo: barra de progresso, uma pergunta, o campo e o botão para continuar em baixo.
 * `onBack` em falta: não há passo anterior.
 */
export function StepShell({ step, title, subtitle, onBack, onSubmit, submitLabel, busy, error, aside, children }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
      className="mx-auto flex min-h-screen-safe max-w-md flex-col px-6 py-6"
    >
      <div className="flex min-h-9 items-center justify-between gap-4">
        {onBack ? <BackButton onClick={onBack}>Voltar</BackButton> : <span />}
        {aside}
      </div>

      <div className="mt-5" aria-label={`Passo ${step} de ${SIGNUP_STEPS}`}>
        <div className="flex gap-1.5">
          {Array.from({ length: SIGNUP_STEPS }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                i < step ? 'bg-gold-light' : 'bg-paper/15'
              }`}
            />
          ))}
        </div>
        <p className="mt-2 font-body text-sm font-semibold text-paper/60">
          Passo {step} de {SIGNUP_STEPS}
        </p>
      </div>

      <header className="mt-6">
        <h1 className="font-display text-3xl font-bold leading-tight text-paper">{title}</h1>
        {subtitle && <p className="mt-2 font-body text-base text-paper/75">{subtitle}</p>}
      </header>

      <div className="mt-6 flex-1">
        {children}
        {error && (
          <p role="alert" className="mt-3 font-body text-base font-medium text-[#F2A7AE]">
            {error}
          </p>
        )}
      </div>

      <button type="submit" disabled={busy} className="btn-primary mt-6">
        {busy ? 'Aguarda…' : submitLabel}
      </button>
    </form>
  )
}
