import { PlayingCard } from '../../../components/PlayingCard.jsx'

const FAN = [
  { card: { rank: 'A', suit: 'spades' }, rotate: -16, x: -22 },
  { card: { rank: 'K', suit: 'hearts' }, rotate: 0, x: 0 },
  { card: { rank: 'Q', suit: 'diamonds' }, rotate: 16, x: 22 },
]

/** Aviso "É a tua vez": brilho dourado no ecrã e um cartão de vidro com as cartas a abrir em leque. */
export function TurnBanner({ round, alreadyDrew = false }) {
  return (
    <div
      aria-hidden="true"
      className="turn-banner pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
    >
      <div className="turn-banner-glow absolute inset-0" />
      <div className="turn-banner-card relative w-[17rem] overflow-hidden rounded-[1.75rem] border border-gold-light/40 bg-felt-dark/80 px-6 pb-6 pt-7 text-center shadow-stack backdrop-blur-xl">
        <div className="turn-banner-shine absolute inset-0" />
        <div className="relative mx-auto h-20 w-24">
          {FAN.map(({ card, rotate, x }, i) => (
            <div
              key={card.rank}
              className="turn-banner-fan absolute bottom-0 left-1/2 w-12"
              style={{ '--r': `${rotate}deg`, '--x': `${x}px`, animationDelay: `${120 + i * 60}ms` }}
            >
              <PlayingCard card={card} className="w-full drop-shadow-lg" />
            </div>
          ))}
        </div>
        <p className="relative mt-4 bg-gradient-to-b from-[#F6E3B4] to-gold bg-clip-text font-display text-[2rem] font-bold leading-none text-transparent">
          É a tua vez
        </p>
        <p className="relative mt-2 font-body text-[13px] font-medium tracking-wide text-paper/75">
          Ronda {round} · {alreadyDrew ? 'já tens a carta pedida, descarta' : 'tira uma carta'}
        </p>
      </div>
    </div>
  )
}
