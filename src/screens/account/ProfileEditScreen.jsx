import { BackButton } from '../../components/BackButton.jsx'
import { useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { PillButton } from '../../components/PillButton.jsx'
import { Avatar } from '../../account/Avatar.jsx'
import { publicUrl } from '../../account/publicUrl.js'
import { friendlyError } from '../../account/errors.js'

const INPUT =
  'w-full rounded-lg border border-ink/15 bg-white px-4 py-3 font-body text-base text-ink placeholder:text-ink-soft/50 focus:border-garnet focus:outline-none'
const PHOTO_SIZE = 512

/** Corta ao centro em quadrado e reduz para JPEG — as fotos do telemóvel são enormes. */
async function toSquareJpeg(file) {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const out = Math.min(side, PHOTO_SIZE)
  const canvas = document.createElement('canvas')
  canvas.width = out
  canvas.height = out
  canvas
    .getContext('2d')
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out)
  bitmap.close()
  return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
}

/**
 * Editar perfil. Com `isOnboarding`, é o passo obrigatório depois de criar conta
 * (o username é o que os amigos usam para te juntar a um jogo).
 */
export function ProfileEditScreen({ me, isOnboarding = false, onDone, onSignOut }) {
  const updateProfile = useMutation(api.users.updateProfile)
  const generateUploadUrl = useMutation(api.users.generatePhotoUploadUrl)
  const setPhoto = useMutation(api.users.setPhoto)
  const fileInput = useRef(null)
  const [name, setName] = useState(me.name ?? '')
  const [username, setUsername] = useState(me.username ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)

  async function handlePhoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setPhotoBusy(true)
    try {
      const blob = await toSquareJpeg(file)
      const url = await generateUploadUrl()
      const res = await fetch(publicUrl(url), { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob })
      if (!res.ok) throw new Error('upload failed')
      const { storageId } = await res.json()
      await setPhoto({ storageId })
    } catch (err) {
      setError(friendlyError(err, 'Não foi possível carregar a foto.'))
    } finally {
      setPhotoBusy(false)
    }
  }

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
        {isOnboarding ? <span /> : <BackButton onClick={onDone}>Voltar</BackButton>}
        {isOnboarding && <PillButton onClick={onSignOut}>Terminar sessão</PillButton>}
      </div>

      <header className="mt-6 text-center">
        <h1 className="font-display text-3xl font-bold text-paper">
          {isOnboarding ? 'O teu perfil' : 'Editar perfil'}
        </h1>
        {isOnboarding && (
          <p className="mt-2 font-body text-paper/70">
            Escolhe um @username para os teus amigos te adicionarem aos jogos.
          </p>
        )}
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
          {busy ? 'A guardar…' : isOnboarding ? 'Continuar' : 'Guardar'}
        </button>
      </form>
    </div>
  )
}
