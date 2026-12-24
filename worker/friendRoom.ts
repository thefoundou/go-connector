import { DurableObject } from 'cloudflare:workers'
import { type Person, type Room, MAX_MESSAGE, isRoomId, receive, stateOf } from '../server/room.ts'
import type { Color } from '../src/go/board.ts'
import { RuleError } from '../src/go/game.ts'
import type { ServerMessage } from '../src/roomProtocol.ts'

/** Marks a request to start a game, so a code that is already taken can be refused. */
export const NEW_ROOM = 'x-new-room'
const IDLE_MS = 48 * 60 * 60 * 1000
const MAX_PEOPLE = 50
/** Messages one connection may send in ten seconds. Far more than anyone can play. */
const MAX_BURST = 40

/** What survives on a connection while the room is asleep. */
interface Attached {
  id: string
  joined: boolean
  color: Color | null
}

/**
 * One friend game. Cloudflare puts the room to sleep between moves and keeps the
 * connections open, so everything needed later is in storage or on the connection.
 */
export class FriendRoom extends DurableObject<Env> {
  private room: Room | null = null
  private bursts = new WeakMap<WebSocket, { since: number; count: number }>()

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<Room>('room')) ?? null
    })
  }

  async fetch(req: Request): Promise<Response> {
    const id = new URL(req.url).pathname.slice(1)
    if (req.headers.has(NEW_ROOM) && (this.room || this.ctx.getWebSockets().length)) return new Response(null, { status: 409 })
    if (this.ctx.getWebSockets().length >= MAX_PEOPLE) return new Response('This game is full.', { status: 503 })
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ id, joined: false, color: null } satisfies Attached)
    return new Response(null, { status: 101, webSocket: client })
  }

  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return ws.close(1009, 'Too big.')
    if (this.isFlooding(ws)) return ws.close(1008, 'Too many messages.')

    const { id, joined, color } = ws.deserializeAttachment() as Attached
    const me: Person = { room: joined ? this.room : null, color }
    receive(raw, me, {
      create: (game) => {
        if (this.room || !isRoomId(id)) throw new RuleError('That game code is taken. Try again.')
        return (this.room = { id, game, tokens: {} })
      },
      find: (wanted) => (wanted === this.room?.id ? this.room : null),
      changed: (room) => {
        ws.serializeAttachment({ id, joined: true, color: me.color } satisfies Attached)
        // Replies wait until these writes are safe, so nobody sees a move that could be lost.
        void this.ctx.storage.put('room', room)
        void this.ctx.storage.setAlarm(Date.now() + IDLE_MS)
        this.broadcast()
      },
    }, (msg) => send(ws, msg))
  }

  webSocketClose(ws: WebSocket) {
    this.left(ws)
  }

  webSocketError(ws: WebSocket) {
    this.left(ws)
  }

  /** Two days after the last move or arrival, forget the game unless someone is still here. */
  async alarm() {
    if (this.ctx.getWebSockets().length) return this.ctx.storage.setAlarm(Date.now() + IDLE_MS)
    this.room = null
    await this.ctx.storage.deleteAll()
  }

  private left(ws: WebSocket) {
    const { joined } = ws.deserializeAttachment() as Attached
    if (joined) this.broadcast(ws)
  }

  private broadcast(gone?: WebSocket) {
    if (!this.room) return
    const here = this.ctx.getWebSockets().filter((ws) => ws !== gone && (ws.deserializeAttachment() as Attached).joined)
    const msg = stateOf(this.room, new Set(here.map((ws) => (ws.deserializeAttachment() as Attached).color)))
    for (const ws of here) send(ws, msg)
  }

  private isFlooding(ws: WebSocket): boolean {
    const now = Date.now()
    const burst = this.bursts.get(ws)
    if (!burst || now - burst.since > 10_000) {
      this.bursts.set(ws, { since: now, count: 1 })
      return false
    }
    return ++burst.count > MAX_BURST
  }
}

function send(ws: WebSocket, msg: ServerMessage) {
  try {
    ws.send(JSON.stringify(msg))
  } catch {
    // Closed a moment ago. Its close event follows.
  }
}
