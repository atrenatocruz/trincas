import { beforeEach, describe, expect, test } from 'vitest'
import {
  clearOnlineScoreboard,
  loadOnlineScoreboard,
  saveOnlineScoreboard,
} from './onlineScoreboardStorage.js'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  }
}

beforeEach(() => {
  globalThis.localStorage = createMemoryStorage()
})

describe('onlineScoreboardStorage', () => {
  test('round-trips a scoreboard for a room code', () => {
    saveOnlineScoreboard('ABCDE', { id: 'g1', players: [] })
    expect(loadOnlineScoreboard('ABCDE')).toEqual({ id: 'g1', players: [] })
  })

  test('returns null when nothing is stored for that room code', () => {
    expect(loadOnlineScoreboard('ZZZZZ')).toBeNull()
  })

  test('clear removes the stored scoreboard', () => {
    saveOnlineScoreboard('ABCDE', { id: 'g1', players: [] })
    clearOnlineScoreboard('ABCDE')
    expect(loadOnlineScoreboard('ABCDE')).toBeNull()
  })
})
