import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Thinker } from '../ai/client.ts'
import { type Evidence, NO_REASON, type Reason, hintsFor, whyBad, whyBetter } from '../ai/explain.ts'
import type { CostlyMove } from '../ai/mistakes.ts'
import { judge } from '../ai/review.ts'
import type { Analysis } from '../engineProtocol.ts'
import { BLACK, PASS, WHITE, colorName, other, pointName } from '../go/board.ts'
import { type Game, positionAfter, positionOf, whyIllegal } from '../go/game.ts'
import { AnalysisPanel, points } from './AnalysisPanel.tsx'
import { BoardView } from './BoardView.tsx'
import { Players } from './Players.tsx'
import { usePhone } from './Sheet.tsx'

type Verdict =
  | { kind: 'checking' }
  | { kind: 'same' }
  | { kind: 'good' | 'better' | 'worse'; loss: number }

interface Props {
  /** The position to find a better move in. */
  before: Game
  mistake: CostlyMove
  onTry?: (move: number) => void
  /** Called for each move judged, and with false when the best moves are shown. */
  onAnswer: (good: boolean) => void
  /** Set when there is another one after this. */
  onNext?: () => void
  leaveLabel: string
  onLeave: () => void
  /** Shown under the verdict. */
  children?: ReactNode
  /** Shown last, for things done rarely. */
  footer?: ReactNode
}

/** Look for a better move than the one from the game. Give each mistake its own `key`. */
export function Retry({ before, mistake, onTry, onAnswer, onNext, leaveLabel, onLeave, children, footer }: Props) {
  const [tried, setTried] = useState<number | null>(null)
  /** Null until a move has been tried, and when checking it failed. */
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  /** KataGo's answer to a try, for saying why it fails. */
  const [evidence, setEvidence] = useState<Evidence | null>(null)
  const [hintCount, setHintCount] = useState(0)
  const [answer, setAnswer] = useState<Analysis | 'working' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const phone = usePhone()
  const thinker = useRef<Thinker>(null)
  thinker.current ??= new Thinker()
  useEffect(() => () => thinker.current!.stop(), [])

  const { size, komi } = before
  const start = useMemo(() => positionOf(before), [before])
  const pos = useMemo(() => (tried === null ? start : positionAfter(start, size, tried)), [start, size, tried])
  const mover = start.turn
  const last = tried ?? before.moves.at(-1)

  const goBack = () => {
    thinker.current!.stop()
    setTried(null)
    setVerdict(null)
    setAnswer(null)
    setError(null)
  }
  const play = (move: number) => {
    const problem = whyIllegal(start, size, move)
    setError(problem)
    if (problem) return
    setTried(move)
    setAnswer(null)
    onTry?.(move)
    if (move === mistake.move) {
      thinker.current!.stop()
      setVerdict({ kind: 'same' })
      return onAnswer(false)
    }
    setVerdict({ kind: 'checking' })
    thinker.current!.analyse({ ...before, moves: [...before.moves, move] }, ({ lastLoss, best, change }) => {
      const loss = lastLoss ?? 0
      const kind = judge(loss, mistake.loss)
      setVerdict({ kind, loss })
      // Not what KataGo would rather have played: that is still for the player to find.
      setEvidence({ loss, reply: best[0]?.line, change })
      onAnswer(kind === 'good')
    }, (message) => {
      setVerdict(null)
      setError(message)
    })
  }
  const showAnswer = () => {
    goBack()
    setAnswer('working')
    thinker.current!.analyse(before, (a) => {
      setAnswer(a)
      onAnswer(false)
    }, (message) => {
      setAnswer(null)
      setError(message)
    })
  }

  const hints = useMemo(() => hintsFor(start, size, mistake), [start, size, mistake.better, mistake.reply, mistake.change])
  const shownHints = tried === null ? hints.slice(0, hintCount) : []
  const found = answer && answer !== 'working' ? answer : null
  const best = found && whyBetter(start, size, found.best[0]?.line)
  const proof: Reason[] =
    tried === null || !verdict || verdict.kind === 'checking' ? []
    : verdict.kind === 'good' ? [whyBetter(start, size, [tried])].filter((r) => r !== null)
    : whyBad(start, size, tried, verdict.kind === 'same' ? { ...mistake, better: null } : evidence ?? { loss: 0 })
  const failed = verdict && verdict.kind !== 'good' && verdict.kind !== 'checking'
  const reasons = failed && !proof.length ? [NO_REASON] : proof.map((r) => r.text)
  const ringed = (found ? [best] : tried !== null ? proof : shownHints.toReversed()).find((r) => r?.stones.length)?.stones
  const lost = points(mistake.loss)
  const good = verdict?.kind === 'good'

  const analysis = found && <AnalysisPanel analysis={found} size={size} reasons={best ? [best.text] : []} mover={null} onPlay={play} onHide={() => setAnswer(null)} />

  return (
    <div className="play roomy">
      <BoardView
        size={size} board={pos.board} last={last} ringed={ringed}
        marks={found ? new Map(found.best.map((m, i) => [m.at, String(i + 1)])) : undefined}
        preview={tried === null ? mover : null}
        onPoint={tried === null ? play : undefined}
      />
      <section className="panel" aria-label="Find a better move">
        <div className="status">
          <h1 aria-live="polite">Find a better move for {colorName(mover)}</h1>
          <p className="sub">
            {last === undefined ? 'Starting position'
              : `Move ${before.moves.length + (tried === null ? 0 : 1)}: ${colorName(other(pos.turn))} ${last === PASS ? 'passed' : `played ${pointName(last, size)}`}`}
          </p>
        </div>
        {/* The heading already says whose move it is, and on a phone the advice needs the room. */}
        {!phone && (
          <Players
            turn={pos.turn}
            black={{ name: colorName(BLACK), captures: pos.captures[BLACK] }}
            white={{ name: colorName(WHITE), note: `${komi} komi`, captures: pos.captures[WHITE] }}
          />
        )}
        <div className="advice">
          {error && <p className="error" role="alert">{error}</p>}
          <p>
            In the game, {colorName(mover)} {mistake.move === PASS ? 'passed' : `played ${pointName(mistake.move, size)}`} and lost about {lost}. Find something better on the board.
          </p>
          {verdict && (
            <p className="notice" role="status">
              {verdict.kind === 'checking' ? 'Checking your move…'
                : verdict.kind === 'same' ? 'That is the move from the game. Try a different one.'
                : verdict.kind === 'good' ? <><strong>Well found.</strong> That is about as good as the best move.</>
                : verdict.kind === 'better' ? <><strong>Better, but there is more.</strong> That loses about {points(verdict.loss)} instead of {lost}.</>
                : <><strong>Not this one.</strong> That loses about {points(verdict.loss)}.</>}
            </p>
          )}
          {reasons.map((r) => <p key={r}>{r}</p>)}
          {shownHints.length > 0 && <ul className="hints">{shownHints.map((h) => <li key={h.text}>{h.text}</li>)}</ul>}
          {children}
          {phone && <>{analysis}{footer}</>}
        </div>
        <div className="actions">
          {tried !== null && <button className={good ? undefined : 'primary'} onClick={goBack}>Try again</button>}
          {onNext && <button className={good ? 'primary' : undefined} onClick={onNext}>Next one</button>}
          {tried === null && !found && hintCount < hints.length && (
            <button onClick={() => setHintCount(hintCount + 1)}>{hintCount ? 'Another hint' : 'Give me a hint'}</button>
          )}
          {/* Sometimes the better move is not to play. */}
          {tried === null && <button onClick={() => play(PASS)}>Pass</button>}
          <button disabled={answer !== null} onClick={showAnswer}>{answer === 'working' ? 'Looking…' : 'Show the best moves'}</button>
          <button onClick={onLeave}>{leaveLabel}</button>
        </div>
        {!phone && <>{analysis}{footer}</>}
      </section>
    </div>
  )
}
