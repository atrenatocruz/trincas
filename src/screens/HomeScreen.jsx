import { TrincasLogo } from '../components/TrincasLogo.jsx'
import { Shape } from '../components/CardShape.jsx'
import { PillButton } from '../components/PillButton.jsx'
import { Avatar } from '../account/Avatar.jsx'
import { ROUNDS, TOTAL_ROUNDS } from '../data/rounds.js'
import { LiveGames } from './home/LiveGames.jsx'

const NO_ACCOUNT = { enabled: false, isLoading: false, me: null }

const ICONS = {
  // Duas cartas e um lápis: marcar os pontos de um jogo à mesa.
  score: (
    <>
      <rect x="3" y="4" width="11" height="15" rx="2" />
      <path d="M14 8.5 19.5 14 13 20.5H7.5V15z" />
    </>
  ),
  // Leque de cartas com sinal: jogar online.
  online: (
    <>
      <rect x="5" y="6" width="9" height="13" rx="2" transform="rotate(-10 9.5 12.5)" />
      <rect x="10" y="5" width="9" height="13" rx="2" transform="rotate(8 14.5 11.5)" />
      <path d="M16.5 2.5a4 4 0 0 1 3 3" />
    </>
  ),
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

/** Ilustrações dos modos de jogo, no estilo das cartas (fundo de pano verde). */
const MODE_ART = {
  // Bloco de pontos com marcas de contagem e um lápis dourado.
  score: (
    <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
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
  ),
  // Telemóvel com uma carta no ecrã e sinal.
  online: (
    <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
      <rect x="11" y="6" width="22" height="37" rx="4.5" fill="none" stroke={PAPER} strokeWidth="2.4" />
      <path d="M19 9.5h6" stroke={PAPER} strokeWidth="2" strokeLinecap="round" />
      <rect x="15.5" y="15" width="13" height="18" rx="2.2" fill={PAPER} />
      <Shape name="hearts" x={22} y={24} size={8.5} fill={GARNET} />
      <g fill="none" stroke={GOLD} strokeWidth="2.2" strokeLinecap="round">
        <path d="M36 15a5 5 0 0 1 0 8" />
        <path d="M39.5 11.5a10 10 0 0 1 0 15" />
      </g>
    </svg>
  ),
}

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

/** Opção grande do menu: ícone, título, descrição curta. */
function MenuCard({ icon, title, description, onClick, highlight = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-4 rounded-card p-4 text-left shadow-card transition-transform duration-100 active:scale-[0.98] ${
        highlight ? 'bg-garnet text-paper' : 'bg-paper text-ink'
      }`}
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
          highlight ? 'bg-paper/15 text-paper' : 'bg-felt text-paper shadow-inner'
        }`}
      >
        {MODE_ART[icon] ?? <Icon name={icon} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-semibold">{title}</span>
        <span className={`block font-body text-sm ${highlight ? 'text-paper/80' : 'text-ink-soft'}`}>
          {description}
        </span>
      </span>
      <span aria-hidden="true" className={`text-2xl ${highlight ? 'text-paper/70' : 'text-ink-soft/60'}`}>
        ›
      </span>
    </button>
  )
}

/** Atalho pequeno (regras, histórico). */
function Shortcut({ icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-1 flex-col items-center gap-1.5 rounded-card border border-paper/15 bg-paper/5 px-3 py-3 text-paper/85 transition-colors active:bg-paper/15"
    >
      <Icon name={icon} className="h-5 w-5" />
      <span className="font-body text-sm font-medium">{label}</span>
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
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-6 py-6">
      <div className="flex min-h-10 justify-end">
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

      <div className="flex flex-1 flex-col justify-center py-6">
        <header className="mb-10 text-center">
          <TrincasLogo />
          <p className="mt-3 font-body text-paper/70">7 rondas. Quem tiver menos pontos, ganha.</p>
        </header>

        {account.enabled && <LiveGames onOpen={onOpenLiveGame} />}

        <nav aria-label="Modos de jogo" className="space-y-3">
          {inProgress && (
            <MenuCard
              highlight
              icon="play"
              title="Continuar jogo"
              description={`Ronda ${round.number} de ${TOTAL_ROUNDS} · ${localGame.players.map((p) => p.name).join(', ')}`}
              onClick={onContinueLocal}
            />
          )}
          <MenuCard
            icon="score"
            title="Marcar pontos"
            description="Jogam à mesa com cartas; a app conta os pontos."
            onClick={onNewLocal}
          />
          <MenuCard
            icon="online"
            title="Jogar online"
            description={
              account.enabled && !account.me
                ? 'Com conta: as cartas no telemóvel, com amigos à distância.'
                : 'As cartas no telemóvel, com amigos à distância.'
            }
            onClick={onPlayOnline}
          />
        </nav>

        <div className="mt-6 flex gap-3">
          <Shortcut icon="rules" label="Regras" onClick={onViewRules} />
          <Shortcut icon="history" label="Histórico" onClick={onViewHistory} />
        </div>
      </div>
    </div>
  )
}
