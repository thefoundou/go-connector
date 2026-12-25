import type { Game } from '../go/game.ts'
import type { Color } from '../go/board.ts'
import { type Analysis, type EngineGame, type KataLevel, type ReviewMessage, KATA_LEVELS } from '../engineProtocol.ts'
import type { Level, Reply } from './engine.ts'
import type { Estimate } from './estimate.ts'
import type { Moment } from './review.ts'
import type { Job, JobResult } from './worker.ts'

/** Any computer opponent: the built-in one in this browser, or KataGo on the server. */
export type AnyLevel = Level | KataLevel
export const isKata = (level: AnyLevel): level is KataLevel => (KATA_LEVELS as readonly string[]).includes(level)

const post = (path: string, body: object, signal: AbortSignal) =>
  fetch(`/engine/${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal,
  })

/** Ask the server's KataGo. Throws an Error with a message for the player. */
async function askServer<T>(path: string, body: object, signal: AbortSignal): Promise<T> {
  let r: Response
  let data: { error?: string } | null
  try {
    r = await post(path, body, signal)
    data = await r.json().catch(() => null)
  } catch {
    throw new Error('Could not reach the server.')
  }
  if (!r.ok || !data) throw new Error(data?.error ?? 'The server did not answer.')
  return data as T
}

/** Like askServer, for an answer that arrives a line at a time. */
async function askForReview(body: object, signal: AbortSignal, onProgress: (share: number) => void): Promise<Moment[]> {
  let rest = ''
  try {
    const r = await post('review', body, signal)
    const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader()
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      const lines = (rest + value).split('\n')
      rest = lines.pop()!
      for (const line of lines) {
        const m = JSON.parse(line) as ReviewMessage
        if ('progress' in m) onProgress(m.progress)
        else rest = line
      }
    }
  } catch {
    throw new Error('Could not reach the server.')
  }
  const last = (() => {
    try {
      return JSON.parse(rest) as ReviewMessage
    } catch {
      return null
    }
  })()
  if (last && 'moments' in last) return last.moments
  throw new Error(last && 'error' in last ? last.error : 'The server did not answer.')
}

const forServer = ({ size, komi, setup, moves }: Game): EngineGame => ({ size, komi, setup, moves })

/** Asks a computer player, off the main thread. `stop` abandons whatever it is thinking about. */
export class Thinker {
  private worker: Worker | null = null
  private request: AbortController | null = null
  private nextId = 0

  private ask(make: (id: number) => Job, done: (r: JobResult) => void) {
    this.stop()
    const id = ++this.nextId
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (e: MessageEvent<JobResult>) => {
      if (e.data.id === id) done(e.data)
    }
    this.worker.postMessage(make(id))
  }

  private fromServer<T>(ask: (signal: AbortSignal) => Promise<T>, done: (r: T) => void, fail: (message: string) => void) {
    this.stop()
    const request = (this.request = new AbortController())
    ask(request.signal).then(
      (r) => request.signal.aborted || done(r),
      (e: Error) => request.signal.aborted || fail(e.message),
    )
  }

  move(game: Game, level: AnyLevel, done: (reply: Reply) => void, fail: (message: string) => void) {
    if (isKata(level)) this.fromServer((s) => askServer<Reply>('move', { game: forServer(game), level }, s), done, fail)
    else this.ask((id) => ({ id, game, job: 'move', level }), (r) => r.reply && done(r.reply))
  }

  analyse(game: Game, done: (analysis: Analysis) => void, fail: (message: string) => void) {
    this.fromServer((s) => askServer<Analysis>('analysis', { game: forServer(game) }, s), done, fail)
  }

  review(
    game: Game, side: Color | null,
    onProgress: (share: number) => void, done: (moments: Moment[]) => void, fail: (message: string) => void,
  ) {
    this.fromServer((s) => askForReview({ game: forServer(game), side }, s, onProgress), done, fail)
  }

  dead(game: Game, done: (dead: number[]) => void) {
    this.ask((id) => ({ id, game, job: 'dead' }), (r) => r.dead && done(r.dead))
  }

  /** Always the built-in computer, so it works without a server. */
  estimate(game: Game, done: (estimate: Estimate) => void) {
    this.ask((id) => ({ id, game, job: 'estimate' }), (r) => r.estimate && done(r.estimate))
  }

  /** KataGo's version of the same. */
  influence(game: Game, done: (estimate: Estimate) => void, fail: (message: string) => void) {
    this.fromServer((s) => askServer<Estimate>('influence', { game: forServer(game) }, s), done, fail)
  }

  stop() {
    this.worker?.terminate()
    this.worker = null
    this.request?.abort()
    this.request = null
  }
}
