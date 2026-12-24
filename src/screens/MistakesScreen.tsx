import { useMemo, useRef, useState } from 'react'
import { type Mistake, GAPS, daysBetween, dueOn, gameBefore } from '../ai/mistakes.ts'
import { PASS, colorName, pointName } from '../go/board.ts'
import { turnOf } from '../go/game.ts'
import { points } from '../ui/AnalysisPanel.tsx'
import { useEngineCheck } from '../ui/LevelField.tsx'
import { answerMistake, clearDamaged, removeMistake, useMistakes, useToday } from '../ui/mistakeStore.ts'
import { Retry } from '../ui/Retry.tsx'
import { Notice } from '../ui/SetupFields.tsx'

const count = (n: number) => (n === 1 ? '1 mistake' : `${n} mistakes`)
const when = (due: string, today: string) => {
  const days = daysBetween(today, due)
  return days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`
}

export function MistakesScreen() {
  const { mistakes, damaged } = useMistakes()
  const today = useToday()
  const engine = useEngineCheck()
  /** What is left of this sitting, the one on the board first. A copy, so that new dates do not reorder it. */
  const [queue, setQueue] = useState<Mistake[]>([])
  const due = dueOn(mistakes, today)
  const later = mistakes.filter((m) => m.due > today).sort((a, b) => a.due.localeCompare(b.due))

  if (queue.length) {
    // One removed in another tab should not turn up here.
    const rest = queue.slice(1).filter((q) => mistakes.some((m) => m.id === q.id))
    return <Drill key={queue[0].id} mistake={queue[0]} today={today} left={rest.length} onNext={() => setQueue(rest)} onLeave={() => setQueue([])} />
  }

  return (
    <div className="page">
      <h1>{due.length ? `${count(due.length)} to practise today` : mistakes.length ? 'Nothing to practise today' : 'No mistakes saved yet'}</h1>
      {engine === null && (
        <Notice>
          Practice is not available here, because checking your moves needs KataGo and this server does not have it.
          {mistakes.length > 0 && ' Your saved mistakes are kept in this browser.'}
        </Notice>
      )}
      {!due.length && later.length > 0 && <p>The next one comes back {when(later[0].due, today)}. A little time to forget is part of the practice.</p>}
      {!mistakes.length && engine && (
        <p>Open one of your games in <a href="#/study">Study</a>, review the whole game, and save the costliest moves. They come back here from the next day.</p>
      )}
      {due.length > 0 && engine && <button className="primary" onClick={() => setQueue(due)}>Start practising</button>}
      {mistakes.length > 0 && (
        <>
          <p className="sub">
            Find a good move first time and it stays away longer each time: {GAPS.slice(1, -1).join(', ')}, then {GAPS.at(-1)} days.
            Miss it or look at the answer, and it is back tomorrow.
          </p>
          <ul className="mistakes" aria-label="Saved mistakes">
            {[...due, ...later].map((m) => (
              <li key={m.id}>
                <span>
                  <strong>{colorName(turnOf(m))} {m.move === PASS ? 'passed' : pointName(m.move, m.size)}, move {m.moves.length + 1}</strong>
                  <span className="note">{m.size}×{m.size}, lost about {points(m.loss)}, {m.due <= today ? 'due' : 'back'} {when(m.due, today)}</span>
                </span>
                <Remove id={m.id} />
              </li>
            ))}
          </ul>
          <p className="sub">These are kept in this browser only.</p>
        </>
      )}
      {damaged.length > 0 && (
        <>
          <p>{count(damaged.length)} could not be read, because the saved copy is damaged. The others are fine.</p>
          <button onClick={clearDamaged}>Delete what cannot be read</button>
        </>
      )}
    </div>
  )
}

function Remove({ id, onRemoved }: { id: string; onRemoved?: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button onClick={() => setAsking(true)}>Remove…</button>
  return (
    <div className="actions">
      <button className="danger" onClick={() => { removeMistake(id); onRemoved?.() }}>Remove for good</button>
      <button onClick={() => setAsking(false)}>Keep it</button>
    </div>
  )
}

interface DrillProps {
  mistake: Mistake
  today: string
  left: number
  onNext: () => void
  onLeave: () => void
}

function Drill({ mistake, today, left, onNext, onLeave }: DrillProps) {
  const before = useMemo(() => gameBefore(mistake), [mistake])
  /** Only the first answer counts. After that the player knows too much for it to be a test. */
  const answered = useRef(false)
  /** The new date, or null when it could not be kept. */
  const [result, setResult] = useState<{ good: boolean; due: string | null } | null>(null)
  const onAnswer = (good: boolean) => {
    if (answered.current) return
    answered.current = true
    setResult({ good, due: answerMistake(mistake.id, good)?.due ?? null })
  }
  return (
    <Retry
      before={before} mistake={mistake} onAnswer={onAnswer} onNext={left ? onNext : undefined}
      leaveLabel="Back to my mistakes" onLeave={onLeave}
      footer={<Remove id={mistake.id} onRemoved={left ? onNext : onLeave} />}
    >
      {result && (
        <p role="status">
          {result.due === null ? 'This browser could not save your answer, so this one stays as it was.'
            : result.good ? `This one comes back ${when(result.due, today)}.`
            : `This one comes back ${when(result.due, today)}. You can keep trying now.`}
        </p>
      )}
      <p className="sub">{left ? `${left} more after this one.` : 'This is the last one for today.'}</p>
    </Retry>
  )
}
