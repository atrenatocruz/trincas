import { describe, expect, test } from 'vitest'
import type { Card } from './deck'
import {
  applyLayOff,
  arrangeSequence,
  canLayOff,
  layOffOptions,
  spareJokerEnds,
  cardPoints,
  isDiscardBlocked,
  isValidTrio,
  ROUND_REQUIREMENTS,
  validateOpening,
} from './melds'

let n = 0
/** c('7H'), c('10S'), c('AD'), c('JK') */
function c(code: string): Card {
  n++
  if (code === 'JK') return { id: `jk${n}`, rank: 'JOKER', suit: null }
  const suit = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' }[code.slice(-1)]!
  return { id: `${code}-${n}`, rank: code.slice(0, -1), suit }
}
const ranks = (cards: Card[] | null) => cards?.map((x) => x.rank).join(' ')

describe('isValidTrio', () => {
  test('3 cards, same rank, different suits', () => {
    expect(isValidTrio([c('7S'), c('7H'), c('7D')])).toBe(true)
  })
  test('rejects repeated suits, mixed ranks and wrong sizes', () => {
    expect(isValidTrio([c('7S'), c('7S'), c('7D')])).toBe(false)
    expect(isValidTrio([c('7S'), c('8H'), c('7D')])).toBe(false)
    expect(isValidTrio([c('7S'), c('7H'), c('7D'), c('7C')])).toBe(false)
    expect(isValidTrio([c('7S'), c('7H')])).toBe(false)
  })
  test('one joker may stand in, two may not', () => {
    expect(isValidTrio([c('7S'), c('JK'), c('7D')])).toBe(true)
    expect(isValidTrio([c('7S'), c('JK'), c('JK')])).toBe(false)
  })
})

describe('arrangeSequence', () => {
  test('orders 4+ consecutive cards of one suit', () => {
    expect(ranks(arrangeSequence([c('8H'), c('6H'), c('7H'), c('5H')]))).toBe('5 6 7 8')
  })
  test('needs 4 cards, one suit, no duplicates', () => {
    expect(arrangeSequence([c('5H'), c('6H'), c('7H')])).toBeNull()
    expect(arrangeSequence([c('5H'), c('6H'), c('7S'), c('8H')])).toBeNull()
    expect(arrangeSequence([c('5H'), c('6H'), c('6H'), c('7H')])).toBeNull()
  })
  test('sequences wrap around the ace (Q-K-A-2, K-A-2-3)', () => {
    expect(ranks(arrangeSequence([c('AS'), c('2S'), c('3S'), c('4S')]))).toBe('A 2 3 4')
    expect(ranks(arrangeSequence([c('JS'), c('QS'), c('KS'), c('AS')]))).toBe('J Q K A')
    expect(ranks(arrangeSequence([c('2S'), c('AS'), c('KS'), c('QS')]))).toBe('Q K A 2')
    expect(ranks(arrangeSequence([c('3D'), c('AD'), c('KD'), c('2D')]))).toBe('K A 2 3')
    expect(ranks(arrangeSequence([c('KD'), c('JK'), c('2D'), c('3D')]))).toBe('K JOKER 2 3')
    expect(arrangeSequence([c('QS'), c('KS'), c('2S'), c('3S')])).toBeNull()
  })
  test('jokers fill gaps, spare jokers extend the chosen end (default top)', () => {
    expect(ranks(arrangeSequence([c('5H'), c('JK'), c('7H'), c('8H')]))).toBe('5 JOKER 7 8')
    expect(ranks(arrangeSequence([c('5H'), c('6H'), c('7H'), c('JK')]))).toBe('5 6 7 JOKER')
    expect(ranks(arrangeSequence([c('QH'), c('KH'), c('AH'), c('JK')]))).toBe('Q K A JOKER')
  })
})

describe('validateOpening', () => {
  test('round 1 needs exactly 2 trios', () => {
    const ok = validateOpening(
      [
        [c('7S'), c('7H'), c('7D')],
        [c('KS'), c('KH'), c('KC')],
      ],
      ROUND_REQUIREMENTS[0],
    )
    expect('melds' in ok && ok.melds.map((m) => m.kind)).toEqual(['trio', 'trio'])
    const short = validateOpening([[c('7S'), c('7H'), c('7D')]], ROUND_REQUIREMENTS[0])
    expect(short).toEqual({ error: 'Para abrir nesta ronda precisas de 2 trios.' })
  })
  test('round 2 needs a trio and a sequence', () => {
    const ok = validateOpening(
      [
        [c('7S'), c('7H'), c('7D')],
        [c('2C'), c('3C'), c('4C'), c('5C')],
      ],
      ROUND_REQUIREMENTS[1],
    )
    expect('melds' in ok).toBe(true)
  })
  test('at most one joker across the whole opening', () => {
    const res = validateOpening(
      [
        [c('7S'), c('JK'), c('7D')],
        [c('KS'), c('JK'), c('KC')],
      ],
      ROUND_REQUIREMENTS[0],
    )
    expect(res).toEqual({ error: 'Só podes abrir com 1 Joker, no máximo.' })
  })
})

describe('laying off and discarding', () => {
  const seq = { kind: 'seq' as const, cards: [c('5H'), c('6H'), c('7H'), c('8H')] }
  const trio = { kind: 'trio' as const, cards: [c('9S'), c('9H'), c('9D')] }

  test('cards extend sequences at either end; trios take a repeated card (same rank and suit)', () => {
    expect(canLayOff(seq, c('9H'))).toBe(true)
    expect(canLayOff(seq, c('4H'))).toBe(true)
    expect(canLayOff(seq, c('JK'))).toBe(false) // Jokers: ver layOffOptions
    expect(canLayOff(seq, c('10H'))).toBe(false)
    expect(canLayOff(trio, c('9H'))).toBe(true) // repetida do outro baralho
    expect(canLayOff(trio, c('9C'))).toBe(false) // naipe que não está no trio
    expect(canLayOff(trio, c('8C'))).toBe(false)
  })

  test('cannot discard a card that fits the table, with safety exceptions', () => {
    const fits = c('9H')
    const other = c('KS')
    expect(isDiscardBlocked(fits, [fits, other], [seq])).toBe(true)
    expect(isDiscardBlocked(other, [fits, other], [seq])).toBe(false)
    expect(isDiscardBlocked(fits, [fits], [seq])).toBe(false) // última carta fecha a ronda
    expect(isDiscardBlocked(fits, [fits, c('4H')], [seq])).toBe(false) // tudo encaixa
    const joker = c('JK')
    expect(isDiscardBlocked(joker, [joker, other], [seq])).toBe(false)
  })
})

test('cardPoints', () => {
  expect([c('AS'), c('7S'), c('10S'), c('QS'), c('JK')].map(cardPoints)).toEqual([1, 7, 10, 20, 50])
})

describe('jokers after opening', () => {
  const seqWithJoker = () => ({ kind: 'seq' as const, cards: [c('5H'), c('6H'), c('JK'), c('8H')] })

  test('a joker keeps its position: the card it stands for swaps it out, and the joker moves to a chosen end', () => {
    const seq = seqWithJoker()
    expect(layOffOptions(seq, c('7H'), false)).toEqual({ action: 'swap', ends: ['low', 'high'] })
    expect(applyLayOff(seq, c('7H'), false)).toEqual({ error: 'Escolhe a ponta (baixa ou alta).' })
    expect(ranks((applyLayOff(seq, c('7H'), false, 'low') as { cards: Card[] }).cards)).toBe('JOKER 5 6 7 8')
    expect(ranks((applyLayOff(seq, c('7H'), false, 'high') as { cards: Card[] }).cards)).toBe('5 6 7 8 JOKER')
    // Outro naipe não troca; e a sequência só cresce nas pontas.
    expect(layOffOptions(seq, c('7S'), false)).toBeNull()
    expect(ranks((applyLayOff(seq, c('9H'), false) as { cards: Card[] }).cards)).toBe('5 6 JOKER 8 9')
  })

  test('the ace is not a limit: sequences extend past it, up to 13 cards', () => {
    const top = { kind: 'seq' as const, cards: [c('JH'), c('JK'), c('KH'), c('AH')] }
    expect(layOffOptions(top, c('QH'), false)).toEqual({ action: 'swap', ends: ['low', 'high'] })
    expect(ranks((applyLayOff(top, c('QH'), false, 'high') as { cards: Card[] }).cards)).toBe('J Q K A JOKER')
    expect(layOffOptions(top, c('2H'), false)).toEqual({ action: 'extend', ends: ['high'] })
    const wrapped = { kind: 'seq' as const, cards: [c('QH'), c('KH'), c('AH'), c('2H')] }
    expect(layOffOptions(wrapped, c('JH'), false)).toEqual({ action: 'extend', ends: ['low'] })
    expect(layOffOptions(wrapped, c('3H'), false)).toEqual({ action: 'extend', ends: ['high'] })
    const twelve = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q'].map((r) => c(`${r}S`))
    expect(layOffOptions({ kind: 'seq', cards: twelve }, c('KS'), false)).toEqual({
      action: 'extend',
      ends: ['high'],
    })
    expect(layOffOptions({ kind: 'seq', cards: [...twelve, c('KS')] }, c('JK'), true)).toBeNull()
  })

  test('a joker from the hand only goes to your own melds, sequences or trios', () => {
    const seq = { kind: 'seq' as const, cards: [c('5H'), c('6H'), c('7H'), c('8H')] }
    const trio = { kind: 'trio' as const, cards: [c('9S'), c('9H'), c('9D')] }
    expect(layOffOptions(seq, c('JK'), true)).toEqual({ action: 'extend', ends: ['low', 'high'] })
    expect(layOffOptions(seq, c('JK'), false)).toBeNull()
    expect((applyLayOff(trio, c('JK'), true) as { cards: Card[] }).cards).toHaveLength(4)
    expect(applyLayOff(trio, c('JK'), false)).toEqual({
      error: 'O Joker só pode ir para as tuas combinações.',
    })
  })
})

describe('choosing the joker end when opening', () => {
  test('a spare joker goes to the chosen end when both are free', () => {
    const cards = [c('5H'), c('6H'), c('7H'), c('JK')]
    expect(spareJokerEnds(cards)).toEqual(['low', 'high'])
    expect(ranks(arrangeSequence(cards, 'low'))).toBe('JOKER 5 6 7')
    expect(ranks(arrangeSequence(cards, 'high'))).toBe('5 6 7 JOKER')
    const opened = validateOpening([cards, [c('9S'), c('9H'), c('9D')]], ROUND_REQUIREMENTS[1], [
      'low',
      null,
    ])
    expect('melds' in opened && ranks(opened.melds[0].cards)).toBe('JOKER 5 6 7')
  })

  test('no choice when the joker fills a gap; past the ace both ends are free', () => {
    expect(spareJokerEnds([c('5H'), c('JK'), c('7H'), c('8H')])).toEqual([])
    expect(spareJokerEnds([c('AH'), c('2H'), c('3H'), c('JK')])).toEqual(['low', 'high'])
    expect(ranks(arrangeSequence([c('AH'), c('2H'), c('3H'), c('JK')], 'low'))).toBe('JOKER A 2 3')
  })

  test('round 1 only opens with exactly 2 trios: a sequence is refused', () => {
    const seq = [c('5H'), c('6H'), c('7H'), c('8H')]
    const trio = [c('9S'), c('9H'), c('9D')]
    expect(validateOpening([seq, trio], ROUND_REQUIREMENTS[0])).toEqual({
      error: 'Para abrir nesta ronda precisas de 2 trios.',
    })
    expect(validateOpening([trio], ROUND_REQUIREMENTS[0])).toHaveProperty('error')
  })
})
