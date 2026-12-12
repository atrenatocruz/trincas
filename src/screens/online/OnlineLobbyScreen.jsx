import { useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { buildInviteLink } from '../../logic/onlineRoute.js'
import { BackButton } from '../../components/BackButton.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { PeopleSearch, PersonRow, RowButton } from '../../components/People.jsx'
import { MoreButton, PersonSheet } from '../../components/PersonSheet.jsx'
import { useAccount } from '../../account/useAccount.js'
import { Avatar } from '../../account/Avatar.jsx'
import { LiveGames, SectionTitle } from '../home/LiveGames.jsx'
import { useMyLiveGames } from '../home/liveGamesData.js'
import { Invites } from '../home/Invites.jsx'

const PRIMARY = 'btn-primary'
function errorText(err) {
  return err?.data ?? 'Algo correu mal. Verifica a ligação e tenta outra vez.'
}

export function OnlineLobbyScreen({
  identity,
  roomState,
  initialRoomCode,
  onIdentityResolved,
  onExit,
  onTutorial,
}) {
  if (!identity) {
    return (
      <EntryView
        initialRoomCode={initialRoomCode}
        onIdentityResolved={onIdentityResolved}
        onExit={onExit}
        onTutorial={onTutorial}
      />
    )
  }
  return <WaitingRoom identity={identity} roomState={roomState} onExit={onExit} />
}

/** Opção de jogo novo: cartão grande com ícone, título e uma linha. */
function NewGameOption({ icon, title, text, disabled, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-card bg-paper p-4 text-left text-ink shadow-card transition-transform duration-100 active:scale-[0.98] disabled:opacity-60"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-felt text-paper">
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {icon}
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-bold">{title}</span>
        <span className="block font-body text-sm text-ink-soft">{text}</span>
      </span>
      <span aria-hidden="true" className="text-2xl text-ink-soft/50">
        ›
      </span>
    </button>
  )
}

const FRIENDS_ICON = (
  <>
    <circle cx="9" cy="8.5" r="3.2" />
    <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
    <circle cx="16.5" cy="9.5" r="2.6" />
    <path d="M15.5 14.2c2.4-.3 4.4 1.2 5 4.3" />
  </>
)
const OPEN_ICON = (
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5z" />
  </>
)

/** Entrada no online: os meus jogos, criar jogo novo e salas abertas. Com link de convite: só "Entrar". */
function EntryView({ initialRoomCode, onIdentityResolved, onExit, onTutorial }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lists = useQuery(api.rooms.listRooms, {})
  const createRoom = useMutation(api.rooms.createRoom)
  const joinRoom = useMutation(api.rooms.joinRoom)

  async function enter(action) {
    setError('')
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

  const create = (isPublic) => enter(() => createRoom({ isPublic }))
  const join = (roomCode) => enter(() => joinRoom({ code: roomCode }))
  const resume = (room) => {
    window.history.replaceState(
      null,
      '',
      `${import.meta.env.BASE_URL}play/${room.code}#t=${encodeURIComponent(room.token)}`,
    )
    onIdentityResolved({ roomCode: room.code, token: room.token, playerId: room.playerId })
  }

  if (initialRoomCode) {
    return (
      <InviteView
        code={initialRoomCode}
        busy={busy}
        error={error}
        onJoin={() => join(initialRoomCode)}
        onExit={onExit}
      />
    )
  }

  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-5 py-5">
      <div className="flex items-center justify-between">
        <BackButton onClick={onExit} />
        <button type="button" onClick={onTutorial} className="btn-link">
          Como se joga
        </button>
      </div>

      <h1 className="mt-6 font-display text-3xl font-bold text-paper">Jogar online</h1>

      <div className="mt-6 space-y-6">
        <Invites onOpen={resume} />
        <LiveGames title="Os meus jogos" onOpen={resume} />

        <section>
          <SectionTitle>Novo jogo</SectionTitle>
          <div className="space-y-3">
            <NewGameOption
              icon={FRIENDS_ICON}
              title="Só com amigos"
              text="Envias um link a quem quiseres."
              disabled={busy}
              onClick={() => create(false)}
            />
            <NewGameOption
              icon={OPEN_ICON}
              title="Aberto a todos"
              text="Aparece na lista de salas abertas."
              disabled={busy}
              onClick={() => create(true)}
            />
          </div>
          {error && (
            <p role="alert" className="mt-3 font-body text-sm font-medium text-[#F2A7AE]">
              {error}
            </p>
          )}
        </section>

        <WaitingRooms lists={lists} busy={busy} onJoin={(room) => join(room.code)} />

        {lists && <PlayingRooms rooms={lists.playing} />}
      </div>
    </div>
  )
}

/** Aberto a partir de um link de convite: de quem é a sala e um botão para entrar. */
function InviteView({ code, busy, error, onJoin, onExit }) {
  const room = useQuery(api.rooms.getRoomState, { code })
  const host = room?.players.find((p) => p.id === room.hostPlayerId)
  const open = room?.status === 'lobby'

  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-5 py-5">
      <div>
        <BackButton onClick={onExit} />
      </div>
      <div className="flex flex-1 flex-col justify-center py-8 text-center">
        {room === undefined ? (
          <p className="font-body text-paper/70">A carregar…</p>
        ) : !room || !open ? (
          <>
            <h1 className="font-display text-3xl font-bold text-paper">
              {room ? 'Este jogo já começou' : 'Sala não encontrada'}
            </h1>
            <p className="mt-2 font-body text-paper/70">Pede um convite novo a quem te enviou o link.</p>
          </>
        ) : (
          <>
            <div className="mx-auto flex -space-x-3">
              {room.players.slice(0, 5).map((p) => (
                <Avatar key={p.id} name={p.name} imageUrl={p.imageUrl} size="lg" className="ring-4 ring-felt" />
              ))}
            </div>
            <p className="mt-6 font-display text-sm font-semibold uppercase tracking-[0.25em] text-gold-light">
              Foste convidado
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-paper">
              Sala de {host?.name ?? '…'}
            </h1>
            <p className="mt-2 font-body text-paper/70">
              {room.players.length} {room.players.length === 1 ? 'jogador' : 'jogadores'} à espera
            </p>
            <button type="button" disabled={busy} onClick={onJoin} className={`${PRIMARY} mt-8`}>
              {busy ? 'A entrar…' : 'Entrar'}
            </button>
            {error && (
              <p role="alert" className="mt-3 font-body text-sm font-medium text-[#F2A7AE]">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** Sala de espera: convidar, lista de jogadores, começar. */
function WaitingRoom({ identity, roomState, onExit }) {
  const { me } = useAccount()
  const [sheet, setSheet] = useState(null)
  const startGame = useMutation(api.game.startGame)
  const cancelRoom = useMutation(api.rooms.cancelRoom)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)

  if (roomState === null) {
    // O anfitrião cancelou a sala (ou ela já não existe).
    return (
      <div className="mx-auto flex min-h-screen-safe max-w-md flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-3xl font-bold text-paper">Sala cancelada</h1>
        <p className="mt-2 font-body text-paper/70">O anfitrião cancelou esta sala.</p>
        <button type="button" onClick={onExit} className={`${PRIMARY} mt-8`}>
          Voltar ao menu
        </button>
      </div>
    )
  }
  if (!roomState) return <p className="pt-24 text-center font-body text-paper/70">A carregar…</p>

  const players = roomState.players
  const isHost = roomState.hostPlayerId === identity.playerId
  const host = players.find((p) => p.id === roomState.hostPlayerId)
  // Na app iOS a origem é interna (capacitor://); o convite aponta para o site público.
  const inviteLink = buildInviteLink(
    import.meta.env.VITE_SHARE_ORIGIN ?? window.location.origin,
    identity.roomCode,
    import.meta.env.VITE_SHARE_BASE ?? import.meta.env.BASE_URL,
  )
  const enough = players.length >= 2

  async function share() {
    const text = 'Joga Trincas comigo!'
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
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-6 py-6">
      <div>
        <BackButton onClick={onExit}>Sair</BackButton>
      </div>

      <header className="mt-6 text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.25em] text-gold-light">
          {roomState.isPublic ? 'Aberto a todos' : 'Só com amigos'}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-paper">Sala de {host?.name ?? '…'}</h1>
        <button
          type="button"
          onClick={share}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-paper/15 px-5 py-2.5 font-display font-semibold text-paper active:bg-paper/25"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {copied ? 'Link copiado!' : 'Enviar link'}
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
              {p.userId && me && p.userId !== me._id && (
                <MoreButton label={`Opções de ${p.name}`} onClick={() => setSheet(p)} />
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

      {players.length < 6 && <InviteSection code={identity.roomCode} token={identity.token} />}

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
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmCancel(true)}
              className="mt-4 w-full py-2 font-body text-base font-semibold text-[#F2A7AE] active:text-paper disabled:opacity-40"
            >
              Cancelar sala
            </button>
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

      {sheet && <PersonSheet person={sheet} onClose={() => setSheet(null)} />}
      {confirmCancel && (
        <ConfirmDialog
          title="Cancelar sala?"
          message={
            players.length > 1
              ? 'A sala fecha e os outros jogadores saem. Não dá para desfazer.'
              : 'A sala fecha. Não dá para desfazer.'
          }
          confirmLabel="Cancelar sala"
          cancelLabel="Voltar"
          onConfirm={async () => {
            setConfirmCancel(false)
            setBusy(true)
            try {
              await cancelRoom({ code: identity.roomCode, token: identity.token })
              onExit()
            } catch (err) {
              setError(errorText(err))
              setBusy(false)
            }
          }}
          onCancel={() => setConfirmCancel(false)}
        />
      )}
    </div>
  )
}

/** Convidar para a sala: os meus amigos e, por pesquisa, qualquer pessoa. */
function InviteSection({ code, token }) {
  const friends = useQuery(api.friends.myFriends, {})
  const state = useQuery(api.friends.roomInviteState, { code })
  const invite = useMutation(api.friends.inviteToRoom)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')

  const actionFor = (person) => {
    if (state?.seated.includes(person._id)) return <RowButton variant="done">Na sala</RowButton>
    if (state?.invited.includes(person._id)) return <RowButton variant="done">Convidado ✓</RowButton>
    return (
      <RowButton
        onClick={() => {
          setError('')
          invite({ code, token, userId: person._id }).catch((err) => setError(errorText(err)))
        }}
      >
        Convidar
      </RowButton>
    )
  }
  const available = (friends?.friends ?? []).filter((f) => !state?.seated.includes(f._id))

  return (
    <section className="mt-4 rounded-card bg-paper px-4 pb-4 pt-3 shadow-stack">
      <h2 className="font-display text-lg font-bold text-ink">Convidar</h2>
      {friends && available.length > 0 && (
        <ul className="mt-1 divide-y divide-ink/10">
          {available.map((person) => (
            <PersonRow key={person._id} person={person} action={actionFor(person)} />
          ))}
        </ul>
      )}
      {friends && friends.friends.length === 0 && (
        <p className="mt-1 font-body text-sm text-ink-soft">Ainda não tens amigos. Procura alguém pelo nome.</p>
      )}
      {searching || (friends && friends.friends.length === 0) ? (
        <div className="mt-3">
          <PeopleSearch renderAction={actionFor} autoFocus={searching} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setSearching(true)}
          className="mt-2 w-full rounded-full border-2 border-ink/15 py-2.5 font-display font-semibold text-ink active:bg-ink/5"
        >
          Procurar outra pessoa
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 font-body text-sm font-medium text-garnet">
          {error}
        </p>
      )}
    </section>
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
