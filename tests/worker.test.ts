import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { BLACK } from '../src/go/board.ts'
import { player, roomTests } from './roomTests.ts'

/** The hosted server, in Cloudflare's own runtime on this computer. Needs `npm run build` first. */
describe.skipIf(!existsSync('dist/index.html'))('on Cloudflare', () => {
  let base = ''
  let wrangler: ChildProcess
  const saved = mkdtempSync(join(tmpdir(), 'go-connector-'))

  const start = async () => {
    const probe = createServer()
    const port = await new Promise<number>((ok) => probe.listen(0, '127.0.0.1', () => ok((probe.address() as AddressInfo).port)))
    await new Promise((ok) => probe.close(ok))
    base = `http://127.0.0.1:${port}`
    let log = ''
    wrangler = spawn('node_modules/.bin/wrangler', [
      'dev', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', '0', '--persist-to', saved,
      '--show-interactive-dev-session=false', '--var', 'OGS_CLIENT_ID:abc',
    ], { env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, detached: true })
    for (const out of [wrangler.stdout!, wrangler.stderr!]) out.on('data', (d) => (log += d))
    await vi.waitFor(async () => {
      if (wrangler.exitCode !== null) throw new Error(log)
      expect((await fetch(`${base}/config`)).status, log).toBe(200)
    }, { timeout: 40_000, interval: 250 })
  }
  const stop = async () => {
    const ended = new Promise((ok) => wrangler.once('exit', ok))
    // Its runtime is a child process, so stop the whole group.
    process.kill(-wrangler.pid!, 'SIGTERM')
    await ended
  }
  beforeAll(start, 45_000)
  afterAll(async () => {
    await stop()
    rmSync(saved, { recursive: true, force: true })
  }, 15_000)

  roomTests(() => base)

  it('serves the site, with security headers, at any page address', async () => {
    for (const path of ['/', '/ogs-callback?code=x']) {
      const r = await fetch(base + path)
      expect(r.status).toBe(200)
      expect(await r.text()).toContain('<div id="root">')
      expect(r.headers.get('content-security-policy')).toMatch(/default-src 'self'/)
    }
  })
  it('says there is no KataGo', async () => {
    expect(await (await fetch(`${base}/config`)).json()).toEqual({ ogsOrigin: 'https://online-go.com', ogsClientId: 'abc', engine: null })
    expect((await fetch(`${base}/engine/move`, { method: 'POST', body: '{}' })).status).toBe(404)
  })
  it('forwards only the listed OGS paths', async () => {
    expect((await fetch(`${base}/ogs-api/api/v1/me/settings`)).status).toBe(404)
    expect((await fetch(`${base}/ogs-api/oauth2/token/`)).status).toBe(404)
    expect((await fetch(`${base}/ogs-api/oauth2/token/`, { method: 'POST', body: 'x'.repeat(20_000) })).status).toBe(413)
  })
  it('turns away oversized and flooding connections', async () => {
    const closed = async (send: (ws: WebSocket) => void) => {
      const ws = new WebSocket(`${base.replace('http', 'ws')}/rooms`)
      await new Promise((ok) => ws.on('open', ok))
      const code = new Promise((ok) => ws.on('close', ok))
      send(ws)
      return code
    }
    expect(await closed((ws) => ws.send('x'.repeat(20_000)))).toBe(1009)
    expect(await closed((ws) => { for (let i = 0; i < 60; i++) ws.send('null') })).toBe(1008)
  })
  it('keeps games when the server restarts', async () => {
    const a = await player(base, { type: 'create', size: 9, komi: 7.5, color: BLACK })
    const seat = await a.next('joined')
    const b = await player(base, { type: 'join', room: seat.room })
    await b.next('joined')
    a.send({ type: 'act', action: { type: 'move', at: 40 }, seen: 0 })
    await b.next('state', (m) => m.game.moves.length === 1)
    a.ws.terminate()
    b.ws.terminate()
    await stop()
    await start()
    const back = await player(base, { type: 'join', room: seat.room, token: seat.token })
    expect((await back.next('joined')).color).toBe(BLACK)
    expect((await back.next('state')).game.moves).toEqual([40])
    back.ws.close()
  }, 60_000)
  it('limits how fast one visitor can open connections', async () => {
    const tries = await Promise.all(Array.from({ length: 60 }, () => new Promise<string>((ok) => {
      const ws = new WebSocket(`${base.replace('http', 'ws')}/rooms`)
      ws.on('open', () => { ws.close(); ok('open') })
      ws.on('error', (e) => ok(e.message))
    })))
    expect(tries.some((t) => /429/.test(t))).toBe(true)
    expect(tries.filter((t) => t === 'open').length).toBeGreaterThan(0)
  })
})
