import type { Card } from './deck'

export type MeldKind = 'trio' | 'seq'
export type RoundRequirement = { trios: number; sequencias: number }

/** Combinação exigida para abrir em cada ronda (igual a src/data/rounds.js). */
export const ROUND_REQUIREMENTS: RoundRequirement[] = [
  { trios: 2, sequencias: 0 },
  { trios: 1, sequencias: 1 },
  { trios: 0, sequencias: 2 },
  { trios: 3, sequencias: 0 },
  { trios: 2, sequencias: 1 },
  { trios: 1, sequencias: 2 },
  { trios: 0, sequencias: 3 },
]

export const MAX_JOKERS_ON_OPENING = 1
export const MIN_SEQUENCE_LENGTH = 4

const RANK_VALUE: Record<string, number> = {
  A: 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
}

export const isJoker = (card: Card) => card.rank === 'JOKER'

/** Pontos de uma carta que fica na mão no fim da ronda. */
export function cardPoints(card: Card): number {
  if (isJoker(card)) return 50
  if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 20
  return RANK_VALUE[card.rank]
}

/** Trio: exatamente 3 cartas do mesmo valor, naipes diferentes; um Joker pode substituir uma. */
export function isValidTrio(cards: Card[]): boolean {
  if (cards.length !== 3) return false
  const naturals = cards.filter((c) => !isJoker(c))
  if (naturals.length < 2) return false
  if (naturals.some((c) => c.rank !== naturals[0].rank)) return false
  return new Set(naturals.map((c) => c.suit)).size === naturals.length
}

const RANK_COUNT = 13 // A, 2, …, K: a sequência dá a volta (… Q K A 2 3 …)
export const MAX_SEQUENCE_LENGTH = RANK_COUNT

/** Posição do valor no ciclo A(0) 2(1) … K(12). */
const rankIndex = (card: Card) => RANK_VALUE[card.rank] - 1
const wrap = (value: number) => ((value % RANK_COUNT) + RANK_COUNT) % RANK_COUNT

/**
 * Sequência: 4+ cartas seguidas do mesmo naipe, que podem dar a volta pelo Ás
 * (Q-K-A-2, K-A-2-3…); no máximo 13 cartas. Jokers preenchem buracos; os que sobram
 * vão para a ponta `jokerEnd`. Devolve as cartas ordenadas, ou null se não for válida.
 */
export function arrangeSequence(cards: Card[], jokerEnd: 'low' | 'high' = 'high'): Card[] | null {
  if (cards.length < MIN_SEQUENCE_LENGTH || cards.length > MAX_SEQUENCE_LENGTH) return null
  const jokers = cards.filter(isJoker)
  const naturals = cards.filter((c) => !isJoker(c))
  if (naturals.length === 0) return null
  if (naturals.some((c) => c.suit !== naturals[0].suit)) return null
  const indexes = naturals.map(rankIndex)
  if (new Set(indexes).size !== indexes.length) return null

  // Escolhe o arco mais curto que contém todas as cartas (sem dar a volta, em caso de empate).
  let best: { first: number; span: number } | null = null
  for (const first of [...indexes].sort((x, y) => x - y)) {
    const span = Math.max(...indexes.map((i) => wrap(i - first))) + 1
    if (!best || span < best.span) best = { first, span }
  }
  const gaps = best!.span - naturals.length
  if (gaps > jokers.length) return null
  const extra = jokers.length - gaps
  const low = jokerEnd === 'low' ? extra : 0

  const spareJokers = [...jokers]
  const byIndex = new Map(naturals.map((card) => [rankIndex(card), card]))
  const ordered: Card[] = []
  for (let step = 0; step < cards.length; step++) {
    ordered.push(byIndex.get(wrap(best!.first - low + step)) ?? spareJokers.pop()!)
  }
  return ordered
}

export type LayOffEnd = 'low' | 'high'
type Meld = { kind: MeldKind; cards: Card[] }
export type LayOffOption = { action: 'extend' | 'swap' | 'trio'; ends: LayOffEnd[] }

/** A carta vale a posição `value` do ciclo (A = 0, …, K = 12)? */
function matchesValue(card: Card, value: number) {
  return !isJoker(card) && rankIndex(card) === wrap(value)
}

/** Posição da primeira carta de uma sequência já arrumada (os Jokers ficam fixos na sua posição). */
export function sequenceStart(cards: Card[]): number | null {
  if (cards.length > MAX_SEQUENCE_LENGTH) return null
  let start: number | null = null
  for (const [i, c] of cards.entries()) {
    if (isJoker(c)) continue
    const value = wrap(rankIndex(c) - i)
    if (start === null) start = value
    else if (value !== start) return null
  }
  return start
}

/**
 * Como encaixar uma carta numa combinação da mesa (depois de abrir):
 * - carta normal numa ponta de qualquer sequência ("extend");
 * - carta normal igual à que um Joker substitui: troca, e o Joker passa para uma ponta ("swap");
 * - carta normal do mesmo valor e de um naipe já presente, em qualquer trio ("trio");
 * - Joker só nas combinações do próprio jogador: ponta de uma sequência, ou num trio ("trio").
 * `ends`: pontas possíveis (o jogador escolhe se houver duas). null = não encaixa.
 */
export function layOffOptions(meld: Meld, card: Card, isMine: boolean): LayOffOption | null {
  if (meld.kind === 'trio') {
    // Joker só no próprio trio. Carta normal: mesmo valor E um naipe que já esteja no trio
    // (a repetida do outro baralho), em qualquer trio.
    if (isJoker(card)) return isMine ? { action: 'trio', ends: [] } : null
    const naturals = meld.cards.filter((c) => !isJoker(c))
    const fits = naturals.some((c) => c.rank === card.rank && c.suit === card.suit)
    return fits ? { action: 'trio', ends: [] } : null
  }

  const start = sequenceStart(meld.cards)
  if (start === null) return null
  const end = start + meld.cards.length - 1
  // Com 12 cartas, as duas pontas são o mesmo valor: fica só a alta.
  const room = MAX_SEQUENCE_LENGTH - meld.cards.length
  const freeEnds: LayOffEnd[] = room >= 2 ? ['low', 'high'] : room === 1 ? ['high'] : []

  if (isJoker(card)) return isMine && freeEnds.length ? { action: 'extend', ends: freeEnds } : null

  const suit = meld.cards.find((c) => !isJoker(c))!.suit
  if (card.suit !== suit) return null
  if (meld.cards.some((c, i) => isJoker(c) && matchesValue(card, start + i))) {
    return freeEnds.length ? { action: 'swap', ends: freeEnds } : null
  }
  if (freeEnds.includes('low') && matchesValue(card, start - 1)) return { action: 'extend', ends: ['low'] }
  if (freeEnds.includes('high') && matchesValue(card, end + 1)) return { action: 'extend', ends: ['high'] }
  return null
}

/** Aplica o encaixe; devolve as novas cartas da combinação ou um erro. */
export function applyLayOff(
  meld: Meld,
  card: Card,
  isMine: boolean,
  end?: LayOffEnd,
): { cards: Card[] } | { error: string } {
  const option = layOffOptions(meld, card, isMine)
  if (!option) {
    return {
      error:
        isJoker(card) && !isMine
          ? 'O Joker só pode ir para as tuas combinações.'
          : 'Essa carta não encaixa aí.',
    }
  }
  if (option.action === 'trio') return { cards: [...meld.cards, card] }
  if (!end && option.ends.length > 1) return { error: 'Escolhe a ponta (baixa ou alta).' }
  const chosen = end ?? option.ends[0]
  if (!option.ends.includes(chosen)) return { error: 'Não há espaço nessa ponta.' }

  if (option.action === 'extend') {
    return { cards: chosen === 'low' ? [card, ...meld.cards] : [...meld.cards, card] }
  }
  const start = sequenceStart(meld.cards)!
  const index = meld.cards.findIndex((c, i) => isJoker(c) && matchesValue(card, start + i))
  const joker = meld.cards[index]
  const swapped = meld.cards.map((c, i) => (i === index ? card : c))
  return { cards: chosen === 'low' ? [joker, ...swapped] : [...swapped, joker] }
}

/** Uma carta normal encaixa nesta combinação (de qualquer jogador)? */
export function canLayOff(meld: Meld, card: Card): boolean {
  return !isJoker(card) && layOffOptions(meld, card, false) !== null
}

/** Pontas onde o Joker que sobra pode ficar ao abrir (2 = o jogador escolhe). */
export function spareJokerEnds(cards: Card[]): ('low' | 'high')[] {
  return (['low', 'high'] as const).filter((end) => {
    const ordered = arrangeSequence(cards, end)
    return ordered !== null && isJoker(end === 'low' ? ordered[0] : ordered[ordered.length - 1])
  })
}

/**
 * Valida a abertura: exatamente as combinações da ronda, no máximo 1 Joker no total.
 * Devolve as combinações (sequências já ordenadas) ou uma mensagem de erro.
 */
export function validateOpening(
  groups: Card[][],
  requirement: RoundRequirement,
  jokerEnds: ('low' | 'high' | null)[] = [],
): { melds: { kind: MeldKind; cards: Card[] }[] } | { error: string } {
  const jokerCount = groups.flat().filter(isJoker).length
  if (jokerCount > MAX_JOKERS_ON_OPENING) return { error: 'Só podes abrir com 1 Joker, no máximo.' }

  const melds: { kind: MeldKind; cards: Card[] }[] = []
  for (const [i, group] of groups.entries()) {
    if (group.length === 3) {
      if (!isValidTrio(group)) return { error: 'Trio inválido: 3 cartas do mesmo valor, naipes diferentes.' }
      melds.push({ kind: 'trio', cards: group })
    } else {
      const ordered = arrangeSequence(group, jokerEnds[i] ?? 'high')
      if (!ordered) {
        return { error: 'Sequência inválida: 4 ou mais cartas seguidas do mesmo naipe.' }
      }
      melds.push({ kind: 'seq', cards: ordered })
    }
  }

  const trios = melds.filter((m) => m.kind === 'trio').length
  const sequencias = melds.length - trios
  if (trios !== requirement.trios || sequencias !== requirement.sequencias) {
    return { error: `Para abrir nesta ronda precisas de ${describeRequirement(requirement)}.` }
  }
  return { melds }
}

export function describeRequirement({ trios, sequencias }: RoundRequirement): string {
  const parts = []
  if (trios) parts.push(`${trios} ${trios === 1 ? 'trio' : 'trios'}`)
  if (sequencias) parts.push(`${sequencias} ${sequencias === 1 ? 'sequência' : 'sequências'}`)
  return parts.join(' + ')
}

/**
 * Depois de alguém abrir, não se pode descartar uma carta que encaixe na mesa.
 * Exceções, para nunca bloquear o jogo: o Joker, a última carta (fecha a ronda)
 * e quando todas as cartas da mão encaixariam.
 */
export function isDiscardBlocked(
  card: Card,
  hand: Card[],
  melds: { kind: MeldKind; cards: Card[] }[],
): boolean {
  const fits = (c: Card) => !isJoker(c) && melds.some((m) => canLayOff(m, c))
  if (hand.length <= 1 || !fits(card)) return false
  return hand.some((c) => !fits(c))
}
