import { describe, expect, it } from 'vitest'
import { costliest, judge, spread } from '../src/ai/review.ts'
import { BLACK, PASS, WHITE } from '../src/go/board.ts'
import { act, newGame, positionOf, turnOf } from '../src/go/game.ts'
import {
  ROOT, type Study, addMove, gameAt, lineThrough, mainLine, makeMain, newStudy, nodeOf, pathTo, removeNode, setComment, studyFromGame,
} from '../src/go/study.ts'

/** Play a line from a node and return the study with the last node's id. */
const line = (study: Study, from: string, ...moves: number[]) =>
  moves.reduce((s, m) => addMove(s.study, s.id, m), { study, id: from })
const movesAt = (study: Study, id: string) => gameAt(study, id).moves

describe('study tree', () => {
  it('keeps variations apart and derives the position at each', () => {
    const a = line(newStudy(9, 7.5), ROOT, 40, 41)
    const b = line(a.study, pathTo(a.study, a.id)[1], 39)
    expect(movesAt(b.study, a.id)).toEqual([40, 41])
    expect(movesAt(b.study, b.id)).toEqual([40, 39])
    expect(positionOf(gameAt(b.study, b.id)).board[39]).toBe(WHITE)
    expect(positionOf(gameAt(b.study, b.id)).board[41]).toBe(0)
    expect(mainLine(b.study)).toEqual(pathTo(b.study, a.id))
  })
  it('follows a branch that is already there', () => {
    const a = line(newStudy(9, 7.5), ROOT, 40)
    const again = addMove(a.study, ROOT, 40)
    expect(again.id).toBe(a.id)
    expect(again.study).toBe(a.study)
  })
  it('never changes the study it was given', () => {
    const a = line(newStudy(9, 7.5), ROOT, 40, 41)
    const before = JSON.stringify(a.study)
    const b = addMove(a.study, ROOT, 10)
    makeMain(b.study, b.id)
    removeNode(a.study, a.id)
    setComment(a.study, a.id, 'hello')
    expect(JSON.stringify(a.study)).toBe(before)
  })
  it('applies the real rules', () => {
    const { study, id } = line(newStudy(9, 7.5), ROOT, 40)
    expect(() => addMove(study, id, 40)).toThrow(/already/)
    expect(() => addMove(study, id, 81)).toThrow(/not on the board/)
  })
  it('judges ko by the line being followed, not by other branches', () => {
    // Black takes a ko at E4. White may not retake until the board has changed.
    const at = (n: string) => (9 - Number(n[1])) * 9 + 'ABCDEFGHJ'.indexOf(n[0])
    const ko = newStudy(9, 7.5, {
      black: ['D5', 'C4', 'D3'].map(at), white: ['E5', 'F4', 'E3', 'D4'].map(at), toPlay: BLACK,
    })
    const taken = line(ko, ROOT, at('E4'))
    expect(() => addMove(taken.study, taken.id, at('D4'))).toThrow(/Ko/)
    const later = line(taken.study, taken.id, at('J9'), at('J1'), at('D4'))
    expect(positionOf(gameAt(later.study, later.id)).board[at('E4')]).toBe(0)
    expect(() => addMove(later.study, taken.id, at('D4'))).toThrow(/Ko/)
  })
  it('starts from a set-up position with either player', () => {
    const { study, id } = line(newStudy(9, 0, { black: [40], white: [], toPlay: WHITE }), ROOT, 41)
    const pos = positionOf(gameAt(study, id))
    expect([pos.board[40], pos.board[41], pos.turn]).toEqual([BLACK, WHITE, BLACK])
  })
  it('refuses a bad starting position', () => {
    expect(() => newStudy(9, 7.5, { black: [40], white: [40], toPlay: BLACK })).toThrow(/same point/)
  })
  it('ends a line after two passes', () => {
    const { study, id } = line(newStudy(9, 7.5), ROOT, 40, PASS, PASS)
    expect(gameAt(study, id).phase).toBe('scoring')
    expect(() => addMove(study, id, 41)).toThrow(/passed/)
  })
})

describe('editing a study', () => {
  it('deletes a branch with everything after it and never reuses its ids', () => {
    const a = line(newStudy(9, 7.5), ROOT, 40, 41, 42)
    const [, first, second, third] = pathTo(a.study, a.id)
    const cut = removeNode(a.study, second)
    expect(Object.keys(cut.nodes)).toEqual([ROOT, first])
    expect(nodeOf(cut, first).children).toEqual([])
    const regrown = line(cut, first, 41, 42, 43)
    for (const old of [second, third]) expect(regrown.study.nodes).not.toHaveProperty(old)
    expect(() => removeNode(cut, ROOT)).toThrow(/starting position/)
    expect(() => gameAt(cut, third)).toThrow(/No node/)
  })
  it('makes a variation the main line', () => {
    const a = line(newStudy(9, 7.5), ROOT, 40, 41)
    const b = line(a.study, ROOT, 30, 31)
    const main = makeMain(b.study, b.id)
    expect(mainLine(main)).toEqual(pathTo(main, b.id))
    expect(movesAt(main, a.id)).toEqual([40, 41])
  })
  it('sets and clears comments', () => {
    const noted = setComment(newStudy(9, 7.5), ROOT, 'Black to live')
    expect(nodeOf(noted, ROOT).comment).toBe('Black to live')
    expect(nodeOf(setComment(noted, ROOT, ''), ROOT)).not.toHaveProperty('comment')
  })
})

describe('studies and games', () => {
  it('turns a game into a main line and back', () => {
    const start = newGame(9, 5.5, { black: [40], white: [], toPlay: WHITE })
    const game = [41, 31, PASS].reduce((g, at) => act(g, turnOf(g), { type: 'move', at }), start)
    const study = studyFromGame(game)
    expect(gameAt(study, mainLine(study).at(-1)!)).toEqual(game)
  })
  it('lets a line be played on as a game without touching the study', () => {
    const { study, id } = line(newStudy(9, 7.5), ROOT, 40)
    const game = act(gameAt(study, id), WHITE, { type: 'move', at: 41 })
    expect(game.moves).toEqual([40, 41])
    expect(nodeOf(study, id).children).toEqual([])
  })
  it('survives being saved', () => {
    const { study, id } = line(newStudy(9, 7.5, { black: [40], white: [], toPlay: WHITE }), ROOT, 41, PASS)
    const loaded = JSON.parse(JSON.stringify(study)) as Study
    expect(loaded).toEqual(study)
    expect(gameAt(loaded, id)).toEqual(gameAt(study, id))
  })
})

describe('reviewing', () => {
  it('follows a game through a position to its end', () => {
    const a = line(newStudy(9, 7.5), ROOT, 40, 41, 42)
    const [, first, second] = pathTo(a.study, a.id)
    const b = line(a.study, first, 30, 31)
    expect(lineThrough(b.study, second)).toEqual(pathTo(b.study, a.id))
    expect(lineThrough(b.study, nodeOf(b.study, b.id).parent!)).toEqual(pathTo(b.study, b.id))
  })
  it('counts losses for the player who moved, with either player first', () => {
    expect(costliest([0, -3, 1], BLACK, null)).toEqual([{ move: 2, loss: 4 }, { move: 1, loss: 3 }])
    expect(costliest([0, -3, 1], WHITE, BLACK)).toEqual([{ move: 2, loss: -4 }])
    expect(costliest([0, undefined, 1, -2], BLACK, null)).toEqual([{ move: 3, loss: 3 }])
  })
  it('picks from different parts of the game', () => {
    const at = (move: number, loss: number) => ({ move, loss })
    expect(spread([at(42, 11), at(41, 10), at(45, 9), at(46, 8), at(10, 3)])).toEqual([at(42, 11), at(46, 8), at(10, 3)])
  })
  it('judges a retry against the best move and the original', () => {
    expect(judge(0.5, 3)).toBe('good')
    expect(judge(2, 20)).toBe('good')
    expect(judge(4, 10)).toBe('better')
    expect(judge(8, 10)).toBe('worse')
  })
})
