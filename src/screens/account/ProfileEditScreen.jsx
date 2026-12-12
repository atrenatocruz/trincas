import { BackButton } from '../../components/BackButton.jsx'
import { useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { Avatar } from '../../account/Avatar.jsx'
import { usePhotoUpload } from '../../account/usePhotoUpload.js'
import { friendlyError } from '../../account/errors.js'

const INPUT =
  'w-full rounded-lg border border-ink/15 bg-white px-4 py-3 font-body text-base text-ink placeholder:text-ink-soft/50 focus:border-garnet focus:outline-none'

/** Editar perfil (o registo novo faz isto em passos: OnboardingScreen). */
export function ProfileEditScreen({ me, onDone }) {
  const updateProfile = useMutation(api.users.updateProfile)
  const fileInput = useRef(null)
  const [name, setName] = useState(me.name ?? '')
  const [username, setUsername] = useState(me.username ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { photoBusy, handlePhoto } = usePhotoUpload(setError)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await updateProfile({ name, username })
      onDone()
    } catch (err) {
      setError(friendlyError(err))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-screen-safe max-w-md flex-col px-6 py-6">
      <div className="flex min-h-9 items-center justify-between">
        <BackButton onClick={onDone}>Voltar</BackButton>
      </div>

      <header className="mt-6 text-center">
        <h1 className="font-display text-3xl font-bold text-paper">Editar perfil</h1>
      </header>

      <form onSubmit={handleSubmit} className="mt-6 rounded-card bg-paper p-6 shadow-stack">
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={photoBusy}
            aria-label="Mudar foto"
            className="relative rounded-full"
          >
            <Avatar name={name} imageUrl={me.imageUrl} size="lg" className={photoBusy ? 'opacity-50' : ''} />
            <span className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-garnet text-paper shadow-card">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
            </span>
          </button>
          <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
          <p className="mt-3 font-body text-xs text-ink-soft">
            {photoBusy ? 'A carregar foto…' : 'Toca para mudar a foto'}
          </p>
        </div>

        <label className="mt-6 block font-body text-sm font-medium text-ink-soft" htmlFor="profile-name">
          Nome
        </label>
        <input
          id="profile-name"
          type="text"
          autoComplete="name"
          required
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`mt-1 ${INPUT}`}
        />

        <label className="mt-4 block font-body text-sm font-medium text-ink-soft" htmlFor="profile-username">
          Username
        </label>
        <div className="relative mt-1">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-body text-base text-ink-soft">
            @
          </span>
          <input
            id="profile-username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            maxLength={21}
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            className={`${INPUT} pl-8`}
          />
        </div>
        <p className="mt-1 font-body text-xs text-ink-soft">3–20 caracteres: letras, números, "_" ou ".".</p>

        {error && (
          <p role="alert" className="mt-3 font-body text-sm font-medium text-garnet">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy || photoBusy} className="mt-6 btn-primary">
          {busy ? 'A guardar…' : 'Guardar'}
        </button>
      </form>
    </div>
  )
}
