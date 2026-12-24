import type { ReactNode } from 'react'

interface ChoiceProps<T, V> {
  legend: string
  /** May be a value that is not among the options, and then none is chosen. */
  value: V
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}

export function Choice<T extends V, V extends string | number = T>({ legend, value, options, onChange }: ChoiceProps<T, V>) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={legend} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export const sizeOptions = (sizes: number[]) => sizes.map((s) => ({ value: s, label: `${s}×${s}` }))

export function KomiField({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <label className="field">
      Komi (points White gets for going second)
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {[...new Set([0, 0.5, 5.5, 6.5, 7.5, value])].sort((a, b) => a - b).map((k) => <option key={k}>{k}</option>)}
      </select>
    </label>
  )
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="notice" role="status">{children}</p>
}
