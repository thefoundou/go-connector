import { type Board, type Color, BLACK } from '../go/board.ts'
import { areaOf, group } from '../go/tactics.ts'

/** A move that gave up points. `move` counts from 1, as players do. */
export interface Moment {
  move: number
  loss: number
  /** KataGo's line instead of this move, and its line punishing it. */
  better?: number[]
  reply?: number[]
  change?: Change | null
}

/** What KataGo expects to be different after a move, for the player who made it. An estimate, not a fact. */
export interface Change {
  /** Stones whose fate turned against that player. May be empty. */
  stones: number[]
  /** Whether they are the player's own stones, now expected to die, or the opponent's, now expected to live. */
  own: boolean
  /** The part of the board where most of the loss is, or null when it is spread out. */
  area: string | null
}

/** Smaller losses are within the engine's margin of error, and not worth a learner's time. */
export const WORTH_REVIEWING = 2

/**
 * What each move gave up, costliest first. `leads[n]` is how far Black is ahead
 * after n moves; gaps are allowed. `side` limits it to one player's moves.
 */
export function costliest(leads: (number | undefined)[], first: Color, side: Color | null): Moment[] {
  const out: Moment[] = []
  for (let move = 1; move < leads.length; move++) {
    const mover = (move % 2 ? first : 3 - first) as Color
    const [before, after] = [leads[move - 1], leads[move]]
    if ((side && side !== mover) || before === undefined || after === undefined) continue
    out.push({ move, loss: (before - after) * (mover === BLACK ? 1 : -1) })
  }
  return out.sort((a, b) => b.loss - a.loss)
}

/**
 * Keep only the costliest of moves close together. When both players miss the
 * same big point for a few moves, each miss costs about the same, and trying the
 * same position three times teaches little. Expects the costliest first.
 */
export function spread(moments: Moment[], gap = 4): Moment[] {
  const kept: Moment[] = []
  for (const m of moments) if (kept.every((k) => Math.abs(k.move - m.move) >= gap)) kept.push(m)
  return kept
}

/** How a retry compares with the move from the game. */
export function judge(loss: number, original: number): 'good' | 'better' | 'worse' {
  if (loss < Math.max(1, original * 0.15)) return 'good'
  return loss <= original / 2 ? 'better' : 'worse'
}

/**
 * Compare who KataGo expects to own each point before and after a move.
 * Ownership runs from 1 for Black to -1 for White. `board` is after the move.
 */
export function whatChanged(board: Board, size: number, move: number, mover: Color, before: number[], after: number[]): Change {
  const sign = mover === BLACK ? 1 : -1
  /** How far a group is the mover's, from 1 to -1. */
  const held = (stones: number[], owner: number[]) => (stones.reduce((sum, s) => sum + owner[s], 0) / stones.length) * sign
  const turned: Record<Color, number[]> = { 1: [], 2: [] }
  const seen = new Set<number>()
  for (const at of board.keys()) {
    if (!board[at] || seen.has(at)) continue
    const { stones } = group(board, size, at)
    for (const s of stones) seen.add(s)
    // The stone just played was not there before, so nothing about it changed.
    const old = stones.filter((s) => s !== move)
    if (old.length && held(old, before) > 0.3 && held(old, after) < -0.3) turned[board[at] as Color].push(...old)
  }
  const mine = turned[mover]
  const theirs = turned[(3 - mover) as Color]
  const own = mine.length >= theirs.length

  const areas = new Map<string, number>()
  let total = 0
  for (const at of board.keys()) {
    const lost = (before[at] - after[at]) * sign
    total += lost
    areas.set(areaOf(at, size), (areas.get(areaOf(at, size)) ?? 0) + lost)
  }
  const [area, most] = [...areas].sort((a, b) => b[1] - a[1])[0]
  return { stones: own ? mine : theirs, own, area: total > 1 && most > total / 2 ? area : null }
}
