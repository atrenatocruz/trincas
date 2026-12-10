import { describe, expect, test } from 'vitest'
import { buildDeck, deriveNumDecks, dealHands, shuffle } from './deck'

describe('buildDeck', () => {
  test('one deck has 54 cards (52 + 2 jokers) with unique ids', () => {
    const deck = buildDeck(1)
    expect(deck).toHaveLength(54)
    expect(new Set(deck.map((c) => c.id)).size).toBe(54)
  })

  test('two decks have 108 cards with unique ids', () => {
    const deck = buildDeck(2)
    expect(deck).toHaveLength(108)
    expect(new Set(deck.map((c) => c.id)).size).toBe(108)
  })
})

describe('deriveNumDecks', () => {
  test('2 players use 1 deck', () => {
    expect(deriveNumDecks(2)).toBe(1)
  })

  test('3 to 5 players use 2 decks, 6 players use 3', () => {
    expect(deriveNumDecks(3)).toBe(2)
    expect(deriveNumDecks(5)).toBe(2)
    expect(deriveNumDecks(6)).toBe(3)
    expect(buildDeck(2).filter((c) => c.rank === 'JOKER')).toHaveLength(4)
    const three = buildDeck(3)
    expect(three).toHaveLength(162)
    expect(three.filter((c) => c.rank === 'JOKER')).toHaveLength(6)
    expect(new Set(three.map((c) => c.id)).size).toBe(162)
  })

  test('throws outside 2-6 players', () => {
    expect(() => deriveNumDecks(1)).toThrow()
    expect(() => deriveNumDecks(7)).toThrow()
  })
})

describe('shuffle', () => {
  test('returns the same multiset of cards, possibly reordered', () => {
    const deck = buildDeck(1)
    const shuffled = shuffle(deck, () => 0.999999)
    expect(shuffled.map((c) => c.id).sort()).toEqual(deck.map((c) => c.id).sort())
  })
})

describe('dealHands', () => {
  test('deals the right hand size per player and flips a discard card', () => {
    const deck = buildDeck(1) // 54 cards
    const { hands, remainingDeck, discardTop } = dealHands(deck, 2, 7)
    expect(hands).toHaveLength(2)
    expect(hands[0]).toHaveLength(7)
    expect(hands[1]).toHaveLength(7)
    expect(discardTop).toBeDefined()
    expect(remainingDeck).toHaveLength(54 - 14 - 1)
  })

  test('throws when the deck is too small', () => {
    const deck = buildDeck(1).slice(0, 5)
    expect(() => dealHands(deck, 2, 7)).toThrow()
  })
})
