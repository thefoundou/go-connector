import { useEffect, useMemo, useRef, useState } from 'react'
import { type Color, BLACK, PASS, WHITE, colorName, pointName } from '../go/board.ts'
import { areaGroup } from '../go/game.ts'
import type { OgsUser } from '../ogs/auth.ts'
import {
  type OgsClock, type OgsGame, type OgsGameData, addMove, clockText, decodePoints, encodePoint, freeHandicap, fromGameData, ogsPosition,
  pauseNote, rankText,
} from '../ogs/game.ts'
import { toStudyGame } from '../ogs/history.ts'
import { OgsSocket } from '../ogs/socket.ts'
import { BoardView } from '../ui/BoardView.tsx'
import { Players } from '../ui/Players.tsx'
import { OgsMoments, useOgsMoments } from '../ui/OgsMoments.tsx'
import { Sheet, usePhone } from '../ui/Sheet.tsx'
import { openInStudy } from '../ui/studyInbox.ts'

export function OgsGameScreen({ id, origin, user }: { id: number; origin: string; user: OgsUser | null }) {
  const [game, setGame] = useState<OgsGame | null>(null)
  const [clock, setClock] = useState<OgsClock>()
  const [online, setOnline] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<number | null>(null)
  const [resigning, setResigning] = useState(false)
  /** How many moves of a finished game to show, or null for all of them. */
  const [step, setStep] = useState<number | null>(null)
  const [, tick] = useState(0)
  const socket = useRef<OgsSocket | null>(null)
  const phone = usePhone()

  useEffect(() => {
    const s = new OgsSocket(origin, user?.jwt ?? '')
    socket.current = s
    const on = (event: string, fn: (data: any) => void) => s.on(`game/${id}/${event}`, fn)
    const reload = () => {
      s.send('game/disconnect', { game_id: id })
      s.send('game/connect', { game_id: id, chat: false })
    }
    s.on('open', () => {
      setOnline(true)
      s.send('game/connect', { game_id: id, chat: false })
    })
    s.on('lost', () => setOnline(false))
    on('gamedata', (data: OgsGameData) => {
      try {
        setGame(fromGameData(data))
        setClock(data.clock)
        setPending(null)
        setError(null)
      } catch (e) {
        setError((e as Error).message)
      }
    })
    on('move', ({ move }) => {
      setGame((g) => g && addMove(g, move))
      setPending(null)
      setError(null)
    })
    on('clock', setClock)
    on('phase', (phase) => setGame((g) => g && { ...g, phase, removed: phase === 'play' ? '' : g.removed }))
    on('removed_stones', (r) => {
      if (typeof r.all_removed === 'string') setGame((g) => g && { ...g, removed: r.all_removed })
    })
    // These change several things at once, so fetch the whole game again.
    on('undo_accepted', reload)
    on('removed_stones_accepted', (r) => r.phase === 'finished' && reload())
    on('error', (e) => setError(typeof e === 'string' ? e : 'OGS rejected that.'))
    // Refusals such as a private or missing game are not tied to a game id.
    s.on('ERROR', (e) => setError(typeof e === 'string' ? e : 'OGS reported an error.'))
    const timer = setInterval(() => tick((n) => n + 1), 1000)
    return () => {
      clearInterval(timer)
      s.close()
    }
  }, [id, origin, user])

  const finished = game?.phase === 'finished'
  const total = game?.moves.length ?? 0
  const shown = finished ? Math.min(step ?? total, total) : total
  const pos = useMemo(() => (game ? ogsPosition({ ...game, moves: game.moves.slice(0, shown) }) : null), [game, shown])
  const forStudy = useMemo(() => (game && finished ? toStudyGame(game) : null), [game, finished])
  const players = game?.data.players
  const me: Color | null = user && user.id === players?.black?.id ? BLACK : user && user.id === players?.white?.id ? WHITE : null
  const moments = useOgsMoments(origin, game, me)

  if (!game || !pos)
    return (
      <div className="page">
        <h1>{error ? 'Could not open this game' : 'Opening the game…'}</h1>
        <p>{error ?? `Asking OGS for game ${id}. Private games need you to be signed in.`}</p>
        <a className="button" href="#/ogs">Back</a>
      </div>
    )

  const { data, phase } = game
  const size = data.width
  const { black, white } = data.players ?? {}
  const myTurn = online && phase === 'play' && me === pos.turn
  const removing = online && phase === 'stone removal' && me !== null
  const removed = decodePoints(game.removed, size)
  const now = socket.current?.now() ?? Date.now()

  const send = (command: string, extra: object = {}) => {
    if (!socket.current?.send(command, { game_id: id, ...extra })) setError('You are offline. Try again in a moment.')
    setResigning(false)
  }
  const play = (at: number) => send('game/move', { move: encodePoint(at, size) })

  const onPoint = (at: number) => {
    if (removing) {
      if (!pos.board[at]) return
      const stones = areaGroup(pos.board, size, at).map((p) => encodePoint(p, size)).join('')
      send('game/removed_stones/set', { removed: !removed.includes(at), stones })
    } else if (!pos.board[at]) setPending(at)
  }

  const winner = data.winner === black?.id || data.winner === 'black' ? 'Black'
    : data.winner === white?.id || data.winner === 'white' ? 'White' : null
  const line =
    !online ? 'Reconnecting…'
    : phase === 'finished' ? (winner ? `${winner} wins${data.outcome ? ` by ${data.outcome}` : ''}` : 'Game over')
    : phase === 'stone removal' ? (me === null ? 'Players are marking dead stones' : 'Mark dead stones')
    : myTurn ? 'Your turn'
    : `${colorName(pos.turn)} to play`
  const running = phase === 'play'
  const info = (color: Color) => {
    const player = color === BLACK ? black : white
    return {
      name: [player?.username ?? colorName(color), rankText(player) && `[${rankText(player)}]`].filter(Boolean).join(' '),
      // Clocks of a finished game are not worth the room on a phone.
      note: phone && finished ? undefined : [clockText(game, clock, color, now), pauseNote(game, clock, color)].filter(Boolean).join(', '),
      captures: pos.captures[color],
    }
  }

  const about = (
    <p className="sub">
      <a href={`${origin}/game/${id}`} target="_blank" rel="noreferrer">{data.game_name || `Game ${id}`}</a>
      , {data.rules ?? 'unknown'} rules, {data.komi ?? 0} komi
    </p>
  )
  const moveShown = finished && (
    <p className="sub">
      {!shown ? 'Starting position'
        : `Move ${shown} of ${total}: ${colorName(pos.mover!)} ${pos.last === PASS ? 'passed' : `played ${pointName(pos.last!, size)}`}`}
    </p>
  )
  const review = finished && (
    <>
      <OgsMoments game={game} moments={moments} side={me} shown={shown} onShow={setStep} />
      {forStudy ? <button onClick={() => openInStudy(forStudy, me, moments?.map((m) => ({ ...m, move: m.move - freeHandicap(data) })))}>Open this game in Study</button>
        : <p className="sub">Study cannot open this game, because of its board size or rules.</p>}
    </>
  )
  const allGames = <a className="button" href="#/ogs">All games</a>
  const more = <Sheet label="More">{about}{review}{allGames}</Sheet>

  return (
    <div className="play roomy">
      <BoardView
        size={size} board={pos.board} last={pos.last} dead={phase === 'play' || shown < total ? [] : removed}
        preview={myTurn ? pos.turn : null} pending={myTurn ? pending : null}
        onPoint={myTurn || removing ? onPoint : undefined}
      />
      <section className="panel" aria-label="Game">
        <div className="status">
          <h1 aria-live="polite">{line}</h1>
          {phone ? moveShown : about}
        </div>
        <Players
          turn={running ? pos.turn : null}
          black={info(BLACK)} white={info(WHITE)}
        />
        {error && <p className="error" role="alert">{error}</p>}
        {finished && (
          <>
            {!phone && moveShown}
            <input
              type="range" className="scrub" aria-label="Move" min={0} max={total} value={shown}
              onChange={(e) => setStep(Number(e.target.value))}
            />
            <div className="actions steps" role="group" aria-label="Step through moves">
              <button disabled={!shown} onClick={() => setStep(0)}>Start</button>
              <button disabled={!shown} onClick={() => setStep(shown - 1)}>Back</button>
              <button disabled={shown === total} onClick={() => setStep(shown + 1)}>Next</button>
              <button disabled={shown === total} onClick={() => setStep(total)}>End</button>
              {phone && more}
            </div>
            {!phone && review}
          </>
        )}
        {me === null && !finished && <p>You are watching this game.</p>}
        {me !== null && running && (
          <>
            <button className="primary" disabled={!myTurn || pending === null} onClick={() => pending !== null && play(pending)}>
              {!myTurn ? 'Waiting for your opponent' : pending === null ? 'Choose a point' : `Play ${pointName(pending, size)}`}
            </button>
            <div className="actions">
              {resigning ? (
                <>
                  <button className="danger" onClick={() => send('game/resign')}>Resign this game</button>
                  <button onClick={() => setResigning(false)}>Keep playing</button>
                </>
              ) : (
                <>
                  <button disabled={!myTurn} onClick={() => play(PASS)}>Pass</button>
                  <button disabled={!online} onClick={() => setResigning(true)}>Resign…</button>
                </>
              )}
              {phone && more}
            </div>
          </>
        )}
        {removing && (
          <>
            <p>Tap a group to mark it dead or alive. The game ends when you both accept the same stones.</p>
            <div className="actions">
              <button className="primary" onClick={() => send('game/removed_stones/accept', { stones: game.removed, strict_seki_mode: false })}>
                Accept
              </button>
              <button onClick={() => send('game/removed_stones/reject')}>Keep playing</button>
              {phone && more}
            </div>
          </>
        )}
        {!phone ? allGames : !finished && !removing && !(me !== null && running) && <div className="actions">{more}</div>}
      </section>
    </div>
  )
}
