import { ROUNDS } from '../data/rounds.js'
import { RULES_SECTIONS } from '../data/instructions.js'
import { SequenciaIcon, TrioIcon } from '../components/ComboIcons.jsx'
import { BackButton } from '../components/BackButton.jsx'

export function RulesScreen({ onBack }) {
  return (
    <div className="mx-auto min-h-screen-safe max-w-md px-5 pb-10 pt-6">
      <BackButton onClick={onBack}>Voltar</BackButton>
      <h1 className="mt-5 font-display text-3xl font-bold text-paper">Regras</h1>

      <ul className="mt-6 space-y-4">
        {RULES_SECTIONS.map((section) => (
          <li key={section.title} className="rounded-card bg-paper p-5 shadow-card">
            <h2 className="font-display text-lg font-semibold text-ink">{section.title}</h2>
            <ol className="mt-2 list-decimal space-y-2 pl-5 font-body text-sm text-ink-soft marker:font-semibold marker:text-garnet">
              {section.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ol>
          </li>
        ))}

        <li className="rounded-card bg-paper p-5 shadow-card">
          <h2 className="font-display text-lg font-semibold text-ink">As 7 rondas</h2>
          <ul className="mt-3 divide-y divide-ink/10">
            {ROUNDS.map((round) => (
              <li key={round.number} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="w-5 shrink-0 font-display text-sm font-semibold text-ink-soft">
                    {round.number}
                  </span>
                  <span className="font-body text-sm font-medium text-ink">{round.combination}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {Array.from({ length: round.trios }).map((_, i) => (
                    <TrioIcon key={`t-${i}`} className="h-7 w-7" />
                  ))}
                  {Array.from({ length: round.sequencias }).map((_, i) => (
                    <SequenciaIcon key={`s-${i}`} className="h-7 w-7" />
                  ))}
                  <span className="ml-1 font-body text-xs text-ink-soft">{round.cardsDealt} cartas</span>
                </div>
              </li>
            ))}
          </ul>
        </li>
      </ul>
    </div>
  )
}
