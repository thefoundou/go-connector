import type { IncomingMessage, ServerResponse } from 'node:http'

/**
 * Forwards the few OGS REST calls the app needs. Going through our own server
 * avoids depending on OGS allowing cross-origin requests from this site.
 * Only these exact paths are forwarded, and nothing is logged or stored.
 */
const ALLOWED = [
  { method: 'POST', path: /^\/oauth2\/token\/$/ },
  { method: 'POST', path: /^\/oauth2\/revoke_token\/$/ },
  { method: 'GET', path: /^\/api\/v1\/ui\/config$/ },
  { method: 'GET', path: /^\/api\/v1\/ui\/overview$/ },
]

export async function proxyToOgs(origin: string, path: string, req: IncomingMessage, res: ServerResponse) {
  if (!ALLOWED.some((a) => a.method === req.method && a.path.test(path))) {
    res.writeHead(404).end()
    return
  }
  const headers: Record<string, string> = { accept: 'application/json' }
  if (req.headers.authorization) headers.authorization = req.headers.authorization
  let body: string | undefined
  if (req.method === 'POST') {
    headers['content-type'] = 'application/x-www-form-urlencoded'
    body = ''
    for await (const chunk of req) {
      body += chunk
      if (body.length > 10_000) {
        res.writeHead(413).end()
        return
      }
    }
  }
  try {
    const r = await fetch(origin + path, {
      method: req.method, headers, body, signal: AbortSignal.timeout(15_000),
    })
    const text = await r.text()
    res.writeHead(r.status, {
      'content-type': r.headers.get('content-type') ?? 'application/json',
      'cache-control': 'no-store',
    })
    res.end(text)
  } catch {
    res.writeHead(502, { 'content-type': 'application/json' }).end('{"detail":"OGS did not answer."}')
  }
}
