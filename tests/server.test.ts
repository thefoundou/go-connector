import type { AddressInfo } from 'node:net'
import { createServer } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { pastGamesPath } from '../src/ogs/history.ts'
import { createApp } from '../server/app.ts'
import { roomTests } from './roomTests.ts'

const ogs = createServer((req, res) => {
  let body = ''
  req.on('data', (d) => (body += d))
  req.on('end', () => res.end(JSON.stringify({ url: req.url, auth: req.headers.authorization, body })))
})
let app: ReturnType<typeof createApp>
let base = ''
const listen = (s: { listen: Function; address: () => unknown }) =>
  new Promise<number>((ok) => s.listen(0, '127.0.0.1', () => ok((s.address() as AddressInfo).port)))

beforeAll(async () => {
  app = createApp({ ogsOrigin: `http://127.0.0.1:${await listen(ogs)}`, ogsClientId: 'abc' })
  base = `http://127.0.0.1:${await listen(app)}`
})
afterAll(() => {
  app.closeAllConnections()
  app.close()
  ogs.close()
})

roomTests(() => base)

describe('OGS proxy', () => {
  it('forwards allowed calls and nothing else', async () => {
    const r = await fetch(`${base}/ogs-api/api/v1/ui/config`, { headers: { authorization: 'Bearer t' } })
    expect(await r.json()).toMatchObject({ url: '/api/v1/ui/config', auth: 'Bearer t' })
    const t = await fetch(`${base}/ogs-api/oauth2/token/`, { method: 'POST', body: new URLSearchParams({ code: 'x' }) })
    expect((await t.json()).body).toBe('code=x')
    const past = pastGamesPath(5, 2)
    expect((await (await fetch(`${base}/ogs-api${past}`)).json()).url).toBe(past)
    for (const other of [past.replace('/5/', '/me/'), `${past}&x=1`, past.split('?')[0], '/api/v1/ui/config?x=1'])
      expect((await fetch(`${base}/ogs-api${other}`)).status, other).toBe(404)
    expect((await fetch(`${base}/ogs-api/api/v1/me/settings`)).status).toBe(404)
    expect((await fetch(`${base}/ogs-api/oauth2/token/`)).status).toBe(404)
  })
})
