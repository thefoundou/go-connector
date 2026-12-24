import { type Color, BLACK, WHITE } from '../go/board.ts'

export interface PlayerInfo {
  name: string
  note?: string
  captures: number
}

export function Players({ black, white, turn }: { black: PlayerInfo; white: PlayerInfo; turn: Color | null }) {
  const row = (p: PlayerInfo, c: Color) => (
    <li className={turn === c ? 'player to-move' : 'player'}>
      <span className={c === BLACK ? 'stone black' : 'stone white'} aria-hidden="true" />
      <span className="who">
        <strong>{p.name}</strong>
        {p.note && <span className="note">{p.note}</span>}
      </span>
      <span className="captures">{p.captures} captured</span>
    </li>
  )
  return <ul className="players">{row(black, BLACK)}{row(white, WHITE)}</ul>
}
