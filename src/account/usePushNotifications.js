import { useEffect } from 'react'
import { useMutation } from 'convex/react'
import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { api } from '../../convex/_generated/api'
import { useAccount } from './useAccount.js'
import { seatTokenFor } from '../data/storage.js'

/**
 * App iOS com sessão iniciada: pede autorização para notificações e guarda o token
 * na conta, para o servidor avisar "É a tua vez". Tocar na notificação abre o jogo.
 */
export function usePushNotifications(signedIn, onOpenRoom) {
  const savePushToken = useMutation(api.push.savePushToken)

  useEffect(() => {
    if (!signedIn || !Capacitor.isNativePlatform()) return
    let cancelled = false
    const handles = []
    ;(async () => {
      handles.push(
        await PushNotifications.addListener('registration', ({ value }) => {
          savePushToken({ token: value }).catch(() => {})
        }),
        await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
          const roomCode = notification.data?.roomCode
          if (roomCode) onOpenRoom(roomCode)
        }),
      )
      let { receive } = await PushNotifications.checkPermissions()
      if (receive === 'prompt' || receive === 'prompt-with-rationale') {
        receive = (await PushNotifications.requestPermissions()).receive
      }
      if (receive === 'granted' && !cancelled) await PushNotifications.register()
    })().catch(() => {})
    return () => {
      cancelled = true
      handles.forEach((h) => h.remove())
    }
  }, [signedIn, savePushToken, onOpenRoom])
}

/** Montado dentro do AccountProvider: regista as notificações e abre o jogo ao tocar numa. */
export function PushRegistration() {
  const { me } = useAccount()
  usePushNotifications(Boolean(me?.username), openRoom)
  return null
}

function openRoom(roomCode) {
  const token = seatTokenFor(roomCode)
  const base = import.meta.env.BASE_URL
  window.location.assign(`${base}play/${roomCode}${token ? `#t=${encodeURIComponent(token)}` : ''}`)
}
