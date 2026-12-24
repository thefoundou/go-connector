import { type Color, BLACK } from '../go/board.ts'

/** A move that gave up points. `move` counts from 1, as players do. */
export interface Moment {
  move: number
  loss: number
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
