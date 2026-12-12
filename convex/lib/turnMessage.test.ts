import { expect, test } from 'vitest'
import { requirementText, turnMessage } from './turnMessage'

test('objetivo da ronda igual ao da app', () => {
  expect([0, 1, 2, 3, 4, 5, 6].map(requirementText)).toEqual([
    '2 Trios',
    '1 Trio + 1 Sequência',
    '2 Sequências',
    '3 Trios',
    '2 Trios + 1 Sequência',
    '2 Sequências + 1 Trio',
    '3 Sequências',
  ])
})

test('depois de um descarte diz quem jogou e que carta', () => {
  const m = turnMessage(
    {
      kind: 'after',
      roundIndex: 1,
      prevName: 'Ana',
      card: { rank: '7', suit: 'hearts' },
    },
    0,
  )
  expect(m).toEqual({
    title: 'É contigo! 🃏',
    body: 'Ana descartou o 7♥ · Ronda 2/7 · 1 Trio + 1 Sequência',
  })
  expect(
    turnMessage(
      {
        kind: 'after',
        roundIndex: 0,
        prevName: 'Rui',
        card: { rank: 'JOKER', suit: null },
      },
      0.99,
    ).body,
  ).toBe('Rui descartou o Joker · Ronda 1/7 · 2 Trios')
})

test('início de ronda e lembrete', () => {
  expect(turnMessage({ kind: 'start', roundIndex: 2 })).toEqual({
    title: 'Ronda 3 começou! 🃏',
    body: 'Começas tu · para abrir: 2 Sequências',
  })
  expect(turnMessage({ kind: 'reminder', roundIndex: 6 }).title).toBe('Ainda estão à tua espera 👀')
})
