import { useEffect, useState } from 'react'
import { colorName } from '../go/board.ts'
import { type OgsUser, getPastGames } from '../ogs/auth.ts'
import type { PastGame } from '../ogs/history.ts'

interface Loaded {
  userId: number
  games: PastGame[]
  pages: number
  more: boolean
}

/** Kept while the page is open, so coming back from a game does not lose the longer list. */
let kept: Loaded | null = null

export function PastGames({ user }: { user: OgsUser }) {
  const [loaded, setLoaded] = useState(kept?.userId === user.id ? kept : null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const keep = (l: Loaded) => setLoaded((kept = l))

  useEffect(() => {
    let live = true
    getPastGames(user.id, 1).then(({ games, more }) => {
      if (!live) return
      // A game has ended since, so the pages no longer line up. Start again.
      if (kept?.userId !== user.id || kept.games[0]?.id !== games[0]?.id) keep({ userId: user.id, games, pages: 1, more })
      setBusy(false)
    }, (e) => {
      if (!live) return
      setError(e.message)
      setBusy(false)
    })
    return () => { live = false }
  }, [user.id])

  const loadMore = async () => {
    setBusy(true)
    setError(null)
    try {
      const page = (loaded?.pages ?? 0) + 1
      const { games, more } = await getPastGames(user.id, page)
      const old = loaded?.games ?? []
      const known = new Set(old.map((g) => g.id))
      keep({ userId: user.id, games: [...old, ...games.filter((g) => !known.has(g.id))], pages: page, more })
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <>
      <h2>Previous games</h2>
      {loaded && !loaded.games.length && <p>Your finished games will show up here.</p>}
      {loaded && loaded.games.length > 0 && (
        <ul className="games">
          {loaded.games.map((g) => (
            <li key={g.id}>
              <a href={`#/ogs/${g.id}`}>
                <strong>{g.title}</strong>
                <span>{g.result}{g.side && `, playing ${colorName(g.side)}`}</span>
                <span>{new Date(g.ended).toLocaleDateString(undefined, { dateStyle: 'medium' })}, {g.size}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {busy && !loaded ? <p>Loading…</p>
        : (error || loaded?.more) && <button disabled={busy} onClick={loadMore}>{busy ? 'Loading…' : error ? 'Try again' : 'Show more'}</button>}
    </>
  )
}
