export type Card = { id: string; rank: string; suit: string | null }

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs']
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

export type NumDecks = 1 | 2 | 3

export function buildDeck(numDecks: NumDecks): Card[] {
  const cards: Card[] = []
  for (let d = 0; d < numDecks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ id: `${d}-${suit}-${rank}`, rank, suit })
      }
    }
    cards.push({ id: `${d}-joker-1`, rank: 'JOKER', suit: null })
    cards.push({ id: `${d}-joker-2`, rank: 'JOKER', suit: null })
  }
  return cards
}

export function shuffle(cards: Card[], rng: () => number = Math.random): Card[] {
  const result = [...cards]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function deriveNumDecks(numPlayers: number): NumDecks {
  // 2 jogadores: 1 baralho; de 3 a 5: 2 baralhos; 6: 3 baralhos (cada um com 2 Jokers).
  if (numPlayers === 2) return 1
  if (numPlayers >= 3 && numPlayers <= 5) return 2
  if (numPlayers === 6) return 3
  throw new Error('Número de jogadores inválido (2 a 6).')
}

export function dealHands(deck: Card[], numPlayers: number, cardsPerPlayer: number) {
  const needed = numPlayers * cardsPerPlayer + 1
  if (deck.length < needed) {
    throw new Error('Baralho insuficiente para esta distribuição.')
  }
  const hands: Card[][] = []
  for (let p = 0; p < numPlayers; p++) {
    hands.push(deck.slice(p * cardsPerPlayer, (p + 1) * cardsPerPlayer))
  }
  const rest = deck.slice(numPlayers * cardsPerPlayer)
  const discardTop = rest[0]
  const remainingDeck = rest.slice(1)
  return { hands, remainingDeck, discardTop }
}
