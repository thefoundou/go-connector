/** Finished OGS games, as the REST API lists them. */
import { type Color, BLACK, PASS, WHITE, colorName } from '../go/board.ts'
import { type Game, newGame, positionAfter, positionOf, whyIllegal } from '../go/game.ts'
import { type OgsGame, decodePoints, freeHandicap } from './game.ts'

export interface PastGame {
  id: number
  /** The opponent's name, or both names when the player was in a team. */
  title: string
  /** The colour the player had, or null in a team game. */
  side: Color | null
  result: string
  size: string
  /** ISO time. */
  ended: string
  cancelled: boolean
}

/** The proxy forwards exactly this, so change both together. */
export const pastGamesPath = (userId: number, page: number) =>
  `/api/v1/players/${userId}/games/?ended__isnull=false&ordering=-ended&page_size=20&page=${page}`

export function readPastGame(g: any, userId: number): PastGame {
  const { black, white } = g.players ?? {}
  const me: Color | null = g.rengo ? null : black?.id === userId ? BLACK : white?.id === userId ? WHITE : null
  const names = [black?.username ?? 'Black', white?.username ?? 'White']
  return {
    id: g.id,
    title: me ? `vs ${names[me === BLACK ? 1 : 0]}` : names.join(' vs '),
    side: me,
    result: resultText(g, me),
    size: `${g.width}×${g.height}`,
    ended: g.ended,
    cancelled: isCancelled(g),
  }
}

const isCancelled = (g: any) => /^cancel/i.test(String(g.outcome ?? ''))

function resultText(g: any, me: Color | null): string {
  const outcome = String(g.outcome ?? '')
  // OGS names a loser for these too, but nobody lost.
  if (isCancelled(g)) return 'Cancelled'
  const by = outcome ? ` by ${outcome.toLowerCase()}` : ''
  const note = g.annulled ? ' (annulled)' : ''
  if (Boolean(g.black_lost) === Boolean(g.white_lost)) return `No winner${note}`
  const winner = g.black_lost ? WHITE : BLACK
  if (me === null) return `${colorName(winner)} won${by}${note}`
  return `${winner === me ? 'Won' : 'Lost'}${by}${note}`
}

/**
 * The game for the Study screen, or null when this app's rules cannot replay it:
 * an odd board size, or a move that only some OGS rule sets allow.
 */
export function toStudyGame(g: OgsGame): Game | null {
  const { data } = g
  const size = data.width
  // Freely placed handicap stones are moves on OGS, but here they come before the first move.
  const free = g.moves.slice(0, freeHandicap(data))
  if (free.some((m) => m.at === PASS || m.color === WHITE)) return null
  const black = [...decodePoints(data.initial_state?.black, size), ...free.map((m) => m.at)]
  const white = decodePoints(data.initial_state?.white, size)
  const toPlay = free.length || data.initial_player === 'white' ? WHITE : BLACK
  try {
    const game = newGame(size, data.komi ?? 0, black.length || white.length || toPlay === WHITE ? { black, white, toPlay } : undefined)
    const moves = g.moves.slice(free.length)
    let pos = positionOf(game)
    for (const m of moves) {
      if ((m.color && m.color !== pos.turn) || whyIllegal(pos, size, m.at)) return null
      pos = positionAfter(pos, size, m.at)
    }
    return { ...game, moves: moves.map((m) => m.at), phase: 'finished' }
  } catch {
    return null
  }
}
