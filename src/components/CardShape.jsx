// Naipes e estrela arredondados, desenhados numa caixa de 24×24.
const SHAPES = {
  hearts: (
    <path d="M12 21.2C5 15.5 2 12.3 2 8.4 2 5.4 4.4 3 7.3 3c1.9 0 3.6 1 4.7 2.6C13.1 4 14.8 3 16.7 3 19.6 3 22 5.4 22 8.4c0 3.9-3 7.1-10 12.8z" />
  ),
  diamonds: (
    <path d="M12 2.5c.6 0 1.1.3 1.5.8l6.7 7.7c.5.6.5 1.4 0 2l-6.7 7.7c-.4.5-.9.8-1.5.8s-1.1-.3-1.5-.8L3.8 13c-.5-.6-.5-1.4 0-2l6.7-7.7c.4-.5.9-.8 1.5-.8z" />
  ),
  spades: (
    <path d="M12 2.5c6.5 5.5 9.5 8.5 9.5 12.1 0 2.7-2.1 4.7-4.6 4.7-1.6 0-3-.8-3.8-2l1.1 4.2H9.8l1.1-4.2c-.8 1.2-2.2 2-3.8 2-2.5 0-4.6-2-4.6-4.7 0-3.6 3-6.6 9.5-12.1z" />
  ),
  clubs: (
    <>
      <circle cx="12" cy="7.3" r="4.4" />
      <circle cx="7" cy="13.6" r="4.4" />
      <circle cx="17" cy="13.6" r="4.4" />
      <circle cx="12" cy="11.6" r="3" />
      <path d="M10.6 12.5 9.4 21.5h5.2l-1.2-9z" />
    </>
  ),
  star: (
    <path
      d="M12 2.5l2.9 6.2 6.6.7-4.9 4.6 1.4 6.6L12 17.3l-5.9 3.3 1.4-6.6-4.9-4.6 6.6-.7z"
      strokeLinejoin="round"
    />
  ),
}

/** Desenha uma forma centrada em (x, y) com o tamanho indicado. */
export function Shape({ name, x, y, size, fill }) {
  return (
    <g fill={fill} transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`}>
      {SHAPES[name]}
    </g>
  )
}
