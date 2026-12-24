import { type Color, BLACK, PASS, colorName, other, pointName } from '../go/board.ts'
import type { Position } from '../go/game.ts'
import { areaOf, describe, isOnlyPart, whatGoesWrong, whatItDoes } from '../go/tactics.ts'
import type { Change } from './review.ts'

export interface Reason {
  text: string
  /** Stones to point at. */
  stones: number[]
}

/** Shown when nothing can be proved, so that silence does not look like a fault. */
export const NO_REASON = 'I cannot give a simple reason for this one.'

/** What KataGo says about a move that lost points. */
export interface Evidence {
  loss: number
  /** KataGo's line instead of the move. */
  better?: number[] | null
  /** The opponent's best line after it. */
  reply?: number[] | null
  change?: Change | null
}

/** "at the top", "on the left side", "in the centre". */
const where = (area: string) => `${/top|bottom/.test(area) ? 'at' : area.endsWith('side') ? 'on' : 'in'} ${area}`

/** Stones KataGo expects to die or live after all. Worded as the estimate it is. */
function fate(change: Change | null | undefined, mover: Color, size: number): Reason | null {
  if (!change?.stones.length) return null
  const { stones, own } = change
  const what = describe(stones, own ? mover : other(mover), size)
  return {
    stones,
    text: own ? `KataGo now expects ${what} to die. Before this move it expected ${stones.length === 1 ? 'it' : 'them'} to live.`
      : `KataGo now expects ${what} to live. ${stones.length === 1 ? 'It was' : 'They were'} as good as captured before this move.`,
  }
}

/**
 * Why `move` was bad, most certain first and two at most. Facts that reading can
 * prove count only when the opponent's best reply acts on them: something true
 * but beside the point is not a reason.
 */
export function whyBad(pos: Position, size: number, move: number, e: Evidence): Reason[] {
  const mover = pos.turn
  const reply = e.reply?.[0]
  const fact = reply === undefined ? null : whatGoesWrong(pos, size, move, reply)
  const proved = fact && !isOnlyPart(fact, e.loss) ? fact : null
  const expected = fate(e.change, mover, size)
  const out: Reason[] = []
  if (proved) out.push(proved)
  // The same stones twice would only repeat the point.
  if (expected && !expected.stones.some((s) => proved?.stones.includes(s))) out.push(expected)
  if (reply !== undefined && reply !== PASS && reply === e.better?.[0])
    out.push({ stones: [], text: `${pointName(reply, size)} was the best point for both players, and this lets ${colorName(other(mover))} have it.` })
  if (!expected && e.change?.area) out.push({ stones: [], text: `Most of the loss is ${where(e.change.area)}.` })
  return out.slice(0, 2)
}

/** What KataGo's choice does, when reading can prove it. Gives the answer away. */
export const whyBetter = (pos: Position, size: number, better: number[] | null | undefined): Reason | null =>
  better?.length ? whatItDoes(pos, size, better[0]) : null

/** Hints from vague to pointed. None of them names the move. */
export function hintsFor(pos: Position, size: number, e: Evidence): Reason[] {
  const best = e.better?.[0]
  if (best === undefined) return []
  if (best === PASS) return [{ text: 'Sometimes there is nothing left worth playing.', stones: [] }]
  const hints: Reason[] = [{ text: `Look at ${areaOf(best, size)}.`, stones: [] }]
  const good = whatItDoes(pos, size, best)
  if (good)
    hints.push({
      stones: good.stones,
      text: good.kind === 'save' ? 'The ringed stones are in danger. Can you save them?' : 'The ringed stones are weak. Can you catch them?',
    })
  else if (e.change?.stones.length)
    hints.push({
      stones: e.change.stones,
      text: e.change.own ? 'KataGo thinks the move in the game put the ringed stones in danger. Can you keep them alive?'
        : 'KataGo thinks the move in the game let the ringed stones get away. Can you stop them?',
    })
  if (best === e.reply?.[0])
    hints.push({ stones: [], text: `Where would ${pos.turn === BLACK ? 'White' : 'Black'} most like to play? Take that point first.` })
  return hints
}
