import { type Board, type Color, BLACK, WHITE, neighbors } from './board.ts'

export interface Score {
  black: number
  white: number
  /** Who owns each point: 0 means neutral. */
  owner: Uint8Array
}

/** Area scoring (Chinese style): stones on the board plus surrounded empty points. */
export function areaScore(board: Board, size: number, komi: number, dead: Iterable<number> = []): Score {
  const b = board.slice()
  for (const at of dead) b[at] = 0
  const owner = b.slice()
  const seen = new Uint8Array(b.length)

  for (let start = 0; start < b.length; start++) {
    if (b[start] || seen[start]) continue
    const region = [start]
    seen[start] = 1
    let touches = 0
    for (let i = 0; i < region.length; i++) {
      for (const n of neighbors(region[i], size)) {
        if (b[n]) touches |= b[n]
        else if (!seen[n]) {
          seen[n] = 1
          region.push(n)
        }
      }
    }
    if (touches === BLACK || touches === WHITE) for (const at of region) owner[at] = touches
  }

  let black = 0
  let white = komi
  for (const o of owner) {
    if (o === BLACK) black++
    else if (o === WHITE) white++
  }
  return { black, white, owner }
}

export function winnerOf(score: Score): Color | null {
  if (score.black === score.white) return null
  return score.black > score.white ? BLACK : WHITE
}
