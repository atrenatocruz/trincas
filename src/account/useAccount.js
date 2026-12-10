import { createContext, useContext } from 'react'

/** Sem backend configurado (VITE_CONVEX_URL), a app funciona sem contas. */
export const AccountContext = createContext({ enabled: false, isLoading: false, me: null })

export function useAccount() {
  return useContext(AccountContext)
}
