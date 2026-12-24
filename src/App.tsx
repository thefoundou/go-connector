import { useEffect, useState } from 'react'
import { ComputerScreen } from './screens/ComputerScreen.tsx'
import { FriendScreen } from './screens/FriendScreen.tsx'
import { LocalScreen } from './screens/LocalScreen.tsx'
import { OgsScreen } from './screens/OgsScreen.tsx'
import { StudyScreen } from './screens/StudyScreen.tsx'

const TABS = [
  { path: '', label: 'One screen' },
  { path: 'friend', label: 'With a friend' },
  { path: 'computer', label: 'Computer' },
  { path: 'ogs', label: 'OGS' },
  { path: 'study', label: 'Study' },
]

const readRoute = () => location.hash.replace(/^#\/?/, '').split('/')

export function App({ signInError }: { signInError: string | null }) {
  const [[page, id], setRoute] = useState(readRoute)
  useEffect(() => {
    const update = () => setRoute(readRoute())
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])

  return (
    <>
      <header className="top">
        <a className="brand" href="#/">
          <img src="/icon.svg" alt="" width="28" height="28" />
          Go Connector
        </a>
        <nav aria-label="Ways to play and study">
          {TABS.map((t) => (
            <a key={t.path} href={`#/${t.path}`} aria-current={page === t.path ? 'page' : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        {page === 'friend' ? <FriendScreen key={id} room={id} />
          : page === 'computer' ? <ComputerScreen />
          : page === 'ogs' ? <OgsScreen gameId={Number(id) || null} signInError={signInError} />
          : page === 'study' ? <StudyScreen />
          : <LocalScreen />}
      </main>
    </>
  )
}
