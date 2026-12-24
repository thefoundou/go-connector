import type { Moment } from '../ai/review.ts'
import type { Color } from '../go/board.ts'
import type { Game } from '../go/game.ts'

/** A finished game on its way to the study screen, and which side the player had. */
export interface Incoming {
  game: Game
  side: Color | null
  /** Costly moves already found, so Study need not look for them. */
  moments?: Moment[]
}

let waiting: Incoming | null = null

export function openInStudy(game: Game, side: Color | null, moments?: Moment[]) {
  waiting = { game, side, moments }
  location.hash = '#/study'
}

export const incomingGame = () => waiting
export const clearIncoming = () => { waiting = null }
