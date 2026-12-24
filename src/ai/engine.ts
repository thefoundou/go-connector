/**
 * A small computer opponent: Monte Carlo tree search with RAVE.
 *
 * Works on its own padded board (walls around the edge) because it plays out
 * thousands of games per move. The rules in src/go stay the authority: the
 * caller passes in which root moves are legal.
 */
import { type Color, PASS, other } from '../go/board.ts'
import { type Game, positionOf, whyIllegal } from '../go/game.ts'
import { areaScore, winnerOf } from '../go/score.ts'

export type Level = 'easy' | 'medium' | 'hard'
export type Reply = { type: 'move'; at: number } | { type: 'resign' }

const BUDGET: Record<Level, { playouts: number; ms: number }> = {
  easy: { playouts: 150, ms: 1500 },
  medium: { playouts: 2000, ms: 3000 },
  hard: { playouts: 60000, ms: 5000 },
}

const WALL = 3
const RAVE_WEIGHT = 600

export class Sim {
  readonly size: number
  readonly w: number
  readonly b: Uint8Array
  readonly empty: Int16Array
  private readonly slot: Int16Array
  readonly dirs: number[]
  readonly diags: number[]
  empties = 0
  ko = -1
  private readonly mark: Int32Array
  private stamp = 0
  private readonly stack: Int16Array
  private chainLength = 0
  /** A liberty found by the last `liberties` call. */
  lastLiberty = -1

  constructor(size: number) {
    this.size = size
    this.w = size + 2
    const cells = this.w * this.w
    this.b = new Uint8Array(cells).fill(WALL)
    this.empty = new Int16Array(cells)
    this.slot = new Int16Array(cells)
    this.mark = new Int32Array(cells)
    this.stack = new Int16Array(cells)
    this.dirs = [-this.w, this.w, -1, 1]
    this.diags = [-this.w - 1, -this.w + 1, this.w - 1, this.w + 1]
  }

  toCell = (at: number) => (Math.floor(at / this.size) + 1) * this.w + (at % this.size) + 1
  toPoint = (cell: number) => (Math.floor(cell / this.w) - 1) * this.size + (cell % this.w) - 1

  load(board: Uint8Array) {
    this.empties = 0
    this.ko = -1
    for (let at = 0; at < board.length; at++) {
      const c = this.toCell(at)
      this.b[c] = board[at]
      if (!board[at]) this.addEmpty(c)
    }
  }

  copy(from: Sim) {
    this.b.set(from.b)
    this.empty.set(from.empty)
    this.slot.set(from.slot)
    this.empties = from.empties
    this.ko = from.ko
  }

  private addEmpty(c: number) {
    this.slot[c] = this.empties
    this.empty[this.empties++] = c
  }

  private dropEmpty(c: number) {
    const last = this.empty[--this.empties]
    this.empty[this.slot[c]] = last
    this.slot[last] = this.slot[c]
  }

  /** Count liberties of the chain at `c`, stopping at `max`. Leaves the chain in `stack` if it finishes. */
  liberties(c: number, max: number): number {
    const { b, mark, stack } = this
    const color = b[c]
    const s = ++this.stamp
    let count = 0
    let n = 1
    stack[0] = c
    mark[c] = s
    for (let i = 0; i < n; i++) {
      for (const d of this.dirs) {
        const p = stack[i] + d
        if (mark[p] === s) continue
        if (b[p] === 0) {
          mark[p] = s
          this.lastLiberty = p
          if (++count >= max) return count
        } else if (b[p] === color) {
          mark[p] = s
          stack[n++] = p
        }
      }
    }
    this.chainLength = n
    return count
  }

  /** Play a stone. Returns false and changes nothing when it is ko or suicide. */
  play(c: number, color: Color): boolean {
    const { b } = this
    if (c === this.ko) return false
    const foe = 3 - color
    b[c] = color
    let taken = 0
    let takenAt = -1
    for (const d of this.dirs) {
      const p = c + d
      if (b[p] !== foe || this.liberties(p, 1)) continue
      for (let i = 0; i < this.chainLength; i++) {
        b[this.stack[i]] = 0
        this.addEmpty(this.stack[i])
      }
      taken += this.chainLength
      takenAt = p
    }
    if (!taken && !this.liberties(c, 1)) {
      b[c] = 0
      return false
    }
    this.dropEmpty(c)
    this.ko = -1
    if (taken === 1 && this.liberties(c, 2) === 1 && this.chainLength === 1) this.ko = takenAt
    return true
  }

  /** Filling your own eye is the one move a random game must never make. */
  isOwnEye(c: number, color: Color): boolean {
    const { b } = this
    for (const d of this.dirs) if (b[c + d] !== color && b[c + d] !== WALL) return false
    let foes = 0
    let edge = 0
    for (const d of this.diags) {
      if (b[c + d] === WALL) edge = 1
      else if (b[c + d] === 3 - color) foes++
    }
    return foes + edge < 2
  }

  /** Capture or rescue next to the last move, if there is something urgent. */
  private urgent(last: number, color: Color): number {
    const { b } = this
    if (last < 0) return -1
    if (b[last] === 3 - color && this.liberties(last, 2) === 1) return this.lastLiberty
    for (const d of this.dirs) {
      const p = last + d
      if (b[p] !== color || this.liberties(p, 2) !== 1) continue
      const escape = this.lastLiberty
      let open = 0
      for (const e of this.dirs) if (b[escape + e] === 0) open++
      if (open >= 2) return escape
    }
    return -1
  }

  /** Finish the game at random. Records each move through `seen` when given. */
  playout(turn: Color, last: number, seen?: (cell: number, color: Color) => void) {
    let passes = 0
    let color = turn
    for (let limit = this.size * this.size * 3; limit > 0 && passes < 2; limit--) {
      let played = -1
      const u = this.urgent(last, color)
      if (u >= 0 && !this.isOwnEye(u, color) && this.play(u, color)) played = u
      else if (this.empties) {
        const start = Math.floor(Math.random() * this.empties)
        for (let i = 0; i < this.empties; i++) {
          const c = this.empty[(start + i) % this.empties]
          if (!this.isOwnEye(c, color) && this.play(c, color)) {
            played = c
            break
          }
        }
      }
      if (played < 0) {
        passes++
        this.ko = -1
      } else {
        passes = 0
        seen?.(played, color)
      }
      last = played
      color = (3 - color) as Color
    }
  }

  /** Owner of a cell once a playout is over, when only one-point eyes are left. */
  ownerAt(c: number): number {
    if (this.b[c]) return this.b[c]
    let touches = 0
    for (const d of this.dirs) if (this.b[c + d] !== WALL) touches |= this.b[c + d]
    return touches === 3 ? 0 : touches
  }

  blackWins(komi: number): boolean {
    let diff = -komi
    for (let y = 1; y <= this.size; y++)
      for (let x = 1; x <= this.size; x++) {
        const o = this.ownerAt(y * this.w + x)
        diff += o === 1 ? 1 : o === 2 ? -1 : 0
      }
    return diff > 0
  }
}

interface Node {
  cell: number
  visits: number
  wins: number
  raveVisits: number
  raveWins: number
  kids: Node[] | null
}

const node = (cell: number): Node => ({ cell, visits: 0, wins: 0, raveVisits: 0, raveWins: 0, kids: null })

function expand(sim: Sim, color: Color): Node[] {
  const kids: Node[] = []
  for (let i = 0; i < sim.empties; i++) {
    const c = sim.empty[i]
    if (c === sim.ko || sim.isOwnEye(c, color)) continue
    const kid = node(c)
    // A mild opinion to start from: the first line is rarely good with nothing nearby.
    const onEdge = sim.dirs.some((d) => sim.b[c + d] === WALL)
    const alone = [...sim.dirs, ...sim.diags].every((d) => sim.b[c + d] === 0 || sim.b[c + d] === WALL)
    kid.raveVisits = 10
    kid.raveWins = onEdge && alone ? 1 : 5
    kids.push(kid)
  }
  return kids
}

function select(kids: Node[], parentVisits: number): Node {
  let best = kids[0]
  let bestValue = -1
  const log = Math.log(parentVisits + 1)
  for (const k of kids) {
    const rave = k.raveWins / k.raveVisits
    const beta = Math.sqrt(RAVE_WEIGHT / (3 * k.visits + RAVE_WEIGHT))
    const mean = k.visits ? k.wins / k.visits : rave
    const value =
      (1 - beta) * mean + beta * rave + 0.15 * Math.sqrt(log / (k.visits + 1)) + Math.random() * 1e-6
    if (value > bestValue) {
      best = k
      bestValue = value
    }
  }
  return best
}

export function chooseMove(game: Game, level: Level): Reply {
  const { size, komi, moves } = game
  const pos = positionOf(game)
  const me = pos.turn
  const root = new Sim(size)
  root.load(pos.board)

  // If the opponent passed and we are ahead, passing wins the game.
  if (moves.at(-1) === PASS && winnerOf(areaScore(pos.board, size, komi, estimateDead(game))) === me)
    return { type: 'move', at: PASS }

  const top = node(-1)
  top.kids = expand(root, me).filter((k) => !whyIllegal(pos, size, root.toPoint(k.cell)))
  if (!top.kids.length) return { type: 'move', at: PASS }

  const sim = new Sim(size)
  const cells = root.b.length
  const firstBy = [new Uint8Array(cells), new Uint8Array(cells), new Uint8Array(cells)]
  const last = moves.length && moves.at(-1) !== PASS ? root.toCell(moves.at(-1)!) : -1
  const note = (cell: number, color: Color) => {
    if (!firstBy[1][cell] && !firstBy[2][cell]) firstBy[color][cell] = 1
  }

  const { playouts, ms } = BUDGET[level]
  const deadline = performance.now() + ms
  for (let n = 0; n < playouts; n++) {
    if ((n & 31) === 0 && performance.now() > deadline) break
    sim.copy(root)
    firstBy[1].fill(0)
    firstBy[2].fill(0)
    const path = [top]
    let color = me
    let cur = top
    let lastCell = last

    while (cur.kids?.length) {
      const kid = select(cur.kids, cur.visits)
      if (!sim.play(kid.cell, color)) {
        cur.kids.splice(cur.kids.indexOf(kid), 1)
        continue
      }
      note(kid.cell, color)
      path.push(kid)
      cur = kid
      lastCell = kid.cell
      color = other(color)
      if (kid.visits < 8) break
      kid.kids ??= expand(sim, color)
    }

    sim.playout(color, lastCell, note)
    const winner: Color = sim.blackWins(komi) ? 1 : 2

    // path[i] was played by `me` when i is odd; its children by the other side.
    for (let i = 0; i < path.length; i++) {
      const mover = i % 2 === 1 ? me : other(me)
      const p = path[i]
      p.visits++
      if (winner === mover) p.wins++
      const next = other(mover)
      if (p.kids)
        for (const k of p.kids)
          if (firstBy[next][k.cell]) {
            k.raveVisits++
            if (winner === next) k.raveWins++
          }
    }
  }

  if (!top.kids.length) return { type: 'move', at: PASS }
  const best = top.kids.reduce((a, b) => (b.visits > a.visits ? b : a))
  const winRate = best.visits ? best.wins / best.visits : 0.5
  if (moves.length > size * 3 && best.visits > 100 && winRate < 0.06) return { type: 'resign' }
  return { type: 'move', at: root.toPoint(best.cell) }
}

/** Guess which stones are dead by playing the position out many times. */
export function estimateDead(game: Pick<Game, 'size' | 'moves' | 'setup'>, runs = 300): number[] {
  const { size } = game
  const pos = positionOf(game)
  const root = new Sim(size)
  root.load(pos.board)
  const sim = new Sim(size)
  const kept = new Float64Array(size * size)
  for (let i = 0; i < runs; i++) {
    sim.copy(root)
    sim.playout(i % 2 ? 1 : 2, -1)
    for (let at = 0; at < kept.length; at++)
      if (pos.board[at] && sim.ownerAt(sim.toCell(at)) === pos.board[at]) kept[at]++
  }
  const dead: number[] = []
  for (let at = 0; at < kept.length; at++) if (pos.board[at] && kept[at] / runs < 0.35) dead.push(at)
  return dead
}
