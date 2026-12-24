import type { Action, Game } from './go/game.ts'
import type { Color } from './go/board.ts'

/** Messages between the browser and server/rooms.ts, one JSON object per frame. */
export type ClientMessage =
  | { type: 'create'; size: number; komi: number; color: Color | null }
  /** `token` is the seat you were given earlier; without it you take a free seat or watch. */
  | { type: 'join'; room: string; token?: string }
  /** `seen` is the move count the player was looking at, so late clicks are dropped. */
  | { type: 'act'; action: Action; seen: number }

export type ServerMessage =
  | { type: 'joined'; room: string; color: Color | null; token?: string }
  | { type: 'state'; game: Game; present: { black: boolean; white: boolean }; started: boolean }
  | { type: 'error'; message: string; fatal?: boolean }
