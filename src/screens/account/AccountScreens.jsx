import { useState } from 'react'
import { useAuthActions } from '@convex-dev/auth/react'
import { useMutation } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { useAccount } from '../../account/useAccount.js'
import { AuthScreen } from './AuthScreen.jsx'
import { ProfileEditScreen } from './ProfileEditScreen.jsx'
import { OnboardingScreen } from './OnboardingScreen.jsx'
import { FriendsScreen } from './FriendsScreen.jsx'
import { ProfileScreen } from './ProfileScreen.jsx'

/** Login → (onboarding) → perfil. Só montado quando há backend. */
export function AccountScreens({ onExit }) {
  const { me, isLoading } = useAccount()
  const { signOut } = useAuthActions()
  const [editing, setEditing] = useState(false)
  const [friends, setFriends] = useState(false)
  const deleteAccount = useMutation(api.users.deleteAccount)

  if (isLoading) {
    return <p className="pt-24 text-center font-body text-paper/70">A carregar…</p>
  }
  if (!me) return <AuthScreen onBack={onExit} />

  function handleSignOut() {
    onExit()
    void signOut()
  }

  async function handleDeleteAccount() {
    await deleteAccount({})
    onExit()
    void signOut()
  }

  if (!me.username) {
    return <OnboardingScreen me={me} onSignOut={handleSignOut} />
  }
  if (editing) return <ProfileEditScreen me={me} onDone={() => setEditing(false)} />
  if (friends) return <FriendsScreen onBack={() => setFriends(false)} />
  return (
    <ProfileScreen
      me={me}
      onBack={onExit}
      onEdit={() => setEditing(true)}
      onFriends={() => setFriends(true)}
      onSignOut={handleSignOut}
      onDeleteAccount={handleDeleteAccount}
    />
  )
}
