/** Board primitives. Points are indexes: y * size + x, with (0, 0) top left. */

export type Color = 1 | 2
export type Point = 0 | Color
export const BLACK: Color = 1
export const WHITE: Color = 2
export const PASS = -1

export type Board = Uint8Array

export const other = (c: Color): Color => (c === BLACK ? WHITE : BLACK)
export const colorName = (c: Color) => (c === BLACK ? 'Black' : 'White')
export const emptyBoard = (size: number): Board => new Uint8Array(size * size)

export function neighbors(at: number, size: number): number[] {
  const x = at % size
  const out: number[] = []
  if (at >= size) out.push(at - size)
  if (at < size * (size - 1)) out.push(at + size)
  if (x > 0) out.push(at - 1)
  if (x < size - 1) out.push(at + 1)
  return out
}

/** The chain of same-coloured stones containing `at`, and whether it has a liberty. */
export function chainAt(board: Board, size: number, at: number) {
  const color = board[at]
  const stones = [at]
  const seen = new Set(stones)
  let alive = false
  for (let i = 0; i < stones.length; i++) {
    for (const n of neighbors(stones[i], size)) {
      if (board[n] === 0) alive = true
      else if (board[n] === color && !seen.has(n)) {
        seen.add(n)
        stones.push(n)
      }
    }
  }
  return { stones, alive }
}

/**
 * Put a stone down and resolve captures on a copy of the board.
 * Does not judge legality: callers check `suicide` and repetition themselves.
 */
export function place(board: Board, size: number, at: number, color: Color) {
  const next = board.slice()
  next[at] = color
  const captured: number[] = []
  for (const n of neighbors(at, size)) {
    if (next[n] !== other(color)) continue
    const chain = chainAt(next, size, n)
    if (chain.alive) continue
    for (const s of chain.stones) next[s] = 0
    captured.push(...chain.stones)
  }
  const own = chainAt(next, size, at)
  const suicide = !own.alive
  if (suicide) for (const s of own.stones) next[s] = 0
  return { board: next, captured, suicide, lost: suicide ? own.stones : [] }
}

const COLUMNS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ'
export const columnLabel = (x: number) => COLUMNS[x]

/** Human coordinates such as "D4". The letter I is skipped, as on real boards. */
export function pointName(at: number, size: number) {
  return at === PASS ? 'Pass' : `${COLUMNS[at % size]}${size - Math.floor(at / size)}`
}

export function starPoints(size: number): number[] {
  if (size < 7) return []
  const edge = size < 13 ? 2 : 3
  const far = size - 1 - edge
  const mid = (size - 1) / 2
  const corners = [[edge, edge], [far, edge], [edge, far], [far, far], [mid, mid]]
  const sides = size >= 19 ? [[mid, edge], [mid, far], [edge, mid], [far, mid]] : []
  return [...corners, ...sides].map(([x, y]) => y * size + x)
}
