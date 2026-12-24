import {
  type Board, type Color, BLACK, PASS, WHITE, chainAt, emptyBoard, neighbors, other, place,
} from './board.ts'
import { areaScore, winnerOf } from './score.ts'

/** Stones already on the board before the first move, and who starts. */
export interface Setup {
  black: number[]
  white: number[]
  toPlay: Color
}

/**
 * A whole game as plain JSON. The board is always derived from `setup` and
 * `moves`, so this is the only thing that needs saving or sending over the network.
 */
export interface Game {
  size: number
  komi: number
  /** Missing for a normal game: empty board, Black first. */
  setup?: Setup
  moves: number[]
  phase: 'play' | 'scoring' | 'finished'
  /** Stones marked dead during scoring. */
  dead: number[]
  accepted: Color[]
  /** Move count when play last resumed from scoring; earlier passes no longer count. */
  resumedAt: number
  result: Result | null
}

export interface Result {
  winner: Color | null
  by: 'score' | 'resignation'
  margin?: number
}

export type Action =
  | { type: 'move'; at: number }
  | { type: 'resign' }
  | { type: 'toggleDead'; at: number }
  /** `dead` is what the player saw, so nobody agrees to a marking that just changed. */
  | { type: 'accept'; dead: number[] }
  | { type: 'resume' }

export class RuleError extends Error {}

export const SIZES = [9, 13, 19]

export function newGame(size: number, komi: number, setup?: Setup): Game {
  if (!SIZES.includes(size)) throw new RuleError('Board size must be 9, 13 or 19.')
  if (!Number.isFinite(komi) || Math.abs(komi) > 100 || !Number.isInteger(komi * 2))
    throw new RuleError('That komi is not allowed.')
  return {
    size, komi, ...(setup && { setup: checkSetup(size, setup) }),
    moves: [], phase: 'play', dead: [], accepted: [], resumedAt: 0, result: null,
  }
}

/** A tidy copy of the setup, or a RuleError when no real position could look like that. */
function checkSetup(size: number, { black, white, toPlay }: Setup): Setup {
  if (toPlay !== BLACK && toPlay !== WHITE) throw new RuleError('Choose who plays first.')
  const stones = [...black, ...white]
  if (stones.some((at) => !Number.isInteger(at) || at < 0 || at >= size * size))
    throw new RuleError('A stone is not on the board.')
  if (new Set(stones).size !== stones.length) throw new RuleError('Two stones are on the same point.')
  const board = setupBoard(size, { black, white, toPlay })
  if (stones.some((at) => !chainAt(board, size, at).alive))
    throw new RuleError('Every group needs at least one liberty.')
  const sorted = (points: number[]) => [...points].sort((a, b) => a - b)
  return { black: sorted(black), white: sorted(white), toPlay }
}

function setupBoard(size: number, setup?: Setup): Board {
  const board = emptyBoard(size)
  for (const at of setup?.black ?? []) board[at] = BLACK
  for (const at of setup?.white ?? []) board[at] = WHITE
  return board
}

export function turnOf(game: Pick<Game, 'moves' | 'setup'>): Color {
  const first = game.setup?.toPlay ?? BLACK
  return game.moves.length % 2 === 0 ? first : other(first)
}

export interface Position {
  board: Board
  turn: Color
  /** Stones taken by each colour, indexed by Color. */
  captures: [number, number, number]
  /** Every whole-board position so far, for the superko rule. */
  seen: Set<string>
}

const key = (board: Board) => board.join('')

export function positionOf(game: Pick<Game, 'size' | 'moves' | 'setup'>): Position {
  const board = setupBoard(game.size, game.setup)
  const pos: Position = {
    board, turn: game.setup?.toPlay ?? BLACK, captures: [0, 0, 0], seen: new Set([key(board)]),
  }
  for (const at of game.moves) step(pos, game.size, at)
  return pos
}

/** The position after one more move, which the caller has checked with `whyIllegal`. */
export function positionAfter(pos: Position, size: number, at: number): Position {
  const next: Position = { ...pos, captures: [...pos.captures], seen: new Set(pos.seen) }
  step(next, size, at)
  return next
}

function step(pos: Position, size: number, at: number) {
  if (at !== PASS) {
    const r = place(pos.board, size, at, pos.turn)
    pos.board = r.board
    pos.captures[pos.turn] += r.captured.length
    pos.seen.add(key(r.board))
  }
  pos.turn = other(pos.turn)
}

/** Why a move is illegal, or null when it is fine. */
export function whyIllegal(pos: Position, size: number, at: number): string | null {
  if (at === PASS) return null
  if (!Number.isInteger(at) || at < 0 || at >= size * size) return 'That point is not on the board.'
  if (pos.board[at]) return 'There is already a stone there.'
  const r = place(pos.board, size, at, pos.turn)
  if (r.suicide) return 'That stone would have no liberties.'
  if (r.captured.length && pos.seen.has(key(r.board))) return 'Ko: that would repeat an earlier position.'
  return null
}

/** Apply one player's action. Returns a new game or throws RuleError. Used by browser and server. */
export function act(game: Game, by: Color, action: Action): Game {
  if (game.phase === 'finished') throw new RuleError('This game is over.')
  if (action.type === 'resign')
    return { ...game, phase: 'finished', result: { winner: other(by), by: 'resignation' } }

  if (game.phase === 'play') {
    if (action.type !== 'move') throw new RuleError('The game is still being played.')
    if (turnOf(game) !== by) throw new RuleError('It is not your turn.')
    const problem = whyIllegal(positionOf(game), game.size, action.at)
    if (problem) throw new RuleError(problem)
    const moves = [...game.moves, action.at]
    const n = moves.length
    const ended = n - 2 >= game.resumedAt && moves[n - 1] === PASS && moves[n - 2] === PASS
    return { ...game, moves, phase: ended ? 'scoring' : 'play', dead: [], accepted: [] }
  }

  switch (action.type) {
    case 'move':
      throw new RuleError('Both players passed. Resume the game to keep playing.')
    case 'resume':
      return { ...game, phase: 'play', dead: [], accepted: [], resumedAt: game.moves.length }
    case 'toggleDead': {
      const { board } = positionOf(game)
      const group = areaGroup(board, game.size, action.at)
      if (!group.length) throw new RuleError('There is no stone there.')
      const dead = new Set(game.dead)
      const remove = dead.has(action.at)
      for (const s of group) remove ? dead.delete(s) : dead.add(s)
      return { ...game, dead: [...dead].sort((a, b) => a - b), accepted: [] }
    }
    case 'accept': {
      if (String(action.dead) !== String(game.dead))
        throw new RuleError('The marked stones just changed. Check them and accept again.')
      const accepted = game.accepted.includes(by) ? game.accepted : [...game.accepted, by]
      if (accepted.length < 2) return { ...game, accepted }
      const score = areaScore(positionOf(game).board, game.size, game.komi, game.dead)
      return {
        ...game,
        accepted,
        phase: 'finished',
        result: { winner: winnerOf(score), by: 'score', margin: Math.abs(score.black - score.white) },
      }
    }
  }
}

/** Same-coloured stones joined directly or through empty points: they live or die together. */
export function areaGroup(board: Board, size: number, at: number): number[] {
  const color = board[at]
  if (!color) return []
  const queue = [at]
  const seen = new Set(queue)
  for (let i = 0; i < queue.length; i++)
    for (const n of neighbors(queue[i], size))
      if ((board[n] === color || board[n] === 0) && !seen.has(n)) {
        seen.add(n)
        queue.push(n)
      }
  return queue.filter((p) => board[p] === color)
}

export function describeResult(r: Result): string {
  if (!r.winner) return 'Draw'
  const name = r.winner === BLACK ? 'Black' : 'White'
  return r.by === 'resignation' ? `${name} wins by resignation` : `${name} wins by ${r.margin} points`
}
