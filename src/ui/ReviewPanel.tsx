import { useEffect, useMemo, useRef, useState } from 'react'
import { Thinker } from '../ai/client.ts'
import type { Evidence } from '../ai/explain.ts'
import { mistakeFrom, sameMistake } from '../ai/mistakes.ts'
import { type Color, BLACK, WHITE, colorName, other, pointName } from '../go/board.ts'
import { turnOf } from '../go/game.ts'
import { type Study, gameAt, lineThrough } from '../go/study.ts'
import { points } from './AnalysisPanel.tsx'
import { keepMistakes, useMistakes, useToday } from './mistakeStore.ts'
import { Choice } from './SetupFields.tsx'

/** A costly move in the study: the node it led to, and what it gave up. */
export interface KeyMoment extends Evidence {
  id: string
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

  const { mistakes } = useMistakes()
  const today = useToday()
  const [full, setFull] = useState(false)
  // The player's own side when it is known, otherwise everything found.
  const savable = useMemo(
    () => (moments ?? []).filter((m) => !side || describeMove(study, m.id).color === side).map((m) => mistakeFrom(study, m, today)),
    [study, moments, side, today],
  )
  const unsaved = useMemo(() => savable.filter((m) => !mistakes.some((k) => sameMistake(k, m))), [savable, mistakes])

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
      {unsaved.length > 0 ? (
        <button className="primary" disabled={progress !== null} onClick={() => setFull(!keepMistakes(unsaved))}>
          Save {side ? `${colorName(side)}'s ` : ''}{unsaved.length === 1 ? 'mistake' : `${unsaved.length} mistakes`} to practise
        </button>
      ) : savable.length > 0 && (
        <p role="status">Saved in <a href="#/mistakes">My mistakes</a>, to practise on later days.</p>
      )}
      {full && unsaved.length > 0 && <p className="error" role="alert">This browser has no room to save {savable.length > unsaved.length ? 'the rest' : 'that'}. Removing old mistakes makes room.</p>}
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
