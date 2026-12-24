/** Thrown by a job that OGS turned away for asking too often. */
export class TooFast extends Error {}

interface Job {
  run: () => Promise<void>
  tries: number
}

/**
 * Runs jobs one at a time, a few straight away and then about one a second,
 * because OGS refuses requests that come too fast. Urgent jobs go first.
 */
export class Pacer {
  private urgent: Job[] = []
  private later: Job[] = []
  private busy = false
  private tokens: number
  private refilled = Date.now()
  private readonly burst: number
  private readonly every: number
  private readonly pause: number

  constructor(burst = 8, every = 1100, pause = 30_000) {
    this.tokens = this.burst = burst
    this.every = every
    this.pause = pause
  }

  /** Returns a way to drop the job if it has not started. */
  add(run: () => Promise<void>, urgent: boolean): () => void {
    const job = { run, tries: 0 }
    const list = urgent ? this.urgent : this.later
    list.push(job)
    void this.work()
    return () => {
      const at = list.indexOf(job)
      if (at >= 0) list.splice(at, 1)
    }
  }

  private async work() {
    if (this.busy) return
    this.busy = true
    while (this.urgent.length || this.later.length) {
      const now = Date.now()
      this.tokens = Math.min(this.burst, this.tokens + (now - this.refilled) / this.every)
      this.refilled = now
      if (this.tokens < 1) {
        await wait(Math.ceil((1 - this.tokens) * this.every))
        // The list may have changed while waiting.
        continue
      }
      this.tokens--
      const list = this.urgent.length ? this.urgent : this.later
      const job = list.shift()!
      try {
        await job.run()
      } catch (e) {
        if (!(e instanceof TooFast)) continue
        if (++job.tries < 3) list.unshift(job)
        await wait(this.pause)
      }
    }
    this.busy = false
  }
}

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
