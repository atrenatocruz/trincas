import { TrincasLogo } from '../components/TrincasLogo.jsx'
import { PlayingCard } from '../components/PlayingCard.jsx'
import { PillButton } from '../components/PillButton.jsx'
import { Avatar } from '../account/Avatar.jsx'
import { ROUNDS, TOTAL_ROUNDS } from '../data/rounds.js'
import { LiveGames } from './home/LiveGames.jsx'
import { Invites } from './home/Invites.jsx'

const NO_ACCOUNT = { enabled: false, isLoading: false, me: null }

const ICONS = {
  play: <path d="M8 5.5v13l10-6.5z" />,
  rules: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
    </>
  ),
  history: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
}

const PAPER = '#FBF6EA'
const GOLD = '#DCB877'
const GARNET = '#8C2F39'

// Bloco de pontos com marcas de contagem e um lápis dourado (jogo à mesa).
const SCORE_ART = (
  <svg viewBox="0 0 48 48" className="h-7 w-7" aria-hidden="true">
    <rect x="9" y="7" width="24" height="32" rx="3.5" fill={PAPER} />
    <rect x="9" y="7" width="24" height="7" rx="3.5" fill={GOLD} />
    <rect x="9" y="11" width="24" height="3" fill={GOLD} />
    <g stroke={GARNET} strokeWidth="1.8" strokeLinecap="round">
      <path d="M14 20v6M17.5 20v6M21 20v6M24.5 20v6M12.5 25.5l13.5-5" />
      <path d="M14 31v4M17.5 31v4" />
    </g>
    <g transform="rotate(40 34 30)">
      <rect x="31.5" y="16" width="5" height="20" rx="1.2" fill={GOLD} stroke="#2F4A3C" strokeWidth="1" />
      <path d="M31.5 36h5l-2.5 5z" fill={PAPER} stroke="#2F4A3C" strokeWidth="1" strokeLinejoin="round" />
    </g>
  </svg>
)

const FAN = [
  { card: { id: 'a', rank: 'A', suit: 'spades' }, rotate: -14, x: -30, y: 6 },
  { card: { id: 'k', rank: 'K', suit: 'hearts' }, rotate: 0, x: 0, y: 0 },
  { card: { id: 'q', rank: 'Q', suit: 'diamonds' }, rotate: 14, x: 30, y: 6 },
]

function Icon({ name, className = 'h-6 w-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  )
}

/** O modo principal: cartão grande, com as cartas em leque. */
function OnlineHero({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative block w-full overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-garnet to-garnet-dark p-6 text-left text-paper shadow-stack ring-1 ring-paper/10 transition-transform duration-150 active:scale-[0.98]"
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-gold-light/15 blur-2xl" />
      <span aria-hidden="true" className="relative mx-auto block h-32 w-40">
        {FAN.map(({ card, rotate, x, y }) => (
          <span
            key={card.id}
            className="absolute left-1/2 top-2 w-[4.5rem]"
            style={{ transform: `translateX(calc(-50% + ${x}px)) translateY(${y}px) rotate(${rotate}deg)`, transformOrigin: '50% 120%' }}
          >
            <PlayingCard card={card} className="w-full" />
          </span>
        ))}
      </span>
      <span className="relative mt-4 flex items-end justify-between gap-3">
        <span>
          <span className="block font-display text-3xl font-bold leading-tight">Jogar online</span>
          <span className="mt-1 block font-body text-base text-paper/75">Com amigos, à distância.</span>
        </span>
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper text-garnet shadow-card"
        >
          <Icon name="play" className="h-5 w-5 translate-x-px fill-current" />
        </span>
      </span>
    </button>
  )
}

/** Linha de uma lista agrupada (estilo iOS): ícone, título e, opcional, uma nota curta. */
function Row({ art, title, note, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-paper transition-colors active:bg-paper/10"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-felt-dark/60 text-paper/90">
        {art}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-body text-base font-semibold">{title}</span>
        {note && <span className="block truncate font-body text-sm text-paper/60">{note}</span>}
      </span>
      <span aria-hidden="true" className="text-xl text-paper/35">
        ›
      </span>
    </button>
  )
}

export function HomeScreen({
  localGame,
  onContinueLocal,
  onNewLocal,
  onPlayOnline,
  onOpenLiveGame,
  onViewRules,
  onViewHistory,
  account = NO_ACCOUNT,
  onOpenAccount,
}) {
  const me = account.me?.username ? account.me : null
  const inProgress = localGame?.status === 'in_progress'
  const round = inProgress ? ROUNDS[localGame.currentRoundIndex] : null

  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-5 py-5">
      <div className="flex min-h-10 items-center justify-end">
        {account.enabled &&
          !account.isLoading &&
          (me ? (
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="O meu perfil"
              className="rounded-full ring-2 ring-paper/30"
            >
              <Avatar name={me.name} imageUrl={me.imageUrl} size="md" />
            </button>
          ) : (
            <PillButton onClick={onOpenAccount}>Entrar</PillButton>
          ))}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-5 py-6">
        <header className="text-center">
          <TrincasLogo />
        </header>

        {account.enabled && <Invites onOpen={onOpenLiveGame} />}
        {account.enabled && <LiveGames onOpen={onOpenLiveGame} />}

        <OnlineHero onClick={onPlayOnline} />

        <nav
          aria-label="Mais"
          className="divide-y divide-paper/10 overflow-hidden rounded-[1.25rem] bg-paper/[0.07] ring-1 ring-paper/10 backdrop-blur"
        >
          {inProgress && (
            <Row
              art={<Icon name="play" className="h-5 w-5 fill-current" />}
              title="Continuar jogo à mesa"
              note={`Ronda ${round.number} de ${TOTAL_ROUNDS}`}
              onClick={onContinueLocal}
            />
          )}
          <Row art={SCORE_ART} title="Marcar pontos" note="Jogo com cartas à mesa" onClick={onNewLocal} />
          <Row art={<Icon name="rules" className="h-5 w-5" />} title="Regras" onClick={onViewRules} />
          <Row art={<Icon name="history" className="h-5 w-5" />} title="Histórico" onClick={onViewHistory} />
        </nav>
      </div>
    </div>
  )
}
