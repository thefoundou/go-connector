import type { Analysis } from '../engineProtocol.ts'
import { type Color, BLACK, WHITE, colorName, pointName } from '../go/board.ts'

interface Props {
  analysis: Analysis
  size: number
  /** Who made the last move. */
  mover: Color | null
  /** Reasons that could be proved, for the last move and for the best one. */
  reasons: string[]
  onPlay: (at: number) => void
  /** Left out where another button hides it. */
  onHide?: () => void
}

/** Engine numbers are estimates, so they are rounded to half points. */
export const points = (n: number) => {
  const half = Math.round(n * 2) / 2
  return half === 1 ? '1 point' : `${half} points`
}

export function AnalysisPanel({ analysis: { lead, best, lastLoss }, size, mover, reasons, onPlay, onHide }: Props) {
  return (
    <div className="analysis" role="region" aria-label="Analysis">
      <p>
        <strong>
          {Math.abs(lead) < 0.75 ? 'The game is about even.'
            : `${colorName(lead > 0 ? BLACK : WHITE)} is ahead by about ${points(Math.abs(lead))}.`}
        </strong>
        {mover && lastLoss !== null &&
          (lastLoss < 0.75 ? ` ${colorName(mover)}'s last move was fine.` : ` ${colorName(mover)}'s last move lost about ${points(lastLoss)}.`)}
      </p>
      {reasons.map((r) => <p key={r}>{r}</p>)}
      <ol>
        {best.map((m, i) => (
          <li key={m.at}>
            <button onClick={() => onPlay(m.at)}>
              <span><strong>{i + 1}. {pointName(m.at, size)}</strong>{i > 0 && (m.loss < 0.25 ? ' (just as good)' : ` (${points(m.loss)} worse)`)}</span>
              {m.line.length > 1 && <span className="note">then {m.line.slice(1).map((p) => pointName(p, size)).join(', ')}</span>}
            </button>
          </li>
        ))}
      </ol>
      {onHide && <button onClick={onHide}>Hide analysis</button>}
    </div>
  )
}
