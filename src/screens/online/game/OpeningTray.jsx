import { PlayingCard } from '../../../components/PlayingCard.jsx'
import { arrangeSequence, isValidTrio, spareJokerEnds } from '../../../../convex/lib/melds'

function groupLabel(cards) {
  if (cards.length === 3) return isValidTrio(cards) ? 'Trio ✓' : 'Trio inválido'
  return arrangeSequence(cards) ? 'Sequência ✓' : 'Sequência inválida'
}

function progress(groups, round) {
  const trios = groups.filter((g) => g.length === 3 && isValidTrio(g)).length
  const seqs = groups.filter((g) => g.length >= 4 && arrangeSequence(g)).length
  const missing = []
  if (round.trios > trios)
    missing.push(`${round.trios - trios} ${round.trios - trios === 1 ? 'trio' : 'trios'}`)
  if (round.sequencias > seqs) {
    const n = round.sequencias - seqs
    missing.push(`${n} ${n === 1 ? 'sequência' : 'sequências'}`)
  }
  return missing.length ? `Falta: ${missing.join(' + ')}.` : ''
}

/**
 * Grupos que o jogador prepara para abrir (ficam guardados entre jogadas).
 * Tocar num grupo devolve-o à mão. `opening`: está no modo de abrir.
 */
export function OpeningTray({
  opening = true,
  groups,
  round,
  requirementText,
  error,
  onRemoveGroup,
  jokerEnds,
  onJokerEnd,
  collapsed = false,
  onToggleCollapsed,
}) {
  const missing = progress(groups, round)
  // Minimizado: só uma faixa com o resumo; tocar volta a abrir.
  if (collapsed && !opening) {
    return (
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-expanded="false"
        className="mx-3 flex min-h-11 w-[calc(100%-1.5rem)] items-center justify-between gap-2 rounded-card bg-paper/95 px-3 py-2 text-left shadow-card"
      >
        <span className="font-body text-sm text-ink">
          <span className="font-semibold">Os teus grupos ({groups.length})</span>
          {missing ? ` · ${missing}` : ' · prontos para abrir ✓'}
        </span>
        <span
          aria-hidden="true"
          className="shrink-0 whitespace-nowrap font-body text-sm font-semibold text-ink-soft"
        >
          ▴ Mostrar
        </span>
      </button>
    )
  }
  return (
    <div className="mx-3 rounded-card bg-paper/95 p-3 shadow-card">
      {!opening && onToggleCollapsed && (
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded="true"
          className="float-right -mr-1 -mt-1 ml-2 min-h-9 rounded-full bg-ink/10 px-3 font-body text-xs font-semibold text-ink-soft active:bg-ink/20"
        >
          ▾ Minimizar
        </button>
      )}
      {opening ? (
        <p className="font-body text-sm text-ink">
          <span className="font-semibold">Abrir:</span> {requirementText}. Seleciona cartas e toca em “Formar
          grupo”.
        </p>
      ) : (
        <p className="font-body text-sm text-ink">
          <span className="font-semibold">Os teus grupos</span> · para abrir: {requirementText}. Toca num
          grupo para o desfazer.
        </p>
      )}
      {groups.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {groups.map((group, gi) => {
            const label = groupLabel(group)
            const ok = label.endsWith('✓')
            const isSeq = group.length >= 4
            const shown = (isSeq && arrangeSequence(group, jokerEnds[gi])) || group
            const ends = isSeq ? spareJokerEnds(group) : []
            return (
              <div key={gi} className={`rounded-lg p-1.5 ${ok ? 'bg-felt/15' : 'bg-garnet/15'}`}>
                <button
                  type="button"
                  onClick={() => onRemoveGroup(gi)}
                  aria-label={`${label}, tocar para desfazer`}
                  className="block"
                >
                  <span className="flex">
                    {shown.map((card, i) => (
                      <PlayingCard key={card.id} card={card} className={`w-8 ${i === 0 ? '' : '-ml-4'}`} />
                    ))}
                  </span>
                  <span
                    className={`mt-1 block text-left font-body text-xs font-semibold ${ok ? 'text-felt' : 'text-garnet'}`}
                  >
                    {label} ✕
                  </span>
                </button>
                {ends.length === 2 && (
                  <div role="radiogroup" aria-label="Ponta do Joker" className="mt-1 flex gap-1">
                    {[
                      ['low', '◀ Joker'],
                      ['high', 'Joker ▶'],
                    ].map(([end, text]) => (
                      <button
                        key={end}
                        type="button"
                        role="radio"
                        aria-checked={jokerEnds[gi] === end}
                        aria-label={end === 'low' ? 'Joker na ponta baixa' : 'Joker na ponta alta'}
                        onClick={() => onJokerEnd(gi, end)}
                        className={`flex-1 rounded-full px-2 py-1.5 font-body text-[11px] font-semibold ${
                          jokerEnds[gi] === end ? 'bg-ink text-paper' : 'bg-ink/10 text-ink-soft'
                        }`}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      {missing && <p className="mt-2 font-body text-xs font-semibold text-ink-soft">{missing}</p>}
      {error && !error.startsWith('Para abrir') && (
        <p className="mt-2 font-body text-xs font-medium text-garnet">{error}</p>
      )}
    </div>
  )
}
