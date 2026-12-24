import type { Color } from '../go/board.ts'
import type { Game } from '../go/game.ts'

/** A finished game on its way to the study screen, and which side the player had. */
export interface Incoming {
  game: Game
  side: Color | null
}

let waiting: Incoming | null = null

export function openInStudy(game: Game, side: Color | null) {
  waiting = { game, side }
  location.hash = '#/study'
}

export const incomingGame = () => waiting
export const clearIncoming = () => { waiting = null }
