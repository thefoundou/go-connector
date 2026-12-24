import { describe, expect, it } from 'vitest'
import { WebSocket } from 'ws'
import { BLACK, WHITE } from '../src/go/board.ts'
import type { ClientMessage, ServerMessage } from '../src/roomProtocol.ts'

/** A player whose messages can be awaited in order. */
export async function player(base: string, first: ClientMessage) {
  const room = first.type === 'join' ? `?room=${first.room}` : ''
  const ws = new WebSocket(`${base.replace('http', 'ws')}/rooms${room}`)
  const inbox: ServerMessage[] = []
  let wake = () => {}
  ws.on('message', (d) => { inbox.push(JSON.parse(String(d))); wake() })
  await new Promise((ok) => ws.on('open', ok))
  const send = (m: ClientMessage) => ws.send(JSON.stringify(m))
  const next = async <T extends ServerMessage['type']>(type: T, ok: (m: any) => boolean = () => true) => {
    for (;;) {
      const i = inbox.findIndex((m) => m.type === type && ok(m))
      if (i >= 0) return inbox.splice(0, i + 1).pop() as Extract<ServerMessage, { type: T }>
      await new Promise<void>((r) => (wake = r))
    }
  }
  send(first)
  return { ws, send, next }
}

/** What every server for friend games has to do. */
export const roomTests = (base: () => string) => describe('rooms', () => {
  it('plays a game between two people, with a watcher', async () => {
    const a = await player(base(), { type: 'create', size: 9, komi: 7.5, color: BLACK })
    const seatA = await a.next('joined')
    expect(seatA.color).toBe(BLACK)
    a.send({ type: 'act', action: { type: 'move', at: 40 }, seen: 0 })
    expect((await a.next('error')).message).toMatch(/Wait/)

    const b = await player(base(), { type: 'join', room: seatA.room.toLowerCase() })
    expect((await b.next('joined')).color).toBe(WHITE)
    const c = await player(base(), { type: 'join', room: seatA.room })
    const seatC = await c.next('joined')
    expect(seatC).toMatchObject({ color: null })
    expect(seatC.token).toBeUndefined()

    a.send({ type: 'act', action: { type: 'move', at: 40 }, seen: 0 })
    const moved = (m: any) => m.game.moves.length === 1
    expect((await b.next('state', moved)).game.moves).toEqual([40])
    await c.next('state', moved)

    b.send({ type: 'act', action: { type: 'move', at: 40 }, seen: 1 })
    expect((await b.next('error')).message).toMatch(/already/)
    a.send({ type: 'act', action: { type: 'move', at: 41 }, seen: 1 })
    expect((await a.next('error')).message).toMatch(/turn/)
    b.send({ type: 'act', action: { type: 'move', at: 41 }, seen: 0 })
    expect((await b.next('error')).message).toMatch(/changed/)
    c.send({ type: 'act', action: { type: 'resign' }, seen: 1 })
    expect((await c.next('error')).message).toMatch(/watching/)

    // Leaving shows as away, and the token gets the same seat back.
    a.ws.close()
    await b.next('state', (m) => !m.present.black)
    const back = await player(base(), { type: 'join', room: seatA.room, token: seatA.token })
    expect((await back.next('joined')).color).toBe(BLACK)
    expect((await back.next('state')).game.moves).toEqual([40])
    for (const p of [b, c, back]) p.ws.close()
  })

  it('rejects unknown rooms and bad input without falling over', async () => {
    const a = await player(base(), { type: 'join', room: 'NOPE22' })
    expect(await a.next('error')).toMatchObject({ fatal: true })
    a.ws.send('not json')
    expect((await a.next('error')).message).toMatch(/could not read/)
    a.ws.send('null')
    expect((await a.next('error')).message).toMatch(/Unknown/)
    a.send({ type: 'create', size: 10_000, komi: 7.5, color: null })
    expect((await a.next('error')).message).toMatch(/Board size/)
    a.ws.close()
  })
})
