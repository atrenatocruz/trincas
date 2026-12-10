export function PillButton({ className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center rounded-full border border-paper/25 bg-paper/10 px-4 py-1.5 font-display text-sm font-semibold text-paper backdrop-blur-sm hover:bg-paper/15 active:bg-paper/20 ${className}`}
      {...props}
    />
  )
}
