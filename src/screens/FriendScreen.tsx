import { useEffect, useRef, useState } from 'react'
import { type Color, BLACK, WHITE, colorName, other } from '../go/board.ts'
import { type Game, SIZES, newGame, turnOf } from '../go/game.ts'
import type { ClientMessage, ServerMessage } from '../roomProtocol.ts'
import { GameView } from '../ui/GameView.tsx'
import { openInStudy } from '../ui/studyInbox.ts'
import { Choice, KomiField, Notice, sizeOptions } from '../ui/SetupFields.tsx'

/** The hosted server needs to know the room before connecting. Without one, it makes a new room. */
const roomSocket = (room?: string) =>
  new WebSocket(`${location.origin.replace(/^http/, 'ws')}/rooms${room ? `?room=${encodeURIComponent(room)}` : ''}`)
const seatKey = (room: string) => `seat-${room}`

export function FriendScreen({ room }: { room?: string }) {
  return room ? <RoomScreen room={room.toUpperCase()} /> : <NewRoom />
}

function NewRoom() {
  const [size, setSize] = useState(9)
  const [komi, setKomi] = useState(7.5)
  const [color, setColor] = useState<'random' | 'black' | 'white'>('random')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = () => {
    setBusy(true)
    setError(null)
    const ws = roomSocket()
    const fail = (message: string) => {
      setError(message)
      setBusy(false)
      ws.close()
    }
    ws.onopen = () => {
      const chosen = color === 'random' ? null : color === 'black' ? BLACK : WHITE
      ws.send(JSON.stringify({ type: 'create', size, komi, color: chosen } satisfies ClientMessage))
    }
    ws.onerror = () => fail('Could not reach the game server.')
    ws.onmessage = (e) => {
      const msg: ServerMessage = JSON.parse(e.data)
      if (msg.type === 'error') fail(msg.message)
      if (msg.type !== 'joined') return
      localStorage.setItem(seatKey(msg.room), msg.token!)
      ws.close()
      location.hash = `#/friend/${msg.room}`
    }
  }

  return (
    <div className="page">
      <h1>Play with a friend</h1>
      <p>Start a game, then send your friend the link. No accounts needed.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <Choice legend="Board" value={size} options={sizeOptions(SIZES)} onChange={setSize} />
      <Choice
        legend="You play" value={color} onChange={setColor}
        options={[{ value: 'random', label: 'Random' }, { value: 'black', label: 'Black' }, { value: 'white', label: 'White' }]}
      />
      <KomiField value={komi} onChange={setKomi} />
      <button className="primary" disabled={busy} onClick={create}>{busy ? 'Starting…' : 'Start a game'}</button>
      <form className="join" onSubmit={(e) => { e.preventDefault(); if (code.trim()) location.hash = `#/friend/${code.trim().toUpperCase()}` }}>
        <label className="field">
          Have a game code?
          <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        </label>
        <button disabled={code.trim().length !== 6}>Join</button>
      </form>
    </div>
  )
}

interface Seen {
  game: Game
  present: { black: boolean; white: boolean }
  started: boolean
}

function RoomScreen({ room }: { room: string }) {
  const [color, setColor] = useState<Color | null>(null)
  const [state, setState] = useState<Seen | null>(null)
  const [online, setOnline] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [gone, setGone] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const socket = useRef<WebSocket | null>(null)

  useEffect(() => {
    let stopped = false
    let tries = 0
    let retry: ReturnType<typeof setTimeout>
    const connect = () => {
      const ws = roomSocket(room)
      socket.current = ws
      ws.onopen = () => {
        const token = localStorage.getItem(seatKey(room)) ?? undefined
        ws.send(JSON.stringify({ type: 'join', room, token } satisfies ClientMessage))
      }
      ws.onmessage = (e) => {
        if (stopped) return
        const msg: ServerMessage = JSON.parse(e.data)
        if (msg.type === 'joined') {
          tries = 0
          setOnline(true)
          setColor(msg.color)
          if (msg.token) localStorage.setItem(seatKey(room), msg.token)
        } else if (msg.type === 'state') {
          setState(msg)
          setError(null)
        } else if (msg.fatal) {
          stopped = true
          setGone(msg.message)
          ws.close()
        } else setError(msg.message)
      }
      ws.onclose = () => {
        if (stopped) return
        setOnline(false)
        retry = setTimeout(connect, Math.min(10_000, 500 * 2 ** tries++))
      }
    }
    // The short wait keeps React's development double-mount from taking both seats.
    retry = setTimeout(connect, 0)
    return () => {
      stopped = true
      clearTimeout(retry)
      socket.current?.close()
    }
  }, [room])

  if (gone)
    return (
      <div className="page">
        <h1>No game here</h1>
        <p>{gone}</p>
        <a className="button" href="#/friend">Start a new game</a>
      </div>
    )

  const { game, present, started } = state ?? { game: newGame(9, 7.5), present: { black: false, white: false }, started: false }
  const link = `${location.origin}/#/friend/${room}`
  const name = (c: Color) => (color === c ? 'You' : color ? 'Friend' : colorName(c))
  const away = (c: Color, here: boolean) => (color !== c && started && !here ? 'Away' : undefined)
  const status =
    !state ? 'Connecting…'
    : !online ? 'Reconnecting…'
    : !started ? 'Waiting for your friend'
    : game.phase !== 'play' || !color ? undefined
    : turnOf(game) === color ? 'Your turn'
    : `${colorName(other(color))} is thinking`

  return (
    <GameView
      game={game} me={color} locked={!online || !started} status={status} error={error}
      names={{ black: name(BLACK), white: name(WHITE) }}
      notes={{ black: away(BLACK, present.black), white: away(WHITE, present.white) }}
      onAct={(action) =>
        socket.current?.readyState === WebSocket.OPEN &&
        socket.current.send(JSON.stringify({ type: 'act', action, seen: game.moves.length } satisfies ClientMessage))
      }
    >
      {state && !color && <Notice>Both seats are taken, so you are watching.</Notice>}
      {state && !started && (
        <div className="share">
          <label className="field">
            Send this link to your friend
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
          <button
            className="primary"
            onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false))}
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <p className="sub">Game code {room}</p>
        </div>
      )}
      {game.phase === 'finished' && <button onClick={() => openInStudy(game, color)}>Open this game in Study</button>}
      {game.phase === 'finished' && <a className="button" href="#/friend">New game</a>}
    </GameView>
  )
}
