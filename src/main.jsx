import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ConvexReactClient } from 'convex/react'
import { ConvexAuthProvider } from '@convex-dev/auth/react'
import './index.css'
import App from './App.jsx'
import { AccountProvider } from './account/AccountProvider.jsx'
import { registerSW } from 'virtual:pwa-register'

// Quando há uma versão nova, a app atualiza-se e recarrega sozinha (sem ficar presa à antiga).
registerSW({ immediate: true })

const convexUrl = import.meta.env.VITE_CONVEX_URL

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {convexUrl ? (
      <ConvexAuthProvider client={new ConvexReactClient(convexUrl)}>
        <AccountProvider>
          <App />
        </AccountProvider>
      </ConvexAuthProvider>
    ) : (
      <App />
    )}
  </StrictMode>,
)
