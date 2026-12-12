import { useEffect, useRef, useState } from 'react'

export const REACTIONS = ['❤️', '😂', '👏', '😤', '😱', '🔥', '💩']
const SHOW_MS = 1600

/**
 * Reações a mostrar agora, por jogador. Só aparecem as que chegam enquanto o ecrã
 * está aberto (as antigas, de antes de entrar, ficam de fora) e duram uns segundos.
 */
export function useLiveReactions(players, onFresh) {
  const seen = useRef(null)
  const [shown, setShown] = useState({})

  const signature = (players ?? []).map((p) => `${p.id}:${p.reaction?.at ?? 0}`).join('|')
  useEffect(() => {
    if (!players) return
    if (seen.current === null) {
      seen.current = Object.fromEntries(players.map((p) => [p.id, p.reaction?.at ?? 0]))
      return
    }
    const fresh = players.filter((p) => p.reaction && p.reaction.at !== seen.current[p.id])
    for (const p of players) seen.current[p.id] = p.reaction?.at ?? 0
    if (fresh.length === 0) return
    fresh.forEach((p) => onFresh?.(p))
    setShown((s) => {
      const next = { ...s }
      for (const p of fresh) next[p.id] = { emoji: p.reaction.emoji, key: p.reaction.at }
      return next
    })
    const timers = fresh.map((p) =>
      setTimeout(
        () =>
          setShown((s) => {
            if (s[p.id]?.key !== p.reaction.at) return s
            const next = { ...s }
            delete next[p.id]
            return next
          }),
        SHOW_MS,
      ),
    )
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  return shown
}
