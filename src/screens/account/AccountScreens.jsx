import { useState } from 'react'
import { useAuthActions } from '@convex-dev/auth/react'
import { useAccount } from '../../account/useAccount.js'
import { AuthScreen } from './AuthScreen.jsx'
import { ProfileEditScreen } from './ProfileEditScreen.jsx'
import { ProfileScreen } from './ProfileScreen.jsx'

/** Login → (onboarding) → perfil. Só montado quando há backend. */
export function AccountScreens({ onExit }) {
  const { me, isLoading } = useAccount()
  const { signOut } = useAuthActions()
  const [editing, setEditing] = useState(false)

  if (isLoading) {
    return <p className="pt-24 text-center font-body text-paper/70">A carregar…</p>
  }
  if (!me) return <AuthScreen onBack={onExit} />

  function handleSignOut() {
    onExit()
    void signOut()
  }

  if (!me.username) {
    return <ProfileEditScreen me={me} isOnboarding onDone={() => {}} onSignOut={handleSignOut} />
  }
  if (editing) return <ProfileEditScreen me={me} onDone={() => setEditing(false)} />
  return <ProfileScreen me={me} onBack={onExit} onEdit={() => setEditing(true)} onSignOut={handleSignOut} />
}
