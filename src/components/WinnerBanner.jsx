export function WinnerBanner({ winners }) {
  const isTie = winners.length > 1

  return (
    <div className="rounded-card bg-gradient-to-br from-gold-light to-gold p-6 text-center shadow-card">
      <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-ink/70">
        {isTie ? 'Empate' : 'Vencedor'}
      </p>
      <p className="mt-1 font-display text-3xl font-bold text-ink">{winners.join(' & ')} 🏆</p>
    </div>
  )
}
