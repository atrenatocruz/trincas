import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ConvexReactClient } from 'convex/react'
import { ConvexAuthProvider } from '@convex-dev/auth/react'
import './index.css'
import './components/largeText.js' // aplica o modo texto maior logo no arranque
import App from './App.jsx'
import { AccountProvider } from './account/AccountProvider.jsx'
import { PushRegistration } from './account/usePushNotifications.js'
import { AppLock } from './account/appLock.jsx'
import { registerSW } from 'virtual:pwa-register'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'

if (Capacitor.isNativePlatform()) {
  // App iOS: os ficheiros vêm dentro da app (sem service worker); texto claro na barra de estado.
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
} else {
  // Quando há uma versão nova, a app atualiza-se e recarrega sozinha (sem ficar presa à antiga).
  registerSW({ immediate: true })
}

const convexUrl = import.meta.env.VITE_CONVEX_URL

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {convexUrl ? (
      <ConvexAuthProvider client={new ConvexReactClient(convexUrl)}>
        <AccountProvider>
          <PushRegistration />
          <App />
        </AccountProvider>
      </ConvexAuthProvider>
    ) : (
      <App />
    )}
    <AppLock />
  </StrictMode>,
)
