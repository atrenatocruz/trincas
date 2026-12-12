import { useLayoutEffect, useRef, useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { TOTAL_ROUNDS } from '../../data/rounds.js'
import { useSeatTokens } from './liveGamesData.js'

const MAX_PEEKS = 2

function liveStatus(game) {
  if (game.status === 'lobby') {
    return game.isHost ? 'À espera de jogadores — podes começar' : 'À espera que o jogo comece'
  }
  if (game.status === 'round_ended') {
    return game.isHost ? 'Fim da ronda — começa a próxima' : 'Fim da ronda — à espera do anfitrião'
  }
  return game.isMyTurn ? 'É a tua vez!' : `Vez de ${game.currentPlayerName ?? '…'}`
}

/** Título de secção dourado, com contagem. */
export function SectionTitle({ children, count }) {
  return (
    <h2 className="mb-2 flex items-center gap-2 px-1 font-display text-sm font-semibold uppercase tracking-[0.2em] text-gold-light">
      {children}
      {count > 0 && (
        <span className="rounded-full bg-gold-light/20 px-2 py-0.5 font-body text-[11px] tracking-normal text-gold-light">
          {count}
        </span>
      )}
    </h2>
  )
}

const needsMe = (game) => game.isMyTurn || (game.status === 'round_ended' && game.isHost)

/** Um jogo a decorrer: ponto vermelho, estado e de quem é a vez. */
function LiveCard({ game, onOpen }) {
  const started = game.status !== 'lobby'
  const mine = needsMe(game)
  return (
    <button
      type="button"
      onClick={() => onOpen(game)}
      className={`relative flex w-full items-center gap-3 rounded-card p-4 text-left shadow-card transition-transform duration-100 active:scale-[0.98] ${
        mine
          ? 'bg-felt-dark ring-2 ring-gold-light shadow-[0_0_24px_-4px_rgb(220_184_119/0.55)]'
          : 'bg-felt-dark ring-1 ring-paper/15'
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            {started && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF5A5F] opacity-75 motion-reduce:animate-none" />
            )}
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${started ? 'bg-[#FF5A5F]' : 'bg-gold-light'}`}
            />
          </span>
          <span className="font-body text-[11px] font-bold uppercase tracking-[0.18em] text-paper/80">
            {started ? 'A decorrer' : 'Sala aberta'}
          </span>
        </span>
        <span className={`mt-1 block font-display text-lg font-semibold ${mine ? 'text-gold-light' : 'text-paper'}`}>
          {liveStatus(game)}
        </span>
        <span className="block truncate font-body text-sm text-paper/70">
          {started ? `Ronda ${game.roundIndex + 1} de ${TOTAL_ROUNDS} · ` : ''}
          {game.playerNames.join(', ')}
        </span>
      </span>
      <span aria-hidden="true" className="text-2xl text-paper/70">
        ›
      </span>
    </button>
  )
}

const PEEK = 9 // px que cada carta de trás espreita por baixo
const GAP = 8
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)' // tipo iOS
const DURATION = 420

/**
 * Pilha de jogos: fechada, as cartas de trás espreitam por baixo da da frente
 * (como os separadores do Safari); aberta, ficam em lista. Todas as cartas estão
 * sempre na página e só mudam de posição, por isso abrir e fechar é contínuo.
 */
function GameStack({ games, onOpen }) {
  const [expanded, setExpanded] = useState(false)
  const refs = useRef([])
  const [heights, setHeights] = useState([])

  // Mede a altura de cada carta (muda com o texto e a largura do ecrã).
  useLayoutEffect(() => {
    const measure = () => setHeights(refs.current.slice(0, games.length).map((el) => el?.offsetHeight ?? 0))
    measure()
    const observer = new ResizeObserver(measure)
    refs.current.slice(0, games.length).forEach((el) => el && observer.observe(el))
    return () => observer.disconnect()
  }, [games.length])

  const ready = heights.length === games.length && heights[0] > 0
  const tops = heights.map((_, i) => heights.slice(0, i).reduce((sum, h) => sum + h + GAP, 0))
  const peeks = Math.min(games.length - 1, MAX_PEEKS)
  const collapsedHeight = (heights[0] ?? 0) + peeks * PEEK
  const expandedHeight = tops.length ? tops[tops.length - 1] + heights[heights.length - 1] : 0
  const waitingOnMe = games.filter(needsMe).length
  const transition = (delay) =>
    `transform ${DURATION}ms ${EASE} ${delay}ms, opacity ${DURATION}ms ${EASE} ${delay}ms`

  return (
    <section aria-label="Jogos online a decorrer" className="mb-3">
      <div
        className="relative"
        style={{
          height: ready ? (expanded ? expandedHeight : collapsedHeight) : undefined,
          transition: `height ${DURATION}ms ${EASE}`,
        }}
      >
        {games.map((game, i) => {
          const depth = Math.min(i, MAX_PEEKS + 1)
          // Fechada: o fundo da carta fica PEEK*depth abaixo do fundo da da frente.
          const collapsedY = ready ? heights[0] + depth * PEEK - heights[i] : 0
          const y = expanded ? (tops[i] ?? 0) : collapsedY
          const hidden = !expanded && i > 0
          // Fechada, uma carta de trás mais alta espreitaria por cima da da frente: corta-se esse bocado.
          const overhang = ready && !expanded ? Math.max(0, heights[i] - heights[0] - depth * PEEK) : 0
          return (
            <div
              key={game.code}
              ref={(el) => (refs.current[i] = el)}
              inert={hidden || undefined}
              className="absolute inset-x-0 top-0"
              style={{
                zIndex: games.length - i,
                transform: `translateY(${y}px) scaleX(${expanded ? 1 : 1 - depth * 0.06})`,
                opacity: expanded || i <= MAX_PEEKS ? 1 : 0,
                // Margem negativa: não corta o aro nem o brilho à volta da carta.
                clipPath: `inset(${overhang || -32}px -32px -32px -32px)`,
                transition: ready
                  ? `${transition(expanded ? (i - 1) * 40 : 0)}, clip-path ${DURATION}ms ${EASE}`
                  : 'none',
              }}
            >
              <LiveCard game={game} onOpen={onOpen} />
              {i > 0 && (
                // Véu nas cartas de trás (verde do pano, mais claro), para se distinguirem; some ao abrir.
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-card bg-[#3D5A4A] ring-1 ring-paper/20"
                  style={{
                    opacity: expanded ? 0 : 1 - (depth - 1) * 0.35,
                    transition: `opacity ${DURATION}ms ${EASE}`,
                  }}
                />
              )}
            </div>
          )
        })}
      </div>
      <button
        type="button"
        onClick={() => setExpanded((open) => !open)}
        aria-expanded={expanded}
        className="mt-1 flex min-h-11 w-full items-center justify-center gap-1 font-body text-sm font-semibold text-paper/75 active:text-paper"
      >
        {expanded ? 'Mostrar menos' : `Ver todos os jogos (${games.length})`}
        {!expanded && waitingOnMe > 1 && (
          <span className="ml-1 rounded-full bg-[#FF5A5F] px-1.5 text-[11px] font-bold text-paper">
            {waitingOnMe} à tua espera
          </span>
        )}
        <span
          aria-hidden="true"
          className="inline-block"
          style={{
            transform: `rotate(${expanded ? -90 : 90}deg)`,
            transition: `transform ${DURATION}ms ${EASE}`,
          }}
        >
          ›
        </span>
      </button>
    </section>
  )
}

/**
 * Jogos online a decorrer onde estou. Com mais de um, ficam empilhados:
 * à frente o que precisa de mim, senão o que abri por último.
 */
export function LiveGames({ onOpen, title }) {
  const tokens = useSeatTokens()
  const games = useQuery(api.rooms.myLiveGames, { tokens })
  if (!games?.length) return null

  // Ordem dos tokens = do mais recente aberto neste aparelho para o mais antigo.
  const recency = (game) => {
    const i = tokens.indexOf(game.token)
    return i === -1 ? tokens.length : i
  }
  const ordered = [...games].sort(
    (a, b) => needsMe(b) - needsMe(a) || recency(a) - recency(b) || b.createdAt - a.createdAt,
  )

  return (
    <>
      {title && <SectionTitle count={ordered.length}>{title}</SectionTitle>}
      {ordered.length === 1 ? (
        <section aria-label="Jogo online a decorrer" className="mb-3">
          <LiveCard game={ordered[0]} onOpen={onOpen} />
        </section>
      ) : (
        <GameStack games={ordered} onOpen={onOpen} />
      )}
    </>
  )
}
