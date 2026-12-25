import { type KeyboardEvent, useState } from 'react'
import {
  type Board, type Color, BLACK, PASS, colorName, columnLabel, pointName, starPoints,
} from '../go/board.ts'

interface Props {
  size: number
  board: Board
  last?: number | null
  /** Stones shown faded because they are marked dead. */
  dead?: number[]
  /** Territory owner per point, shown as small squares. */
  owner?: Uint8Array
  /** Who each point leans towards, from 1 for Black to -1 for White. Shown as squares that grow with the lean. */
  lean?: number[]
  /** Colour of the preview stone. Leave out when the player cannot move. */
  preview?: Color | null
  /** A chosen but not yet played point. */
  pending?: number | null
  /** Short labels on empty points, such as branches to explore. */
  marks?: ReadonlyMap<number, string>
  /** The marked point that is the next move on this line. Its mark gets a ring. */
  nextMove?: number
  /** Stones to ring, because the text beside the board is about them. */
  ringed?: number[]
  onPoint?: (at: number) => void
}

const CELL = 10
/** Points that lean less than this could go either way. */
export const LEANS = 0.2

export function BoardView({ size, board, last, dead = [], owner, lean, preview, pending, marks, nextMove, ringed = [], onPoint }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  const span = (size + 1) * CELL
  const px = (at: number) => ((at % size) + 1) * CELL
  const py = (at: number) => (Math.floor(at / size) + 1) * CELL
  const deadSet = new Set(dead)
  const ghost = pending ?? cursor ?? hover

  const onKeyDown = (e: KeyboardEvent) => {
    const at = cursor ?? Math.floor((size * size) / 2)
    const x = at % size
    const next =
      e.key === 'ArrowLeft' && x > 0 ? at - 1
      : e.key === 'ArrowRight' && x < size - 1 ? at + 1
      : e.key === 'ArrowUp' && at >= size ? at - size
      : e.key === 'ArrowDown' && at < size * (size - 1) ? at + size
      : null
    if (next !== null) setCursor(cursor === null ? at : next)
    else if ((e.key === 'Enter' || e.key === ' ') && cursor !== null) onPoint?.(cursor)
    else if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
  }

  return (
    <div className="board-frame">
      <svg
        className="board"
        viewBox={`0 0 ${span} ${span}`}
        role="application"
        aria-label={`${size} by ${size} Go board. Use the arrow keys to move and Enter to play.`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onBlur={() => setCursor(null)}
        onPointerLeave={() => setHover(null)}
        data-active={onPoint ? '' : undefined}
      >
        <defs>
          <radialGradient id="black-stone" cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#5a605e" />
            <stop offset="0.45" stopColor="#242928" />
            <stop offset="1" stopColor="#0e1110" />
          </radialGradient>
          <radialGradient id="white-stone" cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#f3f2ec" />
            <stop offset="1" stopColor="#cfcdc2" />
          </radialGradient>
        </defs>
        <g className="grid">
          {Array.from({ length: size }, (_, i) => (i + 1) * CELL).map((p) => (
            <path key={p} d={`M${CELL} ${p}H${size * CELL}M${p} ${CELL}V${size * CELL}`} />
          ))}
          {starPoints(size).map((at) => <circle key={at} cx={px(at)} cy={py(at)} r="1.1" />)}
        </g>
        <g className="coords" aria-hidden="true">
          {Array.from({ length: size }, (_, i) => (
            <g key={i}>
              <text x={(i + 1) * CELL} y={span - 1.9}>{columnLabel(i)}</text>
              <text x="3" y={(i + 1) * CELL + 1.1}>{size - i}</text>
            </g>
          ))}
        </g>
        {Array.from(board, (c, at) => {
          if (!c) return null
          return (
            <g key={at} opacity={deadSet.has(at) ? 0.4 : 1}>
              <circle cx={px(at) + 0.3} cy={py(at) + 0.6} r="4.6" className="shadow" />
              <circle cx={px(at)} cy={py(at)} r="4.7" fill={`url(#${c === BLACK ? 'black' : 'white'}-stone)`} />
            </g>
          )
        })}
        {last != null && last !== PASS && board[last] !== 0 && (
          <circle cx={px(last)} cy={py(last)} r="2.2" className={board[last] === BLACK ? 'last on-black' : 'last on-white'} />
        )}
        {owner && Array.from(owner, (o, at) =>
          o && (!board[at] || deadSet.has(at)) ? (
            <rect key={at} x={px(at) - 1.5} y={py(at) - 1.5} width="3" height="3" className={o === BLACK ? 'own-black' : 'own-white'} />
          ) : null,
        )}
        {lean?.map((v, at) => {
          if (Math.abs(v) < LEANS || (board[at] && !deadSet.has(at))) return null
          const side = 1 + 4 * Math.abs(v)
          return <rect key={at} x={px(at) - side / 2} y={py(at) - side / 2} width={side} height={side} className={v > 0 ? 'own-black' : 'own-white'} />
        })}
        {ringed.map((at) => board[at] ? (
          <circle key={at} cx={px(at)} cy={py(at)} r="4.7" className="ringed" />
        ) : null)}
        {marks && [...marks].map(([at, text]) =>
          at !== PASS && !board[at] ? (
            <g key={at} className={at === nextMove ? 'mark next' : 'mark'} aria-hidden="true">
              <circle cx={px(at)} cy={py(at)} r={at === nextMove ? 4.2 : 3.2} />
              <text x={px(at)} y={py(at) + (at === nextMove ? 1.35 : 1.6)}>{text}</text>
            </g>
          ) : null,
        )}
        {preview && ghost !== null && !board[ghost] && (
          <circle
            cx={px(ghost)} cy={py(ghost)} r="4.7" opacity={pending != null ? 0.75 : 0.45}
            fill={`url(#${preview === BLACK ? 'black' : 'white'}-stone)`} pointerEvents="none"
          />
        )}
        {cursor !== null && (
          <rect x={px(cursor) - 5} y={py(cursor) - 5} width="10" height="10" className="cursor" />
        )}
        {onPoint && Array.from(board, (_, at) => (
          <rect
            key={at} data-point={pointName(at, size)}
            x={px(at) - CELL / 2} y={py(at) - CELL / 2} width={CELL} height={CELL} fill="transparent"
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(at)}
            onClick={() => { setCursor(null); onPoint(at) }}
          />
        ))}
      </svg>
      <p className="sr-only" aria-live="polite">
        {cursor !== null &&
          `${pointName(cursor, size)}, ${board[cursor] ? colorName(board[cursor] as Color) : 'empty'}`}
      </p>
    </div>
  )
}
