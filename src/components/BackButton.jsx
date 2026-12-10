/**
 * Botão de voltar, sempre no canto superior esquerdo: seta num círculo e o destino ao lado.
 * A margem negativa alinha o círculo com o conteúdo e mantém a área de toque com 44px.
 */
export function BackButton({ children = 'Menu', className = '', ...props }) {
  return (
    <button
      type="button"
      className={`-ml-1.5 inline-flex min-h-11 items-center gap-2 rounded-full py-1 pl-1.5 pr-3.5 text-paper/90 transition-colors hover:bg-paper/10 active:bg-paper/15 ${className}`}
      {...props}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paper/15 ring-1 ring-paper/20">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M14.5 6 8.5 12l6 6" />
        </svg>
      </span>
      <span className="font-body text-sm font-semibold tracking-wide">{children}</span>
    </button>
  )
}
