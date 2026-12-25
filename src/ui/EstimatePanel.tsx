import type { Estimate } from '../ai/estimate.ts'
import { BLACK, WHITE, colorName } from '../go/board.ts'
import type { Score } from '../go/score.ts'
import { points } from './AnalysisPanel.tsx'
import { LEANS } from './BoardView.tsx'

/** What to show over the board: points already secure, or everything that leans one way. */
export type View = 'score' | 'influence'

interface Props {
  view: View
  /** Both null while the computer is working them out. */
  estimate: Estimate | null
  byKata: boolean
  score: Score | null
  komi: number
}

export function EstimatePanel({ view, estimate, byKata, score, komi }: Props) {
  if (!estimate || !score) return <div className="analysis"><p>{view === 'score' ? 'Counting…' : 'Working out influence…'}</p></div>
  if (view === 'score') {
    const lead = score.black - score.white
    const open = score.owner.filter((o) => !o).length
    // The estimate varies by up to a few points each time, more on big boards, so a smaller lead means nothing yet.
    const close = open ? Math.sqrt(score.owner.length) / 4 : 0.5
    return (
      <div className="analysis" role="region" aria-label="Score so far">
        <p className="score">Black {score.black} <span>to</span> White {score.white}</p>
        <p>
          {Math.abs(lead) < close ? 'The score is about even so far.'
            : `${colorName(lead > 0 ? BLACK : WHITE)} is ahead by about ${points(Math.abs(lead))} so far.`}
          {open > 0 && ` ${open} ${open === 1 ? 'point is' : 'points are'} still open.`}
        </p>
        <p className="sub">
          Counts living stones and ground that looks secure{komi ? `, with ${komi} komi for White` : ''}. The computer's rough guess: it can misjudge
          which stones are dead.
        </p>
      </div>
    )
  }
  const black = estimate.lean.filter((v) => v >= LEANS).length
  const white = estimate.lean.filter((v) => v <= -LEANS).length
  return (
    <div className="analysis" role="region" aria-label="Influence">
      <p>
        <strong>Black is stronger on {points(black)}, White on {white}.</strong>
        {' '}{estimate.lean.length - black - white} could go either way.
      </p>
      <p className="sub">
        Bigger squares mean firmer control. {byKata ? 'This is who KataGo expects to end up with each point.'
          : "The built-in computer's rough guess, from playing the position out many times."}
      </p>
    </div>
  )
}
