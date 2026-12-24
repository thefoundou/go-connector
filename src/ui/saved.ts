import { useEffect, useState } from 'react'

/** State that survives a reload. Falls back to memory when storage is unavailable. */
export function useSaved<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null') ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Private browsing or full storage: the game still works, it just is not kept.
    }
  }, [key, value])
  return [value, setValue] as const
}
