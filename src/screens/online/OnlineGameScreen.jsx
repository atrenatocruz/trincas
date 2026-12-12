import { Haptics, NotificationType } from '@capacitor/haptics'
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { isDiscardBlocked, layOffOptions, validateOpening } from '../../../convex/lib/melds'
import { PillButton } from '../../components/PillButton.jsx'
import { PlayingCard } from '../../components/PlayingCard.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { ROUNDS } from '../../data/rounds.js'
import { Hand } from './game/Hand.jsx'
import { useHandLayout } from './game/useHandLayout.js'
import { Table } from './game/Table.jsx'
import { OpeningTray } from './game/OpeningTray.jsx'
import { RoundEnd } from './game/RoundEnd.jsx'
import { REACTIONS, useLiveReactions } from './game/reactions.js'
import { useSound, useSoundOnChange } from './game/sounds.js'
import { holdCard, releaseHold, useCardFlights } from './game/cardFlights.jsx'
import { HeldCard, usePileDrag } from './game/pileDrag.jsx'
import { TurnBanner } from './game/TurnBanner.jsx'
import { toggleFourColor, useFourColor } from '../../components/deckColors.js'
import { toggleLargeText, useLargeText } from '../../components/largeText.js'
import { Emoji } from './game/Emoji.jsx'
import { PersonSheet } from '../../components/PersonSheet.jsx'
import { cardName } from './game/cards.js'

const SCREEN_HEIGHT = 'h-[calc(100svh-env(safe-area-inset-top)-env(safe-area-inset-bottom))]'
const TALL_SCREEN = 'min-h-[calc(100svh-env(safe-area-inset-top)-env(safe-area-inset-bottom))]'
const PRIMARY =
  'rounded-full bg-garnet px-5 py-3 font-display font-semibold text-paper shadow-card disabled:opacity-40'
const SECONDARY =
  'rounded-full border-2 border-paper/40 px-5 py-2.5 font-display font-semibold text-paper disabled:opacity-40'

/** Guarda o id da carta que acabou de entrar na mão, para a marcar. */
const nameOf = (roomState, id) => roomState.players.find((p) => p.id === id)?.name ?? '…'

function useNewCardId(hand) {
  const previous = useRef(null)
  const [newCardId, setNewCardId] = useState(null)
  useEffect(() => {
    if (!hand) return
    const before = previous.current
    previous.current = new Set(hand.map((c) => c.id))
    if (!before) return
    const added = hand.filter((c) => !before.has(c.id))
    setNewCardId(added.length === 1 ? added[0].id : null)
  }, [hand])
  return newCardId
}

export function OnlineGameScreen({ roomCode, token, myPlayerId, isHost, onExit, onSwitchRoom }) {
  const roomState = useQuery(api.rooms.getRoomState, { code: roomCode })
  const myHand = useQuery(api.game.getMyHand, { code: roomCode, token })
  const drawFromStock = useMutation(api.game.drawFromStock)
  const drawFromDiscard = useMutation(api.game.drawFromDiscard)
  const discardCard = useMutation(api.game.discardCard)
  const openMelds = useMutation(api.game.openMelds)
  const layOff = useMutation(api.game.layOff)
  const toggleDiscardClaim = useMutation(api.game.toggleDiscardClaim)
  const startNextRound = useMutation(api.game.startNextRound)
  const rematch = useMutation(api.rooms.rematch)
  const react = useMutation(api.game.react)
  const [bursts, setBursts] = useState([])
  const showBurst = (emoji, name) => {
    const id = Math.random()
    setBursts((b) => [...b.slice(-4), { id, emoji, name, x: 30 + Math.random() * 40 }])
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1700)
  }
  const reactions = useLiveReactions(roomState?.players, (p) => {
    if (p.id !== myPlayerId) showBurst(p.reaction.emoji, p.name)
  })
  const cardFlights = useCardFlights(roomState, myHand, myPlayerId)
  // Arrastar entre a mão e os montes. As regras dependem do estado da jogada (calculado mais abaixo).
  const [heldCard, setHeldCard] = useState(null)
  const pileRules = useRef({ canDrag: () => false, onDrop: async () => false })
  const pileDrag = usePileDrag({
    canDrag: (kind) => pileRules.current.canDrag(kind),
    onDrop: (kind) => pileRules.current.onDrop(kind),
  })
  const [pickerOpen, setPickerOpen] = useState(false)
  const [personSheet, setPersonSheet] = useState(null)
  const fourColor = useFourColor()
  const largeText = useLargeText()

  const [selectedIds, setSelectedIds] = useState([])
  const [opening, setOpening] = useState(false)
  // Painel "Os teus grupos" minimizado (fica lembrado neste telemóvel).
  const [groupsCollapsed, setGroupsCollapsed] = useState(
    () => localStorage.getItem('trincas:v1:groupsCollapsed') === '1',
  )
  useEffect(
    () => localStorage.setItem('trincas:v1:groupsCollapsed', groupsCollapsed ? '1' : '0'),
    [groupsCollapsed],
  )
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const [showScores, setShowScores] = useState(false)
  const [endChoice, setEndChoice] = useState(null) // { meldId, swap } quando há duas pontas possíveis
  const newCardId = useNewCardId(myHand)
  const layout = useHandLayout(roomCode, roomState?.roundIndex ?? 0, myHand)

  // Aviso forte quando passa a ser a minha vez: vibração (onde o telemóvel deixa), faixa grande e título.
  const myTurnNow =
    roomState?.status === 'in_progress' && roomState.turnOrder[roomState.currentTurnIndex] === myPlayerId
  const [turnFlash, setTurnFlash] = useState(false)
  const sound = useSound()
  useEffect(() => {
    if (!myTurnNow) return
    sound.play('turn')
    // Vibração nativa na app iOS; no browser usa navigator.vibrate (Android).
    Haptics.notification({ type: NotificationType.Warning }).catch(() => {})
    setTurnFlash(true)
    const previousTitle = document.title
    document.title = '● A tua vez — Trincas'
    const id = setTimeout(() => setTurnFlash(false), 1900)
    return () => {
      clearTimeout(id)
      document.title = previousTitle
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myTurnNow])

  // Sons da mesa: alguém descarta, abre/encaixa, ou eu tiro uma carta.
  useSoundOnChange(roomState?.discardTop?.id, 'discard', sound.play)
  useSoundOnChange(
    roomState?.melds?.reduce((n, m) => n + m.cards.length, 0),
    'meld',
    sound.play,
    (before, after) => after > before,
  )
  useSoundOnChange(myHand?.length, 'draw', sound.play, (before, after) => after > before)

  const turnKey = `${roomState?.roundIndex}-${roomState?.currentTurnIndex}-${roomState?.status}`
  useEffect(() => {
    // Nova jogada ou ronda: limpa seleções e o modo de abrir (os grupos ficam guardados).
    setSelectedIds([])
    setOpening(false)
  }, [turnKey])

  // Avisa quando alguém fica com o descarte fora da vez.
  const lastClaim = roomState?.lastClaim
  const lastClaimKey = lastClaim ? `${lastClaim.playerId}-${lastClaim.card.id}` : null
  useEffect(() => {
    if (!lastClaimKey || !roomState) return
    const who =
      lastClaim.playerId === myPlayerId ? 'Ficaste' : `${nameOf(roomState, lastClaim.playerId)} ficou`
    setToast(`${who} com a carta do descarte (${cardName(lastClaim.card)}).`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastClaimKey])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(id)
  }, [toast])

  async function run(action) {
    setBusy(true)
    try {
      await action()
      return true
    } catch (err) {
      setToast(err.data ?? 'Algo correu mal. Tenta outra vez.')
      return false
    } finally {
      setBusy(false)
    }
  }

  if (!roomState || myHand === undefined) {
    return <p className="pt-24 text-center font-body text-paper/70">A carregar…</p>
  }
  if (myHand === null) {
    return (
      <div className="p-6 text-center text-paper">
        <p>Não encontrámos o teu lugar nesta sala.</p>
        <PillButton onClick={onExit} className="mt-4">
          Sair
        </PillButton>
      </div>
    )
  }
  if (roomState.status === 'round_ended' || roomState.status === 'game_finished') {
    return (
      <RoundEnd
        roomCode={roomCode}
        isHost={isHost}
        finished={roomState.status === 'game_finished'}
        busy={busy}
        onNext={() => run(() => startNextRound({ code: roomCode, token }))}
        onExit={onExit}
        rematchCode={roomState.rematchCode}
        onRematch={() => run(async () => onSwitchRoom(await rematch({ code: roomCode, token })))}
      />
    )
  }

  const round = ROUNDS[roomState.roundIndex]
  const requirementText = round.combination
  const me = roomState.players.find((p) => p.id === myPlayerId)
  const currentPlayerId = roomState.turnOrder[roomState.currentTurnIndex]
  const currentPlayer = roomState.players.find((p) => p.id === currentPlayerId)
  const isMyTurn = currentPlayerId === myPlayerId
  const step = !isMyTurn ? 'wait' : roomState.hasDrawnThisTurn ? 'play' : 'draw'
  const melds = roomState.melds

  const groups = me.hasOpened ? [] : layout.groups
  const stagedIds = groups.flat().map((c) => c.id)
  const handShown = me.hasOpened ? [...layout.loose, ...layout.groups.flat()] : layout.loose
  const selectedCards = selectedIds.map((id) => myHand.find((c) => c.id === id)).filter(Boolean)
  const single = selectedCards.length === 1 ? selectedCards[0] : null

  const blockedIds =
    step === 'play' ? myHand.filter((c) => isDiscardBlocked(c, myHand, melds)).map((c) => c.id) : []
  pileRules.current = {
    canDrag: (kind) =>
      step === 'draw' && !busy && (kind === 'stock' || Boolean(roomState.discardTop && !me.hasOpened)),
    onDrop: (kind) =>
      run(() =>
        kind === 'stock'
          ? drawFromStock({ code: roomCode, token })
          : drawFromDiscard({ code: roomCode, token }),
      ),
  }
  // Carta da mão largada em cima do descarte: descarta-a (se for permitido).
  async function dropOnDiscard(cardId, rect) {
    if (busy) return false
    if (blockedIds.includes(cardId)) {
      setToast('Essa carta encaixa num jogo da mesa: não a podes descartar.')
      return false
    }
    setHeldCard({ card: myHand.find((c) => c.id === cardId), rect })
    holdCard(cardId, rect, () => setHeldCard(null))
    const ok = await run(() => discardCard({ code: roomCode, token, cardId }))
    if (ok) setSelectedIds([])
    else releaseHold(cardId)
    return ok
  }
  const canLayOffNow = step === 'play' && me.hasOpened && myHand.length > 1
  const optionFor = (meld) => layOffOptions(meld, single, meld.ownerId === myPlayerId)
  const layOffTargets = canLayOffNow && single && !opening ? melds.filter(optionFor).map((m) => m.id) : []

  async function placeCard(meldId, end) {
    setEndChoice(null)
    const ok = await run(() =>
      layOff({ code: roomCode, token, cardId: single.id, meldId, ...(end ? { end } : {}) }),
    )
    if (ok) setSelectedIds([])
  }
  const jokerEnds = groups.map((g) => layout.jokerEnds[g[0].id] ?? 'high')
  const canGroup = !me.hasOpened && selectedCards.length >= 3
  const trayOpen = opening || (groups.length > 0 && !groupsCollapsed)
  function formGroup() {
    layout.addGroup(selectedCards)
    setSelectedIds([])
  }
  const openingCheck = groups.length > 0 ? validateOpening(groups, round, jokerEnds) : null
  const openingReady = openingCheck && 'melds' in openingCheck && myHand.length - stagedIds.length >= 1

  function toggle(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function hint() {
    if (step === 'wait') return `Vez de ${currentPlayer?.name ?? '…'}`
    if (step === 'draw') {
      return me.hasOpened
        ? 'A tua vez — tira uma carta do baralho.'
        : 'A tua vez — tira uma carta do baralho ou do descarte.'
    }
    if (opening) return null
    if (layOffTargets.length > 0) {
      const swaps = melds.some((m) => layOffTargets.includes(m.id) && optionFor(m)?.action === 'swap')
      return swaps
        ? 'Esta carta pode trocar um Joker! Toca na combinação realçada.'
        : 'Toca numa combinação realçada para encaixar, ou descarta.'
    }
    if (single && blockedIds.includes(single.id)) return 'Essa carta encaixa na mesa — não a podes descartar.'
    if (single && myHand.length === 1) return 'Descarta a última carta para fechar a ronda!'
    if (single) return 'Descartar esta carta passa a vez.'
    if (!me.hasOpened && openingReady) return 'Os teus grupos já dão para abrir — toca em “Abrir jogo”.'
    if (!me.hasOpened) return 'Seleciona uma carta para descartar, ou abre jogo.'
    return canLayOffNow ? 'Encaixa cartas na mesa ou descarta uma.' : 'Seleciona uma carta para descartar.'
  }

  // Enquanto ninguém abriu, o baralho e o descarte ficam grandes no meio da mesa.
  const tableEmpty = melds.length === 0
  const piles = (size) => (
    <>
      <button
        type="button"
        disabled={step !== 'draw' || busy}
        onClick={() => run(() => drawFromStock({ code: roomCode, token }))}
        {...pileDrag.handlers('stock')}
        data-pile="stock"
        className={`relative rounded-md ${step === 'draw' ? 'ring-2 ring-gold-light' : ''}`}
        aria-label={`Tirar do baralho (${roomState.stockCount} cartas)`}
      >
        <PlayingCard faceDown className={size} />
        <span className="absolute -bottom-1 -right-1 rounded-full bg-felt-dark px-1.5 font-body text-[11px] font-bold text-paper">
          {roomState.stockCount}
        </span>
      </button>
      <button
        type="button"
        disabled={step !== 'draw' || !roomState.discardTop || me.hasOpened || busy}
        onClick={() => run(() => drawFromDiscard({ code: roomCode, token }))}
        {...pileDrag.handlers('discard', roomState.discardTop)}
        data-pile="discard"
        className={`rounded-md transition-[transform,opacity] duration-150 ${
          pileDrag.draggingKind === 'discard' ? 'opacity-30' : ''
        } ${
          step === 'draw' && roomState.discardTop && !me.hasOpened ? 'ring-2 ring-gold-light' : ''
        } ${me.hasOpened ? 'opacity-50' : ''}`}
        aria-label="Tirar do descarte"
      >
        {roomState.discardTop ? (
          <PlayingCard card={roomState.discardTop} className={size} />
        ) : (
          <div className={`aspect-[5/7] ${size} rounded-md border-2 border-dashed border-paper/30`} />
        )}
      </button>
    </>
  )

  const others = roomState.players.filter((p) => p.id !== myPlayerId)
  const canClaim = !isMyTurn && roomState.claimOpen && roomState.discardTop && !me.hasOpened
  const isMyDiscard = roomState.discardTopOwnerId === myPlayerId
  const iClaimed = roomState.claims.includes(myPlayerId)

  return (
    // Com o painel de grupos aberto não cabe tudo num ecrã: a página passa a fazer scroll.
    <div className={`mx-auto flex max-w-md flex-col ${trayOpen ? TALL_SCREEN : SCREEN_HEIGHT}`}>
      {/* Topo: sair, ronda, pontos */}
      <header className="flex items-center justify-between gap-2 px-4 pt-3">
        <PillButton onClick={() => setConfirmExit(true)}>Sair</PillButton>
        <div className="text-center">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">
            Ronda {roomState.roundIndex + 1}/7
          </p>
          <p className="font-display text-sm font-semibold text-paper">{requirementText}</p>
        </div>
        <PillButton onClick={() => setShowScores(true)}>Pontos</PillButton>
      </header>

      {/* Adversários */}
      <div className="relative">
        <div className="mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          <button
            type="button"
            onClick={sound.toggle}
            aria-pressed={sound.enabled}
            aria-label={sound.enabled ? 'Desligar som' : 'Ligar som'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper/10 text-paper"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 9.5h3l4.5-4v13l-4.5-4H4z" />
              {sound.enabled ? (
                <>
                  <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
                  <path d="M18.5 6.5a8 8 0 0 1 0 11" />
                </>
              ) : (
                <path d="M16 9.5l5 5M21 9.5l-5 5" />
              )}
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            aria-expanded={pickerOpen}
            aria-label="Reagir"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${
              pickerOpen ? 'bg-paper text-felt-dark' : 'bg-paper/10 text-paper'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M20.5 11.5A8.5 8.5 0 1 1 12.5 3.5" />
              <path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8" />
              <path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.6" />
              <path d="M19 2.5v5M16.5 5h5" />
            </svg>
          </button>
          {others.map((p) => {
            const theirTurn = p.id === currentPlayerId
            return (
              <button
                type="button"
                key={p.id}
                data-player-chip={p.id}
                onClick={() => me.userId && p.userId && p.userId !== me.userId && setPersonSheet(p)}
                aria-label={`${p.name}, ${p.handCount} cartas`}
                className={`flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 ${
                  theirTurn ? 'bg-gold-light text-felt-dark' : 'bg-paper/10 text-paper'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full font-display text-xs font-bold ${
                    theirTurn ? 'bg-felt-dark text-gold-light' : 'bg-paper/20'
                  }`}
                >
                  {p.handCount}
                </span>
                <span className="max-w-[7rem] truncate font-body text-sm font-semibold">{p.name}</span>
                {p.hasOpened && (
                  <span className="font-body text-[10px] font-bold uppercase opacity-70">abriu</span>
                )}
                {reactions[p.id] && (
                  <span key={reactions[p.id].key} className="reaction-pop leading-none" role="img">
                    <Emoji emoji={reactions[p.id].emoji} size={22} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
        {pickerOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setPickerOpen(false)} />
            <div
              role="group"
              aria-label="Reações"
              className="reaction-picker absolute left-3 top-full z-30 mt-3 flex gap-0.5 rounded-full bg-paper/95 p-1.5 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.55),0_0_0_1px_rgb(255_255_255/0.6)_inset] backdrop-blur-xl"
            >
              {REACTIONS.map((emoji, i) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Reagir ${emoji}`}
                  onClick={() => {
                    setPickerOpen(false)
                    showBurst(emoji, null)
                    react({ code: roomCode, token, emoji }).catch(() => {})
                  }}
                  style={{ animationDelay: `${40 + i * 30}ms` }}
                  className="reaction-option flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-200 ease-out hover:-translate-y-1 hover:scale-110 active:scale-90"
                >
                  <Emoji emoji={emoji} size={38} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Mesa */}
      <main
        className={`mt-2 flex min-h-0 flex-1 flex-col ${trayOpen ? 'min-h-[58svh]' : 'overflow-y-auto'} border-y border-paper/10 bg-felt-dark/30`}
      >
        {tableEmpty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="flex items-center gap-5">{piles('w-24')}</div>
            <p className="font-body text-sm text-paper/60">
              Ainda ninguém abriu · para abrir: {requirementText}
            </p>
          </div>
        ) : (
          <Table
            melds={melds}
            players={roomState.players}
            myPlayerId={myPlayerId}
            highlightIds={layOffTargets}
            requirementText={requirementText}
            onPickMeld={(meldId) => {
              const option = optionFor(melds.find((m) => m.id === meldId))
              if (option?.ends.length > 1) setEndChoice({ meldId, swap: option.action === 'swap' })
              else placeCard(meldId)
            }}
          />
        )}
      </main>

      {/* A minha área: na minha vez, um aro dourado à volta. */}
      <div className={`my-area mx-2 mt-2 rounded-3xl pb-1 ${isMyTurn ? 'my-turn' : ''}`}>
      {/* Baralho, descarte e indicação */}
      <div className="flex items-center gap-3 px-4 pt-3">
        {!tableEmpty && piles('w-20')}
        <p
          className={`flex-1 font-body text-sm leading-snug ${
            step === 'wait'
              ? 'text-paper/70'
              : 'rounded-xl bg-gold-light/15 px-3 py-2 font-semibold text-gold-light ring-1 ring-gold-light/60'
          }`}
          aria-live="polite"
        >
          {step !== 'wait' && (
            <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-gold-light align-middle motion-reduce:animate-none" />
          )}
          {hint()}
        </p>
      </div>

      {canClaim && (
        <div className="px-4 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => toggleDiscardClaim({ code: roomCode, token }))}
            className={`w-full rounded-full px-4 py-2.5 font-display font-semibold ${
              iClaimed ? 'border-2 border-gold-light text-gold-light' : 'bg-gold text-ink shadow-card'
            }`}
          >
            {iClaimed
              ? 'Pedido feito — cancelar'
              : isMyDiscard
                ? 'Recuperar a minha carta'
                : 'Quero esta carta'}
          </button>
          <p className="mt-1 text-center font-body text-xs text-paper/60">
            {iClaimed
              ? isMyDiscard
                ? `Se mais ninguém a pedir, volta para ti quando ${currentPlayer?.name ?? '…'} descartar.`
                : `Se ninguém mais perto o pedir, fica teu quando ${currentPlayer?.name ?? '…'} descartar.`
              : `${currentPlayer?.name ?? '…'} não quis esta carta.`}
          </p>
        </div>
      )}

      {(opening || groups.length > 0) && (
        <div className="mt-3">
          <OpeningTray
            opening={opening}
            groups={groups}
            round={round}
            requirementText={requirementText}
            error={openingCheck && 'error' in openingCheck && groups.length > 0 ? openingCheck.error : ''}
            onRemoveGroup={layout.removeGroup}
            jokerEnds={jokerEnds}
            onJokerEnd={layout.setJokerEnd}
            collapsed={groupsCollapsed}
            onToggleCollapsed={() => setGroupsCollapsed((c) => !c)}
          />
        </div>
      )}

      {/* Mão */}
      <div className="flex items-center justify-between px-4 pt-2">
        <p className="font-body text-xs font-semibold uppercase tracking-wide text-paper/60">
          A tua mão · {myHand.length}
        </p>
        <div className="flex items-center gap-1 font-body text-xs font-semibold text-paper/60">
          <button
            type="button"
            onClick={toggleLargeText}
            aria-pressed={largeText}
            aria-label={largeText ? 'Texto normal' : 'Texto maior'}
            className={`flex h-8 w-8 items-baseline justify-center rounded-full pt-1.5 font-display font-bold leading-none text-paper ${
              largeText ? 'bg-paper/25' : 'bg-paper/10'
            }`}
          >
            <span className="text-[11px]">a</span>
            <span className="text-[17px]">A</span>
          </button>
          <button
            type="button"
            onClick={toggleFourColor}
            aria-pressed={fourColor}
            aria-label={fourColor ? 'Baralho clássico (2 cores)' : 'Baralho de 4 cores'}
            className={`mr-1 flex h-8 w-8 items-center justify-center rounded-full ${
              fourColor ? 'bg-paper/25' : 'bg-paper/10'
            }`}
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true">
              {(fourColor
                ? ['#F3ECDD', '#E05C68', '#4FB06E', '#5B93E0']
                : ['#F3ECDD', '#E05C68', '#F3ECDD', '#E05C68']
              ).map((color, i) => (
                <circle key={i} cx={i % 2 ? 11.5 : 4.5} cy={i < 2 ? 4.5 : 11.5} r="3.2" fill={color} />
              ))}
            </svg>
          </button>
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-label="Ordenar"
            role="img"
          >
            <path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5" />
          </svg>
          {[
            ['suit', 'Naipe'],
            ['rank', 'Valor'],
          ].map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => layout.sortBy(mode)}
              className="min-h-8 rounded-full bg-paper/10 px-2.5 text-paper/85 active:bg-paper/20"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <Hand
        cards={handShown}
        selectedIds={selectedIds}
        onToggle={toggle}
        onMove={me.hasOpened ? undefined : layout.move}
        onDropDiscard={step === 'play' ? dropOnDiscard : undefined}
        newCardId={newCardId}
        blockedIds={blockedIds}
      />

      {/* Ações */}
      {/* Sem botões para mostrar (ex.: à espera, ou já abriste e falta tirar carta), a fila encolhe e a mesa cresce. */}
      <div
        className={`flex items-center justify-center gap-2 px-4 ${
          step === 'play' || canGroup ? 'min-h-[4.5rem] pb-3 pt-3' : 'pb-3'
        }`}
      >
        {step !== 'play' && canGroup && (
          <button type="button" onClick={formGroup} className={SECONDARY}>
            Formar grupo
          </button>
        )}
        {step === 'play' && !opening && (
          <>
            {canGroup && (
              <button type="button" onClick={formGroup} className={SECONDARY}>
                Formar grupo
              </button>
            )}
            {!me.hasOpened && !canGroup && (
              <button
                type="button"
                onClick={() => {
                  setOpening(true)
                  setSelectedIds([])
                }}
                className={SECONDARY}
              >
                Abrir jogo
              </button>
            )}
            <button
              type="button"
              disabled={!single || blockedIds.includes(single.id) || busy}
              onClick={async () => {
                const ok = await run(() => discardCard({ code: roomCode, token, cardId: single.id }))
                if (ok) setSelectedIds([])
              }}
              className={PRIMARY}
            >
              Descartar
            </button>
          </>
        )}
        {step === 'play' && opening && (
          <>
            <button
              type="button"
              onClick={() => setOpening(false)}
              className="px-2 py-2 font-body text-sm font-semibold text-paper/80 underline underline-offset-4"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={selectedCards.length < 3}
              onClick={formGroup}
              className={SECONDARY}
            >
              Formar grupo
            </button>
            <button
              type="button"
              disabled={!openingReady || busy}
              onClick={async () => {
                const ok = await run(() =>
                  openMelds({
                    code: roomCode,
                    token,
                    groups: groups.map((g) => g.map((c) => c.id)),
                    jokerEnds,
                  }),
                )
                if (ok) {
                  setOpening(false)
                  layout.clearGroups()
                }
              }}
              className={PRIMARY}
            >
              Abrir
            </button>
          </>
        )}
      </div>

      </div>

      {cardFlights}
      {pileDrag.layer}
      <HeldCard held={heldCard} />

      {personSheet && <PersonSheet person={personSheet} onClose={() => setPersonSheet(null)} />}
      {bursts.map((b) => (
        <div
          key={b.id}
          aria-hidden="true"
          className="reaction-burst pointer-events-none fixed bottom-[38%] z-50 flex flex-col items-center"
          style={{ left: `${b.x}%` }}
        >
          <span className="reaction-burst-spring drop-shadow-[0_10px_18px_rgb(0_0_0/0.45)]">
            <Emoji emoji={b.emoji} size={104} />
          </span>
          {b.name && (
            <span className="mt-1 rounded-full bg-ink/70 px-2.5 py-0.5 font-body text-xs font-semibold text-paper backdrop-blur">
              {b.name}
            </span>
          )}
        </div>
      ))}

      {turnFlash && <TurnBanner round={roomState.roundIndex + 1} />}

      {toast && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-28 z-40 mx-auto max-w-sm rounded-card bg-ink/90 px-4 py-3 text-center font-body text-sm text-paper shadow-card"
        >
          {toast}
        </div>
      )}

      {showScores && (
        <div
          className="fixed inset-0 z-50 overscroll-contain flex items-end bg-ink/60"
          onClick={() => setShowScores(false)}
        >
          <div
            className="mx-auto w-full max-w-md rounded-t-card bg-paper p-5 pb-8 shadow-stack"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-bold text-ink">Pontos</h2>
            <ul className="mt-3 divide-y divide-ink/10">
              {[...roomState.players]
                .sort((a, b) => a.total - b.total)
                .map((p) => (
                  <li key={p.id} className="flex justify-between py-2 font-body text-ink">
                    <span className={p.id === myPlayerId ? 'font-semibold' : ''}>{p.name}</span>
                    <span className="font-semibold tabular-nums">{p.total}</span>
                  </li>
                ))}
            </ul>
            <button type="button" onClick={() => setShowScores(false)} className={`${PRIMARY} mt-4 w-full`}>
              Fechar
            </button>
          </div>
        </div>
      )}

      {endChoice && (
        <div
          className="fixed inset-0 z-50 overscroll-contain flex items-end justify-center bg-ink/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Escolher ponta"
          onClick={() => setEndChoice(null)}
        >
          <div
            className="w-full max-w-sm rounded-card bg-paper p-5 shadow-stack"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-semibold text-ink">
              {endChoice.swap ? 'Para onde vai o Joker?' : 'Em que ponta?'}
            </h3>
            {endChoice.swap && (
              <p className="mt-1 font-body text-sm text-ink-soft">
                A tua carta fica no lugar do Joker, e o Joker passa para uma ponta da sequência.
              </p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                ['low', 'Ponta baixa'],
                ['high', 'Ponta alta'],
              ].map(([end, label]) => (
                <button
                  key={end}
                  type="button"
                  onClick={() => placeCard(endChoice.meldId, end)}
                  className="rounded-full bg-garnet px-4 py-3 font-display font-semibold text-paper"
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEndChoice(null)}
              className="mt-3 w-full py-2 font-body text-sm font-semibold text-ink-soft"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {confirmExit && (
        <ConfirmDialog
          title="Sair do jogo?"
          message="Podes voltar a entrar com o teu link pessoal."
          confirmLabel="Sair"
          onConfirm={onExit}
          onCancel={() => setConfirmExit(false)}
        />
      )}
    </div>
  )
}
