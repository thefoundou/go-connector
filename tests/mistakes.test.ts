import { describe, expect, it } from 'vitest'
import { hintsFor, whyBad } from '../src/ai/explain.ts'
import {
  type Mistake, type Store, GAPS, add, addDays, answer, daysBetween, dueOn, gameBefore, localDay, mistakeFrom, readAll, remove, removeDamaged, schedule,
} from '../src/ai/mistakes.ts'
import { BLACK, WHITE } from '../src/go/board.ts'
import { positionOf, turnOf } from '../src/go/game.ts'
import { ROOT, addMove, newStudy } from '../src/go/study.ts'

const TODAY = '2026-12-24'

/** A stand-in for localStorage that holds up to `room` characters. */
function fakeStore(room = Infinity) {
  const data = new Map<string, string>()
  const store: Store = {
    get length() { return data.size },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      const others = [...data].reduce((sum, [key, value]) => sum + (key === k ? 0 : value.length), 0)
      if (others + v.length > room) throw new DOMException('Full', 'QuotaExceededError')
      data.set(k, v)
    },
    removeItem: (k) => { data.delete(k) },
  }
  return { store, data }
}

/** A study with these moves on its main line, and the last move as the costly one. */
function reviewed(moves: number[], evidence = {}) {
  let study = newStudy(9, 7.5)
  let id = ROOT
  for (const m of moves) ({ study, id } = addMove(study, id, m))
  return { study, moment: { id, loss: 6, ...evidence } }
}
const mistake = (...moves: number[]): Mistake => {
  const { study, moment } = reviewed(moves)
  return mistakeFrom(study, moment, TODAY)
}

describe('scheduling', () => {
  it('moves a good answer further out each time, and stops at the longest gap', () => {
    let at = { step: 0, due: TODAY }
    const gaps: number[] = []
    for (let i = 0; i < 7; i++) {
      const next = schedule(at.step, true, at.due)
      gaps.push(daysBetween(at.due, next.due))
      at = next
    }
    expect(gaps).toEqual([3, 7, 14, 30, 60, 60, 60])
  })
  it('brings a miss back the next day and starts over', () => {
    expect(schedule(4, false, TODAY)).toEqual({ step: 0, due: '2026-12-25' })
  })
  it('counts from the day of the answer, not the day it was due', () => {
    expect(schedule(0, true, '2027-02-27').due).toBe('2027-03-02')
  })
  it('crosses years, leap days and clock changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-03-13', 3)).toBe('2027-03-16')
    expect(addDays('2027-10-30', 3)).toBe('2027-11-02')
  })
  it("uses the player's own day, from midnight to midnight", () => {
    expect(localDay(new Date(2026, 11, 24, 0, 0))).toBe(TODAY)
    expect(localDay(new Date(2026, 11, 24, 23, 59))).toBe(TODAY)
    expect(localDay(new Date(2026, 11, 25, 0, 0))).toBe('2026-12-25')
  })
  it('shows what is due or overdue, longest waiting first, then costliest', () => {
    const at = (id: string, due: string, loss: number) => ({ ...mistake(40), id, due, loss })
    const all = [at('later', '2026-12-25', 9), at('small', TODAY, 3), at('big', TODAY, 8), at('old', '2026-12-01', 2)]
    expect(dueOn(all, TODAY).map((m) => m.id)).toEqual(['old', 'big', 'small'])
  })
})

describe('saving from a review', () => {
  const evidence = { better: [30, 31], reply: [30], change: { stones: [40], own: true, area: 'the centre' } }

  it('stands alone and comes back tomorrow', () => {
    const { study, moment } = reviewed([40, 41, 10], evidence)
    const { store } = fakeStore()
    expect(add(store, [mistakeFrom(study, moment, TODAY)])).toBe(true)
    const [m] = readAll(store).mistakes
    expect(m).toMatchObject({ size: 9, komi: 7.5, moves: [40, 41], move: 10, loss: 6, step: 0, due: addDays(TODAY, GAPS[0]), ...evidence })
    expect(turnOf(gameBefore(m))).toBe(BLACK)
    const pos = positionOf(gameBefore(m))
    expect([pos.board[40], pos.board[41], pos.board[10]]).toEqual([BLACK, WHITE, 0])
    // Enough is kept for hints and reasons.
    expect(hintsFor(pos, m.size, m).length).toBeGreaterThan(1)
    expect(whyBad(pos, m.size, m.move, m)[0].text).toMatch(/KataGo now expects/)
  })
  it('keeps a set-up position and who plays first', () => {
    const setup = { black: [40], white: [41], toPlay: WHITE }
    const { study, id } = addMove(newStudy(9, 0, setup), ROOT, 10)
    const { store } = fakeStore()
    add(store, [mistakeFrom(study, { id, loss: 5 }, TODAY)])
    const [m] = readAll(store).mistakes
    expect(m).toMatchObject({ komi: 0, setup, moves: [], move: 10 })
    expect(turnOf(gameBefore(m))).toBe(WHITE)
  })
  it('does not keep the same move in the same position twice, even by another move order', () => {
    const { store } = fakeStore()
    add(store, [mistake(40, 41, 20, 10)])
    const [first] = readAll(store).mistakes
    answer(store, first.id, true, TODAY)
    add(store, [mistake(40, 41, 20, 10), mistake(20, 41, 40, 10)])
    const { mistakes } = readAll(store)
    expect(mistakes).toHaveLength(1)
    // Its progress is kept too.
    expect(mistakes[0].step).toBe(1)
  })
  it('does not save one twice in a single go', () => {
    const { store } = fakeStore()
    add(store, [mistake(40, 10), mistake(40, 10)])
    expect(readAll(store).mistakes).toHaveLength(1)
  })
  it('keeps a different move, or the same move elsewhere', () => {
    const { store } = fakeStore()
    add(store, [mistake(40, 10), mistake(40, 11), mistake(39, 10), mistake(40, 41, 10)])
    expect(readAll(store).mistakes).toHaveLength(4)
  })
})

describe('storage', () => {
  it('records answers and removals', () => {
    const { store } = fakeStore()
    add(store, [mistake(40, 10), mistake(40, 11)])
    const [a, b] = readAll(store).mistakes
    expect(answer(store, a.id, true, TODAY)).toMatchObject({ step: 1, due: '2026-12-27' })
    remove(store, b.id)
    expect(readAll(store).mistakes).toEqual([{ ...a, step: 1, due: '2026-12-27' }])
    // Removed in another tab: it must not come back.
    expect(answer(store, b.id, true, TODAY)).toBeNull()
    expect(readAll(store).mistakes).toHaveLength(1)
  })
  it('sets damaged ones aside and keeps the rest', () => {
    const { store, data } = fakeStore()
    const { id: _, ...good } = mistake(40, 41, 10)
    data.set('study', '{"not":"ours"}')
    data.set('mistake:good', JSON.stringify(good))
    const bad = {
      cut: JSON.stringify(good).slice(0, 40), empty: '', nothing: 'null', number: '7', list: '[]',
      size: { size: 10 }, komi: { komi: 'x' }, noMoves: { moves: null }, offBoard: { moves: [81] }, move: { move: 1.5 },
      loss: { loss: null }, better: { better: [999] }, change: { change: { stones: 'x', own: true, area: null } },
      step: { step: -1 }, due: { due: 'soon' }, noDay: { due: '2026-99-99' },
      setup: { setup: { black: [1], white: [1], toPlay: 1 } }, halfSetup: { setup: { toPlay: 1 } },
    }
    for (const [name, b] of Object.entries(bad)) data.set(`mistake:${name}`, typeof b === 'string' ? b : JSON.stringify({ ...good, ...b }))
    const { mistakes, damaged } = readAll(store)
    expect(mistakes.map((m) => m.id)).toEqual(['good'])
    expect(damaged).toHaveLength(Object.keys(bad).length)
    // Saving more leaves them alone, until the player asks.
    add(store, [mistake(40, 10)])
    expect(readAll(store).damaged).toHaveLength(Object.keys(bad).length)
    removeDamaged(store)
    expect([...data.keys()].filter((k) => k === 'study' || k === 'mistake:good')).toHaveLength(2)
    expect(readAll(store)).toMatchObject({ damaged: [], mistakes: { length: 2 } })
  })
  it('says so when storage is full, and keeps what was there', () => {
    const one = JSON.stringify(mistake(40, 10)).length
    const { store } = fakeStore(one * 1.5)
    expect(add(store, [mistake(40, 10), mistake(40, 11)])).toBe(false)
    const { mistakes } = readAll(store)
    expect(mistakes).toHaveLength(1)
    const full: Store = { ...store, length: store.length, setItem: () => { throw new DOMException('Full', 'QuotaExceededError') } }
    expect(answer(full, mistakes[0].id, true, TODAY)).toBeNull()
    expect(readAll(store).mistakes).toEqual(mistakes)
  })
  it('still works for a step beyond the longest gap', () => {
    const { store, data } = fakeStore()
    const { id: _, ...m } = mistake(40)
    data.set('mistake:x', JSON.stringify({ ...m, step: 99 }))
    expect(answer(store, 'x', true, TODAY)?.due).toBe(addDays(TODAY, 60))
  })
})
