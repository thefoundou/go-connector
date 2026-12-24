import { type Color, BLACK, PASS, WHITE, emptyBoard, other, pointName } from './board.ts'
import { type Position, type Setup, RuleError, SIZES, positionAfter, positionOf, whyIllegal } from './game.ts'
import { ROOT, type Study, newStudy } from './study.ts'

/**
 * Reads and writes SGF, the usual file format for Go games and problems.
 * See https://www.red-bean.com/sgf/ for the FF[4] specification.
 */

const MAX_CHARS = 1_000_000
const MAX_MOVES = 5000
/** Branches within branches. The move list nests one level for each. */
const MAX_NESTING = 50

interface SgfNode {
  props: Map<string, string[]>
  children: SgfNode[]
}

/** Turn a file into text. Older files are often in a Chinese, Japanese or Korean encoding, named in CA. */
export function decodeSgf(bytes: Uint8Array): string {
  const named = /CA\s*\[\s*([^\]\s]+)\s*\]/.exec(new TextDecoder('latin1').decode(bytes))?.[1]
  for (const label of [named, 'utf-8']) {
    if (!label) continue
    try {
      return new TextDecoder(label, { fatal: true }).decode(bytes)
    } catch {
      // An unknown name, or bytes that do not fit it. Try the next one.
    }
  }
  return new TextDecoder('latin1').decode(bytes)
}

/** The games in a file. Loops instead of recursing, so a strange file cannot overflow the stack. */
function parse(text: string): SgfNode[] {
  const start = /\(\s*;/.exec(text)?.index
  if (start === undefined) throw new RuleError('This does not look like an SGF file.')
  const games: SgfNode[] = []
  /** Where each open bracket returns to. */
  const open: (SgfNode | null)[] = []
  let node: SgfNode | null = null
  let i = start
  const broken = () => new RuleError('This SGF file is damaged or incomplete.')

  while (i < text.length) {
    const c = text[i]
    if (c === '(') {
      open.push(node)
      i++
    } else if (c === ')') {
      if (!open.length) throw broken()
      node = open.pop()!
      i++
    } else if (c === ';') {
      if (!open.length) throw broken()
      const next: SgfNode = { props: new Map(), children: [] }
      if (node) node.children.push(next)
      else games.push(next)
      node = next
      i++
    } else if (/[A-Za-z]/.test(c)) {
      const from = i
      while (/[A-Za-z]/.test(text[i] ?? '')) i++
      // Old files may spell names out, such as "Black" for B. Only the capitals count.
      const name = text.slice(from, i).replace(/[a-z]/g, '')
      const values: string[] = []
      for (;;) {
        while (/\s/.test(text[i] ?? '')) i++
        if (text[i] !== '[') break
        const begin = ++i
        while (i < text.length && text[i] !== ']') i += text[i] === '\\' ? 2 : 1
        if (i >= text.length) throw broken()
        values.push(text.slice(begin, i++))
      }
      if (!node || !values.length) throw broken()
      node.props.set(name, [...(node.props.get(name) ?? []), ...values])
    } else if (/\s/.test(c) || c === '\uFEFF') i++
    // Anything after the last game is not part of the file's games.
    else if (!open.length) break
    else throw broken()
  }
  if (open.length) throw broken()
  return games
}

/** A point, PASS, or null when it is not on the board. */
function readPoint(value: string, size: number): number | null {
  const v = value.trim()
  // "tt" is how older files write a pass on boards up to 19x19.
  if (v === '' || (v === 'tt' && size <= 19)) return PASS
  if (!/^[a-z]{2}$/.test(v)) return null
  const x = v.charCodeAt(0) - 97
  const y = v.charCodeAt(1) - 97
  return x < size && y < size ? y * size + x : null
}

/** Stones in a setup property, where "aa:cc" is a whole rectangle. */
function readPoints(values: string[], size: number): number[] {
  return values.flatMap((value) => {
    const [a, b = a] = value.split(':').map((v) => readPoint(v, size))
    if (a === null || b === null || a === PASS || b === PASS) throw new RuleError('A stone is not on the board.')
    const [x1, x2] = [a % size, b % size].sort((p, q) => p - q)
    const [y1, y2] = [Math.floor(a / size), Math.floor(b / size)].sort((p, q) => p - q)
    const out: number[] = []
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) out.push(y * size + x)
    return out
  })
}

const readText = (value: string) =>
  value.replace(/\r\n?/g, '\n').replace(/\\(\n|[^])/g, (_, c: string) => (c === '\n' ? '' : c)).trim()

const isSetup = ({ props }: SgfNode) => ['AB', 'AW', 'AE', 'PL'].some((p) => props.has(p))
const colorOf = ({ props }: SgfNode): Color | null => (props.has('B') ? BLACK : props.has('W') ? WHITE : null)
const plural = (n: number, one: string) => (n === 1 ? `1 ${one}` : `${n} ${one}es`)

/**
 * Read a study from SGF. Every stone and move is checked against the rules.
 * Whatever a study cannot hold is left out and reported in `notices`; a file
 * that makes no sense at all throws a RuleError.
 */
export function studyFromSgf(text: string): { study: Study; notices: string[] } {
  if (text.length > MAX_CHARS) throw new RuleError('This file is too big to open.')
  const games = parse(text)
  const notices: string[] = []
  if (games.length > 1) notices.push(`This file has ${games.length} games. Only the first was opened.`)
  const root = games[0]
  const first = (name: string) => root.props.get(name)?.[0].trim()

  if ((first('GM') || '1') !== '1') throw new RuleError('This file is for a different game, not Go.')
  const sizeText = first('SZ') || '19'
  const size = Number(sizeText.replace(/^(\d+):\1$/, '$1'))
  if (!SIZES.includes(size)) throw new RuleError(`This app has 9×9, 13×13 and 19×19 boards. This file uses ${sizeText.slice(0, 20)}.`)
  let komi = Number(first('KM') || 0)
  if (!Number.isInteger(komi * 2) || Math.abs(komi) > 100) {
    notices.push(`The file's komi (${first('KM')!.slice(0, 20)}) could not be used, so it was set to 7.5.`)
    komi = 7.5
  }

  // Some programs put the starting stones in the nodes after the root.
  const board = emptyBoard(size)
  const intro: string[] = []
  let toPlay: Color | null = null
  let start = root
  for (;;) {
    for (const at of readPoints(start.props.get('AE') ?? [], size)) board[at] = 0
    for (const at of readPoints(start.props.get('AB') ?? [], size)) board[at] = BLACK
    for (const at of readPoints(start.props.get('AW') ?? [], size)) board[at] = WHITE
    const player = start.props.get('PL')?.[0].trim().toUpperCase()
    if (player) toPlay = /^(W|2)/.test(player) ? WHITE : BLACK
    if (colorOf(start)) break
    intro.push(...(start.props.get('C') ?? []))
    if (start.children.length !== 1 || !isSetup(start.children[0])) break
    start = start.children[0]
  }
  // A move in the same node as the setup still comes after it.
  const lines = colorOf(start) ? [start] : start.children
  toPlay ??= lines.map(colorOf).find(Boolean) ?? (Number(first('HA')) > 1 ? WHITE : BLACK)

  const setup: Setup = { black: [], white: [], toPlay }
  board.forEach((c, at) => c && (c === BLACK ? setup.black : setup.white).push(at))
  const plain = toPlay === BLACK && !setup.black.length && !setup.white.length
  const study = newStudy(size, komi, plain ? undefined : setup)

  const comment = (id: string, values: string[] = []) => {
    const node = study.nodes[id]
    const all = [node.comment, ...values.map(readText)].filter(Boolean).join('\n\n')
    if (all) node.comment = all
  }
  comment(ROOT, intro)

  interface Step { sgf: SgfNode; id: string; pos: Position; passes: number; nesting: number }
  const next = (from: Omit<Step, 'sgf'>, children: SgfNode[]): Step[] =>
    children.map((sgf, i) => ({ ...from, sgf, nesting: from.nesting + (i ? 1 : 0) })).reverse()
  /** Play a move, or say why not. The same move twice from one position is one branch. */
  const add = (s: Step, move: number): string | null => {
    if (s.passes >= 2) return 'a move after both players passed'
    const why = whyIllegal(s.pos, size, move)
    if (why) return `an illegal move at ${pointName(move, size)}`
    let id = study.nodes[s.id].children.find((c) => study.nodes[c].move === move)
    if (!id) {
      if (study.nextId > MAX_MOVES) throw new RuleError(`This file has more than ${MAX_MOVES} moves, which is too many for one study.`)
      id = String(study.nextId++)
      study.nodes[id] = { parent: s.id, children: [], move }
      study.nodes[s.id].children.push(id)
    }
    s.id = id
    s.pos = positionAfter(s.pos, size, move)
    s.passes = move === PASS ? s.passes + 1 : 0
    return null
  }

  const dropped = new Map<string, number>()
  let addedPasses = 0
  const stack = next({ id: ROOT, pos: positionOf({ size, moves: [], setup: study.setup }), passes: 0, nesting: 0 }, lines)
  while (stack.length) {
    const s = stack.pop()!
    const { props, children } = s.sgf
    if (s.nesting > MAX_NESTING) throw new RuleError('The branches in this file are nested too deeply.')
    const color = colorOf(s.sgf)
    let problem: string | null = null
    if (s.sgf !== start && isSetup(s.sgf)) problem = 'stones added or removed in the middle of a game'
    else if (color) {
      const move = readPoint(props.get(color === BLACK ? 'B' : 'W')![0], size)
      if (move === null) problem = 'a move that is not on the board'
      // One colour playing twice in a row is the same as the other passing in between.
      else {
        if (color !== s.pos.turn) {
          problem = add(s, PASS)
          if (!problem) addedPasses++
        }
        problem ??= add(s, move)
      }
    }
    if (problem) {
      dropped.set(problem, (dropped.get(problem) ?? 0) + 1)
      continue
    }
    comment(s.id, props.get('C'))
    stack.push(...next(s, children))
  }

  if (addedPasses)
    notices.push(`Where one colour played twice in a row, a pass was added for the other (${plural(addedPasses, 'pass')}).`)
  for (const [why, n] of dropped) notices.push(`${plural(n, 'branch')} stopped early because of ${why}.`)
  return { study, notices }
}

/** Write a study as SGF, with every branch and note. */
export function studyToSgf(study: Study): string {
  const { size, setup } = study
  const point = (at: number) =>
    at === PASS ? '' : String.fromCharCode(97 + (at % size), 97 + Math.floor(at / size))
  const list = (name: string, points: number[]) => (points.length ? name + points.map((at) => `[${point(at)}]`).join('') : '')
  const note = (id: string) => {
    const { comment } = study.nodes[id]
    return comment ? `C[${comment.replace(/[\\\]]/g, '\\$&')}]` : ''
  }

  let out = `(;GM[1]FF[4]CA[UTF-8]AP[Go Connector]SZ[${size}]KM[${study.komi}]RU[Chinese]`
  if (setup) out += `${list('AB', setup.black)}${list('AW', setup.white)}PL[${setup.toPlay === BLACK ? 'B' : 'W'}]`
  out += note(ROOT)

  // Text to write as it is, or a node to write with everything after it.
  type Todo = string | { id: string; color: Color }
  const after = (id: string, color: Color): Todo[] => {
    const { children } = study.nodes[id]
    return children.length === 1
      ? [{ id: children[0], color }]
      : children.flatMap((c) => ['\n(', { id: c, color }, ')'])
  }
  const todo = after(ROOT, setup?.toPlay ?? BLACK).reverse()
  while (todo.length) {
    const t = todo.pop()!
    if (typeof t === 'string') out += t
    else {
      out += `;${t.color === BLACK ? 'B' : 'W'}[${point(study.nodes[t.id].move!)}]${note(t.id)}`
      todo.push(...after(t.id, other(t.color)).reverse())
    }
  }
  return `${out})\n`
}
