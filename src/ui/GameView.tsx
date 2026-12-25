import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { type Color, BLACK, PASS, WHITE, colorName, other, pointName } from '../go/board.ts'
import { type Action, type Game, describeResult, positionOf, whyIllegal } from '../go/game.ts'
import { areaScore } from '../go/score.ts'
import { BoardView } from './BoardView.tsx'
import { Players } from './Players.tsx'

interface Props {
  game: Game
  names: { black: string; white: string }
  notes?: { black?: string; white?: string }
  /** 'both' for two people at one screen, null when watching. */
  me: Color | 'both' | null
  /** Set while nothing can be played, for example before a friend joins. */
  locked?: boolean
  onAct: (action: Action) => void
  /** Replaces the default "Black to play" line. */
  status?: string
  error?: string | null
  /** More buttons and options, beside the usual ones. */
  children?: ReactNode
}

export function GameView({ game, names, notes, me, locked, onAct, status, error, children }: Props) {
  const pos = useMemo(() => positionOf(game), [game])
  const score = useMemo(
    () => (game.phase === 'play' ? null : areaScore(pos.board, game.size, game.komi, game.dead)),
    [game, pos],
  )
  const [hint, setHint] = useState<string | null>(null)
  const [resigning, setResigning] = useState(false)
  useEffect(() => {
    setHint(null)
    setResigning(false)
  }, [game])

  const seated = me !== null && !locked
  const myTurn = seated && game.phase === 'play' && (me === 'both' || me === pos.turn)
  const marking = seated && game.phase === 'scoring'
  const accepted = me !== null && me !== 'both' && game.accepted.includes(me)
  const byResignation = game.result?.by === 'resignation'

  const onPoint = (at: number) => {
    if (marking) {
      if (pos.board[at]) onAct({ type: 'toggleDead', at })
      return
    }
    const problem = whyIllegal(pos, game.size, at)
    setHint(problem)
    if (!problem) onAct({ type: 'move', at })
  }

  const last = game.moves.at(-1) ?? null
  const line =
    status ??
    (game.result ? describeResult(game.result)
      : game.phase === 'scoring' ? 'Count the score'
      : `${colorName(pos.turn)} to play`)

  return (
    <div className="play">
      <BoardView
        size={game.size} board={pos.board} last={last}
        dead={byResignation ? [] : game.dead}
        owner={score && !byResignation ? score.owner : undefined}
        preview={myTurn ? pos.turn : null}
        onPoint={myTurn || marking ? onPoint : undefined}
      />
      <section className="panel" aria-label="Game">
        <div className="status">
          <h1 aria-live="polite">{line}</h1>
          {last !== null && game.phase === 'play' && (
            <p className="sub">
              Move {game.moves.length}: {colorName(other(pos.turn))}{' '}
              {last === PASS ? 'passed' : `played ${pointName(last, game.size)}`}
            </p>
          )}
          {score && !byResignation && (
            <p className="score">Black {score.black} <span>to</span> White {score.white}</p>
          )}
        </div>
        <Players
          turn={game.phase === 'play' ? pos.turn : null}
          black={{ name: names.black, note: notes?.black, captures: pos.captures[BLACK] }}
          white={{ name: names.white, note: notes?.white ?? `${game.komi} komi`, captures: pos.captures[WHITE] }}
        />
        {(error || hint) && <p className="error" role="alert">{error || hint}</p>}
        {marking && <p>Tap any group that is dead to mark it. Marked stones count for the other side.</p>}
        <div className="actions">
          {game.phase === 'play' && seated && (resigning ? (
            <>
              <button className="danger" onClick={() => onAct({ type: 'resign' })}>
                Resign{me === 'both' ? ` as ${colorName(pos.turn)}` : ''}
              </button>
              <button onClick={() => setResigning(false)}>Keep playing</button>
            </>
          ) : (
            <>
              <button disabled={!myTurn} onClick={() => onAct({ type: 'move', at: PASS })}>Pass</button>
              <button onClick={() => setResigning(true)}>Resign…</button>
            </>
          ))}
          {marking && (
            <>
              <button className="primary" disabled={accepted} onClick={() => onAct({ type: 'accept', dead: game.dead })}>
                {accepted ? 'Waiting for the other player' : 'Accept score'}
              </button>
              <button onClick={() => onAct({ type: 'resume' })}>Keep playing</button>
            </>
          )}
          {children}
        </div>
      </section>
    </div>
  )
}
