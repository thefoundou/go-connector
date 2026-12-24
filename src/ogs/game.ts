import { type Board, type Color, BLACK, WHITE, PASS, emptyBoard, other, place } from '../go/board.ts'

/** The parts of an OGS game this app uses. See the `goban` package for the full types. */
export interface OgsGameData {
  game_id: number
  game_name?: string
  width: number
  height: number
  komi?: number
  rules?: string
  handicap?: number
  free_handicap_placement?: boolean
  initial_player?: 'black' | 'white'
  initial_state?: { black?: string; white?: string }
  moves?: unknown[]
  phase?: 'play' | 'stone removal' | 'finished'
  players?: { black: OgsPlayer; white: OgsPlayer }
  removed?: string
  outcome?: string
  winner?: number | string
  /** When the game finished, in seconds rather than milliseconds. */
  end_time?: number
  clock?: OgsClock
  time_control?: { system?: string; per_move?: number }
  /** Why the clock is stopped, for example { "vacation-123": true }. */
  pause_control?: Record<string, unknown>
}

export interface OgsPlayer {
  id: number
  username: string
  rank?: number
  professional?: boolean
}

/** A plain number ("simple" time) is the moment that player's time runs out, not a duration. */
type Time = number | { thinking_time: number; periods?: number; period_time?: number; moves_left?: number }

export interface OgsClock {
  current_player: number
  black_player_id: number
  white_player_id: number
  expiration: number
  last_move: number
  now?: number
  /** Sent once, when a pause starts or ends. Later clocks only carry `paused_since`. */
  pause?: { paused?: boolean; paused_since?: number }
  paused_since?: number
  start_mode?: boolean
  black_time?: Time
  white_time?: Time
}

interface OgsMove {
  at: number
  color?: Color
}

export interface OgsGame {
  data: OgsGameData
  moves: OgsMove[]
  phase: 'play' | 'stone removal' | 'finished'
  removed: string
}

/** OGS writes points as letter pairs, column first: "dd". A pass is "..". */
export const encodePoint = (at: number, size: number) =>
  at === PASS ? '..' : String.fromCharCode(97 + (at % size), 97 + Math.floor(at / size))

export function decodePoints(s: string | undefined, size: number): number[] {
  const out: number[] = []
  for (let i = 0; i + 1 < (s?.length ?? 0); i += 2) {
    const x = s!.charCodeAt(i) - 97
    const y = s!.charCodeAt(i + 1) - 97
    if (x >= 0 && y >= 0 && x < size && y < size) out.push(y * size + x)
  }
  return out
}

function readMove(raw: unknown, size: number): OgsMove {
  const [x, y, , color] = raw as number[]
  const at = x < 0 || y < 0 || x >= size || y >= size ? PASS : y * size + x
  return color === 1 || color === 2 ? { at, color } : { at }
}

export function fromGameData(data: OgsGameData): OgsGame {
  if (data.width !== data.height) throw new Error('This app only shows square boards.')
  return {
    data,
    moves: (data.moves ?? []).map((m) => readMove(m, data.width)),
    phase: data.phase ?? 'play',
    removed: typeof data.removed === 'string' ? data.removed : '',
  }
}

export const addMove = (g: OgsGame, raw: unknown): OgsGame => ({
  ...g,
  moves: [...g.moves, readMove(raw, g.data.width)],
})

/** How many of the first moves are handicap stones that Black places freely. */
export const freeHandicap = (data: OgsGameData) =>
  data.free_handicap_placement && (data.handicap ?? 0) > 1 ? data.handicap! : 0

/**
 * Whose turn it is comes from the handicap setup: with free placement Black
 * plays all the handicap stones first, otherwise they are already on the board.
 */
export function ogsPosition(g: OgsGame) {
  const { data } = g
  const size = data.width
  let board: Board = emptyBoard(size)
  for (const at of decodePoints(data.initial_state?.black, size)) board[at] = BLACK
  for (const at of decodePoints(data.initial_state?.white, size)) board[at] = WHITE
  const captures: [number, number, number] = [0, 0, 0]
  const free = freeHandicap(data)
  let mover: Color | null = null
  let turn: Color = data.initial_player === 'white' ? WHITE : BLACK

  g.moves.forEach((m, i) => {
    const color = m.color ?? turn
    mover = color
    if (m.at !== PASS) {
      // Some OGS rule sets allow suicide, so this replays instead of judging.
      const r = place(board, size, m.at, color)
      board = r.board
      captures[color] += r.captured.length
      captures[other(color)] += r.lost.length
    }
    turn = i + 1 < free ? BLACK : other(color)
  })
  return { board, turn, captures, last: g.moves.at(-1)?.at ?? null, mover: mover as Color | null }
}

/** When the clock stopped, or null while it runs. */
function pausedAt(clock: OgsClock): number | null {
  if (clock.pause?.paused === false) return null
  return clock.paused_since ?? clock.pause?.paused_since ?? null
}

/** Whose clock is stopped for a reason worth telling, as the OGS site shows it. */
export function pauseNote(g: OgsGame, clock: OgsClock | undefined, color: Color): string {
  if (g.phase !== 'play' || !clock || pausedAt(clock) === null) return ''
  const id = color === BLACK ? clock.black_player_id : clock.white_player_id
  return g.data.pause_control?.[`vacation-${id}`] ? 'on vacation' : 'paused'
}

/** A player's remaining time, matching what the OGS site shows. `now` is OGS server time. */
export function clockText(g: OgsGame, clock: OgsClock | undefined, color: Color, now: number): string {
  const time = color === BLACK ? clock?.black_time : clock?.white_time
  if (!clock || time === undefined) return ''
  // The clock of the player to move stands still once the game is paused or over.
  const ended = g.phase === 'finished' && g.data.end_time ? g.data.end_time * 1000 : now
  const until = Math.min(pausedAt(clock) ?? now, ended)
  const active =
    !clock.start_mode &&
    clock.current_player === (color === BLACK ? clock.black_player_id : clock.white_player_id)
  if (typeof time === 'number') {
    const perMove = g.data.time_control?.per_move
    if (active) return duration((clock.expiration - until) / 1000)
    return perMove ? duration(perMove) : ''
  }
  const spent = active ? Math.max(0, until - clock.last_move) / 1000 : 0
  const main = time.thinking_time - spent
  if (!time.period_time || !time.periods) return duration(main)
  if (main > 0) return `${duration(main)} + ${time.periods}×${duration(time.period_time)}`
  const used = Math.floor(-main / time.period_time)
  const left = Math.max(0, time.periods - used)
  const inPeriod = left ? time.period_time - (-main % time.period_time) : 0
  return `${duration(inPeriod)} (${left} left)`
}

/** The rank when the game began: "14k", "2d" or "3p". OGS shows nobody below 25k or, professionals aside, above 9d. */
export function rankText(p: OgsPlayer | undefined): string {
  // Very old games have no real rank, only 0.
  if (!p?.rank) return ''
  if (p.professional) return `${Math.floor(p.rank) - 36}p`
  const rank = Math.floor(Math.min(38, Math.max(5, p.rank)))
  return rank < 30 ? `${30 - rank}k` : `${rank - 29}d`
}

/** Rounds seconds up, like the OGS site, so 0:00 means the time is really gone. */
function duration(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const pad = (n: number) => String(n).padStart(2, '0')
  if (d) return `${d}d ${h}h`
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`
}
