import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { isDiscardBlocked, layOffOptions, validateOpening } from '../../../convex/lib/melds'
import { PillButton } from '../../components/PillButton.jsx'
import { PlayingCard } from '../../components/PlayingCard.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { ROUNDS } from '../../data/rounds.js'
import { Hand } from './game/Hand.jsx'
import { Table } from './game/Table.jsx'
import { OpeningTray } from './game/OpeningTray.jsx'
import { RoundEnd } from './game/RoundEnd.jsx'
import { cardName, sortHand } from './game/cards.js'

const SCREEN_HEIGHT = 'h-[calc(100svh-env(safe-area-inset-top)-env(safe-area-inset-bottom))]'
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

export function OnlineGameScreen({ roomCode, token, myPlayerId, isHost, onExit }) {
  const roomState = useQuery(api.rooms.getRoomState, { code: roomCode })
  const myHand = useQuery(api.game.getMyHand, { code: roomCode, token })
  const drawFromStock = useMutation(api.game.drawFromStock)
  const drawFromDiscard = useMutation(api.game.drawFromDiscard)
  const discardCard = useMutation(api.game.discardCard)
  const openMelds = useMutation(api.game.openMelds)
  const layOff = useMutation(api.game.layOff)
  const toggleDiscardClaim = useMutation(api.game.toggleDiscardClaim)
  const startNextRound = useMutation(api.game.startNextRound)

  const [sortMode, setSortMode] = useState('suit')
  const [selectedIds, setSelectedIds] = useState([])
  const [opening, setOpening] = useState(false)
  const [groups, setGroups] = useState([])
  const [jokerEndByGroup, setJokerEndByGroup] = useState({}) // id da 1.ª carta do grupo → 'low' | 'high'
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const [showScores, setShowScores] = useState(false)
  const [endChoice, setEndChoice] = useState(null) // { meldId, swap } quando há duas pontas possíveis
  const newCardId = useNewCardId(myHand)

  const turnKey = `${roomState?.roundIndex}-${roomState?.currentTurnIndex}-${roomState?.status}`
  useEffect(() => {
    // Nova jogada ou ronda: limpa seleções e o modo de abrir.
    setSelectedIds([])
    setOpening(false)
    setGroups([])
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

  const stagedIds = groups.flat().map((c) => c.id)
  const handShown = sortHand(
    myHand.filter((c) => !stagedIds.includes(c.id)),
    sortMode,
  )
  const selectedCards = selectedIds.map((id) => myHand.find((c) => c.id === id)).filter(Boolean)
  const single = selectedCards.length === 1 ? selectedCards[0] : null

  const blockedIds =
    step === 'play' ? myHand.filter((c) => isDiscardBlocked(c, myHand, melds)).map((c) => c.id) : []
  const canLayOffNow = step === 'play' && me.hasOpened && !roomState.openedThisTurn && myHand.length > 1
  const optionFor = (meld) => layOffOptions(meld, single, meld.ownerId === myPlayerId)
  const layOffTargets = canLayOffNow && single && !opening ? melds.filter(optionFor).map((m) => m.id) : []

  async function placeCard(meldId, end) {
    setEndChoice(null)
    const ok = await run(() =>
      layOff({ code: roomCode, token, cardId: single.id, meldId, ...(end ? { end } : {}) }),
    )
    if (ok) setSelectedIds([])
  }
  const jokerEnds = groups.map((g) => jokerEndByGroup[g[0].id] ?? 'high')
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
        className={`rounded-md ${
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
  const canClaim =
    !isMyTurn &&
    roomState.claimOpen &&
    roomState.discardTop &&
    roomState.discardTopOwnerId !== myPlayerId &&
    !me.hasOpened
  const iClaimed = roomState.claims.includes(myPlayerId)

  return (
    <div className={`mx-auto flex max-w-md flex-col ${SCREEN_HEIGHT}`}>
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
      <div className="mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {others.map((p) => {
          const theirTurn = p.id === currentPlayerId
          return (
            <div
              key={p.id}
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
            </div>
          )
        })}
      </div>

      {/* Mesa */}
      <main className="mt-2 min-h-0 flex-1 overflow-y-auto border-y border-paper/10 bg-felt-dark/30">
        {tableEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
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

      {/* Baralho, descarte e indicação */}
      <div className="flex items-center gap-3 px-4 pt-3">
        {!tableEmpty && piles('w-12')}
        <p
          className={`flex-1 font-body text-sm leading-snug ${
            step === 'wait' ? 'text-paper/70' : 'font-semibold text-gold-light'
          }`}
          aria-live="polite"
        >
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
            {iClaimed ? 'Pedido feito — cancelar' : 'Quero esta carta'}
          </button>
          <p className="mt-1 text-center font-body text-xs text-paper/60">
            {iClaimed
              ? `Se ninguém mais perto o pedir, fica teu quando ${currentPlayer?.name ?? '…'} descartar.`
              : `${currentPlayer?.name ?? '…'} não quis esta carta.`}
          </p>
        </div>
      )}

      {opening && (
        <div className="mt-3">
          <OpeningTray
            groups={groups}
            round={round}
            requirementText={requirementText}
            error={openingCheck && 'error' in openingCheck && groups.length > 0 ? openingCheck.error : ''}
            onRemoveGroup={(gi) => setGroups((prev) => prev.filter((_, i) => i !== gi))}
            jokerEnds={jokerEnds}
            onJokerEnd={(gi, end) => setJokerEndByGroup((prev) => ({ ...prev, [groups[gi][0].id]: end }))}
          />
        </div>
      )}

      {/* Mão */}
      <div className="flex items-center justify-between px-4 pt-2">
        <p className="font-body text-xs font-semibold uppercase tracking-wide text-paper/60">
          A tua mão · {myHand.length}
        </p>
        <button
          type="button"
          onClick={() => setSortMode(sortMode === 'suit' ? 'rank' : 'suit')}
          className="rounded-full px-2 py-1 font-body text-xs font-semibold text-paper/80 underline underline-offset-4"
        >
          Ordenar por {sortMode === 'suit' ? 'valor' : 'naipe'}
        </button>
      </div>
      <Hand
        cards={handShown}
        selectedIds={selectedIds}
        onToggle={toggle}
        newCardId={newCardId}
        blockedIds={blockedIds}
      />

      {/* Ações */}
      <div className="flex min-h-[4.5rem] items-center justify-center gap-2 px-4 pb-3 pt-3">
        {step === 'play' && !opening && (
          <>
            {!me.hasOpened && (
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
              onClick={() => {
                setOpening(false)
                setGroups([])
              }}
              className="px-2 py-2 font-body text-sm font-semibold text-paper/80 underline underline-offset-4"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={selectedCards.length < 3}
              onClick={() => {
                setGroups((prev) => [...prev, selectedCards])
                setSelectedIds([])
              }}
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
                  setGroups([])
                }
              }}
              className={PRIMARY}
            >
              Abrir
            </button>
          </>
        )}
      </div>

      {toast && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-28 z-40 mx-auto max-w-sm rounded-card bg-ink/90 px-4 py-3 text-center font-body text-sm text-paper shadow-card"
        >
          {toast}
        </div>
      )}

      {showScores && (
        <div className="fixed inset-0 z-50 overscroll-contain flex items-end bg-ink/60" onClick={() => setShowScores(false)}>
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
