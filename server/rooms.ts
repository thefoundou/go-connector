import type { WebSocket } from 'ws'
import type { Color } from '../src/go/board.ts'
import { type Game, RuleError } from '../src/go/game.ts'
import type { ServerMessage } from '../src/roomProtocol.ts'
import { type Host, type Person, type Room, newRoomId, receive, stateOf } from './room.ts'

interface Kept extends Room {
  people: Map<WebSocket, Color | null>
  touched: number
}

const MAX_ROOMS = 5000
const IDLE_MS = 48 * 60 * 60 * 1000

/** Friend games on the Node server, held in memory. */
export class Rooms implements Host {
  private rooms = new Map<string, Kept>()

  connect(ws: WebSocket) {
    const me: Person = { room: null, color: null }
    ws.on('message', (raw) => {
      const before = me.room
      receive(String(raw), me, {
        create: (game) => this.create(game),
        find: (id) => this.find(id),
        changed: (room) => {
          if (!before) (room as Kept).people.set(ws, me.color)
          this.changed(room)
        },
      }, (msg) => send(ws, msg))
    })
    ws.on('close', () => {
      const room = me.room as Kept | null
      if (!room) return
      room.people.delete(ws)
      this.broadcast(room)
    })
  }

  create(game: Game): Room {
    if (this.rooms.size >= MAX_ROOMS) throw new RuleError('The server is full. Try again later.')
    let id: string
    do id = newRoomId()
    while (this.rooms.has(id))
    const room: Kept = { id, game, tokens: {}, people: new Map(), touched: Date.now() }
    this.rooms.set(id, room)
    return room
  }

  find(id: string): Room | null {
    return this.rooms.get(id) ?? null
  }

  changed(room: Room) {
    const kept = room as Kept
    kept.touched = Date.now()
    this.broadcast(kept)
  }

  private broadcast(room: Kept) {
    const msg = stateOf(room, new Set(room.people.values()))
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
