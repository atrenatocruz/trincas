import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { publicUrl } from './publicUrl.js'
import { friendlyError } from './errors.js'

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

/** Carregar a foto de perfil a partir de um <input type="file">. `onError` recebe a mensagem. */
export function usePhotoUpload(onError) {
  const generateUploadUrl = useMutation(api.users.generatePhotoUploadUrl)
  const setPhoto = useMutation(api.users.setPhoto)
  const [photoBusy, setPhotoBusy] = useState(false)

  async function handlePhoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    onError('')
    setPhotoBusy(true)
    try {
      const blob = await toSquareJpeg(file)
      const url = await generateUploadUrl()
      const res = await fetch(publicUrl(url), { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob })
      if (!res.ok) throw new Error('upload failed')
      const { storageId } = await res.json()
      await setPhoto({ storageId })
    } catch (err) {
      onError(friendlyError(err, 'Não foi possível carregar a foto.'))
    } finally {
      setPhotoBusy(false)
    }
  }

  return { photoBusy, handlePhoto }
}
