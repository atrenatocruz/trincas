import { useState } from 'react'
import { PlayingCard } from '../../components/PlayingCard.jsx'
import { PillButton } from '../../components/PillButton.jsx'
import { Hand } from './game/Hand.jsx'
import { sortHand } from './game/cards.js'

const TUTORIAL_KEY = 'trincas:v1:onlineTutorialDone'

export function tutorialDone() {
  try {
    return localStorage.getItem(TUTORIAL_KEY) === '1'
  } catch {
    return true // sem localStorage não dá para lembrar: não obrigamos sempre
  }
}

function markTutorialDone() {
  try {
    localStorage.setItem(TUTORIAL_KEY, '1')
  } catch {
    // sem localStorage
  }
}

const PRIMARY =
  'rounded-full bg-garnet px-5 py-3 font-display font-semibold text-paper shadow-card disabled:opacity-40'
const SECONDARY =
  'rounded-full border-2 border-paper/40 px-5 py-2.5 font-display font-semibold text-paper disabled:opacity-40'

const c = (rank, suit) => ({ id: `t-${rank}${suit}`, rank, suit })
// Mão de treino da ronda 1 (2 Trios): três 7, dois Reis (o 3.º vem do baralho) e duas soltas.
const START_HAND = [
  c('7', 'hearts'),
  c('K', 'spades'),
  c('3', 'diamonds'),
  c('7', 'clubs'),
  c('K', 'hearts'),
  c('9', 'spades'),
  c('7', 'spades'),
]
const DRAWN = c('K', 'diamonds')

const STEPS = [
  { key: 'sort', text: 'Esta é a tua mão. Toca em Naipe ou Valor para a arrumar.' },
  { key: 'move', text: 'Também podes arrastar uma carta para os lados, para a pores onde quiseres.' },
  {
    key: 'draw',
    text: 'Quando é a tua vez, a tua área acende a dourado. Começa por tirar uma carta: toca no baralho.',
  },
  {
    key: 'group1',
    text: 'Nesta ronda, para abrir precisas de 2 Trios (3 cartas com o mesmo valor). Toca nos três 7 e depois em Formar grupo.',
  },
  { key: 'group2', text: 'Boa! Agora forma o outro trio com os três Reis.' },
  { key: 'open', text: 'Já tens os 2 Trios. Toca em Abrir para os pôr na mesa.' },
  {
    key: 'discard',
    text: 'Para acabar a vez, descarta uma carta: arrasta-a para o descarte, ou toca nela e em Descartar.',
  },
  {
    key: 'done',
    text: 'Feito! Quando não é a tua vez e alguém descarta uma carta que te dá jeito, toca em "Quero esta carta" (só antes de abrires). Ganha a ronda quem ficar sem cartas primeiro.',
  },
]

/** Tutorial guiado, com uma mão de treino: cada passo só avança quando o jogador faz a ação. */
export function OnlineTutorial({ onDone, onExit }) {
  const [stepIndex, setStepIndex] = useState(0)
  const [hand, setHand] = useState(START_HAND)
  const [selectedIds, setSelectedIds] = useState([])
  const [groups, setGroups] = useState([])
  const [melds, setMelds] = useState([])
  const [discardTop, setDiscardTop] = useState(c('4', 'clubs'))
  const [newCardId, setNewCardId] = useState(null)
  const [tip, setTip] = useState('')
  const step = STEPS[stepIndex].key
  const next = () => {
    setTip('')
    setStepIndex((i) => i + 1)
  }

  const grouped = new Set(groups.flat().map((card) => card.id))
  const loose = hand.filter((card) => !grouped.has(card.id))
  const selected = loose.filter((card) => selectedIds.includes(card.id))
  const myTurn = ['draw', 'group1', 'group2', 'open', 'discard'].includes(step)

  function toggle(id) {
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  }
  function sortBy(mode) {
    setHand((h) => sortHand(h, mode))
    if (step === 'sort') next()
  }
  function move(cardId, toIndex) {
    const ids = loose.map((card) => card.id).filter((id) => id !== cardId)
    ids.splice(toIndex, 0, cardId)
    const byId = new Map(hand.map((card) => [card.id, card]))
    setHand([...ids.map((id) => byId.get(id)), ...hand.filter((card) => grouped.has(card.id))])
    if (step === 'move') next()
  }
  function draw() {
    setHand((h) => [...h, DRAWN])
    setNewCardId(DRAWN.id)
    next()
  }
  function formGroup() {
    if (selected.length !== 3 || new Set(selected.map((card) => card.rank)).size !== 1) {
      setTip('Um trio são 3 cartas com o mesmo valor. Toca numa carta outra vez para a largar.')
      return
    }
    setGroups((g) => [...g, selected])
    setSelectedIds([])
    next()
  }
  function open() {
    setMelds(groups)
    setHand((h) => h.filter((card) => !grouped.has(card.id)))
    setGroups([])
    next()
  }
  function discard(id) {
    setDiscardTop(hand.find((card) => card.id === id))
    setHand((h) => h.filter((card) => card.id !== id))
    setSelectedIds([])
    next()
    return Promise.resolve(true)
  }
  function finish() {
    markTutorialDone()
    onDone()
  }

  const glow = 'tutorial-glow'

  return (
    <div className="mx-auto flex h-[calc(100svh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-w-md flex-col">
      <header className="flex items-center justify-between gap-2 px-4 pt-3">
        <PillButton onClick={onExit}>Sair</PillButton>
        <div className="text-center">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">
            Como se joga
          </p>
          <p className="font-display text-sm font-semibold text-paper">
            Passo {stepIndex + 1} de {STEPS.length}
          </p>
        </div>
        <span className="w-16" />
      </header>

      {/* Mesa */}
      <main className="mt-3 flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto border-y border-paper/10 bg-felt-dark/30 px-4">
        {melds.length === 0 ? (
          <p className="font-body text-sm text-paper/60">Ainda ninguém abriu · para abrir: 2 Trios</p>
        ) : (
          melds.map((meld) => (
            <div key={meld[0].id} className="flex gap-1">
              {meld.map((card) => (
                <PlayingCard key={card.id} card={card} className="w-12" />
              ))}
            </div>
          ))
        )}
      </main>

      <div className={`my-area mx-2 mt-2 rounded-3xl pb-1 ${myTurn ? 'my-turn' : ''}`}>
        {/* Baralho, descarte e indicação */}
        <div className="flex items-center gap-3 px-4 pt-3">
          <button
            type="button"
            disabled={step !== 'draw'}
            onClick={draw}
            className={`rounded-md ${step === 'draw' ? glow : ''}`}
            aria-label="Tirar do baralho"
          >
            <PlayingCard faceDown className="w-20" />
          </button>
          <div data-pile="discard" className={`rounded-md ${step === 'discard' ? glow : ''}`}>
            <PlayingCard card={discardTop} className="w-20" />
          </div>
          <p
            className="flex-1 rounded-xl bg-gold-light/15 px-3 py-2 font-body text-[15px] font-semibold leading-snug text-gold-light ring-1 ring-gold-light/60"
            aria-live="polite"
          >
            {tip || STEPS[stepIndex].text}
          </p>
        </div>

        {groups.length > 0 && (
          <div className="flex flex-wrap justify-center gap-3 px-4 pt-3">
            {groups.map((g) => (
              <div key={g[0].id} className="flex gap-0.5 rounded-lg bg-paper/10 p-1">
                {g.map((card) => (
                  <PlayingCard key={card.id} card={card} className="w-9" />
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Mão */}
        <div className="flex items-center justify-between px-4 pt-2">
          <p className="font-body text-xs font-semibold uppercase tracking-wide text-paper/60">
            A tua mão · {loose.length}
          </p>
          <div className={`flex items-center gap-1 rounded-full ${step === 'sort' ? glow : ''}`}>
            {[
              ['suit', 'Naipe'],
              ['rank', 'Valor'],
            ].map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => sortBy(mode)}
                className="min-h-8 rounded-full bg-paper/10 px-2.5 font-body text-xs font-semibold text-paper/85 active:bg-paper/20"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <Hand
          cards={loose}
          selectedIds={selectedIds}
          onToggle={toggle}
          onMove={move}
          onDropDiscard={step === 'discard' ? discard : undefined}
          newCardId={newCardId}
        />

        {/* Ações */}
        <div className="flex min-h-[4.5rem] items-center justify-center gap-2 px-4 pb-3 pt-3">
          {(step === 'group1' || step === 'group2') && (
            <button type="button" disabled={selected.length === 0} onClick={formGroup} className={SECONDARY}>
              Formar grupo
            </button>
          )}
          {step === 'open' && (
            <button type="button" onClick={open} className={`${PRIMARY} ${glow}`}>
              Abrir
            </button>
          )}
          {step === 'discard' && (
            <button
              type="button"
              disabled={selected.length !== 1}
              onClick={() => discard(selected[0].id)}
              className={PRIMARY}
            >
              Descartar
            </button>
          )}
          {step === 'done' && (
            <button type="button" onClick={finish} className={PRIMARY}>
              Começar a jogar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
