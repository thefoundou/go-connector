import { describe, expect, it } from 'vitest'
import { BLACK, WHITE } from '../src/go/board.ts'
import { positionOf } from '../src/go/game.ts'
import { type OgsGameData, fromGameData, ogsPosition } from '../src/ogs/game.ts'
import { readPastGame, toStudyGame } from '../src/ogs/history.ts'

const listed = (more = {}) => ({
  id: 7, width: 19, height: 19, ended: '2026-12-24T07:08:30Z', outcome: '28.5 points', black_lost: true, white_lost: false,
  annulled: false, rengo: false, players: { black: { id: 1, username: 'ann' }, white: { id: 2, username: 'bob' } }, ...more,
})
const game = (more: Partial<OgsGameData>) =>
  fromGameData({ game_id: 1, width: 9, height: 9, komi: 6.5, phase: 'finished', moves: [], ...more })

describe('finished OGS games', () => {
  it('tells the result from the player\'s side', () => {
    expect(readPastGame(listed(), 1)).toEqual({ id: 7, title: 'vs bob', side: BLACK, result: 'Lost by 28.5 points', size: '19×19', ended: '2026-12-24T07:08:30Z', cancelled: false })
    expect(readPastGame(listed({ outcome: 'Resignation' }), 2)).toMatchObject({ title: 'vs ann', side: WHITE, result: 'Won by resignation' })
    expect(readPastGame(listed({ outcome: 'Timeout', annulled: true }), 2).result).toBe('Won by timeout (annulled)')
    expect(readPastGame(listed({ outcome: 'Cancellation', annulled: true }), 1)).toMatchObject({ result: 'Cancelled', cancelled: true })
    expect(readPastGame(listed({ black_lost: false }), 1).result).toBe('No winner')
    expect(readPastGame(listed({ rengo: true }), 1)).toMatchObject({ title: 'ann vs bob', side: null, result: 'White won by 28.5 points' })
  })

  it('opens in Study with the same final board', () => {
    const plain = game({ moves: [[2, 2], [6, 6], [-1, -1], [-1, -1]] })
    expect(toStudyGame(plain)).toMatchObject({ size: 9, komi: 6.5, moves: [20, 60, -1, -1] })
    const fixed = game({ handicap: 2, initial_player: 'white', initial_state: { black: 'gccg', white: '' }, moves: [[2, 2]] })
    const free = game({ handicap: 2, free_handicap_placement: true, moves: [[6, 2], [2, 6], [2, 2]] })
    for (const g of [plain, fixed, free])
      expect(positionOf(toStudyGame(g)!).board).toEqual(ogsPosition(g).board)
    expect(toStudyGame(free)).toMatchObject({ setup: { black: [24, 56], white: [], toPlay: WHITE }, moves: [20] })
  })

  it('keeps out what the rules here cannot replay', () => {
    expect(toStudyGame(game({ width: 10, height: 10 }))).toBeNull()
    expect(toStudyGame(game({ moves: [[2, 2], [2, 2]] }))).toBeNull()
    expect(toStudyGame(game({ moves: [[2, 2, 0, BLACK], [3, 3, 0, BLACK]] }))).toBeNull()
  })
})
