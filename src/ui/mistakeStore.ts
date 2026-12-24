import { useEffect, useState, useSyncExternalStore } from 'react'
import { type Mistake, type Saved, add, answer, localDay, readAll, remove, removeDamaged } from '../ai/mistakes.ts'

/** The saved mistakes, shared by every screen that shows them and by other tabs. */

const NONE: Saved = { mistakes: [], damaged: [] }
let saved: Saved | null = null
const listeners = new Set<() => void>()

/** Use the browser's storage. Some privacy settings make even touching it throw. */
function using<T>(work: (store: Storage) => T, otherwise: T): T {
  try {
    return work(localStorage)
  } catch {
    return otherwise
  }
}
const current = () => (saved ??= using(readAll, NONE))
const refresh = () => {
  saved = null
  for (const l of listeners) l()
}
const subscribe = (listener: () => void) => {
  if (!listeners.size) addEventListener('storage', refresh)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) removeEventListener('storage', refresh)
  }
}
function change<T>(work: (store: Storage) => T, otherwise: T): T {
  const result = using(work, otherwise)
  refresh()
  return result
}

export const useMistakes = () => useSyncExternalStore(subscribe, current)
/** False when they did not all fit. */
export const keepMistakes = (found: Mistake[]) => change((s) => add(s, found), false)
/** The mistake with its new date, or null when that could not be kept. */
export const answerMistake = (id: string, good: boolean) => change((s) => answer(s, id, good, localDay(new Date())), null)
export const removeMistake = (id: string) => change((s) => remove(s, id), undefined)
export const clearDamaged = () => change(removeDamaged, undefined)

/** Today's date, kept right while the page stays open past midnight. */
export function useToday(): string {
  const [today, setToday] = useState(() => localDay(new Date()))
  useEffect(() => {
    const check = () => setToday(localDay(new Date()))
    const timer = setInterval(check, 60_000)
    addEventListener('focus', check)
    return () => {
      clearInterval(timer)
      removeEventListener('focus', check)
    }
  }, [])
  return today
}
