import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, readdirSync, realpathSync } from 'node:fs'
import { delimiter, dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

export interface KatagoPaths {
  /** The program, then any arguments that come before KataGo's own. */
  command: string[]
  model: string
  humanModel?: string
}

/** A reason the player can be shown. */
export class EngineError extends Error {}

/** The fields this app reads. See KataGo's docs/Analysis_Engine.md. */
export interface KataResult {
  turnNumber: number
  rootInfo: { scoreLead: number; winrate: number; visits: number }
  moveInfos: { move: string; visits: number; scoreLead: number; pv: string[] }[]
  humanPolicy?: number[]
  /** Who KataGo expects to own each point: 1 for Black, -1 for White. */
  ownership?: number[]
}

const CONFIG = fileURLToPath(new URL('./katago.cfg', import.meta.url))
/** Enough for a few people at once. More would only make everyone wait. */
const MAX_WAITING = 8
const ANSWER_MS = 60_000
/** KataGo holds about 1 GB of memory, so it does not stay loaded for nothing. */
const IDLE_MS = 10 * 60_000

/** Find KataGo and its networks from the environment, or where Homebrew puts them. */
export function findKatago(env: NodeJS.ProcessEnv): KatagoPaths | null {
  const dirs = [...(env.PATH ?? '').split(delimiter), '/opt/homebrew/bin', '/usr/local/bin']
  const program = env.KATAGO_PATH || dirs.filter(Boolean).map((d) => join(d, 'katago')).find((f) => existsSync(f))
  if (!program || !existsSync(program)) return null

  let model = env.KATAGO_MODEL
  if (!model) {
    const share = join(dirname(realpathSync(program)), '../share/katago')
    const name = existsSync(share) && readdirSync(share).filter((f) => /^kata1-.*\.bin\.gz$/.test(f)).sort().at(-1)
    if (name) model = join(share, name)
  }
  if (!model || !existsSync(model)) return null

  const human = resolve(env.KATAGO_HUMAN_MODEL || 'models/b18c384nbt-humanv0.bin.gz')
  return { command: [program], model, humanModel: existsSync(human) ? human : undefined }
}

interface Waiting {
  results: KataResult[]
  expected: number
  /** Called after each result, with how many have arrived. */
  progress: (count: number) => void
  done: (results: KataResult[]) => void
  fail: (e: Error) => void
}

/** One KataGo process, started when first needed and restarted if it stops. */
export class Katago {
  readonly human: boolean
  private readonly paths: KatagoPaths
  private child: ChildProcess | null = null
  private waiting = new Map<string, Waiting>()
  private nextId = 0
  private idle: NodeJS.Timeout | undefined

  constructor(paths: KatagoPaths) {
    this.paths = paths
    this.human = Boolean(paths.humanModel)
  }

  /** Send one query and wait for all its results. Aborting `signal` stops the search. */
  query(
    query: { analyzeTurns?: number[] } & Record<string, unknown>,
    signal?: AbortSignal, onProgress?: (count: number) => void,
  ): Promise<KataResult[]> {
    if (this.waiting.size >= MAX_WAITING)
      return Promise.reject(new EngineError('KataGo is busy. Try again in a moment.'))
    const id = String(this.nextId++)
    clearTimeout(this.idle)

    return new Promise<KataResult[]>((ok, bad) => {
      const settle = () => {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onAbort)
        this.waiting.delete(id)
        if (!this.waiting.size) this.idle = setTimeout(() => this.stop(), IDLE_MS).unref()
      }
      const fail = (e: Error) => {
        settle()
        bad(e)
      }
      const giveUp = (message: string) => {
        this.send({ id: `stop-${id}`, action: 'terminate', terminateId: id })
        fail(new EngineError(message))
      }
      const onAbort = () => giveUp('Stopped.')
      const timer = setTimeout(() => giveUp('KataGo took too long to answer.'), ANSWER_MS)
      this.waiting.set(id, {
        results: [], expected: query.analyzeTurns?.length ?? 1, fail,
        progress: (count) => {
          // A long query is fine as long as answers keep coming.
          timer.refresh()
          onProgress?.(count)
        },
        done: (r) => {
          settle()
          ok(r)
        },
      })
      if (signal?.aborted) return onAbort()
      signal?.addEventListener('abort', onAbort)
      this.send({ ...query, id })
    })
  }

  stop() {
    clearTimeout(this.idle)
    this.child?.kill()
  }

  private send(message: object) {
    this.child ??= this.start()
    this.child.stdin!.write(`${JSON.stringify(message)}\n`)
  }

  private start(): ChildProcess {
    const { command: [program, ...args], model, humanModel } = this.paths
    const child = spawn(program, [
      ...args, 'analysis', '-config', CONFIG, '-model', model,
      ...(humanModel ? ['-human-model', humanModel] : []), '-quit-without-waiting',
    ])
    let log = ''
    child.stderr.on('data', (d) => (log = (log + d).slice(-2000)))
    createInterface({ input: child.stdout }).on('line', (line) => this.receive(line))

    const ended = (why: string) => {
      if (this.child !== child) return
      this.child = null
      if (!this.waiting.size) return
      console.error(`KataGo stopped (${why}). ${log}`)
      for (const w of [...this.waiting.values()]) w.fail(new EngineError('KataGo stopped unexpectedly. Try again.'))
    }
    child.on('error', (e) => ended(e.message))
    child.on('exit', (code, sig) => ended(`${sig ?? code}`))
    // Writing to a process that just ended fails here as well as in 'exit'.
    child.stdin.on('error', () => {})
    return child
  }

  private receive(line: string) {
    let m: KataResult & { id?: string; error?: string; warning?: string; noResults?: boolean }
    try {
      m = JSON.parse(line)
    } catch {
      return
    }
    if (m.warning) return console.error(`KataGo warning: ${line.slice(0, 500)}`)
    const w = this.waiting.get(m.id ?? '')
    // Late answers to a query that was stopped.
    if (!w || m.noResults) return
    if (m.error) {
      console.error(`KataGo error: ${line.slice(0, 500)}`)
      return w.fail(new EngineError('KataGo could not read this position.'))
    }
    w.results.push(m)
    w.progress(w.results.length)
    if (w.results.length === w.expected) w.done(w.results.sort((a, b) => a.turnNumber - b.turnNumber))
  }
}
