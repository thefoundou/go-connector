import { useEffect, useState } from 'react'
import {
  type AppConfig, type OgsActiveGame, type OgsUser, getActiveGames, getConfig, getUser, isSignedIn, signOut, startSignIn,
} from '../ogs/auth.ts'
import { PastGames } from '../ui/PastGames.tsx'
import { Notice } from '../ui/SetupFields.tsx'
import { OgsGameScreen } from './OgsGameScreen.tsx'

export function OgsScreen({ gameId, signInError }: { gameId: number | null; signInError: string | null }) {
  const [config, setConfig] = useState<AppConfig | null>(null)
  // undefined while we find out who is signed in
  const [user, setUser] = useState<OgsUser | null | undefined>(undefined)
  const [games, setGames] = useState<OgsActiveGame[] | null>(null)
  const [error, setError] = useState<string | null>(signInError)
  const [text, setText] = useState('')

  useEffect(() => {
    let live = true
    const load = async () => {
      setConfig(await getConfig())
      const who = await getUser()
      if (live) setUser(who)
    }
    load().catch((e) => {
      if (!live) return
      setError(e.message)
      setUser(null)
    })
    return () => { live = false }
  }, [])

  useEffect(() => {
    if (!user || gameId) return
    let live = true
    getActiveGames().then((g) => live && setGames(g), (e) => live && setError(e.message))
    return () => { live = false }
  }, [user, gameId])

  if (gameId && config && user !== undefined)
    return <OgsGameScreen key={gameId} id={gameId} origin={config.ogsOrigin} user={user} />

  const wanted = text.match(/\/game\/(?:view\/)?(\d+)/)?.[1] ?? text.trim().match(/^\d+$/)?.[0]

  return (
    <div className="page">
      <h1>Play on OGS</h1>
      <p>Open a game from online-go.com. Sign in to play your own games, or watch any public one.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {user === undefined ? <p>Connecting…</p>
        : user ? (
          <>
            <p>
              Signed in as <strong>{user.username}</strong>.{' '}
              <button className="link" onClick={() => { void signOut(); setUser(null); setGames(null) }}>Sign out</button>
            </p>
            <h2>Games in progress</h2>
            {!games ? <p>Loading…</p>
              : !games.length ? <p>You have no games in progress. Start one on online-go.com and it will show up here.</p>
              : (
                <ul className="games">
                  {games.map((g) => (
                    <li key={g.id}>
                      <a href={`#/ogs/${g.id}`}><strong>{g.opponents}</strong><span>{g.name}, {g.size}×{g.size}</span></a>
                    </li>
                  ))}
                </ul>
              )}
          </>
        ) : config?.ogsClientId ? (
          <button className="primary" onClick={() => startSignIn().catch((e) => setError(e.message))}>
            {isSignedIn() ? 'Sign in again' : 'Sign in with OGS'}
          </button>
        ) : (
          config && <Notice>Signing in is not set up here yet. You can still watch games.</Notice>
        )}
      <form className="join" onSubmit={(e) => { e.preventDefault(); if (wanted) location.hash = `#/ogs/${wanted}` }}>
        <label className="field">
          Game link or number
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="online-go.com/game/12345" autoComplete="off" />
        </label>
        <button disabled={!wanted}>Open</button>
      </form>
      {user && config && <PastGames user={user} origin={config.ogsOrigin} />}
    </div>
  )
}
