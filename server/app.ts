import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { handleEngine } from './engineApi.ts'
import type { Katago } from './katago.ts'
import { proxyToOgs } from './ogsProxy.ts'
import { Rooms } from './rooms.ts'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}

export function createApp(options: { ogsOrigin: string; ogsClientId: string; engine?: Katago | null }) {
  const { engine = null, ...config } = options
  const rooms = new Rooms()

  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost')
    if (pathname === '/config') {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ...config, engine: engine && { human: engine.human } }))
      return
    }
    if (pathname.startsWith('/ogs-api/')) {
      await proxyToOgs(options.ogsOrigin, pathname.slice('/ogs-api'.length), req, res)
      return
    }
    if (pathname.startsWith('/engine/')) {
      await handleEngine(engine, pathname.slice('/engine'.length), req, res)
      return
    }
    await serveBuilt(pathname)

    /** Serves the built site. Unknown paths, like /ogs-callback, get index.html. */
    async function serveBuilt(path: string) {
      let file = join(DIST, 'index.html')
      try {
        const wanted = normalize(join(DIST, decodeURIComponent(path)))
        if (wanted.startsWith(DIST + sep) && (await stat(wanted)).isFile()) file = wanted
      } catch {
        // Not a file: fall through to the page itself.
      }
      try {
        await stat(file)
      } catch {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('Run "npm run build" first.')
        return
      }
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
      createReadStream(file).pipe(res)
    }
  })

  const wss = new WebSocketServer({ server, path: '/rooms', maxPayload: 16 * 1024 })
  const alive = new WeakSet<object>()
  wss.on('connection', (ws) => {
    alive.add(ws)
    ws.on('pong', () => alive.add(ws))
    ws.on('error', () => ws.terminate())
    rooms.connect(ws)
  })
  // Drops connections that vanished without closing, so "friend is away" stays true.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) ws.terminate()
      alive.delete(ws)
      ws.ping()
    }
    rooms.sweep()
  }, 20_000)
  server.on('close', () => {
    clearInterval(heartbeat)
    engine?.stop()
  })
  return server
}
