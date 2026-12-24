import type { Game } from './go/game.ts'

/** What the browser asks server/engineApi.ts for, as JSON over POST. */

/** KataGo opponents, weakest first. All but the last imitate people. */
export const KATA_LEVELS = ['casual', 'club', 'advanced', 'expert', 'katago'] as const
export type KataLevel = (typeof KATA_LEVELS)[number]

/** The part of a game the engine needs. The server replays and checks every move. */
export type EngineGame = Pick<Game, 'size' | 'komi' | 'setup' | 'moves'>
export interface MoveRequest { game: EngineGame; level: KataLevel }
export interface AnalysisRequest { game: EngineGame }

export interface Candidate {
  at: number
  /** Points given up compared with the best move. */
  loss: number
  /** How play might continue, starting with this move. */
  line: number[]
}

export interface Analysis {
  /** Points Black is ahead by. Negative when White is ahead. */
  lead: number
  /** Best first. */
  best: Candidate[]
  /** Points the last move gave up, or null when there was no move. */
  lastLoss: number | null
}

/** Sent with /config. Null when the server has no KataGo. */
export type EngineInfo = { human: boolean } | null
