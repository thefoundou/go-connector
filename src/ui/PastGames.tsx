import { useEffect, useRef, useState } from 'react'
import { BLACK, colorName } from '../go/board.ts'
import { type OgsUser, getPastGames } from '../ogs/auth.ts'
import type { PastGame } from '../ogs/history.ts'
import { findSummary } from '../ogs/summaries.ts'
import type { Rating, Summary } from '../ogs/summary.ts'
import { MiniBoard } from './MiniBoard.tsx'

interface Loaded {
  userId: number
  games: PastGame[]
  pages: number
  more: boolean
}

/** Kept while the page is open, so coming back from a game does not lose the longer list. */
let kept: Loaded | null = null

export function PastGames({ user, origin }: { user: OgsUser; origin: string }) {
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
        <>
          <p className="sub">
            Good moves lost less than about a point, going by OGS’s automatic KataGo review. Most are quick reviews,
            so take it as a rough guide. Not every game has one.
          </p>
          <ul className="games past">
            {loaded.games.map((g) => <Row key={g.id} game={g} origin={origin} />)}
          </ul>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {busy && !loaded ? <p>Loading…</p>
        : (error || loaded?.more) && <button disabled={busy} onClick={loadMore}>{busy ? 'Loading…' : error ? 'Try again' : 'Show more'}</button>}
    </>
  )
}

function Row({ game: g, origin }: { game: PastGame; origin: string }) {
  const [summary, setSummary] = useState<Summary | null>(null)
  const row = useRef<HTMLLIElement>(null)
  const [visible, setVisible] = useState(false)
  // Only rows on screen ask OGS for anything.
  useEffect(() => {
    const watcher = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '200px' })
    watcher.observe(row.current!)
    return () => watcher.disconnect()
  }, [])
  useEffect(() => {
    if (visible) return findSummary(origin, { id: g.id, ended: g.ended, rated: !g.cancelled }, setSummary)
  }, [visible, origin, g])

  return (
    <li ref={row}>
      <a href={`#/ogs/${g.id}`}>
        <MiniBoard summary={summary} />
        <span className="about">
          <strong>{g.title}</strong>
          <span>{g.result}{g.side && `, playing ${colorName(g.side)}`}</span>
          <span>{new Date(g.ended).toLocaleDateString(undefined, { dateStyle: 'medium' })}, {g.size}</span>
          {summary?.rating && <span>Good moves: {ratingText(summary.rating, g.side)}</span>}
        </span>
      </a>
    </li>
  )
}

function ratingText({ black, white }: Rating, side: PastGame['side']): string {
  const percent = (n: number) => `${Math.round(n * 100)}%`
  if (!side) return `Black ${percent(black)}, White ${percent(white)}`
  const [you, them] = side === BLACK ? [black, white] : [white, black]
  return `you ${percent(you)}, them ${percent(them)}`
}
