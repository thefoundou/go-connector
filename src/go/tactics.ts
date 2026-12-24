import { type Board, type Color, BLACK, PASS, neighbors, other, pointName } from './board.ts'
import { type Position, positionAfter, whyIllegal } from './game.ts'

/**
 * Tactical facts that reading alone can prove: captures, atari and ladders.
 * Nothing here is a judgement. When reading runs out, there is no fact.
 */
export interface Fact {
  kind: 'capture' | 'trap' | 'save' | 'escape'
  /** One or two sentences for the player. */
  text: string
  /** The stones it is about, for pointing at on the board. */
  stones: number[]
}

/** Positions looked at per question. Real ladders need far fewer. */
const BUDGET = 1500

export function group(board: Board, size: number, at: number) {
  const stones = [at]
  const seen = new Set(stones)
  const liberties: number[] = []
  for (let i = 0; i < stones.length; i++)
    for (const n of neighbors(stones[i], size)) {
      if (seen.has(n)) continue
      if (board[n] === 0) liberties.push(n)
      else if (board[n] === board[at]) stones.push(n)
      else continue
      seen.add(n)
    }
  return { stones, liberties }
}

/** Every group of one colour, as one stone from each. */
function groupsOf(board: Board, size: number, color: Color, from: Iterable<number> = board.keys()): number[] {
  const seen = new Set<number>()
  const out: number[] = []
  for (const at of from) {
    if (board[at] !== color || seen.has(at)) continue
    out.push(at)
    for (const s of group(board, size, at).stones) seen.add(s)
  }
  return out
}

/** Whether the player to move can take the group at `target` by keeping it in atari. */
export function catches(pos: Position, size: number, target: number, budget = { left: BUDGET }): boolean {
  if (budget.left-- <= 0) return false
  const { liberties } = group(pos.board, size, target)
  if (liberties.length > 2) return false
  return liberties.some((at) => {
    // A capture that ko forbids for now does not count: it may never come.
    if (whyIllegal(pos, size, at)) return false
    const next = positionAfter(pos, size, at)
    return liberties.length === 1 || !escapes(next, size, target, budget)
  })
}

/** Whether a group in atari, with its owner to move, can get out. Says yes when unsure. */
export function escapes(pos: Position, size: number, target: number, budget = { left: BUDGET }): boolean {
  if (budget.left-- <= 0) return true
  const { stones, liberties } = group(pos.board, size, target)
  if (liberties.length > 1) return true
  // Run, or take a neighbour that is itself in atari. Anything else gets captured next move.
  const around = new Set(stones.flatMap((s) => neighbors(s, size)))
  const tries = new Set([
    ...liberties,
    ...groupsOf(pos.board, size, other(pos.turn), around).flatMap((g) => {
      const its = group(pos.board, size, g).liberties
      return its.length === 1 ? its : []
    }),
  ])
  for (const at of tries) {
    const problem = whyIllegal(pos, size, at)
    // Ko: a threat elsewhere could make this possible later, so it is not certain.
    if (problem?.startsWith('Ko')) return true
    if (problem) continue
    const next = positionAfter(pos, size, at)
    if (group(next.board, size, target).liberties.length > 2 || !catches(next, size, target, budget)) return true
  }
  // Out of budget somewhere below means the answer is not certain.
  return budget.left <= 0
}

const word = (c: Color) => (c === BLACK ? 'black' : 'white')
const Name = (c: Color) => (c === BLACK ? 'Black' : 'White')

export function describe(stones: number[], color: Color, size: number): string {
  const at = pointName(stones[0], size)
  return stones.length === 1 ? `the ${word(color)} stone at ${at}` : `the ${stones.length} ${word(color)} stones at ${at}`
}
const they = (stones: number[]) => (stones.length === 1 ? 'it' : 'they')
const largest = (facts: Fact[]) => facts.sort((a, b) => b.stones.length - a.stones.length)[0] ?? null

/** What a move achieves for the player who makes it. */
export function whatItDoes(pos: Position, size: number, move: number): Fact | null {
  if (move === PASS || whyIllegal(pos, size, move)) return null
  const me = pos.turn
  const foe = other(me)
  const next = positionAfter(pos, size, move)
  const point = pointName(move, size)
  const facts: Fact[] = []

  const taken = Array.from(pos.board.keys()).filter((at) => pos.board[at] === foe && !next.board[at])
  if (taken.length)
    facts.push({ kind: 'capture', stones: taken, text: `${Name(me)} captures ${describe(taken, foe, size)} by playing ${point}.` })

  for (const at of groupsOf(next.board, size, foe, neighbors(move, size))) {
    const { stones, liberties } = group(next.board, size, at)
    if (liberties.length !== 1 || escapes(next, size, at)) continue
    facts.push({
      kind: 'trap', stones,
      text: `${Name(me)} traps ${describe(stones, foe, size)} by playing ${point}: ${they(stones)} cannot escape.`,
    })
  }

  // Groups the opponent could have taken, and now cannot.
  const threatened = { ...pos, turn: foe }
  for (const at of groupsOf(pos.board, size, me)) {
    const { stones, liberties } = group(pos.board, size, at)
    if (liberties.length > 2 || !catches(threatened, size, at) || catches(next, size, at)) continue
    // Running out of reading is not the same as being safe.
    if (group(next.board, size, at).liberties.length < 2) continue
    facts.push({
      kind: 'save', stones,
      text: `${Name(me)} saves ${describe(stones, me, size)} by playing ${point}. ${stones.length === 1 ? 'It was' : 'They were'} ${liberties.length === 1 ? 'in atari' : 'about to be caught in a ladder'}.`,
    })
  }
  return largest(facts)
}

/** What goes wrong after `move`, as shown by the opponent's best `reply`. */
export function whatGoesWrong(pos: Position, size: number, move: number, reply: number): Fact | null {
  if (whyIllegal(pos, size, move)) return null
  const me = pos.turn
  const foe = other(me)
  const next = positionAfter(pos, size, move)
  const punished = whatItDoes(next, size, reply)
  const at = pointName(reply, size)

  if (punished?.kind === 'capture' || punished?.kind === 'trap') {
    const { stones } = punished
    const what = describe(stones, me, size)
    const old = stones.find((s) => pos.board[s] === me)
    const wasInTrouble = old !== undefined && catches({ ...pos, turn: foe }, size, old)
    const how = punished.kind === 'capture' ? `can capture ${what} by playing ${at}`
      : `can play ${at}, and then ${what} cannot escape`
    return {
      ...punished,
      text: wasInTrouble ? `${Name(foe)} was already threatening ${what}, and this does not help: ${Name(foe)} ${how}.`
        : stones.includes(move) && stones.length === 1 ? `The stone just played is lost: ${Name(foe)} ${how}.`
        : `${Name(foe)} ${how}.`,
    }
  }

  if (move !== PASS)
    for (const g of groupsOf(next.board, size, foe, neighbors(move, size))) {
      const { stones, liberties } = group(next.board, size, g)
      if (liberties.length !== 1 || !escapes(next, size, g)) continue
      const answered = whyIllegal(next, size, reply) ? null : positionAfter(next, size, reply)
      // Only when the reply is the escape, and it is out of reach for good.
      if (reply === PASS || !answered || group(answered.board, size, g).liberties.length < 2 || catches(answered, size, g)) continue
      return {
        kind: 'escape', stones,
        text: `This puts ${describe(stones, foe, size)} in atari, but ${they(stones)} can escape at ${at}. The ladder does not work.`,
      }
    }

  if (punished?.kind === 'save')
    return {
      ...punished,
      text: `This gives ${Name(foe)} time to save ${describe(punished.stones, foe, size)} by playing ${at}. ${Name(me)} could have captured ${punished.stones.length === 1 ? 'it' : 'them'}.`,
    }
  return null
}

/** Whether capturing or losing these stones is far too little to account for the points lost. */
export const isOnlyPart = (fact: Fact, loss: number) => fact.stones.length * 2 < loss / 2

/** "the upper left", for a hint that does not give the point away. */
export function areaOf(at: number, size: number): string {
  const third = (n: number) => Math.min(2, Math.floor((n * 3) / size))
  const row = ['upper', '', 'lower'][third(Math.floor(at / size))]
  const column = ['left', '', 'right'][third(at % size)]
  if (row && column) return `the ${row} ${column}`
  if (row) return row === 'upper' ? 'the top' : 'the bottom'
  return column ? `the ${column} side` : 'the centre'
}
