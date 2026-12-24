import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BLACK, WHITE } from '../src/go/board.ts'
import { Pacer, TooFast } from '../src/ogs/pacer.ts'
import { reviewServer } from '../src/ogs/summaries.ts'
import { goodMoves, summarize } from '../src/ogs/summary.ts'

describe('summaries of finished OGS games', () => {
  it('keeps the final board, with dead stones marked', () => {
    const s = summarize({ game_id: 1, width: 9, height: 9, phase: 'finished', moves: [[0, 0], [1, 0], [8, 8], [0, 1]], removed: 'ii' })
    expect(s).toMatchObject({ size: 9, moves: 4, free: 0, first: BLACK })
    // White's last move took the corner stone.
    expect(s.board).toBe(`020000000${'2'.padEnd(9, '0')}${'0'.repeat(62)}3`)
  })
  it('counts moves that lose little as good, for the player who made them', () => {
    // Black loses 5 points on each of the first 5 moves, White never does.
    const scores = [0]
    for (let i = 0; i < 40; i++) scores.push(scores[i] - (i % 2 === 0 && i < 10 ? 5 : 0))
    expect(goodMoves(scores, { moves: 40, free: 0, first: BLACK })).toEqual({ black: 0.75, white: 1 })
    expect(goodMoves(scores, { moves: 40, free: 0, first: WHITE })).toEqual({ black: 1, white: 1 })
  })
  it('does not judge handicap stones, and has White play after them', () => {
    const scores = [0, 50, 100]
    for (let i = 2; i < 32; i++) scores.push(scores[i] + (i % 2 === 0 ? 5 : 0))
    expect(goodMoves(scores, { moves: 32, free: 2, first: BLACK })).toEqual({ black: 1, white: 0 })
  })
  it('gives no rating for short games or reviews that do not fit', () => {
    expect(goodMoves(Array(11).fill(0), { moves: 10, free: 0, first: BLACK })).toBeNull()
    expect(goodMoves(Array(40).fill(0), { moves: 40, free: 0, first: BLACK })).toBeNull()
  })
  it('may reach the review servers under the hosted security policy', () => {
    const allowed = readFileSync('public/_headers', 'utf8')
    for (const origin of ['https://online-go.com', 'https://beta.online-go.com'])
      expect(allowed).toContain(` ${new URL(reviewServer(origin)).origin}`)
  })
})

describe('asking OGS no faster than it allows', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('starts with a few, then slows down, urgent ones first', async () => {
    const pacer = new Pacer(2, 1000, 30_000)
    const ran: string[] = []
    const add = (name: string, urgent: boolean) => pacer.add(async () => { ran.push(name) }, urgent)
    add('a', true)
    add('later', false)
    const drop = add('dropped', true)
    add('b', true)
    add('c', true)
    drop()
    await vi.advanceTimersByTimeAsync(0)
    expect(ran).toEqual(['a', 'b'])
    await vi.advanceTimersByTimeAsync(1000)
    expect(ran).toEqual(['a', 'b', 'c'])
    await vi.advanceTimersByTimeAsync(1000)
    expect(ran).toEqual(['a', 'b', 'c', 'later'])
  })
  it('waits when turned away, then tries again, but not for ever', async () => {
    const pacer = new Pacer(8, 1000, 30_000)
    let tries = 0
    pacer.add(async () => { tries++; throw new TooFast() }, true)
    const next = vi.fn(async () => {})
    pacer.add(next, true)
    await vi.advanceTimersByTimeAsync(29_000)
    expect(tries).toBe(1)
    expect(next).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(65_000)
    expect(tries).toBe(3)
    expect(next).toHaveBeenCalledOnce()
  })
})
