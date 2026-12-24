import { PASS } from './board.ts'
import { type Game, type Setup, act, newGame, turnOf } from './game.ts'

/** One position in a study: the board after `move`. */
export interface StudyNode {
  /** Null for the root, which is the starting position. */
  parent: string | null
  /** The first child continues the main line. The others are variations. */
  children: string[]
  /** A point or PASS. Missing on the root only. */
  move?: number
  comment?: string
}

/**
 * A tree of moves from one starting position, as plain JSON. Like a Game, it
 * stores no boards: `gameAt` derives the position at any node.
 *
 * Every function here returns a new study and leaves the old one alone.
 */
export interface Study {
  version: 1
  size: number
  komi: number
  setup?: Setup
  nodes: Record<string, StudyNode>
  /** Ids are never reused, so something that refers to a deleted node cannot point at a new one. */
  nextId: number
}

export const ROOT = '0'

export function newStudy(size: number, komi: number, setup?: Setup): Study {
  // A new game checks all three.
  const game = newGame(size, komi, setup)
  return {
    version: 1, size, komi, ...(game.setup && { setup: game.setup }),
    nodes: { [ROOT]: { parent: null, children: [] } },
    nextId: 1,
  }
}

/** A study whose main line is the moves of a game. */
export function studyFromGame(game: Game): Study {
  const study = newStudy(game.size, game.komi, game.setup)
  let parent = ROOT
  for (const move of game.moves) {
    const id = String(study.nextId++)
    study.nodes[id] = { parent, children: [], move }
    study.nodes[parent].children.push(id)
    parent = id
  }
  return study
}

export function nodeOf(study: Study, id: string): StudyNode {
  const node = study.nodes[id]
  if (!node) throw new Error(`No node ${id} in this study.`)
  return node
}

/** Ids from the root to `id`, both included. */
export function pathTo(study: Study, id: string): string[] {
  const path: string[] = []
  for (let at: string | null = id; at !== null; at = nodeOf(study, at).parent) path.push(at)
  return path.reverse()
}

/** Ids from the root to the end of the main line. */
export const mainLine = (study: Study): string[] => lineThrough(study, ROOT)

/** Ids from the root through `id`, then on along the first child each time to the end. */
export function lineThrough(study: Study, id: string): string[] {
  const line = pathTo(study, id)
  for (let next = nodeOf(study, id).children[0]; next; next = nodeOf(study, next).children[0]) line.push(next)
  return line
}

/** The game that reaches a node. It can be played on with `act` without changing the study. */
export function gameAt(study: Study, id: string): Game {
  const moves = pathTo(study, id).slice(1).map((n) => nodeOf(study, n).move!)
  const ended = moves.length > 1 && moves.at(-1) === PASS && moves.at(-2) === PASS
  // The moves were legal when they were added, so there is no need to judge them again.
  return { ...newGame(study.size, study.komi, study.setup), moves, phase: ended ? 'scoring' : 'play' }
}

/** Play a move after `parent`. Follows the existing branch when that move is already there. */
export function addMove(study: Study, parent: string, move: number): { study: Study; id: string } {
  const from = nodeOf(study, parent)
  const existing = from.children.find((c) => nodeOf(study, c).move === move)
  if (existing) return { study, id: existing }

  const game = gameAt(study, parent)
  act(game, turnOf(game), { type: 'move', at: move })
  const id = String(study.nextId)
  const nodes = {
    ...study.nodes,
    [parent]: { ...from, children: [...from.children, id] },
    [id]: { parent, children: [], move },
  }
  return { study: { ...study, nodes, nextId: study.nextId + 1 }, id }
}

/** Delete a node and everything after it. */
export function removeNode(study: Study, id: string): Study {
  const { parent } = nodeOf(study, id)
  if (parent === null) throw new Error('The starting position cannot be deleted.')
  const nodes = { ...study.nodes }
  const doomed = [id]
  for (const d of doomed) {
    doomed.push(...nodes[d].children)
    delete nodes[d]
  }
  nodes[parent] = { ...nodes[parent], children: nodes[parent].children.filter((c) => c !== id) }
  return { ...study, nodes }
}

/** Reorder branches so the main line runs through `id`. */
export function makeMain(study: Study, id: string): Study {
  const nodes = { ...study.nodes }
  const path = pathTo(study, id)
  for (let i = 1; i < path.length; i++) {
    const parent = nodes[path[i - 1]]
    nodes[path[i - 1]] = { ...parent, children: [path[i], ...parent.children.filter((c) => c !== path[i])] }
  }
  return { ...study, nodes }
}

/** An empty comment removes it. */
export function setComment(study: Study, id: string, text: string): Study {
  const { comment: _, ...rest } = nodeOf(study, id)
  return { ...study, nodes: { ...study.nodes, [id]: text ? { ...rest, comment: text } : rest } }
}
