import { useEffect, useMemo, useRef, useState } from 'react'
import { type AnyLevel, Thinker, isKata } from '../ai/client.ts'
import type { Analysis } from '../engineProtocol.ts'
import { type Color, BLACK, PASS, WHITE, colorName, other, pointName } from '../go/board.ts'
import { positionOf, whyIllegal } from '../go/game.ts'
import { areaScore } from '../go/score.ts'
import { studyToSgf } from '../go/sgf.ts'
import {
  ROOT, type Study, addMove, gameAt, makeMain, newStudy, nodeOf, pathTo, removeNode, setComment,
} from '../go/study.ts'
import { AnalysisPanel } from '../ui/AnalysisPanel.tsx'
import { BoardView } from '../ui/BoardView.tsx'
import { LevelField, useEngine } from '../ui/LevelField.tsx'
import { Players } from '../ui/Players.tsx'
import { PositionEditor } from '../ui/PositionEditor.tsx'
import { useSaved } from '../ui/saved.ts'
import { Choice, Notice } from '../ui/SetupFields.tsx'
import { StudyTree } from '../ui/StudyTree.tsx'

/** Playing a position out against the computer. Each attempt becomes a branch of the study. */
interface Practice {
  from: string
  me: Color
  level: AnyLevel
  resigned?: boolean
}

interface Saved {
  study: Study
  at: string
  practice: Practice | null
}

function saveFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/x-go-sgf' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  // Safari still needs the address for a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function StudyScreen() {
  const [saved, setSaved] = useSaved<Saved>('study', { study: newStudy(9, 7.5), at: ROOT, practice: null })
  const { study, at, practice } = saved
  const node = nodeOf(study, at)
  const untouched = !study.setup && !nodeOf(study, ROOT).children.length
  const [editing, setEditing] = useState(untouched && !practice)
  const [error, setError] = useState<string | null>(null)
  const [notices, setNotices] = useState<string[]>([])
  const [deleting, setDeleting] = useState(false)
  const [side, setSide] = useState<Color | null>(null)
  const [level, setLevel] = useState<AnyLevel>(practice?.level ?? 'medium')
  const [dead, setDead] = useState<number[] | null>(null)
  /** Why the computer has not moved, until the player tries again. */
  const [failed, setFailed] = useState<string | null>(null)
  /** Only ever for the position on the board, and only when asked for. */
  const [analysis, setAnalysis] = useState<Analysis | 'working' | null>(null)
  const engine = useEngine()
  const thinker = useRef<Thinker>(null)
  thinker.current ??= new Thinker()

  const game = useMemo(() => gameAt(study, at), [study, at])
  const pos = useMemo(() => positionOf(game), [game])
  const counting = game.phase === 'scoring'
  const myTurn = !practice || (!practice.resigned && pos.turn === practice.me)
  const thinking = !editing && !counting && practice !== null && !practice.resigned && !myTurn && !failed

  useEffect(() => {
    setError(null)
    setDeleting(false)
    setSide(null)
    setDead(null)
    setFailed(null)
    setAnalysis(null)
  }, [at])

  useEffect(() => {
    const t = thinker.current!
    if (thinking && practice)
      t.move(game, practice.level, (reply) =>
        setSaved((s) => {
          if (reply.type === 'resign') return { ...s, practice: { ...practice, resigned: true } }
          const next = addMove(s.study, s.at, reply.at)
          return { ...s, study: next.study, at: next.id }
        }), setFailed)
    else if (counting && !editing) t.dead(game, setDead)
    return () => t.stop()
    // Notes change the study but not the position, and must not restart the computer.
  }, [at, thinking, counting, editing])

  const analyse = () => {
    setAnalysis('working')
    setError(null)
    thinker.current!.analyse(game, setAnalysis, (message) => {
      setAnalysis(null)
      setError(message)
    })
  }
  const go = (id: string) => setSaved({ ...saved, at: id })
  const play = (point: number) => {
    const problem = whyIllegal(pos, game.size, point)
    setError(problem)
    if (problem) return
    const next = addMove(study, at, point)
    setSaved({ ...saved, study: next.study, at: next.id })
  }

  if (editing)
    return (
      <PositionEditor
        size={study.size} komi={study.komi} from={pos} replaces={!untouched}
        onDone={(s, notes) => { setSaved({ study: s, at: ROOT, practice: null }); setNotices(notes); setEditing(false) }}
        onCancel={untouched ? undefined : () => setEditing(false)}
      />
    )

  const path = pathTo(study, at)
  const onMain = path.every((id, i) => i === 0 || nodeOf(study, path[i - 1]).children[0] === id)
  const score = counting && dead ? areaScore(pos.board, game.size, game.komi, dead) : null
  const lead = score ? score.black - score.white : 0
  // Letters show the branches already explored, but would give the answer away while practising.
  const found = analysis && analysis !== 'working' ? analysis : null
  const marks = practice ? undefined : new Map<number, string>(
    // Numbers while showing KataGo's moves, so the two cannot be confused.
    found ? found.best.map((m, i) => [m.at, String(i + 1)])
      : node.children.map((id, i) => [nodeOf(study, id).move!, String.fromCharCode(65 + (i % 26))]),
  )
  const line =
    practice?.resigned ? 'The computer resigned'
    : counting ? (score ? (lead ? `${colorName(lead > 0 ? BLACK : WHITE)} is ahead by ${Math.abs(lead)}` : 'The score is even') : 'Counting…')
    : thinking ? 'Computer is thinking…'
    : failed ? 'The computer has not moved'
    : practice ? 'Your turn'
    : `${colorName(pos.turn)} to play`
  const name = (c: Color) => (practice ? (practice.me === c ? 'You' : 'Computer') : colorName(c))
  // The last position where it was the player's turn, but never before the practice began.
  const takeBack = practice ? path[path.length - (pos.turn === practice.me ? 3 : 2)] : undefined
  const canTakeBack = practice && takeBack && path.indexOf(takeBack) >= path.indexOf(practice.from)

  return (
    <div className="play">
      <BoardView
        size={game.size} board={pos.board} last={node.move ?? null} marks={marks}
        dead={dead ?? []} owner={score?.owner}
        preview={!counting && myTurn ? pos.turn : null}
        onPoint={!counting && myTurn ? play : undefined}
      />
      <section className="panel" aria-label="Study">
        <h1 aria-live="polite">{line}</h1>
        <p className="sub">
          {node.move === undefined ? 'Starting position'
            : `Move ${game.moves.length}: ${colorName(other(pos.turn))} ${node.move === PASS ? 'passed' : `played ${pointName(node.move, game.size)}`}`}
          {score && '. The computer guessed which stones are dead.'}
        </p>
        <Players
          turn={counting || practice?.resigned ? null : pos.turn}
          black={{ name: name(BLACK), captures: pos.captures[BLACK] }}
          white={{ name: name(WHITE), note: `${game.komi} komi`, captures: pos.captures[WHITE] }}
        />
        {(failed ?? error) && <p className="error" role="alert">{failed ?? error}</p>}
        {failed && <button className="primary" onClick={() => setFailed(null)}>Try again</button>}
        {notices.length > 0 && (
          <>
            <Notice>{notices.join(' ')}</Notice>
            <button onClick={() => setNotices([])}>Dismiss</button>
          </>
        )}

        {practice ? (
          <>
            <div className="actions">
              <button className="primary" disabled={at === practice.from && !practice.resigned} onClick={() => setSaved({ ...saved, at: practice.from, practice: { ...practice, resigned: false } })}>
                Retry
              </button>
              <button disabled={!canTakeBack} onClick={() => takeBack && setSaved({ ...saved, at: takeBack, practice: { ...practice, resigned: false } })}>
                Take back
              </button>
              <button disabled={!myTurn || counting} onClick={() => play(PASS)}>Pass</button>
              <button onClick={() => setSaved({ ...saved, practice: null })}>Stop playing</button>
            </div>
            <p className="sub">Every attempt is kept as a branch. Stop playing to compare them.</p>
          </>
        ) : (
          <>
            <div className="actions" role="group" aria-label="Step through moves">
              <button disabled={at === ROOT} onClick={() => go(ROOT)}>Start</button>
              <button disabled={node.parent === null} onClick={() => go(node.parent!)}>Back</button>
              <button disabled={!node.children.length} onClick={() => go(node.children[0])}>Next</button>
              <button disabled={counting} onClick={() => play(PASS)}>Pass</button>
            </div>
            {engine && !counting && (found
              ? <AnalysisPanel analysis={found} size={game.size} mover={node.move === undefined ? null : other(pos.turn)} onPlay={play} onHide={() => setAnalysis(null)} />
              : <button disabled={analysis === 'working'} onClick={analyse}>{analysis === 'working' ? 'Analysing…' : 'Analyse this position'}</button>
            )}
            {!counting && (
              <details className="setup">
                <summary>Play on from here</summary>
                <Choice
                  legend="You play" value={side ?? pos.turn} onChange={setSide}
                  options={[{ value: BLACK, label: 'Black' }, { value: WHITE, label: 'White' }]}
                />
                <LevelField engine={engine} value={level} onChange={setLevel} />
                {game.size === 19 && !isKata(level) && <p className="sub">The built-in computer is weak on a 19×19 board.</p>}
                <button className="primary" onClick={() => setSaved({ ...saved, practice: { from: at, me: side ?? pos.turn, level } })}>
                  Play the computer
                </button>
              </details>
            )}
            <StudyTree study={study} current={at} onSelect={go} />
            {at !== ROOT && (
              <div className="actions">
                {deleting ? (
                  <>
                    <button className="danger" onClick={() => setSaved({ ...saved, study: removeNode(study, at), at: node.parent! })}>
                      Delete this move and all after it
                    </button>
                    <button onClick={() => setDeleting(false)}>Keep it</button>
                  </>
                ) : (
                  <>
                    {!onMain && <button onClick={() => setSaved({ ...saved, study: makeMain(study, at) })}>Make main line</button>}
                    <button onClick={() => setDeleting(true)}>Delete from here…</button>
                  </>
                )}
              </div>
            )}
            <label className="field">
              Note for this position
              <textarea rows={2} value={node.comment ?? ''} onChange={(e) => setSaved({ ...saved, study: setComment(study, at, e.target.value) })} />
            </label>
            <div className="actions">
              <button onClick={() => setEditing(true)}>New study or open SGF</button>
              <button onClick={() => saveFile('study.sgf', studyToSgf(study))}>Save as SGF</button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
