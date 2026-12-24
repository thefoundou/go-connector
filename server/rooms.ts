import { randomBytes, randomInt } from 'node:crypto'
import type { WebSocket } from 'ws'
import { type Color, BLACK, WHITE, other } from '../src/go/board.ts'
import { type Action, type Game, RuleError, act, newGame } from '../src/go/game.ts'
import type { ClientMessage, ServerMessage } from '../src/roomProtocol.ts'

interface Room {
  id: string
  game: Game
  tokens: Partial<Record<Color, string>>
  people: Map<WebSocket, Color | null>
  touched: number
}

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const MAX_ROOMS = 5000
const IDLE_MS = 48 * 60 * 60 * 1000
const ACTIONS = ['move', 'resign', 'toggleDead', 'accept', 'resume']

/** Games between friends, held in memory. The server applies the rules, so neither browser is trusted. */
export class Rooms {
  private rooms = new Map<string, Room>()

  connect(ws: WebSocket) {
    let room: Room | null = null
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as ClientMessage
        if (msg?.type === 'act') {
          if (!room) throw new RuleError('Join a game first.')
          this.act(room, ws, msg.action, msg.seen)
        } else if (msg?.type === 'create' || msg?.type === 'join') {
          if (room) throw new RuleError('You are already in a game.')
          room = msg.type === 'create' ? this.create(msg) : this.find(msg.room)
          this.sit(room, ws, msg)
        } else throw new RuleError('Unknown message.')
      } catch (e) {
        if (!(e instanceof RuleError) && !(e instanceof SyntaxError)) console.error(e)
        const message = e instanceof RuleError ? e.message : 'The server could not read that.'
        send(ws, { type: 'error', message, fatal: !room })
      }
    })
    ws.on('close', () => {
      if (!room) return
      room.people.delete(ws)
      this.broadcast(room)
    })
  }

  private create(msg: { size: number; komi: number }): Room {
    if (this.rooms.size >= MAX_ROOMS) throw new RuleError('The server is full. Try again later.')
    const game = newGame(msg.size, msg.komi)
    let id: string
    do id = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
    while (this.rooms.has(id))
    const room: Room = { id, game, tokens: {}, people: new Map(), touched: Date.now() }
    this.rooms.set(id, room)
    return room
  }

  private find(id: unknown): Room {
    const room = typeof id === 'string' ? this.rooms.get(id.toUpperCase()) : undefined
    if (!room) throw new RuleError('That game does not exist, or it has expired.')
    return room
  }

  private sit(room: Room, ws: WebSocket, msg: Extract<ClientMessage, { type: 'create' | 'join' }>) {
    let color: Color | null = null
    let token: string | undefined
    const mine = msg.type === 'join' && typeof msg.token === 'string' ? msg.token : null
    if (mine && mine === room.tokens[BLACK]) color = BLACK
    else if (mine && mine === room.tokens[WHITE]) color = WHITE
    else {
      if (msg.type === 'create')
        color = msg.color === BLACK || msg.color === WHITE ? msg.color : randomInt(2) ? BLACK : WHITE
      else if (!room.tokens[BLACK]) color = BLACK
      else if (!room.tokens[WHITE]) color = WHITE
      if (color) token = room.tokens[color] = randomBytes(18).toString('base64url')
    }
    room.people.set(ws, color)
    send(ws, { type: 'joined', room: room.id, color, token })
    this.broadcast(room)
  }

  private act(room: Room, ws: WebSocket, action: Action, seen: number) {
    const color = room.people.get(ws)
    if (!color) throw new RuleError('You are watching this game.')
    if (!room.tokens[other(color)]) throw new RuleError('Wait for your friend to join.')
    if (!ACTIONS.includes(action?.type)) throw new RuleError('Unknown action.')
    if (seen !== room.game.moves.length) throw new RuleError('The board just changed. Look again.')
    room.game = act(room.game, color, action)
    room.touched = Date.now()
    this.broadcast(room)
  }

  private broadcast(room: Room) {
    const here = new Set(room.people.values())
    const msg: ServerMessage = {
      type: 'state',
      game: room.game,
      present: { black: here.has(BLACK), white: here.has(WHITE) },
      started: Boolean(room.tokens[BLACK] && room.tokens[WHITE]),
    }
    for (const ws of room.people.keys()) send(ws, msg)
  }

  /** Forget games nobody is in and nobody has touched for two days. */
  sweep(now = Date.now()) {
    for (const [id, r] of this.rooms) if (!r.people.size && now - r.touched > IDLE_MS) this.rooms.delete(id)
  }
}

function send(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg))
}
