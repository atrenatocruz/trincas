import { Shape } from './CardShape.jsx'

// Ícones-assinatura, no estilo das cartas do jogo:
// um "trio" são 3 cartas com naipes diferentes, em cascata;
// uma "sequência" são cartas seguidas do mesmo naipe, em leque.
const INK = '#2A2018'
const GARNET = '#8C2F39'

function MiniCard({ x, y, rotate = 0, suit, color }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <rect
        x={-9.5}
        y={-13}
        width={19}
        height={26}
        rx={3.5}
        fill="#FBF6EA"
        stroke="#B89F70"
        strokeWidth={1.3}
      />
      <Shape name={suit} x={-3} y={-5} size={10} fill={color} />
    </g>
  )
}

export function TrioIcon({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <MiniCard x={12} y={17} suit="spades" color={INK} />
      <MiniCard x={20} y={20} suit="diamonds" color={GARNET} />
      <MiniCard x={28} y={23} suit="hearts" color={GARNET} />
    </svg>
  )
}

export function SequenciaIcon({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <MiniCard x={11} y={23} rotate={-12} suit="hearts" color={GARNET} />
      <MiniCard x={20} y={20} suit="hearts" color={GARNET} />
      <MiniCard x={29} y={23} rotate={12} suit="hearts" color={GARNET} />
    </svg>
  )
}
