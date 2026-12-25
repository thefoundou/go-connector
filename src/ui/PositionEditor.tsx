import { useState } from 'react'
import { type Color, BLACK, WHITE, emptyBoard } from '../go/board.ts'
import { type Position, RuleError, SIZES } from '../go/game.ts'
import { decodeSgf, studyFromSgf } from '../go/sgf.ts'
import { type Study, newStudy } from '../go/study.ts'
import { BoardView } from './BoardView.tsx'
import { Fold, Sheet, usePhone } from './Sheet.tsx'
import { Choice, KomiField, sizeOptions } from './SetupFields.tsx'

interface Props {
  size: number
  komi: number
  /** The position to start editing from. */
  from: Position
  /** Set when starting would throw away moves the player has explored. */
  replaces: boolean
  /** `notices` says what an opened file held that the study could not keep. */
  onDone: (study: Study, notices: string[]) => void
  onCancel?: () => void
}

const TOOLS = [
  { value: BLACK, label: 'Black' },
  { value: WHITE, label: 'White' },
  { value: 0, label: 'Erase' },
]

const pointsOf = (board: Uint8Array, color: Color) => Array.from(board.keys()).filter((at) => board[at] === color)

/** Start a study: place stones by hand, or open an SGF file. */
export function PositionEditor({ size: startSize, komi: startKomi, from, replaces, onDone, onCancel }: Props) {
  const [size, setSize] = useState(startSize)
  const [komi, setKomi] = useState(startKomi)
  const [board, setBoard] = useState(from.board)
  const [toPlay, setToPlay] = useState<Color>(from.turn)
  const [tool, setTool] = useState<number>(BLACK)
  const [error, setError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [pasted, setPasted] = useState('')
  const phone = usePhone()

  const change = (next: Uint8Array) => {
    setBoard(next)
    setError(null)
  }
  const onPoint = (at: number) => {
    const next = board.slice()
    // Tapping a stone with its own colour takes it off again.
    next[at] = board[at] === tool ? 0 : tool
    change(next)
  }
  const attempt = (make: () => { study: Study; notices: string[] }, report: (message: string) => void) => {
    try {
      const { study, notices } = make()
      onDone(study, notices)
    } catch (e) {
      if (!(e instanceof RuleError)) throw e
      report(e.message)
    }
  }
  const start = () => {
    const setup = { black: pointsOf(board, BLACK), white: pointsOf(board, WHITE), toPlay }
    attempt(() => ({ study: newStudy(size, komi, setup), notices: [] }), setError)
  }
  const openFile = async (file: File) => {
    let bytes: ArrayBuffer
    try {
      bytes = await file.arrayBuffer()
    } catch {
      setFileError('That file could not be read.')
      return
    }
    attempt(() => studyFromSgf(decodeSgf(new Uint8Array(bytes))), setFileError)
  }

  const boardOptions = (
    <Fold label="Board and komi">
      <Choice
        legend="Board (changing it clears the stones)" value={size} options={sizeOptions(SIZES)}
        onChange={(s) => { setSize(s); change(emptyBoard(s)) }}
      />
      <KomiField value={komi} onChange={setKomi} />
    </Fold>
  )
  const openSgf = (
    <div className="open-file">
      {!phone && <h2>Or open an SGF file</h2>}
      <p className="sub">Loads moves, branches, set-up stones and notes. Player names and board markings are left out.</p>
      {fileError && <p className="error" role="alert">{fileError}</p>}
      <label className="button">
        Choose a file
        <input
          type="file" accept=".sgf,application/x-go-sgf" className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0]
            // Lets the same file be chosen again after an error.
            e.target.value = ''
            if (file) void openFile(file)
          }}
        />
      </label>
      <details>
        <summary>Paste SGF text</summary>
        <textarea
          rows={4} aria-label="SGF text" placeholder="(;GM[1]SZ[9];B[ee];W[cc])" spellCheck={false}
          value={pasted} onChange={(e) => setPasted(e.target.value)}
        />
        <button disabled={!pasted.trim()} onClick={() => attempt(() => studyFromSgf(pasted), setFileError)}>Open pasted text</button>
      </details>
    </div>
  )

  return (
    <div className="play roomy">
      <BoardView size={size} board={board} preview={tool ? (tool as Color) : null} onPoint={onPoint} />
      <section className="panel" aria-label="New study">
        <div className="status">
          <h1>Set up a position</h1>
          {phone && replaces ? <p className="sub">This replaces your open study. Cancel to save it first.</p>
            : <p className="sub">Tap the board to place stones<span className="wide">, or start with an empty board</span>.</p>}
        </div>
        <div className="choices">
          <Choice legend="Stone" value={tool} options={TOOLS} onChange={setTool} />
          <Choice legend="Who plays first" value={toPlay} options={TOOLS.slice(0, 2) as { value: Color; label: string }[]} onChange={setToPlay} />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="primary" onClick={start}>Start studying</button>
          <button disabled={!board.some(Boolean)} onClick={() => change(emptyBoard(size))}>Clear board</button>
          {onCancel && <button onClick={onCancel}>Cancel</button>}
          {phone && <>{boardOptions}<Sheet label="Open SGF">{openSgf}</Sheet></>}
        </div>
        {!phone && replaces && <p className="sub">This replaces the study you have open, including its branches. To keep it, cancel and save it as SGF first.</p>}
        {!phone && <>{boardOptions}{openSgf}</>}
      </section>
    </div>
  )
}
