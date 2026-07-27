import { describe, expect, test } from 'vitest'
import { buildInviteLink, parseOnlineRoute } from './onlineRoute.js'

describe('parseOnlineRoute', () => {
  test('parses a room code and token from a full online URL', () => {
    expect(parseOnlineRoute('/play/AB3XQ', '#t=secret-token')).toEqual({
      roomCode: 'AB3XQ',
      token: 'secret-token',
    })
  })

  test('uppercases the room code', () => {
    expect(parseOnlineRoute('/play/ab3xq', '')).toEqual({ roomCode: 'AB3XQ', token: null })
  })

  test('returns nulls for a non-matching pathname', () => {
    expect(parseOnlineRoute('/', '')).toEqual({ roomCode: null, token: null })
  })

  test('returns a null token when the hash has no token', () => {
    expect(parseOnlineRoute('/play/AB3XQ', '')).toEqual({ roomCode: 'AB3XQ', token: null })
  })

  test('returns a null token for a malformed percent-escape instead of throwing', () => {
    expect(parseOnlineRoute('/play/AB3XQ', '#t=%')).toEqual({ roomCode: 'AB3XQ', token: null })
  })

  test('resolves a room code and token under a non-root base path', () => {
    expect(parseOnlineRoute('/trincas/play/AB3XQ', '#t=x', '/trincas/')).toEqual({
      roomCode: 'AB3XQ',
      token: 'x',
    })
  })

  test('returns nulls for a non-matching pathname under a non-root base path', () => {
    expect(parseOnlineRoute('/trincas/', '', '/trincas/')).toEqual({ roomCode: null, token: null })
  })
})

describe('buildInviteLink', () => {
  test('builds a bare link with no token', () => {
    expect(buildInviteLink('https://trincas.app', 'AB3XQ')).toBe('https://trincas.app/play/AB3XQ')
  })

  test('builds a link under a non-root base path', () => {
    expect(buildInviteLink('https://x.github.io', 'AB3XQ', '/trincas/')).toBe(
      'https://x.github.io/trincas/play/AB3XQ',
    )
  })
})
