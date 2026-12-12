import { useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Avatar } from '../../account/Avatar.jsx'
import { usePhotoUpload } from '../../account/usePhotoUpload.js'
import { friendlyError } from '../../account/errors.js'
import { PillButton } from '../../components/PillButton.jsx'
import { PlayingCard } from '../../components/PlayingCard.jsx'
import { fourColorPref, useFourColor } from '../../components/deckColors.js'
import { STEP_INPUT, StepShell } from './StepShell.jsx'

const SAMPLE = ['spades', 'hearts', 'clubs', 'diamonds'].map((suit) => ({ id: suit, rank: 'A', suit }))
const USERNAME_RE = /^[a-z0-9_.]{3,20}$/

/** Opção de baralho: quatro Ases nesse estilo, num cartão grande que se toca. */
function DeckOption({ four, selected, title, text, onPick }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      className={`w-full rounded-card p-4 text-left transition-[box-shadow,background-color] duration-200 ${
        selected ? 'bg-paper/15 shadow-[0_0_0_3px_#dcb877]' : 'bg-paper/5 shadow-[0_0_0_1px_rgb(243_236_221/0.2)]'
      }`}
    >
      <div className="flex justify-center gap-2">
        {SAMPLE.map((card) => (
          <PlayingCard key={card.id} card={card} fourColor={four} className="w-14" />
        ))}
      </div>
      <span className="mt-3 flex items-center gap-2 font-display text-lg font-bold text-paper">
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${
            selected ? 'border-gold-light bg-gold-light text-felt-dark' : 'border-paper/40'
          }`}
          aria-hidden="true"
        >
          {selected && '✓'}
        </span>
        {title}
      </span>
      <span className="mt-1 block pl-8 font-body text-base text-paper/70">{text}</span>
    </button>
  )
}

/** Depois de criar a conta: nome, baralho, foto (opcional) e @username — um passo de cada vez. */
export function OnboardingScreen({ me, onSignOut }) {
  const updateProfile = useMutation(api.users.updateProfile)
  const [step, setStep] = useState(3)
  const [name, setName] = useState(me.name ?? '')
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fourColor = useFourColor()
  const fileInput = useRef(null)
  const { photoBusy, handlePhoto } = usePhotoUpload(setError)

  const go = (next) => {
    setError('')
    setStep(next)
  }
  const signOut = <PillButton onClick={onSignOut}>Terminar sessão</PillButton>

  if (step === 3) {
    return (
      <StepShell
        step={3}
        title="Como te chamas?"
        subtitle="É o nome que os outros jogadores vão ver."
        onSubmit={() => (name.trim() ? go(4) : setError('Escreve o teu nome.'))}
        submitLabel="Continuar"
        error={error}
        aside={signOut}
      >
        <input
          type="text"
          autoComplete="name"
          autoFocus
          maxLength={40}
          aria-label="Nome"
          placeholder="Ex.: Maria Silva"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={STEP_INPUT}
        />
      </StepShell>
    )
  }

  if (step === 4) {
    return (
      <StepShell
        step={4}
        title="Que cartas preferes?"
        subtitle="Podes mudar mais tarde, durante o jogo."
        onBack={() => go(3)}
        onSubmit={() => go(5)}
        submitLabel="Continuar"
        aside={signOut}
      >
        <div className="space-y-3">
          <DeckOption
            four={false}
            selected={!fourColor}
            title="Clássico"
            text="Vermelho e preto, como um baralho normal."
            onPick={() => fourColorPref.choose(false)}
          />
          <DeckOption
            four
            selected={fourColor}
            title="4 cores"
            text="Cada naipe com a sua cor. Mais fácil de distinguir."
            onPick={() => fourColorPref.choose(true)}
          />
        </div>
      </StepShell>
    )
  }

  if (step === 5) {
    return (
      <StepShell
        step={5}
        title="Queres pôr uma foto?"
        subtitle="Ajuda os amigos a reconhecer-te. Podes saltar este passo."
        onBack={() => go(4)}
        onSubmit={() => go(6)}
        submitLabel={me.imageUrl ? 'Continuar' : 'Saltar'}
        busy={photoBusy}
        error={error}
        aside={signOut}
      >
        <div className="flex flex-col items-center pt-4">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={photoBusy}
            className="relative rounded-full"
            aria-label="Escolher foto"
          >
            <Avatar name={name} imageUrl={me.imageUrl} size="lg" className={photoBusy ? 'opacity-50' : ''} />
          </button>
          <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={photoBusy}
            className="btn-secondary mt-6 border-paper/50 text-paper"
          >
            {photoBusy ? 'A carregar foto…' : me.imageUrl ? 'Mudar foto' : 'Escolher foto'}
          </button>
        </div>
      </StepShell>
    )
  }

  async function finish() {
    const clean = username.trim().replace(/^@/, '').toLowerCase()
    if (!USERNAME_RE.test(clean)) {
      setError('Usa 3 a 20 letras ou números, sem espaços (também pode ter "_" ou ".").')
      return
    }
    setError('')
    setBusy(true)
    try {
      // Com o @username guardado, a conta fica pronta e a app passa para o perfil.
      await updateProfile({ name, username: clean })
    } catch (err) {
      setError(friendlyError(err))
      setBusy(false)
    }
  }

  return (
    <StepShell
      step={6}
      title="Escolhe o teu @username"
      subtitle="É assim que os amigos te encontram para jogar contigo."
      onBack={() => go(5)}
      onSubmit={finish}
      submitLabel="Concluir"
      busy={busy}
      error={error}
      aside={signOut}
    >
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-body text-lg text-ink-soft">
          @
        </span>
        <input
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
          maxLength={21}
          aria-label="Username"
          placeholder="maria.silva"
          value={username}
          onChange={(e) => setUsername(e.target.value.toLowerCase())}
          className={`${STEP_INPUT} pl-9`}
        />
      </div>
      <p className="mt-2 font-body text-sm text-paper/60">Letras e números, sem espaços.</p>
    </StepShell>
  )
}
