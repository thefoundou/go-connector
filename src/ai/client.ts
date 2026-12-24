import type { Game } from '../go/game.ts'
import { type Analysis, type EngineGame, type KataLevel, KATA_LEVELS } from '../engineProtocol.ts'
import type { Level, Reply } from './engine.ts'
import type { Job, JobResult } from './worker.ts'

/** Any computer opponent: the built-in one in this browser, or KataGo on the server. */
export type AnyLevel = Level | KataLevel
export const isKata = (level: AnyLevel): level is KataLevel => (KATA_LEVELS as readonly string[]).includes(level)

/** Ask the server's KataGo. Throws an Error with a message for the player. */
async function askServer<T>(path: string, body: object, signal: AbortSignal): Promise<T> {
  let r: Response
  let data: { error?: string } | null
  try {
    r = await fetch(`/engine/${path}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal,
    })
    data = await r.json().catch(() => null)
  } catch {
    throw new Error('Could not reach the server.')
  }
  if (!r.ok || !data) throw new Error(data?.error ?? 'The server did not answer.')
  return data as T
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

  private fromServer<T>(path: string, body: object, done: (r: T) => void, fail: (message: string) => void) {
    this.stop()
    const request = (this.request = new AbortController())
    askServer<T>(path, body, request.signal).then(
      (r) => request.signal.aborted || done(r),
      (e: Error) => request.signal.aborted || fail(e.message),
    )
  }

  move(game: Game, level: AnyLevel, done: (reply: Reply) => void, fail: (message: string) => void) {
    if (isKata(level)) this.fromServer('move', { game: forServer(game), level }, done, fail)
    else this.ask((id) => ({ id, game, job: 'move', level }), (r) => r.reply && done(r.reply))
  }

  analyse(game: Game, done: (analysis: Analysis) => void, fail: (message: string) => void) {
    this.fromServer('analysis', { game: forServer(game) }, done, fail)
  }

  dead(game: Game, done: (dead: number[]) => void) {
    this.ask((id) => ({ id, game, job: 'dead' }), (r) => r.dead && done(r.dead))
  }

  stop() {
    this.worker?.terminate()
    this.worker = null
    this.request?.abort()
    this.request = null
  }
}
