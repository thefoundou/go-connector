import { useEffect, useRef, useState } from 'react'
import { Thinker } from '../ai/client.ts'
import type { Change } from '../ai/review.ts'
import { type Color, BLACK, WHITE, colorName, other, pointName } from '../go/board.ts'
import { turnOf } from '../go/game.ts'
import { type Study, gameAt, lineThrough } from '../go/study.ts'
import { points } from './AnalysisPanel.tsx'
import { Choice } from './SetupFields.tsx'

/** A costly move in the study: the node it led to, and what it gave up. */
export interface KeyMoment {
  id: string
  loss: number
  /** KataGo's line instead of this move, and its line punishing it. */
  better?: number[]
  reply?: number[]
  change?: Change | null
}

/** "White E5", for the move that led to a node. */
export function describeMove(study: Study, id: string) {
  const game = gameAt(study, id)
  return { number: game.moves.length, color: other(turnOf(game)), name: pointName(game.moves.at(-1)!, study.size) }
}

interface Props {
  study: Study
  open: boolean
  /** The line through this node is the game to review. */
  at: string
  side: Color | null
  onSide: (side: Color | null) => void
  /** Null before the first review. */
  moments: KeyMoment[] | null
  /** Ids of the moments already answered well. */
  solved: ReadonlySet<string>
  onDone: (moments: KeyMoment[]) => void
  onTry: (moment: KeyMoment) => void
}

export function ReviewPanel({ study, open, at, side, onSide, moments, solved, onDone, onTry }: Props) {
  /** The share done so far, or null when no review is running. */
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Its own, so stepping through moves meanwhile does not stop the review.
  const thinker = useRef<Thinker>(null)
  thinker.current ??= new Thinker()
  useEffect(() => () => thinker.current!.stop(), [])

  const line = lineThrough(study, at)
  const start = () => {
    setProgress(0)
    setError(null)
    thinker.current!.review(gameAt(study, line.at(-1)!), side, setProgress, (found) => {
      setProgress(null)
      onDone(found.map(({ move, ...m }) => ({ ...m, id: line[move] })))
    }, (message) => {
      setProgress(null)
      setError(message)
    })
  }

  return (
    <details className="setup" open={open}>
      <summary>Review the whole game</summary>
      {moments && (
        <div className="analysis">
          {moments.length ? (
            <>
              <p><strong>The costliest moments.</strong> Pick one and look for something better.</p>
              <ol>
                {moments.map((m) => {
                  const { number, color, name } = describeMove(study, m.id)
                  return (
                    <li key={m.id}>
                      <button onClick={() => onTry(m)}>
                        <strong>Move {number}: {colorName(color)} {name}</strong>
                        <span className="note">lost about {points(m.loss)}{solved.has(m.id) && ', solved'}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </>
          ) : <p>No move lost more than about 2 points. Well played.</p>}
        </div>
      )}
      <Choice
        legend="Whose moves" value={side ?? 0} onChange={(v) => onSide(v || null)}
        options={[{ value: BLACK, label: 'Black' }, { value: WHITE, label: 'White' }, { value: 0, label: 'Both' }] as { value: Color | 0; label: string }[]}
      />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className={moments ? undefined : 'primary'} disabled={progress !== null || line.length < 2} onClick={start}>
          {progress !== null ? `Reviewing… ${Math.round(progress * 100)}%` : moments ? 'Review again' : 'Find the costliest moves'}
        </button>
        {progress !== null && <button onClick={() => { thinker.current!.stop(); setProgress(null) }}>Cancel</button>}
      </div>
    </details>
  )
}

export type Verdict =
  | { kind: 'checking' }
  | { kind: 'same' }
  | { kind: 'good' | 'better' | 'worse'; loss: number }

interface RetryProps {
  study: Study
  moment: KeyMoment
  /** Null until a move has been tried. */
  verdict: Verdict | null
  /** Why, when it can be proved. */
  reasons: string[]
  /** The hints asked for so far. */
  hints: string[]
  onHint?: () => void
  /** Set when there is a moment after this one. */
  onNext?: () => void
  onAgain: () => void
  onAnswer: () => void
  answer: 'hidden' | 'working' | 'shown'
  onLeave: () => void
}

export function RetryPanel({ study, moment, verdict, reasons, hints, onHint, onNext, onAgain, onAnswer, answer, onLeave }: RetryProps) {
  const { color, name } = describeMove(study, moment.id)
  const lost = points(moment.loss)
  return (
    <>
      <p>In the game, {colorName(color)} played {name} and lost about {lost}. Find something better on the board.</p>
      {verdict && (
        <p className="notice" role="status">
          {verdict.kind === 'checking' ? 'Checking your move…'
            : verdict.kind === 'same' ? 'That is the move from the game. Try a different one.'
            : verdict.kind === 'good' ? <><strong>Well found.</strong> That is about as good as the best move.</>
            : verdict.kind === 'better' ? <><strong>Better, but there is more.</strong> That loses about {points(verdict.loss)} instead of {lost}.</>
            : <><strong>Not this one.</strong> That loses about {points(verdict.loss)}.</>}
        </p>
      )}
      {verdict && reasons.map((r) => <p key={r}>{r}</p>)}
      {hints.length > 0 && <ul className="hints">{hints.map((h) => <li key={h}>{h}</li>)}</ul>}
      <div className="actions">
        {verdict && <button className={verdict.kind === 'good' ? undefined : 'primary'} onClick={onAgain}>Try again</button>}
        {onNext && <button className={verdict?.kind === 'good' ? 'primary' : undefined} onClick={onNext}>Next one</button>}
        {onHint && <button onClick={onHint}>{hints.length ? 'Another hint' : 'Give me a hint'}</button>}
        <button disabled={answer !== 'hidden'} onClick={onAnswer}>{answer === 'working' ? 'Looking…' : 'Show the best moves'}</button>
        <button onClick={onLeave}>Back to the study</button>
      </div>
    </>
  )
}
