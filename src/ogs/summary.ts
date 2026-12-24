/** The final board of a finished OGS game, and how many good moves each side made. */
import { type Color, BLACK, WHITE, other } from '../go/board.ts'
import { type OgsGameData, decodePoints, freeHandicap, fromGameData, ogsPosition } from './game.ts'

export interface Summary {
  size: number
  /** A digit per point: 0 empty, 1 black, 2 white, and 3 or 4 for a black or white stone marked dead. */
  board: string
  /** What `goodMoves` needs, so the moves themselves need not be kept. */
  moves: number
  free: number
  first: Color
  /** Null when OGS has no usable review. Missing when we have not found out. */
  rating?: Rating | null
}

/** The share of good moves, from 0 to 1. */
export interface Rating {
  black: number
  white: number
}

export function summarize(data: OgsGameData): Summary {
  const game = fromGameData(data)
  const { board } = ogsPosition(game)
  const points: number[] = [...board]
  for (const at of decodePoints(game.removed, data.width)) if (points[at]) points[at] += 2
  return {
    size: data.width, board: points.join(''), moves: game.moves.length,
    free: freeHandicap(data), first: data.initial_player === 'white' ? WHITE : BLACK,
    // A colour that breaks the usual order would credit moves to the wrong player.
    ...(game.moves.some((m) => m.color) && { rating: null }),
  }
}

/** Moves that lose less than this many points are good, the same line OGS draws. */
const GOOD = 1.2
/** With fewer moves than this a percentage says nothing. */
const ENOUGH = 10

/**
 * `scores[n]` is how far Black is ahead after n moves, as KataGo sees it. OGS's quick
 * reviews spend little time on each position, so this is only a rough guide.
 */
export function goodMoves(scores: number[], { moves, free, first }: Pick<Summary, 'moves' | 'free' | 'first'>): Rating | null {
  if (scores.length !== moves + 1 || !scores.every(Number.isFinite)) return null
  const count = { [BLACK]: [0, 0], [WHITE]: [0, 0] }
  // Handicap stones are not judged. White plays after them.
  let mover = free ? WHITE : first
  for (let i = free; i < moves; i++) {
    const loss = (scores[i] - scores[i + 1]) * (mover === BLACK ? 1 : -1)
    count[mover][0] += loss < GOOD ? 1 : 0
    count[mover][1]++
    mover = other(mover)
  }
  const [black, white] = [count[BLACK], count[WHITE]]
  return black[1] < ENOUGH || white[1] < ENOUGH ? null : { black: black[0] / black[1], white: white[0] / white[1] }
}
