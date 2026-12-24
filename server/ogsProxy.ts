/**
 * Forwards the few OGS REST calls the app needs. Going through our own server
 * avoids depending on OGS allowing cross-origin requests from this site.
 * Only these exact paths are forwarded, query included, and nothing is logged or stored.
 * Used by the Node server and on Cloudflare.
 */
const ALLOWED = [
  { method: 'POST', path: /^\/oauth2\/token\/$/ },
  { method: 'POST', path: /^\/oauth2\/revoke_token\/$/ },
  { method: 'GET', path: /^\/api\/v1\/ui\/config$/ },
  { method: 'GET', path: /^\/api\/v1\/ui\/overview$/ },
  // A player's finished games, newest first. Same as `pastGamesPath` in src/ogs/history.ts.
  { method: 'GET', path: /^\/api\/v1\/players\/\d{1,12}\/games\/\?ended__isnull=false&ordering=-ended&page_size=20&page=\d{1,5}$/ },
]
const MAX_BODY = 10_000

/** `path` includes the query, if there is one. */
export async function proxyToOgs(origin: string, path: string, req: Request): Promise<Response> {
  if (!ALLOWED.some((a) => a.method === req.method && a.path.test(path))) return new Response(null, { status: 404 })
  const headers: Record<string, string> = { accept: 'application/json' }
  const authorization = req.headers.get('authorization')
  if (authorization) headers.authorization = authorization
  let body: string | undefined
  if (req.method === 'POST') {
    headers['content-type'] = 'application/x-www-form-urlencoded'
    const read = await readUpTo(req, MAX_BODY)
    if (read === null) return new Response(null, { status: 413 })
    body = read
  }
  try {
    const r = await fetch(origin + path, { method: req.method, headers, body, signal: AbortSignal.timeout(15_000) })
    return new Response(await r.text(), {
      status: r.status,
      headers: { 'content-type': r.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store' },
    })
  } catch {
    return Response.json({ detail: 'OGS did not answer.' }, { status: 502 })
  }
}

/** The body as text, or null as soon as it passes the limit. */
async function readUpTo(req: Request, limit: number): Promise<string | null> {
  if (!req.body) return ''
  const reader = req.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
}
