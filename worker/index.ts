import { newRoomId, isRoomId } from '../server/room.ts'
import { proxyToOgs } from '../server/ogsProxy.ts'
import { NEW_ROOM } from './friendRoom.ts'

export { FriendRoom } from './friendRoom.ts'

/**
 * The hosted app. Cloudflare serves the built site itself and sends only the
 * paths in wrangler.jsonc here. There is no KataGo, so the app hides what needs it.
 */
export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname === '/config')
      return Response.json({ ogsOrigin: env.OGS_ORIGIN, ogsClientId: env.OGS_CLIENT_ID, engine: null })

    const who = req.headers.get('cf-connecting-ip') ?? 'local'
    if (url.pathname.startsWith('/ogs-api/')) {
      if (!(await env.OGS_LIMIT.limit({ key: who })).success) return tooMany()
      return proxyToOgs(env.OGS_ORIGIN, url.pathname.slice('/ogs-api'.length) + url.search, req)
    }
    if (url.pathname === '/rooms') {
      if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket.', { status: 426 })
      if (!(await env.ROOM_LIMIT.limit({ key: who })).success) return tooMany()
      return connectToRoom(req, env, url.searchParams.get('room')?.toUpperCase())
    }
    return Response.json({ error: 'Not available here.' }, { status: 404 })
  },
} satisfies ExportedHandler<Env>

const tooMany = () => new Response('Too many requests. Try again in a minute.', { status: 429 })

async function connectToRoom(req: Request, env: Env, room: string | undefined): Promise<Response> {
  const connect = (id: string, isNew: boolean) => {
    const to = new Request(`https://room/${id}`, req)
    if (isNew) to.headers.set(NEW_ROOM, '1')
    else to.headers.delete(NEW_ROOM)
    return env.ROOMS.getByName(id).fetch(to)
  }
  // Anything that cannot be a code gets a room that is never there, and is told so.
  if (room !== undefined) return connect(isRoomId(room) ? room : 'none', false)
  // The room says no when its code is taken. That is rare: there are 887 million.
  for (let tries = 0; tries < 5; tries++) {
    const res = await connect(newRoomId(), true)
    if (res.status !== 409) return res
  }
  return new Response('Could not start a game.', { status: 503 })
}
