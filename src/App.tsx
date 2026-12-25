import { useEffect, useState } from 'react'
import { dueOn } from './ai/mistakes.ts'
import { ComputerScreen } from './screens/ComputerScreen.tsx'
import { FriendScreen } from './screens/FriendScreen.tsx'
import { LocalScreen } from './screens/LocalScreen.tsx'
import { MistakesScreen } from './screens/MistakesScreen.tsx'
import { OgsScreen } from './screens/OgsScreen.tsx'
import { StudyScreen } from './screens/StudyScreen.tsx'
import { useEngine } from './ui/LevelField.tsx'
import { useMistakes, useToday } from './ui/mistakeStore.ts'

const TABS = [
  { path: '', label: 'One screen' },
  { path: 'friend', label: 'With a friend', short: 'Friend' },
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

  const { mistakes, damaged } = useMistakes()
  const due = dueOn(mistakes, useToday()).length
  // Making and practising these needs KataGo, so without it the tab would lead nowhere.
  const showMistakes = useEngine() || mistakes.length || damaged.length || page === 'mistakes'

  return (
    <>
      <header className="top">
        <a className="brand" href="#/">
          <img src="/icon.svg" alt="" width="28" height="28" />
          <span>Go Connector</span>
        </a>
        <nav aria-label="Ways to play and study">
          {TABS.map((t) => (
            <a key={t.path} href={`#/${t.path}`} aria-current={page === t.path ? 'page' : undefined}>
              {t.short ? <><span className="wide">{t.label}</span><span className="narrow">{t.short}</span></> : t.label}
            </a>
          ))}
          {showMistakes && (
            <a href="#/mistakes" aria-current={page === 'mistakes' ? 'page' : undefined}>
              <span className="wide">My mistakes</span><span className="narrow">Mistakes</span>{due > 0 && <span className="count">{due}<span className="sr-only"> due today</span></span>}
            </a>
          )}
        </nav>
      </header>
      <main>
        {page === 'friend' ? <FriendScreen key={id} room={id} />
          : page === 'computer' ? <ComputerScreen />
          : page === 'ogs' ? <OgsScreen gameId={Number(id) || null} signInError={signInError} />
          : page === 'study' ? <StudyScreen />
          : page === 'mistakes' ? <MistakesScreen />
          : <LocalScreen />}
      </main>
    </>
  )
}
