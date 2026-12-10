// Logo da Trincas: o monograma "T" num losango arredondado, igual ao verso das cartas.
const FELT = '#2F4A3C'
const GOLD = '#C08A3E'
const PAPER = '#F3ECDD'

/** Só o monograma (losango + T). */
export function TrincasMark({ className = 'h-12 w-12' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect
        x="13"
        y="13"
        width="38"
        height="38"
        rx="9"
        transform="rotate(45 32 32)"
        fill={FELT}
        stroke={GOLD}
        strokeWidth="2.5"
      />
      <text
        x="32"
        y="44"
        textAnchor="middle"
        fontFamily="Fraunces, serif"
        fontWeight="700"
        fontSize="34"
        fill={PAPER}
      >
        T
      </text>
    </svg>
  )
}

/** Monograma com o nome por baixo, para o ecrã inicial. */
export function TrincasLogo({ className = '' }) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <TrincasMark className="h-20 w-20 drop-shadow-lg" />
      <p translate="no" className="mt-2 font-display text-4xl font-bold tracking-[0.12em] text-paper">
        TRINCAS
      </p>
    </div>
  )
}
