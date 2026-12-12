import { Shape } from './CardShape.jsx'
import { useFourColor } from './deckColors.js'

// Cartas desenhadas em vetor, no estilo da app: papel creme, números em Fraunces,
// granada (copas/ouros) e tinta (espadas/paus), detalhes a dourado.
const PAPER = '#FBF6EA'
const EDGE = '#E2D5B8'
const GOLD = '#C08A3E'
const FELT = '#2F4A3C'
const COLOR = { spades: '#2A2018', clubs: '#2A2018', hearts: '#8C2F39', diamonds: '#8C2F39' }
// Baralho de 4 cores: cada naipe com a sua cor.
const COLOR_4 = { spades: '#2A2018', clubs: '#2E7A45', hearts: '#8C2F39', diamonds: '#2659A6' }

const FACES = ['J', 'Q', 'K']

function CardFace({ card, fourColor }) {
  if (card.rank === 'JOKER') {
    return (
      <>
        <Shape name="star" x={17} y={20} size={17} fill={GOLD} />
        <Shape name="star" x={50} y={68} size={44} fill={GOLD} />
        <text
          x="50"
          y="118"
          textAnchor="middle"
          fontFamily="Fraunces, serif"
          fontWeight="700"
          fontSize="12"
          letterSpacing="2.5"
          fill="#8C2F39"
        >
          JOKER
        </text>
      </>
    )
  }

  const fill = (fourColor ? COLOR_4 : COLOR)[card.suit]
  return (
    <>
      <text
        x={card.rank === '10' ? 6 : 10}
        y="24"
        fontFamily="Fraunces, serif"
        fontWeight="700"
        fontSize={card.rank === '10' ? 18 : 21}
        fill={fill}
      >
        {card.rank}
      </text>
      <Shape name={card.suit} x={17} y={36} size={13} fill={fill} />
      {FACES.includes(card.rank) ? (
        <>
          <Shape name={card.suit} x={50} y={52} size={16} fill={GOLD} />
          <text
            x="50"
            y="104"
            textAnchor="middle"
            fontFamily="Fraunces, serif"
            fontWeight="700"
            fontSize="44"
            fill={fill}
          >
            {card.rank}
          </text>
        </>
      ) : (
        <Shape name={card.suit} x={50} y={74} size={card.rank === 'A' ? 50 : 42} fill={fill} />
      )}
    </>
  )
}

/** Verso: feltro verde, moldura dourada e o monograma "T" com o nome Trincas. */
function CardBack() {
  return (
    <>
      <rect x="1" y="1" width="98" height="138" rx="9" fill={FELT} />
      <rect x="7" y="7" width="86" height="126" rx="6" fill="none" stroke={GOLD} strokeWidth="1.5" />
      <g stroke={GOLD} strokeWidth="0.8" opacity="0.25">
        {[-60, -40, -20, 0, 20, 40, 60, 80, 100].map((o) => (
          <g key={o}>
            <line x1={o} y1="8" x2={o + 120} y2="132" />
            <line x1={o + 120} y1="8" x2={o} y2="132" />
          </g>
        ))}
      </g>
      <rect x="2" y="2" width="96" height="136" rx="8" fill="none" stroke={FELT} strokeWidth="6" />
      <g transform="rotate(45 50 64)">
        <rect x="31" y="45" width="38" height="38" rx="9" fill={FELT} stroke={GOLD} strokeWidth="2" />
      </g>
      <text
        x="50"
        y="76"
        textAnchor="middle"
        fontFamily="Fraunces, serif"
        fontWeight="700"
        fontSize="34"
        fill="#F3ECDD"
      >
        T
      </text>
      <rect x="22" y="104" width="56" height="15" rx="7.5" fill={FELT} />
      <text
        x="50"
        y="115"
        textAnchor="middle"
        fontFamily="Fraunces, serif"
        fontWeight="700"
        fontSize="9.5"
        letterSpacing="2.2"
        fill={GOLD}
      >
        TRINCAS
      </text>
    </>
  )
}

/** `fourColor`: força as cores (para mostrar os dois baralhos lado a lado); por omissão segue a preferência. */
export function PlayingCard({ card, faceDown = false, className = 'w-20', fourColor: forced, ...rest }) {
  const preferred = useFourColor()
  const fourColor = forced ?? preferred
  if (!faceDown && !card) return null
  return (
    <svg
      viewBox="0 0 100 140"
      className={`${className} h-auto drop-shadow-md`}
      role="img"
      aria-hidden="true"
      {...rest}
    >
      {faceDown ? (
        <CardBack />
      ) : (
        <>
          <rect x="1" y="1" width="98" height="138" rx="9" fill={PAPER} stroke={EDGE} strokeWidth="1.5" />
          <CardFace card={card} fourColor={fourColor} />
        </>
      )}
    </svg>
  )
}
