import { type ReactNode, useEffect, useRef } from 'react'
import { BLACK, colorName, pointName } from '../go/board.ts'
import { turnOf } from '../go/game.ts'
import { ROOT, type Study, nodeOf } from '../go/study.ts'

interface Props {
  study: Study
  current: string
  onSelect: (id: string) => void
}

/** Every move in the study. Variations are indented under the move they replace. */
export function StudyTree({ study, current, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Scroll the list only. scrollIntoView would also drag the page away from the board.
    const list = box.current
    const button = list?.querySelector<HTMLElement>('[aria-current]')
    if (!list || !button) return
    const above = button.getBoundingClientRect().top - list.getBoundingClientRect().top
    if (above < 0) list.scrollTop += above
    else if (above + button.offsetHeight > list.clientHeight) list.scrollTop += above + button.offsetHeight - list.clientHeight
  }, [current, study])

  const move = (id: string, depth: number) => {
    const color = colorName(turnOf({ moves: Array(depth - 1), setup: study.setup }))
    const { move: at, comment } = nodeOf(study, id)
    const name = pointName(at!, study.size)
    return (
      <button
        key={id} className="move" aria-current={id === current ? 'step' : undefined}
        aria-label={`Move ${depth}, ${color} ${name}${comment ? ', has a note' : ''}`} onClick={() => onSelect(id)}
      >
        <span className={`stone ${color === colorName(BLACK) ? 'black' : 'white'}`} aria-hidden="true" />
        {depth} {name}{comment && ' *'}
      </button>
    )
  }

  /** `id` and the moves that follow it. Loops along a line, so only variations add depth. */
  const line = (id: string, depth: number): ReactNode[] => {
    const out = [move(id, depth)]
    for (let next = nodeOf(study, id).children; next.length; next = nodeOf(study, next[0]).children) {
      depth++
      out.push(move(next[0], depth), ...variations(next.slice(1), depth))
    }
    return out
  }
  const variations = (ids: string[], depth: number) =>
    ids.map((id) => <div key={`v${id}`} className="variation">{line(id, depth)}</div>)

  const [first, ...others] = nodeOf(study, ROOT).children
  return (
    <div className="tree" ref={box} role="group" aria-label="Moves and branches">
      <button className="move" aria-current={current === ROOT ? 'step' : undefined} onClick={() => onSelect(ROOT)}>Start</button>
      {first && line(first, 1).toSpliced(1, 0, ...variations(others, 1))}
    </div>
  )
}
