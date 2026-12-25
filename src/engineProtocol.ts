import type { Change, Moment } from './ai/review.ts'
import type { Color } from './go/board.ts'
import type { Game } from './go/game.ts'

/** What the browser asks server/engineApi.ts for, as JSON over POST. */

/** KataGo opponents, weakest first. All but the last imitate people. */
export const KATA_LEVELS = ['casual', 'club', 'advanced', 'expert', 'katago'] as const
export type KataLevel = (typeof KATA_LEVELS)[number]

/** The part of a game the engine needs. The server replays and checks every move. */
export type EngineGame = Pick<Game, 'size' | 'komi' | 'setup' | 'moves'>
export interface MoveRequest { game: EngineGame; level: KataLevel }
export interface AnalysisRequest { game: EngineGame }
/** Answered with an `Estimate`, like the built-in computer's. */
export interface InfluenceRequest { game: EngineGame }
/** `side` is whose moves to look at, or null for both. */
export interface ReviewRequest { game: EngineGame; side: Color | null }
/** A review takes a while, so it answers with one of these per line as it goes. */
export type ReviewMessage = { progress: number } | { moments: Moment[] } | { error: string }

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
  /** The line KataGo preferred to the last move. */
  instead: number[] | null
  /** What the last move changed on the board. */
  change: Change | null
}

/** Sent with /config. Null when the server has no KataGo. */
export type EngineInfo = { human: boolean } | null
