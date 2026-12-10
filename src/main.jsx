import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ConvexReactClient } from 'convex/react'
import { ConvexAuthProvider } from '@convex-dev/auth/react'
import './index.css'
import App from './App.jsx'
import { AccountProvider } from './account/AccountProvider.jsx'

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
