import { describe, expect, it } from 'vitest'
import { BLACK, PASS, WHITE, pointName } from '../src/go/board.ts'
import { type Game, act, newGame, positionOf, turnOf, whyIllegal } from '../src/go/game.ts'
import { areaScore } from '../src/go/score.ts'

const at = (name: string, size = 9) => {
  const x = 'ABCDEFGHJKLMNOPQRST'.indexOf(name[0])
  return (size - Number(name.slice(1))) * size + x
}
const play = (names: string, game: Game = newGame(9, 7.5)) =>
  names.split(' ').reduce((g, n) => act(g, turnOf(g), { type: 'move', at: n === '--' ? PASS : at(n) }), game)

describe('moves', () => {
  it('names points the way players do', () => {
    expect(pointName(at('J1'), 9)).toBe('J1')
    expect(pointName(0, 9)).toBe('A9')
  })
  it('captures a surrounded stone', () => {
    const pos = positionOf(play('E6 E5 D5 A1 F5 A2 E4'))
    expect(pos.board[at('E5')]).toBe(0)
    expect(pos.captures[BLACK]).toBe(1)
  })
  it('captures a whole chain in the corner', () => {
    const pos = positionOf(play('B9 A9 B8 A8 A7'))
    expect(pos.captures[BLACK]).toBe(2)
  })
  it('refuses suicide but allows a capture that fills the last liberty', () => {
    const g = play('A8 E5 B9 E4')
    const asWhite = { ...positionOf(g), turn: WHITE }
    expect(whyIllegal(asWhite, 9, at('A9'))).toMatch(/liberties/)
    const h = play('A8 B8 B9 C9 E5 A7')
    // White takes both black stones by playing the last liberty.
    expect(whyIllegal({ ...positionOf(h), turn: WHITE }, 9, at('A9'))).toBeNull()
  })
  it('refuses to retake a ko at once, and allows it after moves elsewhere', () => {
    const g = play('D5 E5 C4 F4 D3 E3 E4 D4')
    expect(positionOf(g).board[at('E4')]).toBe(0)
    expect(whyIllegal(positionOf(g), 9, at('E4'))).toMatch(/Ko/)
    expect(whyIllegal(positionOf(play('J9 J1', g)), 9, at('E4'))).toBeNull()
  })
  it('refuses occupied points, wrong turns and nonsense', () => {
    const g = play('E5')
    expect(() => act(g, WHITE, { type: 'move', at: at('E5') })).toThrow(/already/)
    expect(() => act(g, BLACK, { type: 'move', at: at('A1') })).toThrow(/turn/)
    expect(() => act(g, WHITE, { type: 'move', at: 81 })).toThrow(/not on the board/)
    expect(() => act(g, WHITE, { type: 'move', at: 1.5 })).toThrow(/not on the board/)
  })
})

describe('ending a game', () => {
  const walls = 'E1 F1 E2 F2 E3 F3 E4 F4 E5 F5 E6 F6 E7 F7 E8 F8 E9 F9'
  it('scores area with komi', () => {
    let g = play(`${walls} -- --`)
    expect(g.phase).toBe('scoring')
    g = act(g, BLACK, { type: 'accept', dead: [] })
    expect(g.phase).toBe('scoring')
    g = act(g, WHITE, { type: 'accept', dead: [] })
    // Black owns five columns (45), White four (36) plus 7.5.
    expect(g.result).toEqual({ winner: BLACK, by: 'score', margin: 1.5 })
  })
  it('counts marked stones for the other side', () => {
    let g = play(`${walls} A5 B5 -- --`)
    expect(areaScore(positionOf(g).board, 9, 7.5).black).toBeLessThan(45)
    g = act(g, BLACK, { type: 'toggleDead', at: at('B5') })
    expect(areaScore(positionOf(g).board, 9, 7.5, g.dead).black).toBe(45)
  })
  it('clears acceptance when the marking changes', () => {
    let g = play(`${walls} A5 B5 -- --`)
    g = act(g, BLACK, { type: 'accept', dead: [] })
    g = act(g, WHITE, { type: 'toggleDead', at: at('B5') })
    expect(g.accepted).toEqual([])
    expect(() => act(g, BLACK, { type: 'accept', dead: [] })).toThrow(/changed/)
  })
  it('needs two new passes after resuming', () => {
    let g = play('E5 -- --')
    g = act(g, BLACK, { type: 'resume' })
    g = play('--', g)
    expect(g.phase).toBe('play')
    expect(play('--', g).phase).toBe('scoring')
  })
  it('ends on resignation, even out of turn', () => {
    const g = act(play('E5'), BLACK, { type: 'resign' })
    expect(g.result).toEqual({ winner: WHITE, by: 'resignation' })
    expect(() => act(g, WHITE, { type: 'move', at: 0 })).toThrow(/over/)
  })
})

describe('games from a set-up position', () => {
  const points = (names: string) => (names ? names.split(' ').map((n) => at(n)) : [])
  const setup = (black: string, white: string, toPlay: 1 | 2 = BLACK) =>
    ({ black: points(black), white: points(white), toPlay })

  it('starts with the stones in place and the right player to move', () => {
    const g = newGame(9, 7.5, setup('E5', 'C3', WHITE))
    expect(positionOf(g).board[at('E5')]).toBe(BLACK)
    expect(positionOf(g).board[at('C3')]).toBe(WHITE)
    expect(turnOf(g)).toBe(WHITE)
    const next = act(g, WHITE, { type: 'move', at: at('D4') })
    expect(turnOf(next)).toBe(BLACK)
    expect(positionOf(next).turn).toBe(BLACK)
    expect(() => act(g, BLACK, { type: 'move', at: at('D4') })).toThrow(/turn/)
  })
  it('captures set-up stones like any others', () => {
    const pos = positionOf(play('E4', newGame(9, 7.5, setup('E6 D5 F5', 'E5'))))
    expect(pos.board[at('E5')]).toBe(0)
    expect(pos.captures[BLACK]).toBe(1)
  })
  it('counts the set-up position itself for ko', () => {
    // Black takes at E4. White retaking at D4 would restore the starting position.
    const g = play('E4', newGame(9, 7.5, setup('D5 C4 D3', 'E5 F4 E3 D4')))
    expect(positionOf(g).board[at('D4')]).toBe(0)
    expect(whyIllegal(positionOf(g), 9, at('D4'))).toMatch(/Ko/)
  })
  it('scores set-up stones and survives being saved', () => {
    const g = newGame(9, 7.5, setup('E5', ''))
    expect(areaScore(positionOf(g).board, 9, 7.5).black).toBe(81)
    expect(positionOf(JSON.parse(JSON.stringify(g)))).toEqual(positionOf(g))
  })
  it('leaves a normal game without a setup', () => {
    expect(newGame(9, 7.5)).not.toHaveProperty('setup')
  })
  it('refuses impossible positions', () => {
    const make = (s: Parameters<typeof newGame>[2]) => () => newGame(9, 7.5, s)
    expect(make(setup('A8 B9', 'A9'))).toThrow(/liberty/)
    expect(make(setup('E5', 'E5'))).toThrow(/same point/)
    expect(make(setup('E5 E5', ''))).toThrow(/same point/)
    expect(make({ black: [81], white: [], toPlay: BLACK })).toThrow(/not on the board/)
    expect(make({ black: [1.5], white: [], toPlay: BLACK })).toThrow(/not on the board/)
    expect(make({ black: [], white: [], toPlay: 3 as 1 })).toThrow(/plays first/)
  })
})
