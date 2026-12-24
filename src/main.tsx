import '@fontsource/zen-kaku-gothic-new/latin-400.css'
import '@fontsource/zen-kaku-gothic-new/latin-700.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { finishSignIn } from './ogs/auth.ts'

let signInError: string | null = null
if (location.pathname === '/ogs-callback') {
  const { search } = location
  // Drop the one-time code from the address bar and history straight away.
  history.replaceState(null, '', '/#/ogs')
  try {
    await finishSignIn(search)
  } catch (e) {
    signInError = (e as Error).message
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App signInError={signInError} />
  </StrictMode>,
)
