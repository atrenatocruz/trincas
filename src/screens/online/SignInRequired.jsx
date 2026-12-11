import { TrincasMark } from '../../components/TrincasLogo.jsx'
import { BackButton } from '../../components/BackButton.jsx'

/** Jogar online exige conta: explica e leva a entrar ou registar. */
export function SignInRequired({ invited = false, onSignIn, onBack }) {
  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-5 pb-8 pt-6">
      <div>
        <BackButton onClick={onBack} />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <TrincasMark className="h-16 w-16" />
        <h1 className="mt-6 font-display text-3xl font-bold text-paper">Precisas de conta</h1>
        <p className="mt-3 max-w-xs font-body text-paper/75">
          {invited
            ? 'Foste convidado para uma sala. Para jogar online, entra na tua conta ou regista-te — é rápido.'
            : 'Para jogar online, entra na tua conta ou regista-te. Assim os teus jogos e estatísticas ficam guardados.'}
        </p>
        <button type="button" onClick={onSignIn} className="btn-primary mt-8 w-full max-w-xs">
          Entrar ou registar
        </button>
        <p className="mt-4 font-body text-sm text-paper/55">
          Marcar pontos à mesa continua a não precisar de conta.
        </p>
      </div>
    </div>
  )
}
