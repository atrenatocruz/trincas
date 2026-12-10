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

/** Grupos que o jogador está a preparar para abrir. Tocar num grupo devolve-o à mão. */
export function OpeningTray({ groups, round, requirementText, error, onRemoveGroup, jokerEnds, onJokerEnd }) {
  const missing = progress(groups, round)
  return (
    <div className="mx-3 rounded-card bg-paper/95 p-3 shadow-card">
      <p className="font-body text-sm text-ink">
        <span className="font-semibold">Abrir:</span> {requirementText}. Seleciona cartas e toca em “Formar
        grupo”.
      </p>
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
