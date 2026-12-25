/**
 * Guesses who controls what by playing a position out many times.
 *
 * Purely random moves pick the right side but kill too little, so these playouts follow a
 * few rules. Checked against KataGo on 320 games not used to choose them, they made about
 * 45% less error than random moves, and found 82% of dying stones instead of 65%.
 */
import { type Color, other } from '../go/board.ts'
import { type Game, positionOf } from '../go/game.ts'
import { Sim } from './engine.ts'

/** Where a position seems to be heading, as a guess by the built-in computer or KataGo. */
export interface Estimate {
  dead: number[]
  /** Who tends to end up with each point: 1 is always Black, -1 always White. */
  lean: number[]
}

const WALL = 3
/** How often to look for each kind of answer to the last move. */
const CHASE = 0.5
const ANSWER = 0.9
/** The size given to a move that would leave its own chain with no liberty at all. */
const SUICIDE = 99

export class Playout extends Sim {
  private readonly seen = new Int32Array(this.b.length)
  private visit = 0
  /** Cells of the chain or eye space looked at last. */
  private readonly cells = new Int16Array(this.b.length)

  /**
   * How many stones a move would leave in atari, or 0 when it is safe or captures
   * something. Leaves those stones in `cells`.
   */
  selfAtari(c: number, color: Color): number {
    const { b, dirs, seen, cells } = this
    let open = 0
    for (const d of dirs) if (!b[c + d]) open++
    if (open >= 2) return 0
    for (const d of dirs) if (b[c + d] === 3 - color && this.liberties(c + d, 2) === 1) return 0
    const v = ++this.visit
    let n = 1
    let free = 0
    cells[0] = c
    seen[c] = v
    for (let i = 0; i < n; i++)
      for (const d of dirs) {
        const p = cells[i] + d
        if (seen[p] === v) continue
        if (!b[p]) {
          seen[p] = v
          if (++free >= 2) return 0
        } else if (b[p] === color) {
          seen[p] = v
          cells[n++] = p
        }
      }
    return free ? n : SUICIDE
  }

  /** The point that decides whether an eye space (the first `n` of `cells`) makes two eyes, or -1 when none does. */
  private keyPoint(n: number): number {
    if (n < 3 || n > 6) return -1
    let key = -1
    let most = 0
    let links = 0
    for (let i = 0; i < n; i++) {
      let near = 0
      for (const d of this.dirs) for (let j = 0; j < n; j++) if (this.cells[j] === this.cells[i] + d) near++
      links += near / 2
      if (near > most) {
        most = near
        key = this.cells[i]
      }
    }
    // Three in a row or bent, the pyramid four, the crossed and bulky fives, and the rabbity six.
    const splits = n === 3 || (n === 4 && most === 3) || (n === 5 && (most === 4 || (most === 3 && links === 5))) || (n === 6 && most === 4 && links === 6)
    // A square of four has no key point: it is dead already.
    return splits ? key : n === 4 && links === 4 ? 0 : -1
  }

  /** The key point of a small eye space beside the last move. */
  private eyeSpace(last: number): number {
    const { b, dirs, seen, cells } = this
    next: for (const start of dirs) {
      if (b[last + start]) continue
      const v = ++this.visit
      let n = 1
      let border = 0
      cells[0] = last + start
      seen[cells[0]] = v
      for (let i = 0; i < n; i++)
        for (const d of dirs) {
          const p = cells[i] + d
          if (seen[p] === v || b[p] === WALL) continue
          if (b[p]) border |= b[p]
          else if (n === 6) continue next
          else {
            seen[p] = v
            cells[n++] = p
          }
          if (border === 3) continue next
        }
      const key = this.keyPoint(n)
      if (key > 0) return key
    }
    return -1
  }

  /** Capture the last stone, or save a neighbour of it that is in atari. */
  private rescue(last: number, color: Color): number {
    const { b, dirs, seen, cells } = this
    if (b[last] === 3 - color && this.liberties(last, 2) === 1) return this.lastLiberty
    for (const d of dirs) {
      if (b[last + d] !== color || this.liberties(last + d, 2) !== 1) continue
      const escape = this.lastLiberty
      const v = ++this.visit
      let n = 1
      cells[0] = last + d
      seen[last + d] = v
      for (let i = 0; i < n; i++)
        for (const e of dirs) {
          const p = cells[i] + e
          if (seen[p] === v) continue
          seen[p] = v
          if (b[p] === color) cells[n++] = p
          else if (b[p] === 3 - color && this.liberties(p, 2) === 1) return this.lastLiberty
        }
      if (!this.selfAtari(escape, color)) return escape
    }
    return -1
  }

  /** Put the last mover's chain in atari when it has two liberties. */
  private chase(last: number, color: Color): number {
    const { b, dirs, seen, cells } = this
    if (b[last] !== 3 - color || this.liberties(last, 3) !== 2) return -1
    const v = ++this.visit
    const free: number[] = []
    let n = 1
    cells[0] = last
    seen[last] = v
    for (let i = 0; i < n; i++)
      for (const d of dirs) {
        const p = cells[i] + d
        if (seen[p] === v) continue
        seen[p] = v
        if (b[p] === 3 - color) cells[n++] = p
        else if (!b[p]) free.push(p)
      }
    if (Math.random() < 0.5) free.reverse()
    return free.find((p) => !this.selfAtari(p, color)) ?? -1
  }

  /** Whether a move is a hane, a cut or a block at the edge. */
  private fits(c: number, color: Color): boolean {
    const { b, w } = this
    const foe = 3 - color
    for (const d of this.dirs) {
      const side = d === 1 || d === -1 ? w : 1
      const front = b[c + d]
      const back = b[c - d]
      const [left, right] = [b[c - side], b[c + side]]
      if (front === foe) {
        const [ours, oursToo] = [b[c + d - side] === color, b[c + d + side] === color]
        if (back !== foe && ((ours && left !== foe) || (oursToo && right !== foe))) return true
        if ((left === foe && ours) || (right === foe && oursToo)) return true
      } else if (front === WALL && (back === foe || (left === foe) !== (right === foe))) return true
    }
    return false
  }

  /** A good shape touching the last move. */
  private answer(last: number, color: Color): number {
    const first = Math.floor(Math.random() * 8)
    for (let i = 0; i < 8; i++) {
      const k = (first + i) % 8
      const c = last + (k < 4 ? this.dirs[k] : this.diags[k - 4])
      if (!this.b[c] && c !== this.ko && !this.isOwnEye(c, color) && this.fits(c, color) && !this.selfAtari(c, color)) return c
    }
    return -1
  }

  private attempt(c: number, color: Color): number {
    return c >= 0 && !this.isOwnEye(c, color) && this.play(c, color) ? c : -1
  }

  /** Anywhere at random, but not into atari, except to kill once nothing else is left. */
  private anywhere(color: Color): number {
    const start = Math.floor(Math.random() * this.empties)
    let kill = -1
    for (let i = 0; i < this.empties; i++) {
      const c = this.empty[(start + i) % this.empties]
      if (c === this.ko || this.isOwnEye(c, color)) continue
      const n = this.selfAtari(c, color)
      if (!n) {
        if (this.play(c, color)) return c
      } else if (kill < 0 && (n <= 3 || this.keyPoint(n) >= 0)) kill = c
    }
    return this.attempt(kill, color)
  }

  override playout(turn: Color, last: number) {
    let color = turn
    let passes = 0
    for (let limit = this.size * this.size * 3; limit > 0 && passes < 2; limit--) {
      let played = -1
      if (last >= 0) {
        played = this.attempt(this.rescue(last, color), color)
        if (played < 0) played = this.attempt(this.eyeSpace(last), color)
        if (played < 0 && Math.random() < CHASE) played = this.attempt(this.chase(last, color), color)
        if (played < 0 && Math.random() < ANSWER) played = this.attempt(this.answer(last, color), color)
      }
      if (played < 0) played = this.anywhere(color)
      if (played < 0) {
        passes++
        this.ko = -1
      } else passes = 0
      last = played
      color = other(color)
    }
  }
}

export function estimate(game: Pick<Game, 'size' | 'moves' | 'setup'>, runs = 1000): Estimate {
  const { size } = game
  const { board } = positionOf(game)
  const root = new Playout(size)
  root.load(board)
  const sim = new Playout(size)
  // How often each point ended up neutral, Black's and White's.
  const ended = [0, 1, 2].map(() => new Uint32Array(size * size))
  for (let i = 0; i < runs; i++) {
    sim.copy(root)
    sim.playout(i % 2 ? 1 : 2, -1)
    for (let at = 0; at < board.length; at++) ended[sim.ownerAt(sim.toCell(at))][at]++
  }
  const lean = Array.from(board, (_, at) => (ended[1][at] - ended[2][at]) / runs)
  return { dead: lean.flatMap((v, at) => (board[at] && v * (board[at] === 1 ? 1 : -1) < -0.3 ? [at] : [])), lean }
}
