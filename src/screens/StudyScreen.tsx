import { useEffect, useMemo, useRef, useState } from 'react'
import { type AnyLevel, Thinker, isKata } from '../ai/client.ts'
import type { Estimate } from '../ai/estimate.ts'
import { NO_REASON, type Reason, whyBad, whyBetter } from '../ai/explain.ts'
import { WORTH_REVIEWING } from '../ai/review.ts'
import type { Analysis } from '../engineProtocol.ts'
import { type Color, BLACK, PASS, WHITE, colorName, other, pointName } from '../go/board.ts'
import { positionOf, whyIllegal } from '../go/game.ts'
import { areaScore, scoreSoFar } from '../go/score.ts'
import { studyToSgf } from '../go/sgf.ts'
import {
  ROOT, type Study, addMove, gameAt, mainLine, makeMain, newStudy, nodeOf, pathTo, removeNode, setComment, studyFromGame,
} from '../go/study.ts'
import { AnalysisPanel } from '../ui/AnalysisPanel.tsx'
import { BoardView } from '../ui/BoardView.tsx'
import { EstimatePanel, type View } from '../ui/EstimatePanel.tsx'
import { LevelField, useEngine } from '../ui/LevelField.tsx'
import { Players } from '../ui/Players.tsx'
import { PositionEditor } from '../ui/PositionEditor.tsx'
import { Retry } from '../ui/Retry.tsx'
import { type KeyMoment, ReviewPanel } from '../ui/ReviewPanel.tsx'
import { Sheet, usePhone } from '../ui/Sheet.tsx'
import { useSaved } from '../ui/saved.ts'
import { Choice, Notice } from '../ui/SetupFields.tsx'
import { StudyTree } from '../ui/StudyTree.tsx'
import { type Incoming, clearIncoming, incomingGame } from '../ui/studyInbox.ts'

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
  review?: Review
}

interface Review {
  side: Color | null
  moments: KeyMoment[] | null
  solved: string[]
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
  const review: Review = saved.review ?? { side: null, moments: null, solved: [] }
  const untouched = !study.setup && !nodeOf(study, ROOT).children.length
  const [editing, setEditing] = useState(untouched && !practice && !incomingGame())
  /** A game from another screen, waiting for a yes because it replaces this study. */
  const [incoming, setIncoming] = useState(incomingGame)
  const [retrying, setRetrying] = useState<KeyMoment | null>(null)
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
  /** Stays on while stepping through moves, until turned off. */
  const [view, setView] = useState<View | null>(null)
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  /** Who made the estimate on show. */
  const [byKata, setByKata] = useState(false)
  const engine = useEngine()
  const phone = usePhone()
  const thinker = useRef<Thinker>(null)
  thinker.current ??= new Thinker()
  // Its own, so the effects below do not stop each other's work.
  const estimator = useRef<Thinker>(null)
  estimator.current ??= new Thinker()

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

  const accept = ({ game, side, moments }: Incoming) => {
    clearIncoming()
    setIncoming(null)
    setNotices([])
    const study = studyFromGame(game)
    const line = mainLine(study)
    // None found so far is no reason to skip Study's own, closer look.
    const found = moments?.length ? moments.map(({ move, ...m }) => ({ ...m, id: line[move] })) : null
    setSaved({ study, at: ROOT, practice: null, review: { side, moments: found, solved: [] } })
  }
  useEffect(() => {
    if (incoming && untouched) accept(incoming)
  }, [])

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

  // A finished game is counted anyway, and practice is without help.
  const shown = counting || practice ? null : view
  const estimating = shown !== null && !editing
  const askKata = shown === 'influence' && engine !== null
  useEffect(() => {
    if (!estimating) return
    const t = estimator.current!
    const use = (kata: boolean) => (e: Estimate) => {
      setByKata(kata)
      setEstimate(e)
    }
    const builtIn = () => t.estimate(game, use(false))
    // The built-in guess is better than nothing when KataGo is busy or has stopped.
    if (askKata) t.influence(game, use(true), builtIn)
    else builtIn()
    return () => {
      t.stop()
      setEstimate(null)
    }
    // As above, notes must not start it again. Opening another study can leave `at` the same.
  }, [at, estimating, askKata, study.setup, study.size])

  /** The board has room for one set of marks at a time, so this and analysis replace each other. */
  const show = (next: View | null) => {
    if (analysis === 'working') thinker.current!.stop()
    setAnalysis(null)
    setView(next)
  }
  const analyse = () => {
    setView(null)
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

  if (incoming && !untouched)
    return (
      <div className="page">
        <h1>Open this game in Study?</h1>
        <p>It replaces the study you have open, including its branches.</p>
        <div className="actions">
          <button className="primary" onClick={() => accept(incoming)}>Open the game</button>
          <button onClick={() => saveFile('study.sgf', studyToSgf(study))}>Save my study as SGF first</button>
          <button onClick={() => { clearIncoming(); setIncoming(null) }}>Keep my study</button>
        </div>
      </div>
    )

  // Deleting a branch can take a reviewed move with it.
  const moments = review.moments?.filter((m) => study.nodes[m.id]) ?? null
  const tryMoment = (m: KeyMoment) => {
    setRetrying(m)
    go(nodeOf(study, m.id).parent!)
  }

  if (retrying) {
    const before = nodeOf(study, retrying.id).parent!
    const nextMoment = moments?.[moments.findIndex((m) => m.id === retrying.id) + 1]
    return (
      <Retry
        key={retrying.id} before={gameAt(study, before)} mistake={{ ...retrying, move: nodeOf(study, retrying.id).move! }}
        onTry={(move) => setSaved((s) => ({ ...s, study: addMove(s.study, before, move).study }))}
        onAnswer={(good) => {
          if (good) setSaved((s) => s.review ? { ...s, review: { ...s.review, solved: [...new Set([...s.review.solved, retrying.id])] } } : s)
        }}
        onNext={nextMoment ? () => tryMoment(nextMoment) : undefined}
        leaveLabel="Back to the study" onLeave={() => { setRetrying(null); go(retrying.id) }}
      />
    )
  }

  // Reasons are about the position before the move in question.
  const earlier = node.parent === null || practice ? null : positionOf(gameAt(study, node.parent))
  const path = pathTo(study, at)
  const onMain = path.every((id, i) => i === 0 || nodeOf(study, path[i - 1]).children[0] === id)
  const score = counting && dead ? areaScore(pos.board, game.size, game.komi, dead) : null
  const soFar = estimate && shown ? scoreSoFar(pos.board, game.size, game.komi, estimate.dead, estimate.lean) : null
  const lead = score ? score.black - score.white : 0
  // The next move on this line shows its move number, ringed, and other branches show letters.
  // Both would give the answer away while practising.
  const found = analysis && analysis !== 'working' ? analysis : null
  const lost = found?.lastLoss ?? 0
  const explained: Reason[] = !found ? [] : [
    ...(earlier && lost >= WORTH_REVIEWING ? [
      ...whyBad(earlier, study.size, node.move!, { loss: lost, better: found.instead, reply: found.best[0]?.line, change: found.change }),
      whyBetter(earlier, study.size, found.instead),
    ] : []),
  ].filter((r) => r !== null)
  const ringed = explained.find((r) => r.stones.length)?.stones
  const marks = practice ? undefined : new Map<number, string>(
    // KataGo's moves replace them, as plain numbers without a ring, so the two cannot be confused.
    found ? found.best.map((m, i) => [m.at, String(i + 1)])
      : node.children.map((id, i) => [nodeOf(study, id).move!, i ? String.fromCharCode(65 + ((i - 1) % 26)) : String(game.moves.length + 1)]),
  )
  const nextMove = marks && !found && node.children.length ? nodeOf(study, node.children[0]).move : undefined
  const canPlay = !counting && myTurn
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

  const analysisPanel = engine && !counting && found ? (
    <AnalysisPanel analysis={found} size={game.size}
      reasons={explained.length || lost < WORTH_REVIEWING ? explained.map((r) => r.text) : [NO_REASON]}
      mover={node.move === undefined ? null : other(pos.turn)} onPlay={play} onHide={phone ? undefined : () => setAnalysis(null)} />
  ) : null
  const estimatePanel = shown && <EstimatePanel view={shown} estimate={estimate} byKata={byKata} score={soFar} komi={game.komi} />
  const estimateButtons = !counting && (['score', 'influence'] as const).map((v) => (
    <button key={v} data-close="" aria-pressed={shown === v} onClick={() => show(shown === v ? null : v)}>
      {v === 'score' ? 'Score' : 'Influence'}
    </button>
  ))
  const analyseButton = phone && shown ? <button aria-label={`Hide ${shown}`} onClick={() => show(null)}>Hide</button> : engine && !counting && (
    phone && found ? <button aria-label="Hide analysis" onClick={() => setAnalysis(null)}>Hide</button>
      : <button disabled={analysis === 'working'} onClick={analyse}>{analysis === 'working' ? 'Analysing…' : 'Analyse'}</button>
  )
  const tree = <StudyTree study={study} current={at} onSelect={go} />
  const deeper = (
    <>
      {engine && (
        <ReviewPanel
          study={study} open={saved.review !== undefined} at={at} side={review.side} moments={moments} solved={new Set(review.solved)}
          onSide={(side) => setSaved({ ...saved, review: { ...review, side } })}
          onDone={(found) => setSaved((s) => ({ ...s, review: { side: s.review?.side ?? null, moments: found, solved: [] } }))}
          onTry={tryMoment}
        />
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
    </>
  )
  const upkeep = (
    <>
      {at !== ROOT && (
        <div className="actions">
          {deleting ? (
            <>
              <button className="danger" data-close="" onClick={() => setSaved({ ...saved, study: removeNode(study, at), at: node.parent! })}>
                Delete this move and all after it
              </button>
              <button onClick={() => setDeleting(false)}>Keep it</button>
            </>
          ) : (
            <>
              {!onMain && <button data-close="" onClick={() => setSaved({ ...saved, study: makeMain(study, at) })}>Make main line</button>}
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
  )

  return (
    <div className="play">
      <BoardView
        size={game.size} board={pos.board} last={node.move ?? null} marks={marks} nextMove={nextMove} ringed={ringed}
        dead={dead ?? (shown && estimate?.dead) ?? []} owner={score?.owner ?? (shown === 'score' ? soFar?.owner : undefined)}
        lean={shown === 'influence' ? estimate?.lean : undefined}
        preview={canPlay ? pos.turn : null}
        onPoint={canPlay ? play : undefined}
      />
      <section className="panel" aria-label="Study">
        <div className="status">
          <h1 aria-live="polite">{line}</h1>
          <p className="sub">
            {node.move === undefined ? 'Starting position'
              : `Move ${game.moves.length}: ${colorName(other(pos.turn))} ${node.move === PASS ? 'passed' : `played ${pointName(node.move, game.size)}`}`}
            {score && '. The computer guessed which stones are dead.'}
          </p>
        </div>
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
            <div className="actions steps" role="group" aria-label="Step through moves">
              <button disabled={at === ROOT} onClick={() => go(ROOT)}>Start</button>
              <button disabled={node.parent === null} onClick={() => go(node.parent!)}>Back</button>
              <button disabled={!node.children.length} onClick={() => go(node.children[0])}>Next</button>
              <button disabled={counting} onClick={() => play(PASS)}>Pass</button>
              {phone && analyseButton}
              {phone && <Sheet label="More">{!counting && <div className="actions">{estimateButtons}</div>}{deeper}{upkeep}</Sheet>}
            </div>
            {phone ? (
              <>
                {node.comment && <p className="comment">{node.comment}</p>}
                {estimatePanel ?? analysisPanel ?? tree}
              </>
            ) : (
              <>
                {!counting && <div className="actions">{!found && analyseButton}{estimateButtons}</div>}
                {estimatePanel ?? analysisPanel}
                {deeper}{tree}{upkeep}
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}
