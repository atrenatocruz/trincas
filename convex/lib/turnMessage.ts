import { ROUND_REQUIREMENTS } from './melds'
import { TOTAL_ROUNDS } from './rounds'

type Card = { rank: string; suit: string | null }

const SUIT_SYMBOL: Record<string, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
}

/** Ex.: "7♥", "Joker". */
export function shortCard(card: Card) {
  return card.rank === 'JOKER' ? 'Joker' : `${card.rank}${SUIT_SYMBOL[card.suit ?? ''] ?? ''}`
}

/** Ex.: "1 Trio + 1 Sequência", "2 Sequências + 1 Trio" (o que há mais vem primeiro, como na app). */
export function requirementText(roundIndex: number) {
  const { trios, sequencias } = ROUND_REQUIREMENTS[roundIndex]
  const t = trios ? `${trios} Trio${trios > 1 ? 's' : ''}` : ''
  const s = sequencias ? `${sequencias} Sequência${sequencias > 1 ? 's' : ''}` : ''
  return (sequencias > trios ? [s, t] : [t, s]).filter(Boolean).join(' + ')
}

const TITLES = ['É contigo! 🃏', 'A tua vez 👀', 'Bora, é a tua vez!', 'A mesa está à tua espera 🃏']

export type TurnContext =
  | { kind: 'start'; roundIndex: number }
  | { kind: 'after'; roundIndex: number; prevName: string; card: Card }
  | { kind: 'reminder'; roundIndex: number }

/** Texto da notificação "é a tua vez". `pick` (0–1) escolhe a variante do título. */
export function turnMessage(ctx: TurnContext, pick = Math.random()) {
  const round = `Ronda ${ctx.roundIndex + 1}/${TOTAL_ROUNDS} · ${requirementText(ctx.roundIndex)}`
  if (ctx.kind === 'start')
    return {
      title: `Ronda ${ctx.roundIndex + 1} começou! 🃏`,
      body: `Começas tu · para abrir: ${requirementText(ctx.roundIndex)}`,
    }
  if (ctx.kind === 'reminder') return { title: 'Ainda estão à tua espera 👀', body: round }
  return {
    title: TITLES[Math.floor(pick * TITLES.length) % TITLES.length],
    body: `${ctx.prevName} descartou o ${shortCard(ctx.card)} · ${round}`,
  }
}
