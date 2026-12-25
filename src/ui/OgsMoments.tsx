import { useEffect, useMemo, useState } from 'react'
import type { Moment } from '../ai/review.ts'
import { type Color, BLACK, PASS, colorName, pointName } from '../go/board.ts'
import { type OgsGame, ogsPosition } from '../ogs/game.ts'
import { findScores } from '../ogs/summaries.ts'
import { BIG_LOSS, costlyMoves } from '../ogs/summary.ts'
import { points } from './AnalysisPanel.tsx'

/** The costliest moves of a finished game, by OGS's review. Undefined until known, and null when there is no review. */
export function useOgsMoments(origin: string, game: OgsGame | null, side: Color | null): Moment[] | null | undefined {
  const [scores, setScores] = useState<number[] | null>()
  const id = game?.phase === 'finished' ? game.data.game_id : null
  useEffect(() => {
    setScores(undefined)
    if (id !== null) return findScores(origin, id, setScores)
  }, [origin, id])
  return useMemo(() => (scores && game ? costlyMoves(scores, game, side) : scores === null ? null : undefined), [scores, game, side])
}

interface Props {
  game: OgsGame
  moments: Moment[] | null | undefined
  side: Color | null
  /** The number of moves on the board. */
  shown: number
  onShow: (move: number) => void
}

export function OgsMoments({ game, moments, side, shown, onShow }: Props) {
  const names = useMemo(() => (moments ?? []).map(({ move }) => {
    const { mover, last } = ogsPosition({ ...game, moves: game.moves.slice(0, move) })
    return `${colorName(mover ?? BLACK)} ${last === PASS || last === null ? 'passed' : pointName(last, game.data.width)}`
  }), [game, moments])
  if (moments === undefined) return null
  if (!moments) return <p className="sub">OGS has no review of this game, so its costliest moves are not known.</p>
  if (!moments.length) return <p>OGS’s review found no move{side ? ' of yours' : ''} that lost {BIG_LOSS} points or more.</p>
  return (
    <div className="analysis" role="region" aria-label="Costliest moves">
      <p><strong>{side ? 'Your costliest moves' : 'The costliest moves'}</strong>, by OGS’s KataGo review.</p>
      <ol>
        {moments.map((m, i) => (
          <li key={m.move}>
            <button data-close="" aria-current={shown === m.move ? 'true' : undefined} onClick={() => onShow(m.move)}>
              <strong>Move {m.move}: {names[i]}</strong>
              <span className="note">lost about {points(m.loss)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
