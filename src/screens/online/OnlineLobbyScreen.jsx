import { useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { buildInviteLink } from '../../logic/onlineRoute.js'
import { BackButton } from '../../components/BackButton.jsx'
import { Avatar } from '../../account/Avatar.jsx'
import { useAccount } from '../../account/useAccount.js'
import { LiveGames, SectionTitle } from '../home/LiveGames.jsx'
import { useMyLiveGames } from '../home/liveGamesData.js'

const CODE_LENGTH = 5
const PRIMARY = 'btn-primary'
const INPUT =
  'w-full rounded-lg border border-ink/15 bg-white px-4 py-3 font-body text-base text-ink placeholder:text-ink-soft/50 focus:border-garnet focus:outline-none'

function errorText(err) {
  return err?.data ?? 'Algo correu mal. Verifica a ligação e tenta outra vez.'
}

export function OnlineLobbyScreen({ identity, roomState, initialRoomCode, onIdentityResolved, onExit }) {
  if (!identity) {
    return (
      <EntryView initialRoomCode={initialRoomCode} onIdentityResolved={onIdentityResolved} onExit={onExit} />
    )
  }
  return <WaitingRoom identity={identity} roomState={roomState} onExit={onExit} />
}

/** Criar sala ou entrar com um código. Com sessão iniciada, joga-se com o nome do perfil. */
function EntryView({ initialRoomCode, onIdentityResolved, onExit }) {
  const { me } = useAccount()
  const profile = me?.username ? me : null
  const [name, setName] = useState('')
  const [code, setCode] = useState(initialRoomCode ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [isPublic, setIsPublic] = useState(true)
  const lists = useQuery(api.rooms.listRooms, {})
  const createRoom = useMutation(api.rooms.createRoom)
  const joinRoom = useMutation(api.rooms.joinRoom)
  const cameFromInvite = Boolean(initialRoomCode)

  async function enter(action) {
    setError('')
    if (!profile && !name.trim()) {
      setError('Escreve o teu nome.')
      return
    }
    setBusy(true)
    try {
      const { roomCode, token, playerId } = await action()
      window.history.replaceState(
        null,
        '',
        `${import.meta.env.BASE_URL}play/${roomCode}#t=${encodeURIComponent(token)}`,
      )
      onIdentityResolved({ roomCode, token, playerId })
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }

  const nameArg = profile ? {} : { name: name.trim() }
  const create = () => enter(() => createRoom({ isPublic, ...(profile ? {} : { hostName: name.trim() }) }))
  const join = (roomCode = code) => enter(() => joinRoom({ code: roomCode, ...nameArg }))
  const resume = (room) => {
    window.history.replaceState(
      null,
      '',
      `${import.meta.env.BASE_URL}play/${room.code}#t=${encodeURIComponent(room.token)}`,
    )
    onIdentityResolved({ roomCode: room.code, token: room.token, playerId: room.playerId })
  }

  const joinSection = (
    <div>
      <label htmlFor="room-code" className="block font-body text-sm font-medium text-ink-soft">
        Código da sala
      </label>
      <input
        id="room-code"
        value={code}
        onChange={(e) =>
          setCode(
            e.target.value
              .replace(/[^a-z0-9]/gi, '')
              .toUpperCase()
              .slice(0, CODE_LENGTH),
          )
        }
        placeholder="ABC23"
        autoCapitalize="characters"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        className={`mt-1 ${INPUT} text-center font-display text-2xl font-bold uppercase tracking-[0.4em]`}
      />
      <button
        type="button"
        disabled={busy || code.length < CODE_LENGTH}
        onClick={() => join()}
        className={`mt-3 ${cameFromInvite ? PRIMARY : 'btn-secondary'}`}
      >
        Entrar na sala
      </button>
    </div>
  )

  const createButton = (
    <button
      type="button"
      disabled={busy}
      onClick={create}
      className={
        cameFromInvite
          ? 'w-full py-2 font-body text-sm font-semibold text-ink-soft underline underline-offset-4'
          : PRIMARY
      }
    >
      Criar sala nova
    </button>
  )
  const createSection = cameFromInvite ? (
    createButton
  ) : (
    <div>
      <div
        role="radiogroup"
        aria-label="Visibilidade da sala"
        className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-ink/5 p-1"
      >
        {[
          [true, 'Pública'],
          [false, 'Privada'],
        ].map(([value, label]) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={isPublic === value}
            onClick={() => setIsPublic(value)}
            className={`rounded-full py-2 font-body text-sm font-semibold ${
              isPublic === value ? 'bg-white text-ink shadow-card' : 'text-ink-soft'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mb-3 text-center font-body text-xs text-ink-soft">
        {isPublic
          ? 'Aparece na lista e qualquer pessoa pode entrar.'
          : 'Só entra quem tiver o código ou o link.'}
      </p>
      {createButton}
    </div>
  )

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col px-6 py-6">
      <div>
        <BackButton onClick={onExit} />
      </div>

      <div className="flex flex-1 flex-col py-6">
        <header className="mb-6 text-center">
          <h1 className="font-display text-3xl font-bold text-paper">Jogar online</h1>
          <p className="mt-2 font-body text-paper/70">
            {cameFromInvite
              ? 'Foste convidado para uma sala.'
              : 'Cria uma sala e convida os amigos, ou entra com um código.'}
          </p>
        </header>

        {!cameFromInvite && (
          <>
            <LiveGames title="Os meus jogos" onOpen={resume} />
            <WaitingRooms lists={lists} busy={busy} onJoin={(room) => join(room.code)} />
          </>
        )}

        <div className="rounded-card bg-paper p-6 shadow-stack">
          {profile ? (
            <div className="mb-5 flex items-center gap-3 rounded-lg bg-paper-dark/60 px-3 py-2.5">
              <Avatar name={profile.name} imageUrl={profile.imageUrl} size="md" />
              <p className="font-body text-sm text-ink-soft">
                Vais jogar como <span className="font-semibold text-ink">{profile.name}</span>
              </p>
            </div>
          ) : (
            <div className="mb-5">
              <label htmlFor="player-name" className="block font-body text-sm font-medium text-ink-soft">
                O teu nome
              </label>
              <input
                id="player-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Ana"
                autoComplete="nickname"
                maxLength={40}
                className={`mt-1 ${INPUT}`}
              />
              <p className="mt-1 font-body text-xs text-ink-soft">
                Com conta, os jogos online contam para as tuas estatísticas.
              </p>
            </div>
          )}

          {cameFromInvite ? joinSection : createSection}

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-ink/10" />
            <span className="font-body text-xs font-medium uppercase tracking-wide text-ink-soft">ou</span>
            <span className="h-px flex-1 bg-ink/10" />
          </div>

          {cameFromInvite ? createSection : joinSection}

          {error && (
            <p role="alert" className="mt-4 font-body text-sm font-medium text-garnet">
              {error}
            </p>
          )}
        </div>

        {lists && !cameFromInvite && <PlayingRooms rooms={lists.playing} />}
      </div>
    </div>
  )
}

/** Sala de espera: código grande, convite, lista de jogadores, começar. */
function WaitingRoom({ identity, roomState, onExit }) {
  const startGame = useMutation(api.game.startGame)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!roomState) return <p className="pt-24 text-center font-body text-paper/70">A carregar…</p>

  const players = roomState.players
  const isHost = roomState.hostPlayerId === identity.playerId
  const host = players.find((p) => p.id === roomState.hostPlayerId)
  const inviteLink = buildInviteLink(window.location.origin, identity.roomCode, import.meta.env.BASE_URL)
  const enough = players.length >= 2

  async function share() {
    const text = `Joga Trincas comigo! Sala ${identity.roomCode}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Trincas', text, url: inviteLink })
        return
      }
      await navigator.clipboard.writeText(`${text}: ${inviteLink}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // partilha cancelada pelo utilizador
    }
  }

  async function start() {
    setError('')
    setBusy(true)
    try {
      await startGame({ code: identity.roomCode, token: identity.token })
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col px-6 py-6">
      <div>
        <BackButton onClick={onExit}>Sair</BackButton>
      </div>

      <header className="mt-6 text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold-light">Sala</p>
        <p className="mt-1 font-display text-5xl font-bold tracking-[0.2em] text-paper">
          {identity.roomCode}
        </p>
        <button
          type="button"
          onClick={share}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-paper/15 px-5 py-2.5 font-display font-semibold text-paper active:bg-paper/25"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {copied ? 'Link copiado!' : 'Convidar amigos'}
        </button>
      </header>

      <section className="mt-8 rounded-card bg-paper p-5 shadow-stack">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold text-ink">Jogadores</h2>
          <span className="font-body text-xs font-medium text-ink-soft">{players.length} de 6</span>
        </div>
        <ul className="mt-3 space-y-2">
          {players.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              <Avatar name={p.name} imageUrl={p.imageUrl} size="md" />
              <span className="min-w-0 flex-1 truncate font-body font-medium text-ink">{p.name}</span>
              {p.id === identity.playerId && (
                <span className="rounded-full bg-ink/10 px-2 py-0.5 font-body text-[11px] font-semibold uppercase text-ink-soft">
                  tu
                </span>
              )}
              {p.id === roomState.hostPlayerId && (
                <span className="rounded-full bg-gold/30 px-2 py-0.5 font-body text-[11px] font-semibold uppercase text-ink">
                  anfitrião
                </span>
              )}
            </li>
          ))}
          {!enough && (
            <li className="flex items-center gap-3 opacity-50">
              <span className="h-10 w-10 rounded-full border-2 border-dashed border-ink/30" />
              <span className="font-body text-sm text-ink-soft">À espera de mais um jogador…</span>
            </li>
          )}
        </ul>
      </section>

      <div className="mt-auto pt-8">
        {isHost ? (
          <>
            <button type="button" disabled={!enough || busy} onClick={start} className={PRIMARY}>
              Começar jogo
            </button>
            {!enough && (
              <p className="mt-2 text-center font-body text-sm text-paper/70">
                São precisos pelo menos 2 jogadores.
              </p>
            )}
          </>
        ) : (
          <p className="text-center font-body text-paper/80">
            À espera que <span className="font-semibold">{host?.name ?? 'o anfitrião'}</span> comece o jogo…
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-center font-body text-sm font-medium text-garnet">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}

const STATUS_LABEL = { in_progress: 'a jogar', round_ended: 'entre rondas' }

/** Os meus jogos por acabar, salas públicas à espera e jogos públicos a decorrer. */
const MAX_SEATS = 6

/** Salas públicas à espera de jogadores: em destaque, acima do formulário. */
function WaitingRooms({ lists, busy, onJoin }) {
  const myGames = useMyLiveGames()
  if (!lists) return null
  const mine = new Set([...(myGames ?? []).map((g) => g.code), ...lists.mine.map((r) => r.code)])
  const rooms = lists.waiting.filter((room) => !mine.has(room.code))
  if (rooms.length === 0) return null

  return (
    <section className="mb-6">
      <SectionTitle count={rooms.length}>Salas à espera</SectionTitle>
      <ul className="space-y-2">
        {rooms.map((room) => {
          const full = room.playerCount >= MAX_SEATS
          return (
            <li key={room.code}>
              <button
                type="button"
                disabled={busy || full}
                onClick={() => onJoin(room)}
                className="flex w-full items-center gap-3 rounded-card bg-paper p-4 text-left shadow-card transition-transform duration-100 active:scale-[0.98] disabled:opacity-60"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                      {!full && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75 motion-reduce:animate-none" />
                      )}
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gold" />
                    </span>
                    <span className="font-body text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">
                      {full ? 'Cheia' : 'Sala aberta'}
                    </span>
                  </span>
                  <span className="mt-1 block truncate font-display text-lg font-semibold text-ink">
                    Sala de {room.hostName}
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="flex gap-1" aria-hidden="true">
                      {Array.from({ length: MAX_SEATS }, (_, i) => (
                        <span
                          key={i}
                          className={`h-2 w-2 rounded-full ${i < room.playerCount ? 'bg-garnet' : 'bg-ink/15'}`}
                        />
                      ))}
                    </span>
                    <span className="font-body text-xs text-ink-soft">
                      {room.playerCount} de {MAX_SEATS} lugares
                    </span>
                  </span>
                </span>
                {!full && (
                  <span className="shrink-0 rounded-full bg-garnet px-4 py-2 font-display text-sm font-semibold text-paper">
                    Entrar
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Jogos públicos a decorrer (só para saber; não se pode entrar). */
function PlayingRooms({ rooms }) {
  if (rooms.length === 0) return null
  return (
    <div className="mt-8">
      <RoomSection title="Outros jogos a decorrer">
        {rooms.map((room) => (
          <RoomRow
            key={room.code}
            room={room}
            detail={`ronda ${room.roundIndex + 1} de 7 · ${STATUS_LABEL[room.status] ?? ''}`}
          />
        ))}
      </RoomSection>
    </div>
  )
}

function RoomSection({ title, children }) {
  return (
    <section>
      <h2 className="mb-2 px-1 font-display text-sm font-semibold uppercase tracking-[0.2em] text-gold-light">
        {title}
      </h2>
      <ul className="space-y-2">{children}</ul>
    </section>
  )
}

function RoomRow({ room, detail, action, disabled, onClick }) {
  return (
    <li className="flex items-center gap-3 rounded-card bg-paper/10 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-body font-semibold text-paper">Sala de {room.hostName}</p>
        <p className="truncate font-body text-xs text-paper/60">
          {detail} · {room.playerNames.join(', ')}
        </p>
      </div>
      {action && (
        <button
          type="button"
          disabled={disabled}
          onClick={onClick}
          className="shrink-0 rounded-full bg-paper px-4 py-2 font-display text-sm font-semibold text-garnet disabled:opacity-40"
        >
          {action}
        </button>
      )}
    </li>
  )
}
