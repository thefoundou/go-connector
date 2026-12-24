import { type Color, BLACK, WHITE, other } from '../src/go/board.ts'
import { type Action, type Game, RuleError, act, newGame } from '../src/go/game.ts'
import type { ClientMessage, ServerMessage } from '../src/roomProtocol.ts'

/**
 * Friend games, without the part that keeps and connects them. Used by the Node
 * server (rooms.ts) and on Cloudflare (worker/), so this uses only web standards.
 */

/** All that has to be kept for a game to carry on later. Plain JSON. */
export interface Room {
  id: string
  game: Game
  tokens: Partial<Record<Color, string>>
}

/** One connection. `room` is null until it creates or joins a game. */
export interface Person {
  room: Room | null
  color: Color | null
}

/** Where rooms are kept. */
export interface Host {
  create(game: Game): Room
  find(id: string): Room | null
  /** The room changed, or someone sat down: keep it and tell everyone in it. */
  changed(room: Room): void
}

export const MAX_MESSAGE = 16 * 1024
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const ACTIONS = ['move', 'resign', 'toggleDead', 'accept', 'resume']

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n))

/** A code people can read out. Bytes past the last whole run of letters would favour some, so they are skipped. */
export function newRoomId(): string {
  let id = ''
  while (id.length < 6)
    for (const b of randomBytes(8))
      if (id.length < 6 && b < 256 - (256 % LETTERS.length)) id += LETTERS[b % LETTERS.length]
  return id
}
export const isRoomId = (id: unknown): id is string =>
  typeof id === 'string' && id.length === 6 && [...id].every((c) => LETTERS.includes(c))

const newToken = () => btoa(String.fromCharCode(...randomBytes(18))).replaceAll('+', '-').replaceAll('/', '_')

/** Handle one message. The rules are applied here, so neither browser is trusted. */
export function receive(raw: string, me: Person, host: Host, send: (msg: ServerMessage) => void) {
  try {
    const msg = JSON.parse(raw) as ClientMessage
    if (msg?.type === 'act') {
      if (!me.room) throw new RuleError('Join a game first.')
      play(me.room, me.color, msg.action, msg.seen)
      host.changed(me.room)
    } else if (msg?.type === 'create' || msg?.type === 'join') {
      if (me.room) throw new RuleError('You are already in a game.')
      const room = msg.type === 'create' ? host.create(newGame(msg.size, msg.komi))
        : typeof msg.room === 'string' ? host.find(msg.room.toUpperCase()) : null
      if (!room) throw new RuleError('That game does not exist, or it has expired.')
      const seat = sit(room, msg)
      me.room = room
      me.color = seat.color
      send({ type: 'joined', room: room.id, ...seat })
      host.changed(room)
    } else throw new RuleError('Unknown message.')
  } catch (e) {
    if (!(e instanceof RuleError) && !(e instanceof SyntaxError)) console.error(e)
    const message = e instanceof RuleError ? e.message : 'The server could not read that.'
    send({ type: 'error', message, fatal: !me.room })
  }
}

function sit(room: Room, msg: Extract<ClientMessage, { type: 'create' | 'join' }>): { color: Color | null; token?: string } {
  const mine = msg.type === 'join' && typeof msg.token === 'string' ? msg.token : null
  if (mine && mine === room.tokens[BLACK]) return { color: BLACK }
  if (mine && mine === room.tokens[WHITE]) return { color: WHITE }
  let color: Color | null = null
  if (msg.type === 'create')
    color = msg.color === BLACK || msg.color === WHITE ? msg.color : randomBytes(1)[0] % 2 ? BLACK : WHITE
  else if (!room.tokens[BLACK]) color = BLACK
  else if (!room.tokens[WHITE]) color = WHITE
  if (!color) return { color }
  return { color, token: (room.tokens[color] = newToken()) }
}

function play(room: Room, color: Color | null, action: Action, seen: number) {
  if (!color) throw new RuleError('You are watching this game.')
  if (!room.tokens[other(color)]) throw new RuleError('Wait for your friend to join.')
  if (!ACTIONS.includes(action?.type)) throw new RuleError('Unknown action.')
  if (seen !== room.game.moves.length) throw new RuleError('The board just changed. Look again.')
  room.game = act(room.game, color, action)
}

/** What everyone in a room sees. Never includes the tokens. */
export function stateOf(room: Room, here: Set<Color | null>): ServerMessage {
  return {
    type: 'state',
    game: room.game,
    present: { black: here.has(BLACK), white: here.has(WHITE) },
    started: Boolean(room.tokens[BLACK] && room.tokens[WHITE]),
  }
}
