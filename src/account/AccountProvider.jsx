import { useEffect } from 'react'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { loadPendingUploads, PENDING_UPLOADS_EVENT, removePendingUpload } from '../data/storage.js'
import { AccountContext } from './useAccount.js'

/** @param {import('../data/models.js').GameState} game */
function toUploadPayload(game) {
  return {
    localId: game.id,
    createdAt: Date.parse(game.createdAt),
    finishedAt: Date.parse(game.finishedAt ?? game.updatedAt),
    players: game.players.map((p) => ({
      name: p.name,
      ...(p.userId ? { userId: p.userId } : {}),
      scores: p.scoresByRound.map((s) => s ?? 0),
    })),
  }
}

/** Envia os jogos terminados em fila assim que houver sessão e ligação. */
function useUploadQueue(meId) {
  const saveFinished = useMutation(api.games.saveFinished)

  useEffect(() => {
    if (!meId) return
    let busy = false
    async function flush() {
      if (busy) return
      busy = true
      for (const game of loadPendingUploads()) {
        if (game.ownerUserId !== meId) continue
        try {
          await saveFinished(toUploadPayload(game))
          removePendingUpload(game.id)
        } catch (err) {
          console.warn('Falha a enviar jogo para a conta', err)
          break
        }
      }
      busy = false
    }
    flush()
    window.addEventListener(PENDING_UPLOADS_EVENT, flush)
    window.addEventListener('online', flush)
    return () => {
      window.removeEventListener(PENDING_UPLOADS_EVENT, flush)
      window.removeEventListener('online', flush)
    }
  }, [meId, saveFinished])
}

export function AccountProvider({ children }) {
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth()
  const me = useQuery(api.users.me, isAuthenticated ? {} : 'skip')
  useUploadQueue(me?._id)

  const value = {
    enabled: true,
    isLoading: authLoading || (isAuthenticated && me === undefined),
    me: isAuthenticated ? (me ?? null) : null,
  }
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}
