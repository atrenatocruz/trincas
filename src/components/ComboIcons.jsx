// Ícones-assinatura: um "trio" é uma pilha de 3 cartas iguais empilhadas;
// uma "sequência" é um leque de 3 cartas em corrida, uma após a outra.

function MiniCard({ x, y, rotate = 0, accent }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <rect
        x={-11}
        y={-15}
        width={22}
        height={30}
        rx={5}
        fill="#F3ECDD"
        stroke="#C08A3E"
        strokeWidth={1.6}
      />
      <circle cx={-5} cy={-8} r={2.1} fill={accent} />
    </g>
  )
}

export function TrioIcon({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <MiniCard x={20} y={24} accent="#2F4A3C" />
      <MiniCard x={20} y={20} accent="#8C2F39" />
      <MiniCard x={20} y={16} accent="#2F4A3C" />
    </svg>
  )
}

export function SequenciaIcon({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <MiniCard x={14} y={22} rotate={-16} accent="#8C2F39" />
      <MiniCard x={20} y={20} rotate={0} accent="#2F4A3C" />
      <MiniCard x={26} y={22} rotate={16} accent="#8C2F39" />
    </svg>
  )
}
