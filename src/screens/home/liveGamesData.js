import { useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { loadOnlineSeatTokens } from '../../data/storage.js'

/** Lugares guardados neste aparelho (lidos uma vez por ecrã). */
export function useSeatTokens() {
  const [tokens] = useState(loadOnlineSeatTokens)
  return tokens
}

/** Jogos a decorrer onde estou (conta + lugares deste aparelho). */
export function useMyLiveGames() {
  const tokens = useSeatTokens()
  return useQuery(api.rooms.myLiveGames, { tokens })
}
