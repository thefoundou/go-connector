import { memo } from 'react'
import type { Summary } from '../ogs/summary.ts'

/** A small picture of a finished game. The row beside it says the rest in words. */
export const MiniBoard = memo(function MiniBoard({ summary }: { summary: Summary | null }) {
  if (!summary) return <span className="mini" aria-hidden="true" />
  const { size, board } = summary
  const lines = Array.from({ length: size }, (_, i) => `M.5 ${i + 0.5}H${size - 0.5}M${i + 0.5} .5V${size - 0.5}`).join('')
  return (
    <svg className="mini" viewBox={`-.3 -.3 ${size + 0.6} ${size + 0.6}`} aria-hidden="true">
      <path d={lines} />
      {[...board].map((c, at) => c !== '0' && (
        <circle
          key={at} cx={(at % size) + 0.5} cy={Math.floor(at / size) + 0.5} r="0.48"
          className={c === '1' || c === '3' ? 'own-black' : 'own-white'} opacity={c > '2' ? 0.4 : undefined}
        />
      ))}
    </svg>
  )
})
