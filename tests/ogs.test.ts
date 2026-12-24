import { describe, expect, it } from 'vitest'
import { BLACK, PASS, WHITE } from '../src/go/board.ts'
import {
  type OgsClock, type OgsGameData, addMove, clockText, decodePoints, encodePoint, fromGameData, ogsPosition, pauseNote,
  rankText,
} from '../src/ogs/game.ts'

const data = (more: Partial<OgsGameData> = {}): OgsGameData => ({ game_id: 1, width: 19, height: 19, moves: [], ...more })

describe('OGS games', () => {
  it('reads and writes points column first', () => {
    expect(encodePoint(19 * 2 + 3, 19)).toBe('dc')
    expect(encodePoint(PASS, 19)).toBe('..')
    expect(decodePoints('dcaa..', 19)).toEqual([41, 0])
  })
  it('replays moves and passes', () => {
    let g = fromGameData(data({ moves: [[3, 3, 100], [-1, -1, 50]] }))
    g = addMove(g, [15, 15, 20])
    const p = ogsPosition(g)
    expect(p.board[3 * 19 + 3]).toBe(BLACK)
    expect(p.board[15 * 19 + 15]).toBe(BLACK)
    expect(p.turn).toBe(WHITE)
  })
  it('gives White the first turn after fixed handicap stones', () => {
    const p = ogsPosition(fromGameData(data({ handicap: 2, initial_player: 'white', initial_state: { black: 'pddp', white: '' } })))
    expect(p.board.filter((c) => c === BLACK).length).toBe(2)
    expect(p.turn).toBe(WHITE)
  })
  it('lets Black place free handicap stones first', () => {
    const base = data({ handicap: 2, free_handicap_placement: true, initial_player: 'black' })
    expect(ogsPosition(fromGameData({ ...base, moves: [[3, 3]] })).turn).toBe(BLACK)
    const p = ogsPosition(fromGameData({ ...base, moves: [[3, 3], [15, 15]] }))
    expect(p.turn).toBe(WHITE)
    expect(p.board.filter((c) => c === BLACK).length).toBe(2)
  })
  it('counts down main time, then byo-yomi periods', () => {
    const clock: OgsClock = {
      current_player: 1, black_player_id: 1, white_player_id: 2, expiration: 0, last_move: 0,
      black_time: { thinking_time: 60, periods: 5, period_time: 30 },
      white_time: { thinking_time: 90, periods: 5, period_time: 30 },
    }
    const g = fromGameData(data())
    expect(clockText(g, clock, BLACK, 10_000)).toBe('0:50 + 5×0:30')
    expect(clockText(g, clock, WHITE, 10_000)).toBe('1:30 + 5×0:30')
    expect(clockText(g, clock, BLACK, 100_000)).toBe('0:20 (4 left)')
  })
})

/** Public games recorded from online-go.com, with the board and texts the site itself showed for them. */
describe('real OGS games', () => {
  const read = (width: number, moves: string, more: Partial<OgsGameData> = {}) =>
    fromGameData(data({
      width, height: width,
      moves: moves.match(/../g)!.map((m) => (m === '..' ? [-1, -1] : [m.charCodeAt(0) - 97, m.charCodeAt(1) - 97])),
      ...more,
    }))
  const rows = (board: Uint8Array, size: number) => board.join('').match(new RegExp(`.{${size}}`, 'g'))!.join('/')

  it('93624201: a finished 9x9 game', () => {
    const g = read(9, 'eecfgcddfgfcfdecgbegeffhehggdghhgfhffighgehehdgiieigfbccebdbcgbfbgagahafbhdeeddcdacaeabbdfeidiifidfi....', { phase: 'finished', end_time: 1798098305 })
    const p = ogsPosition(g)
    expect(rows(p.board, 9)).toBe('002110000/020211100/002222100/000211011/000210121/222110122/211101202/110012220/000122200')
    expect(p.captures).toEqual([0, 1, 1])
    const clock: OgsClock = {
      current_player: 1787736, black_player_id: 1787736, white_player_id: 1855215,
      last_move: 1798098301669, expiration: 1798098479455, paused_since: 1798098301669,
      black_time: { thinking_time: 177.786 }, white_time: { thinking_time: 206.484 },
    }
    expect(clockText(g, clock, BLACK, 1798099999999)).toBe('2:58')
    expect(clockText(g, clock, WHITE, 1798099999999)).toBe('3:27')
    expect(pauseNote(g, clock, BLACK)).toBe('')
  })
  it('73040260: a 19x19 game with simple time, on vacation', () => {
    const g = read(19, 'qddpcdppecodocncpcndqfjdlbpdqclckckdmcldnbmdmbcndmdjchcmjqhqnqoqnppnjolqlpnrmrqkqqqporprnsqrfqfpeqdqepeodrcrfogpdoencocqdnfncldhfmgncgcickbjbpdgcffdeefcebggeiejbqerfegefidifgfhgfhfffehhegdhgifghgkgiflelekglfkemgmhlhkhnjkhmgojhjmqikbicjcieidjfkpjplolrhoinpgirhrqgpiqjpjrkrlqlpkrmqhslrhrorpfrdshsgsisfssjsirj', {
      time_control: { system: 'simple', per_move: 864000 }, pause_control: { 'vacation-43936': true },
    })
    const p = ogsPosition(g)
    expect(rows(p.board, 19)).toBe('0000000000000000000/0000100000211100000/0000120012021211100/0010022022222222100/0000112110000000000/0010011221000000100/0012010100000002100/0012221001000000220/0022111000000002102/0202200000000002111/0010222202000002210/0010121100000000101/0021112102000000010/0021222110000002000/0011202201020000010/0102122001210102220/0122110201020120100/0020210210011012200/0002022110000100000')
    expect(p.captures).toEqual([0, 3, 3])
    expect(p.turn).toBe(WHITE)
    const clock: OgsClock = {
      current_player: 43936, black_player_id: 239855, white_player_id: 43936,
      last_move: 1797355766790, expiration: 1798219766790, paused_since: 1797910839210,
      black_time: 1797156433326, white_time: 1797156433326,
    }
    expect(clockText(g, clock, BLACK, 1798098454831)).toBe('10d 0h')
    expect(clockText(g, clock, WHITE, 1798098454831)).toBe('3d 13h')
    expect(pauseNote(g, clock, WHITE)).toBe('on vacation')
    expect(pauseNote(g, clock, BLACK)).toBe('paused')
    // A clock that says the pause is over runs again.
    expect(clockText(g, { ...clock, pause: { paused: false } }, WHITE, 1798098454831)).toBe('1d 9h')
  })
  it('93623907: nine free handicap stones', () => {
    // The board was recorded after 156 moves, the move list a little later.
    const g = read(19, 'ddjdpdpjjjdjdpjpppmppmfqcnncqfgddgdkdqckcjejfohphoioiphqhninirkohrpkqqhmfmojqjqkqmdfcfcedeefbfneegfffggfgghghhihiihighighjcmbndndorjocnbndmdodobqcgigjfichikijfkglgkhkhlgmkmelekilimljlhnjoinkoldmlklikkmidibjmhninhokqinlnmomplmmnnmnnomlkjkijkbkrdreeijijhclrcqbmkciqdqerbrapeoemodlccdcpapbpfofoaqapgsbroqocdcbrprnrqrrdbebnf'.slice(0, 156 * 2), {
      handicap: 9, free_handicap_placement: true, initial_player: 'black',
    })
    const p = ogsPosition(g)
    expect(rows(p.board, 19)).toBe('0000000000000022110/0010000000000221121/0021000000000210120/0021002001002111220/0021000000000212110/0112222000000012100/0001111220000002000/0010001122022200000/0012222211111120200/0111201111210121120/0122222122222112200/0011101210001122000/0021011220201211100/0112000120001200010/0001010120202200120/0001000211002001020/0001020200000000120/0000000110000000000/0000000000000000000')
    expect(p.turn).toBe(BLACK)
  })
  it('93622000: the clock stops when the game ends', () => {
    const g = fromGameData(data({ phase: 'finished', end_time: 1798090519 }))
    const clock: OgsClock = {
      current_player: 2124578, black_player_id: 2124578, white_player_id: 1278465,
      last_move: 1798090513064, expiration: 1798091310545,
      black_time: { thinking_time: 797.4805 }, white_time: { thinking_time: 810.475 },
    }
    expect(clockText(g, clock, BLACK, 1798099999999)).toBe('13:12')
    expect(clockText(g, clock, WHITE, 1798099999999)).toBe('13:31')
  })
  it('shows ranks as the site does', () => {
    const rank = (rank: number) => rankText({ id: 1, username: 'a', rank })
    expect([-12.07, 1.76, 10.88, 16.1, 29.01, 30.08, 31.52, 38.15, 39.47].map(rank))
      .toEqual(['25k', '25k', '20k', '14k', '1k', '1d', '2d', '9d', '9d'])
    expect(rank(0)).toBe('')
  })
})
