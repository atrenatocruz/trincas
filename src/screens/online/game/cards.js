const SUIT_ORDER = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 }
const RANK_ORDER = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const rankIndex = (card) => (card.rank === 'JOKER' ? 99 : RANK_ORDER.indexOf(card.rank))
const suitIndex = (card) => (card.rank === 'JOKER' ? 99 : SUIT_ORDER[card.suit])

/** 'suit': agrupa por naipe (bom para sequências); 'rank': por valor (bom para trios). Jokers no fim. */
export function sortHand(hand, mode) {
  const [first, second] = mode === 'suit' ? [suitIndex, rankIndex] : [rankIndex, suitIndex]
  return [...hand].sort((a, b) => first(a) - first(b) || second(a) - second(b))
}

const SUIT_NAME = { spades: 'espadas', hearts: 'copas', diamonds: 'ouros', clubs: 'paus' }
const RANK_NAME = { A: 'Ás', J: 'Valete', Q: 'Dama', K: 'Rei', JOKER: 'Joker' }

/** Nome da carta em português, ex: "Rei de copas". */
export const cardName = (c) =>
  c.rank === 'JOKER' ? 'Joker' : `${RANK_NAME[c.rank] ?? c.rank} de ${SUIT_NAME[c.suit]}`
