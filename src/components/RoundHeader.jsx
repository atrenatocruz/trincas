import { TOTAL_ROUNDS } from '../data/rounds.js'
import { SequenciaIcon, TrioIcon } from './ComboIcons.jsx'

export function RoundHeader({ round }) {
  return (
    <div>
      <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-gold-light">
        Ronda {round.number} de {TOTAL_ROUNDS}
      </p>
      <h2 className="mt-1 font-display text-2xl font-semibold text-paper">{round.combination}</h2>
      <div className="mt-3 flex items-center gap-2">
        {Array.from({ length: round.trios }).map((_, i) => (
          <TrioIcon key={`trio-${i}`} />
        ))}
        {Array.from({ length: round.sequencias }).map((_, i) => (
          <SequenciaIcon key={`seq-${i}`} />
        ))}
      </div>
      <p className="mt-3 font-body text-sm text-paper/80">
        Distribuir <span className="font-semibold text-paper">{round.cardsDealt} cartas</span> por jogador
      </p>
    </div>
  )
}
