import { PASS } from '../go/board.ts'
import { type Game, type Setup, SIZES, newGame, positionOf, turnOf } from '../go/game.ts'
import { type Study, gameAt, nodeOf } from '../go/study.ts'
import type { Evidence } from './explain.ts'

/** A move that cost points, and what KataGo said about it. */
export interface CostlyMove extends Evidence {
  /** The move that was played: a point or PASS. */
  move: number
}

/**
 * A costly move kept for practice. It holds its own copy of the moves that lead to
 * the position, so it does not need the study it came from.
 */
export interface Mistake extends CostlyMove {
  id: string
  size: number
  komi: number
  setup?: Setup
  /** Up to the position, without the costly move. */
  moves: number[]
  /** How many good answers in a row, as an index into GAPS. */
  step: number
  /** The first day to practise it, as "2026-12-24" in the player's own time zone. */
  due: string
}

/** Days until a mistake comes back. A good answer moves one along, and the last repeats. */
export const GAPS = [1, 3, 7, 14, 30, 60]

/** The date on the player's own clock. Days written this way sort in order. */
export const localDay = (now: Date) =>
  [String(now.getFullYear()).padStart(4, '0'), ...[now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0'))].join('-')

const DAY_MS = 86_400_000
// Counted in UTC, where every day is 24 hours long.
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10)
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)

/** When to show a mistake again after an answer on `today`. */
export function schedule(step: number, good: boolean, today: string): Pick<Mistake, 'step' | 'due'> {
  const next = good ? Math.min(step + 1, GAPS.length - 1) : 0
  return { step: next, due: addDays(today, GAPS[next]) }
}

/** What to practise on a day: longest waiting first, then costliest. */
export const dueOn = (mistakes: Mistake[], today: string) =>
  mistakes.filter((m) => m.due <= today).sort((a, b) => a.due.localeCompare(b.due) || b.loss - a.loss)

/** The position to find a better move in. */
export const gameBefore = ({ size, komi, setup, moves }: Mistake): Game => ({ ...newGame(size, komi, setup), moves })

/** A costly move in a study, ready to keep. It first comes back the day after `today`. */
export function mistakeFrom(study: Study, moment: Evidence & { id: string }, today: string): Mistake {
  const { parent, move } = nodeOf(study, moment.id)
  const { size, komi, setup, moves } = gameAt(study, parent!)
  const { loss, better, reply, change } = moment
  return {
    id: Math.random().toString(36).slice(2),
    size, komi, ...(setup && { setup }), moves, move: move!, loss,
    ...(better && { better }), ...(reply && { reply }), ...(change && { change }),
    ...schedule(0, false, today),
  }
}

/** Whether two are the same move in the same position, however each game got there. */
export function sameMistake(a: Mistake, b: Mistake): boolean {
  // The quick checks first: working out a position means replaying its game.
  return a.size === b.size && a.move === b.move && turnOf(a) === turnOf(b)
    && String(positionOf(a).board) === String(positionOf(b).board)
}

// Storage. Each mistake has its own key, so one that is damaged or does not fit
// cannot take the others with it, and two open tabs do not overwrite each other.

const PREFIX = 'mistake:'
export type Store = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>

export interface Saved {
  mistakes: Mistake[]
  /** Keys that hold something this app cannot read. Left alone until the player deletes them. */
  damaged: string[]
}

export function readAll(store: Store): Saved {
  const out: Saved = { mistakes: [], damaged: [] }
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k) => k?.startsWith(PREFIX)) as string[]
  for (const key of keys.sort()) {
    const m = parse(key.slice(PREFIX.length), store.getItem(key))
    if (m) out.mistakes.push(m)
    else out.damaged.push(key)
  }
  return out
}

function write(store: Store, { id, ...rest }: Mistake): boolean {
  try {
    store.setItem(PREFIX + id, JSON.stringify(rest))
    return true
  } catch {
    // Full or blocked. What was there before is still there.
    return false
  }
}

/** Keep new mistakes, skipping any already kept. False when at least one did not fit. */
export function add(store: Store, found: Mistake[]): boolean {
  const kept = readAll(store).mistakes
  for (const m of found) {
    if (kept.some((k) => sameMistake(k, m))) continue
    if (!write(store, m)) return false
    kept.push(m)
  }
  return true
}

/** Record an answer. Null when it could not be kept, and then the mistake stays due. */
export function answer(store: Store, id: string, good: boolean, today: string): Mistake | null {
  // Read again: another tab may have changed or removed it.
  const m = parse(id, store.getItem(PREFIX + id))
  if (!m) return null
  const next = { ...m, ...schedule(m.step, good, today) }
  return write(store, next) ? next : null
}

export const remove = (store: Store, id: string) => store.removeItem(PREFIX + id)
export const removeDamaged = (store: Store) => readAll(store).damaged.forEach((key) => store.removeItem(key))

/** A stored mistake, or null when any part of it would be unsafe to use. */
function parse(id: string, text: string | null): Mistake | null {
  try {
    const m = JSON.parse(text!) as Mistake
    const { size, komi, setup, moves, move, loss, better, reply, change, step, due } = m
    if (!SIZES.includes(size)) return null
    const isPoint = (at: unknown) => Number.isInteger(at) && (at as number) >= PASS && (at as number) < size * size
    const areStones = (list: unknown) => Array.isArray(list) && list.every((at) => isPoint(at) && at !== PASS)
    const isLine = (list: unknown) => list == null || (Array.isArray(list) && list.every(isPoint))
    const fine = Array.isArray(moves) && moves.every(isPoint) && isPoint(move) && Number.isFinite(loss)
      && isLine(better) && isLine(reply)
      && (change == null || (areStones(change.stones) && typeof change.own === 'boolean' && (change.area === null || typeof change.area === 'string')))
      && Number.isInteger(step) && step >= 0
      && typeof due === 'string' && /^\d{4}-\d\d-\d\d$/.test(due) && !Number.isNaN(Date.parse(due))
    if (!fine) return null
    // Throws when the size, komi or starting stones make no sense.
    newGame(size, komi, setup)
    return { ...m, id }
  } catch {
    return null
  }
}
