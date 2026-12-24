/**
 * OGS realtime connection. Frames are JSON arrays: we send [command, data, id?]
 * and receive [event, data] or [id, data, error].
 * https://docs.online-go.com/goban/modules/protocol.html
 */
export class OgsSocket {
  private ws: WebSocket | null = null
  private listeners = new Map<string, Set<(data: any) => void>>()
  private timer: ReturnType<typeof setInterval> | undefined
  private retry: ReturnType<typeof setTimeout> | undefined
  private tries = 0
  private closed = false
  private drift = 0
  private latency = 0
  private readonly url: string
  private readonly jwt: string

  /** `jwt` is `user_jwt` from ui/config, or "" to watch as a guest. */
  constructor(origin: string, jwt: string) {
    this.url = origin.replace(/^http/, 'ws') + '/ws'
    this.jwt = jwt
    this.on('net/pong', ({ client, server }: { client: number; server: number }) => {
      this.latency = Date.now() - client
      this.drift = Date.now() - this.latency / 2 - server
    })
    this.open()
  }

  private open() {
    const ws = new WebSocket(this.url)
    this.ws = ws
    ws.onopen = () => {
      this.tries = 0
      this.send('authenticate', { jwt: this.jwt, client: 'go-connector', client_version: '0.1.0' })
      this.ping()
      this.timer = setInterval(() => this.ping(), 10_000)
      this.emit('open', null)
    }
    ws.onmessage = (e) => {
      const [event, data] = JSON.parse(e.data)
      if (typeof event === 'string') this.emit(event, data)
    }
    ws.onclose = () => {
      clearInterval(this.timer)
      if (this.closed) return
      this.emit('lost', null)
      this.retry = setTimeout(() => this.open(), Math.min(15_000, 500 * 2 ** this.tries++))
    }
  }

  private ping() {
    this.send('net/ping', { client: Date.now(), drift: this.drift, latency: this.latency })
  }

  /** The OGS server's idea of the current time, for its clocks. */
  now = () => Date.now() - this.drift

  /** Returns false when offline. Moves are never queued: the board may have changed by then. */
  send(command: string, data: unknown): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false
    this.ws.send(JSON.stringify([command, data]))
    return true
  }

  on(event: string, fn: (data: any) => void) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event)!.add(fn)
  }

  private emit(event: string, data: unknown) {
    for (const fn of this.listeners.get(event) ?? []) fn(data)
  }

  close() {
    this.closed = true
    clearInterval(this.timer)
    clearTimeout(this.retry)
    this.ws?.close()
  }
}
