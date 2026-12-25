import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import { EngineError, Katago, findKatago } from '../server/katago.ts'

const command = [process.execPath, fileURLToPath(new URL('./fakeKatago.mjs', import.meta.url))]
const engine = new Katago({ command, model: 'm', humanModel: 'h' })
const start = async (e: Katago | null) => {
  const app = createApp({ ogsOrigin: 'http://127.0.0.1:1', ogsClientId: '', engine: e })
  await new Promise<void>((ok) => app.listen(0, '127.0.0.1', ok))
  return { app, base: `http://127.0.0.1:${(app.address() as AddressInfo).port}` }
}
let on: Awaited<ReturnType<typeof start>>
let off: Awaited<ReturnType<typeof start>>
beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  on = await start(engine)
  off = await start(null)
})
afterAll(() => {
  for (const { app } of [on, off]) {
    app.closeAllConnections()
    app.close()
  }
})

const D4 = 5 * 9 + 3
const game = (komi = 7.5, moves: unknown = [], more = {}) => ({ size: 9, komi, moves, ...more })
const post = async (path: string, body: unknown, base = on.base, init: RequestInit = {}) => {
  const r = await fetch(`${base}/engine/${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body), ...init,
  })
  return { status: r.status, body: await r.json() }
}

describe('KataGo opponents', () => {
  it('plays the best move at full strength and a human choice otherwise', async () => {
    expect((await post('move', { game: game(), level: 'katago' })).body).toEqual({ type: 'move', at: D4 })
    expect((await post('move', { game: game(), level: 'club' })).body).toEqual({ type: 'move', at: 12 })
  })
  it('never plays an illegal human choice', async () => {
    // The only move people would play is taken, so it falls back to the best move.
    expect((await post('move', { game: game(7.5, [12]), level: 'club' })).body).toEqual({ type: 'move', at: D4 })
  })
  it('passes when the search says so', async () => {
    expect((await post('move', { game: game(5), level: 'casual' })).body).toEqual({ type: 'move', at: -1 })
  })
  it('resigns only when far behind, late in the game', async () => {
    const many = Array.from({ length: 28 }, (_, i) => i + (i > 11 ? 1 : 0))
    const lost = vi.spyOn(engine, 'query').mockResolvedValue([
      { turnNumber: 28, rootInfo: { scoreLead: -30, winrate: 0.001, visits: 9 }, moveInfos: [{ move: 'D4', visits: 9, scoreLead: -30, pv: [] }] },
    ])
    expect((await post('move', { game: game(7.5, many), level: 'katago' })).body).toEqual({ type: 'resign' })
    expect((await post('move', { game: game(7.5, []), level: 'katago' })).body.type).toBe('move')
    // White is the one ahead, so White does not resign.
    expect((await post('move', { game: game(7.5, [...many, 40]), level: 'katago' })).body.type).toBe('move')
    lost.mockRestore()
  })
})

describe('analysis', () => {
  it('reports the lead, the best moves and what the last move lost', async () => {
    const { body } = await post('analysis', { game: game(7.5, [40]) })
    // Black led by 3 before E5 and trails by 4 after it. White is to move, so J9 is worse for White.
    expect(body).toEqual({
      lead: -4, lastLoss: 7,
      best: [{ at: D4, loss: 0, line: [D4, 40] }, { at: 8, loss: 2, line: [8] }],
      instead: [D4, 40], change: null,
    })
  })
  it('has no last move at the start', async () => {
    expect((await post('analysis', { game: game() })).body).toMatchObject({ lastLoss: null, instead: null })
  })
  it('sends set-up stones, colours and rules the way KataGo expects', async () => {
    const spy = vi.spyOn(engine, 'query')
    await post('analysis', { game: game(0.5, [0, -1], { setup: { black: [40], white: [8], toPlay: 2 } }) })
    expect(spy.mock.calls[0][0]).toMatchObject({
      boardXSize: 9, komi: 0.5, rules: 'chinese-ogs', whiteHandicapBonus: '0', initialPlayer: 'W',
      initialStones: [['B', 'E5'], ['W', 'J9']], moves: [['W', 'A9'], ['B', 'pass']], analyzeTurns: [1, 2],
    })
    spy.mockRestore()
  })
})

describe('influence', () => {
  it('reports who KataGo expects to own each point, and the stones it expects to die', async () => {
    const ownership = Array.from({ length: 81 }, (_, i) => (i === 40 ? -0.904 : i === 8 ? -0.2 : 0.5))
    const spy = vi.spyOn(engine, 'query').mockResolvedValue([
      { turnNumber: 2, rootInfo: { scoreLead: 0, winrate: 0.5, visits: 1 }, moveInfos: [], ownership },
    ])
    // Black's E5 is expected to die. White's J9 is not, and empty points cannot.
    const { status, body } = await post('influence', { game: game(7.5, [40, 8]) })
    expect(status).toBe(200)
    expect(body.dead).toEqual([40])
    expect([body.lean.length, body.lean[40], body.lean[0]]).toEqual([81, -0.9, 0.5])
    spy.mockRestore()
  })
  it('refuses illegal games, and says so when KataGo gives no answer', async () => {
    expect((await post('influence', { game: game(7.5, [40, 40]) })).status).toBe(400)
    expect(await post('influence', { game: game() })).toMatchObject({ status: 503, body: { error: /could not judge/ } })
    expect((await post('influence', { game: game() }, off.base)).status).toBe(503)
  })
})

describe('whole-game review', () => {
  const lines = { better: [D4, 40], reply: [D4, 40], change: null }
  const ten = [0, 1, 2, 3, 4, 5, 6, 7, 40, 41]
  /** Every line of the answer. */
  const review = async (body: unknown) => {
    const r = await fetch(`${on.base}/engine/review`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    })
    return { status: r.status, lines: (await r.text()).trim().split('\n').map((l) => JSON.parse(l)) }
  }
  it('finds the costliest moves, trusting the longer look', async () => {
    const { status, lines: said } = await review({ game: game(6, ten), side: null })
    expect(status).toBe(200)
    // Move 2 cost 6 points, but it is right next to a costlier one.
    expect(said.at(-1)).toEqual({ moments: [{ move: 3, loss: 12, ...lines }, { move: 9, loss: 3.5, ...lines }] })
    const shares = said.slice(0, -1).map((l) => l.progress)
    expect(shares.length).toBeGreaterThan(10)
    expect(shares).toEqual(shares.toSorted((a, b) => a - b))
    expect(shares.at(-1)).toBe(1)
  })
  it('looks at one side when asked', async () => {
    const found = async (side: number) => (await review({ game: game(6, ten), side })).lines.at(-1).moments
    expect(await found(1)).toEqual([{ move: 3, loss: 12, ...lines }, { move: 9, loss: 3.5, ...lines }])
    // Move 6 looked like White's biggest loss at first glance, but was not one.
    expect(await found(2)).toEqual([{ move: 2, loss: 6, ...lines }])
  })
  it('leaves out the passes that end a game', async () => {
    const spy = vi.spyOn(engine, 'query')
    await review({ game: game(6, [0, -1, 2, -1, -1]), side: null })
    expect(spy.mock.calls[0][0].analyzeTurns).toEqual([0, 1, 2, 3])
    spy.mockRestore()
  })
  it('refuses games it cannot review', async () => {
    expect(await review({ game: game(6, [-1, -1]), side: null })).toMatchObject({ status: 400, lines: [{ error: /no moves/ }] })
    expect(await review({ game: game(6, ten), side: 3 })).toMatchObject({ status: 400 })
  })
  it('runs two at a time, and reports a crash part way', async () => {
    const leave = new AbortController()
    const stuck = [1, 2].map(() => post('review', { game: game(2, ten), side: null }, on.base, { signal: leave.signal }).catch(() => 'left'))
    await vi.waitFor(async () => expect((await review({ game: game(6, ten), side: null })).lines[0].error).toMatch(/other reviews/))
    leave.abort()
    await Promise.all(stuck)
    await vi.waitFor(async () => expect((await review({ game: game(6, ten), side: null })).status).toBe(200))
    const spy = vi.spyOn(engine, 'query').mockImplementationOnce(async (_q, _s, progress) => {
      progress?.(1)
      throw new EngineError('KataGo stopped unexpectedly. Try again.')
    })
    expect((await review({ game: game(6, ten), side: null })).lines.at(-1)).toEqual({ error: 'KataGo stopped unexpectedly. Try again.' })
    spy.mockRestore()
  })
})

describe('engine requests', () => {
  it.each([
    ['not json', 400], ['null', 400], ['{}', 400], [{ level: 'club' }, 400],
    [{ game: game(), level: 'rank_9d' }, 400], [{ game: game(), level: undefined }, 400],
    [{ game: { ...game(), size: 25 }, level: 'club' }, 400], [{ game: game(7.3), level: 'club' }, 400],
    [{ game: game(7.5, [40, 40]), level: 'club' }, 400], [{ game: game(7.5, ['x']), level: 'club' }, 400],
    [{ game: game(7.5, 'abc'), level: 'club' }, 400], [{ game: game(7.5, Array(1001).fill(-1)), level: 'club' }, 400],
    [{ game: game(7.5, [], { setup: {} }), level: 'club' }, 400],
    [{ game: game(7.5, [], { setup: { black: [99], white: [], toPlay: 1 } }), level: 'club' }, 400],
    [JSON.stringify({ pad: 'x'.repeat(70_000) }), 413],
  ])('refuses %.60j', async (body, status) => {
    const r = await post('move', body)
    expect(r.status).toBe(status)
    expect(r.body.error).toBeTruthy()
  })
  it('refuses requests another site could make', async () => {
    expect((await post('move', '{}', on.base, { headers: { 'content-type': 'text/plain' } })).status).toBe(415)
    expect((await fetch(`${on.base}/engine/move`)).status).toBe(405)
    expect((await post('other', {})).status).toBe(404)
  })
  it('recovers after KataGo crashes', async () => {
    expect(await post('move', { game: game(1), level: 'katago' })).toMatchObject({ status: 503, body: { error: /unexpectedly/ } })
    expect((await post('move', { game: game(), level: 'katago' })).status).toBe(200)
  })
  it('passes on a refusal from KataGo', async () => {
    expect((await post('move', { game: game(3), level: 'katago' })).body.error).toMatch(/could not read/)
  })
  it('limits how many wait, and frees places when people leave', async () => {
    const leave = new AbortController()
    const stuck = Array.from({ length: 8 }, () =>
      post('move', { game: game(2), level: 'katago' }, on.base, { signal: leave.signal }).catch(() => 'left'))
    await vi.waitFor(async () =>
      expect((await post('move', { game: game(), level: 'katago' })).body.error).toMatch(/busy/))
    leave.abort()
    expect(await Promise.all(stuck)).toEqual(Array(8).fill('left'))
    await vi.waitFor(async () => expect((await post('move', { game: game(), level: 'katago' })).status).toBe(200))
  })
  it('works without KataGo, and tells the browser which it is', async () => {
    const config = async (base: string) => (await fetch(`${base}/config`)).json()
    expect(await config(on.base)).toEqual({ ogsOrigin: 'http://127.0.0.1:1', ogsClientId: '', engine: { human: true } })
    expect((await config(off.base)).engine).toBeNull()
    expect((await post('move', { game: game(), level: 'club' }, off.base)).body.error).toMatch(/not set up/)
  })
  it('needs both a program and a network', () => {
    expect(findKatago({ KATAGO_PATH: '/nowhere/katago' })).toBeNull()
    expect(findKatago({ KATAGO_PATH: command[1], KATAGO_MODEL: '/nowhere' })).toBeNull()
    expect(findKatago({ KATAGO_PATH: command[1], KATAGO_MODEL: command[1], KATAGO_HUMAN_MODEL: '/nowhere' }))
      .toEqual({ command: [command[1]], model: command[1], humanModel: undefined })
  })
})
