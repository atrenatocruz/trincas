import * as Cards from '@letele/playing-cards'

const SUIT_PREFIX = { spades: 'S', hearts: 'H', diamonds: 'D', clubs: 'C' }
const RANK_KEY = { A: 'a', J: 'j', Q: 'q', K: 'k' }

function faceComponentFor(card) {
  if (card.rank === 'JOKER') {
    return card.id.endsWith('-2') ? Cards.J2 : Cards.J1
  }
  const name = `${SUIT_PREFIX[card.suit]}${RANK_KEY[card.rank] ?? card.rank}`
  return Cards[name]
}

export function PlayingCard({ card, faceDown = false, className = 'w-20' }) {
  const Face = faceDown ? Cards.B1 : faceComponentFor(card)
  if (!Face) return null
  return <Face className={`${className} aspect-[5/7] drop-shadow-md`} />
}
