/**
 * Fetches game summaries straight from OGS, not through our server: OGS limits how
 * often one address may ask, and all visitors would share the server's.
 */
import { Pacer, TooFast } from './pacer.ts'
import { type Summary, goodMoves, summarize } from './summary.ts'

const SAVED = 'ogs-summaries'
const pacer = new Pacer()
/** Finished games do not change, so each is fetched once and kept. */
let known: Record<string, Summary> | null = null

function load(): Record<string, Summary> {
  if (known) return known
  try {
    known = JSON.parse(localStorage.getItem(SAVED) ?? '{}')
  } catch {
    // Damaged. It can all be fetched again.
  }
  return (known ??= {})
}

function keep(id: number, summary: Summary) {
  load()[id] = summary
  try {
    localStorage.setItem(SAVED, JSON.stringify(known))
  } catch {
    // Full. They still last until the page closes.
  }
}

export function forgetSummaries() {
  known = {}
  localStorage.removeItem(SAVED)
}

async function get(url: string): Promise<any> {
  const r = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (r.status === 429) throw new TooFast()
  if (!r.ok) throw new Error(`OGS answered with an error (${r.status}).`)
  return r.json()
}

/**
 * Finds the summary of a game: the board first, then the rating if `rated`.
 * Private games stay unknown. Returns a way to stop.
 */
export function findSummary(origin: string, game: { id: number; ended: string; rated: boolean }, found: (s: Summary) => void): () => void {
  let live = true
  let drop = () => {}
  const done = (s: Summary) => {
    keep(game.id, s)
    if (live) found(s)
  }
  const rate = (s: Summary) => {
    if (!live || !game.rated || s.rating !== undefined) return
    drop = pacer.add(async () => {
      const review = await findReview(origin, game.id)
      if (review) {
        const scores = await reviewScores(origin, game.id, review)
        // No answer is not the same as no review, so ask again another time.
        if (scores) done({ ...s, rating: goodMoves(scores, s) })
      }
      // OGS may still be working on the review of a game that has just ended.
      else if (Date.now() - Date.parse(game.ended) > 3_600_000) done({ ...s, rating: null })
    }, false)
  }
  const old = load()[game.id]
  if (old) {
    found(old)
    rate(old)
  } else
    drop = pacer.add(async () => {
      const s = summarize((await get(`${origin}/api/v1/games/${game.id}`)).gamedata)
      done(s)
      rate(s)
    }, true)
  return () => {
    live = false
    drop()
  }
}

interface Review {
  id: number
  uuid: string
}

async function findReview(origin: string, gameId: number): Promise<Review | undefined> {
  const reviews: any[] = await get(`${origin}/api/v1/games/${gameId}/ai_reviews`)
  const usable = reviews.filter((r) => String(r.engine).startsWith('katago'))
  return usable.find((r) => r.type === 'full') ?? usable.find((r) => r.type === 'fast')
}

/**
 * How far Black is ahead after each move of a finished game, or null when OGS has no
 * review. Stays silent when OGS does not answer. Returns a way to stop.
 */
export function findScores(origin: string, gameId: number, found: (scores: number[] | null) => void): () => void {
  let live = true
  const drop = pacer.add(async () => {
    const review = await findReview(origin, gameId)
    const scores = review && (await reviewScores(origin, gameId, review))
    if (live && (scores || !review)) found(scores ?? null)
  }, true)
  return () => {
    live = false
    drop()
  }
}

/** The review server for each OGS site. Both are in public/_headers too. */
export const reviewServer = (origin: string) =>
  origin.includes('beta.') ? 'wss://beta-ai.online-go.com/ws' : 'wss://ai.online-go.com/ws'

/** How far Black is ahead after each move, or null when the review server does not say. */
function reviewScores(origin: string, gameId: number, review: Review): Promise<number[] | null> {
  return new Promise((ok) => {
    const ws = new WebSocket(reviewServer(origin))
    const finish = (scores: number[] | null) => {
      clearTimeout(timer)
      ws.close()
      ok(scores)
    }
    const timer = setTimeout(() => finish(null), 8000)
    ws.onopen = () => ws.send(JSON.stringify(['ai-review-connect', { uuid: review.uuid, game_id: gameId, ai_review_id: review.id }]))
    ws.onerror = ws.onclose = () => finish(null)
    ws.onmessage = (e) => {
      const [event, data] = JSON.parse(e.data)
      if (event === review.uuid && Array.isArray(data?.metadata?.scores)) finish(data.metadata.scores)
    }
  })
}
