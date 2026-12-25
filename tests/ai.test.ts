import { describe, expect, it } from 'vitest'
import { Sim, chooseMove, estimateDead } from '../src/ai/engine.ts'
import { Playout, estimate } from '../src/ai/estimate.ts'
import { type Game, act, newGame, positionOf, turnOf } from '../src/go/game.ts'
import { PASS, emptyBoard } from '../src/go/board.ts'
import { scoreSoFar } from '../src/go/score.ts'

const at = (n: string) => (9 - Number(n.slice(1))) * 9 + 'ABCDEFGHJ'.indexOf(n[0])
const play = (names: string) =>
  names.split(' ').reduce(
    (g, n) => act(g, turnOf(g), { type: 'move', at: n === '--' ? PASS : at(n) }), newGame(9, 7.5) as Game)

describe('fast board', () => {
  it('agrees with the real rules through whole random games', () => {
    for (let run = 0; run < 30; run++) {
      const sim = new Sim(9)
      sim.load(emptyBoard(9))
      const moves: number[] = []
      let color: 1 | 2 = 1
      for (let i = 0; i < 150; i++) {
        const cell = sim.empty[Math.floor(Math.random() * sim.empties)]
        if (sim.play(cell, color)) moves.push(sim.toPoint(cell))
        else {
          moves.push(PASS)
          sim.ko = -1
        }
        color = color === 1 ? 2 : 1
        const { board } = positionOf({ size: 9, moves })
        expect(Array.from(board, (_, p) => sim.b[sim.toCell(p)])).toEqual([...board])
        expect(sim.empties).toBe(board.filter((c) => !c).length)
      }
    }
  })
})

describe('playouts with rules', () => {
  it('leave a board the real rules would allow: no chain without liberties', () => {
    for (let run = 0; run < 40; run++) {
      const sim = new Playout(9)
      sim.load(emptyBoard(9))
      sim.playout(1, -1)
      const cells = Array.from({ length: 81 }, (_, p) => sim.toCell(p))
      expect(cells.filter((c) => sim.b[c] && !sim.liberties(c, 1))).toEqual([])
      expect(sim.empties).toBe(cells.filter((c) => !sim.b[c]).length)
    }
  })
})

describe('computer player', () => {
  it('takes a big capture', () => {
    // Four white stones in the middle have one liberty left at E3.
    const g = play('D6 E6 D5 E5 D4 E4 F6 E7 F5 C2 F4 C8 D7 G2 F7 H2 E8 H8')
    expect(chooseMove(g, 'medium')).toEqual({ type: 'move', at: at('E3') })
  })
  it('passes to win when the opponent passes and it is ahead', () => {
    const g = play('F1 E1 F2 E2 F3 E3 F4 E4 F5 E5 F6 E6 F7 E7 F8 E8 F9 E9 --')
    expect(chooseMove(g, 'easy')).toEqual({ type: 'move', at: PASS })
  })
  it('plays from a set-up position, for whoever is to move', () => {
    // White to play can take four stones at E3.
    const points = (names: string) => names.split(' ').map(at)
    const setup = { black: points('E6 E5 E4 E7'), white: points('D7 D6 D5 D4 F7 F6 F5 F4 E8'), toPlay: 2 as const }
    expect(chooseMove(newGame(9, 7.5, setup), 'medium')).toEqual({ type: 'move', at: at('E3') })
  })
  it('spots a dead stone when counting', () => {
    const g = play('B1 C1 B2 C2 B3 C3 B4 C4 B5 C5 B6 C6 B7 C7 B8 C8 B9 C9 -- A5 -- --')
    expect(estimateDead(g)).toEqual([at('A5')])
  })
  it('finishes a game against itself with legal moves only', () => {
    let g: Game = newGame(9, 7.5)
    while (g.phase === 'play' && g.moves.length < 250) g = act(g, turnOf(g), chooseMove(g, 'easy'))
    expect(g.phase).not.toBe('play')
  }, 60_000)
})

describe('estimate part way through a game', () => {
  const count = (g: Game) => {
    const { dead, lean } = estimate(g)
    return { dead, lean, ...scoreSoFar(positionOf(g).board, 9, 7.5, dead, lean) }
  }
  it('leans towards whoever has walled an area off', () => {
    // Black's wall on the D line faces White's on the F line.
    const { lean, owner } = count(play('D1 F1 D2 F2 D3 F3 D4 F4 D5 F5 D6 F6 D7 F7 D8 F8 D9 F9'))
    expect(lean[at('B5')]).toBeGreaterThan(0.5)
    expect(lean[at('H5')]).toBeLessThan(-0.5)
    expect([owner[at('B5')], owner[at('H5')]]).toEqual([1, 2])
  })
  it('gives the points of a dead stone to the other side', () => {
    const { dead, black, white } = count(play('B1 C1 B2 C2 B3 C3 B4 C4 B5 C5 B6 C6 B7 C7 B8 C8 B9 C9 -- A5'))
    expect(dead).toEqual([at('A5')])
    expect([black, white]).toEqual([18, 63 + 7.5])
  })
  it('sees that a group with one small eye space is dead, and that seki is not', () => {
    const setup = (rows: string, toPlay: 1 | 2) => {
      const cells = [...rows.replaceAll('/', '')]
      const of = (c: string) => cells.flatMap((x, at) => (x === c ? [at] : []))
      return estimate({ size: 9, moves: [], setup: { black: of('X'), white: of('O'), toPlay } })
    }
    const corner = setup('..XO...../..XO...../XXXO...../OOOO...../........./..O..O.../........./........./.........', 1)
    expect(corner.dead).toEqual(expect.arrayContaining([2, 11, 18, 19, 20]))
    const seki = setup('XO.X.OX../XO.X.OX../XO.X.OX../XOXXXOX../XOOOOOX../XXXXXXX../........./........./.........', 1)
    expect(seki.dead).toEqual([])
  })
  it('does not give the whole board to the only colour on it', () => {
    expect(count(play('E5')).black).toBeLessThan(30)
    // One stone among four can look dead, which must not hand over the rest either.
    const board = positionOf(play('C7 E5 G7 -- C3 -- G3')).board
    expect(scoreSoFar(board, 9, 7.5, [at('E5')], Array(81).fill(0))).toMatchObject({ black: 4, white: 7.5 })
  })
})
