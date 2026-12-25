import type { Game } from '../go/game.ts'
import { type Level, type Reply, chooseMove, estimateDead } from './engine.ts'
import { type Estimate, estimate } from './estimate.ts'

export type Job = { id: number; game: Game } & ({ job: 'move'; level: Level } | { job: 'dead' | 'estimate' })
export type JobResult = { id: number; reply?: Reply; dead?: number[]; estimate?: Estimate }

self.onmessage = (e: MessageEvent<Job>) => {
  const { id, game } = e.data
  const out: JobResult =
    e.data.job === 'move' ? { id, reply: chooseMove(game, e.data.level) }
    : e.data.job === 'estimate' ? { id, estimate: estimate(game) }
    : { id, dead: estimateDead(game) }
  self.postMessage(out)
}
