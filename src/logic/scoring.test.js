import { describe, it, expect } from 'vitest'
import { createGame } from '../data/models.js'
import { totalForPlayer, computeStandings, getWinners } from './scoring.js'

function withScores(game, scoresByPlayerIndex) {
  scoresByPlayerIndex.forEach((scores, playerIndex) => {
    scores.forEach((score, roundIndex) => {
      game.players[playerIndex].scoresByRound[roundIndex] = score
    })
  })
  return game
}

describe('totalForPlayer', () => {
  it('soma as pontuações das rondas já jogadas', () => {
    const game = createGame(['Avó', 'Renato'])
    withScores(game, [[10, 5], []])
    expect(totalForPlayer(game.players[0])).toBe(15)
  })

  it('trata rondas ainda não jogadas (null) como 0', () => {
    const game = createGame(['Avó'])
    expect(totalForPlayer(game.players[0])).toBe(0)
  })
})

describe('computeStandings', () => {
  it('ordena por total crescente (menos pontos primeiro)', () => {
    const game = createGame(['Avó', 'Renato', 'Mãe'])
    withScores(game, [[20], [5], [12]])
    const standings = computeStandings(game)
    expect(standings.map((s) => s.player.name)).toEqual(['Renato', 'Mãe', 'Avó'])
  })
})

describe('getWinners', () => {
  it('devolve um único vencedor quando não há empate', () => {
    const game = createGame(['Avó', 'Renato'])
    withScores(game, [[20], [5]])
    expect(getWinners(game)).toEqual(['Renato'])
  })

  it('devolve todos os jogadores empatados no total mínimo', () => {
    const game = createGame(['Avó', 'Renato', 'Mãe'])
    withScores(game, [[10], [10], [12]])
    expect(getWinners(game).sort()).toEqual(['Avó', 'Renato'].sort())
  })

  it('devolve array vazio quando não há jogadores', () => {
    const game = createGame([])
    expect(getWinners(game)).toEqual([])
  })
})
