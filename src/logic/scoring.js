/** @param {import('../data/models.js').Player} player */
export function totalForPlayer(player) {
  return player.scoresByRound.reduce((sum, score) => sum + (score ?? 0), 0)
}

/** @param {import('../data/models.js').Player} player */
export function hasPendingRounds(player) {
  return player.scoresByRound.some((score) => score === null)
}

/**
 * Standings ordenados por total crescente (menos pontos primeiro = melhor posição).
 * @param {import('../data/models.js').GameState} game
 */
export function computeStandings(game) {
  return game.players
    .map((player) => ({ player, total: totalForPlayer(player) }))
    .sort((a, b) => a.total - b.total)
}

/** @param {import('../data/models.js').GameState} game */
export function isGameComplete(game) {
  return game.players.length > 0 && !game.players.some(hasPendingRounds)
}

/**
 * Nomes dos jogadores com o total mínimo (pode haver empate).
 * @param {import('../data/models.js').GameState} game
 * @returns {string[]}
 */
export function getWinners(game) {
  if (game.players.length === 0) return []
  const standings = computeStandings(game)
  const minTotal = standings[0].total
  return standings
    .filter((entry) => entry.total === minTotal)
    .map((entry) => entry.player.name)
}
