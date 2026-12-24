import { describe, expect, it } from 'vitest'
import { hintsFor, whyBad } from '../src/ai/explain.ts'
import { whatChanged } from '../src/ai/review.ts'
import { type Color, BLACK, WHITE, pointName } from '../src/go/board.ts'
import { newGame, positionAfter, positionOf, whyIllegal } from '../src/go/game.ts'
import { areaOf, catches, escapes, group, isOnlyPart, whatGoesWrong, whatItDoes } from '../src/go/tactics.ts'

/** A 9x9 position drawn with X for Black, O for White. */
const draw = (toPlay: Color, ...rows: string[]) => {
  const cells = rows.map((r) => r.replaceAll(' ', '')).join('')
  const points = (c: string) => [...cells].flatMap((x, i) => (x === c ? [i] : []))
  return positionOf(newGame(9, 7.5, { black: points('X'), white: points('O'), toPlay }))
}
const at = (n: string) => (9 - Number(n[1])) * 9 + 'ABCDEFGHJ'.indexOf(n[0])

// White's stone at C7 is in a ladder that Black wins, unless a white stone waits on the way.
const ladder = (toPlay: Color, breaker = false) => draw(toPlay,
  '. . . . . . . . .',
  '. . X X . . . . .',
  '. X O . . . . . .',
  '. X . . . . . . .',
  '. . . . . . . . .',
  '. . . . . . . . .',
  `. . . . . . ${breaker ? 'O' : '.'} . .`,
  '. . . . . . . . .',
  '. . . . . . . . .')

describe('reading ladders', () => {
  it('knows a ladder that works from one that is broken', () => {
    expect(catches(ladder(BLACK), 9, at('C7'))).toBe(true)
    expect(catches(ladder(BLACK, true), 9, at('C7'))).toBe(false)
  })
  it('does not call an open group caught', () => {
    const pos = draw(BLACK, '.........', '.........', '..O......', ...Array(6).fill('.........'))
    expect(catches(pos, 9, at('C7'))).toBe(false)
  })
  it('sees an escape by capturing the attacker', () => {
    // White's D5 cannot run at D6, but C5 beside it is in atari when White has C4.
    const pos = (c4: string) => draw(WHITE, '.........', '.........', '...X.....', '....X....',
      '.OXOX....', `..${c4}X.....`, '.........', '.........', '.........')
    expect(escapes(pos('O'), 9, at('D5'))).toBe(true)
    expect(escapes(pos('.'), 9, at('D5'))).toBe(false)
  })
  it('stays unsure when a ko decides', () => {
    // Black just took a ko. White's stones could only live by taking back.
    const start = draw(BLACK, '. . . . . . . . .', '. . X O . . . . .', '. X O . O . . . .', '. . X O . . . . .', ...Array(5).fill('. . . . . . . . .'))
    const after = positionAfter(start, 9, at('D7'))
    expect(after.board[at('C7')]).toBe(0)
    expect(whyIllegal(after, 9, at('C7'))).toMatch(/Ko/)
    expect(catches({ ...after, turn: WHITE }, 9, at('D7'))).toBe(false)
  })
  it('only claims a catch that perfect defence cannot avoid', () => {
    // Compare with trying every legal move for both sides, on random crowded boards.
    let claims = 0
    for (let run = 0; run < 400; run++) {
      const cells = Array.from({ length: 81 }, () => (Math.random() < 0.55 ? '.' : Math.random() < 0.5 ? 'X' : 'O'))
      let pos
      try {
        pos = draw(BLACK, cells.join(''))
      } catch {
        // Some random boards have groups without liberties.
        for (let i = 0; i < 81; i++) if (Math.random() < 0.25) cells[i] = '.'
        try { pos = draw(BLACK, cells.join('')) } catch { continue }
      }
      for (let t = 0; t < 81; t++) {
        if (pos.board[t] !== WHITE || !catches(pos, 9, t)) continue
        claims++
        let now = pos
        for (let turn = 0; turn < 60 && now.board[t]; turn++) {
          const libs = group(now.board, 9, t).liberties
          const move = libs.length === 1 ? libs[0]
            : libs.find((l) => !whyIllegal(now, 9, l) && !escapes(positionAfter(now, 9, l), 9, t))
          expect(move, 'the attacker always has a move').toBeDefined()
          now = positionAfter(now, 9, move!)
          if (!now.board[t]) break
          // Any defence at all, not just the ones the reader considers.
          const legal = [...now.board.keys()].filter((p) => !whyIllegal(now, 9, p))
          if (!legal.length) break
          const near = legal.filter((p) => group(now.board, 9, t).liberties.includes(p))
          now = positionAfter(now, 9, near.length && Math.random() < 0.7 ? near[0] : legal[Math.floor(Math.random() * legal.length)])
        }
        expect(now.board[t]).toBe(0)
      }
    }
    expect(claims).toBeGreaterThan(100)
  }, 30_000)
})

describe('what a move does', () => {
  it('captures', () => {
    const pos = draw(BLACK, ...Array(3).fill('.........'), '...XX....', '..XOO....', '...XX....', ...Array(3).fill('.........'))
    expect(whatItDoes(pos, 9, at('F5'))).toEqual({
      kind: 'capture', stones: [at('D5'), at('E5')], text: 'Black captures the 2 white stones at D5 by playing F5.',
    })
  })
  it('traps in a ladder', () => {
    const fact = whatItDoes(ladder(BLACK), 9, at('D7')) ?? whatItDoes(ladder(BLACK), 9, at('C6'))
    expect(fact).toMatchObject({ kind: 'trap', stones: [at('C7')] })
  })
  it('saves stones in atari', () => {
    const pos = draw(BLACK, ...Array(3).fill('.........'), '...OO....', '..OXX....', '...OO....', ...Array(3).fill('.........'))
    expect(whatItDoes(pos, 9, at('F5'))).toMatchObject({ kind: 'save', text: expect.stringMatching(/saves the 2 black stones at D5.*in atari/) })
  })
  it('says nothing about quiet, illegal or passing moves', () => {
    const pos = ladder(BLACK)
    expect(whatItDoes(pos, 9, at('G3'))).toBeNull()
    expect(whatItDoes(pos, 9, at('C7'))).toBeNull()
    expect(whatItDoes(pos, 9, -1)).toBeNull()
  })
})

describe('what goes wrong', () => {
  const inAtari = draw(BLACK, ...Array(3).fill('.........'), '...OO....', '..OXX....', '...OO....', ...Array(3).fill('.........'))
  it('notices stones left in atari', () => {
    expect(whatGoesWrong(inAtari, 9, at('A1'), at('F5'))).toMatchObject({
      kind: 'capture', stones: [at('D5'), at('E5')], text: expect.stringMatching(/White was already threatening the 2 black stones at D5.*capture/),
    })
    // Passing leaves them too.
    expect(whatGoesWrong(inAtari, 9, -1, at('F5'))?.kind).toBe('capture')
  })
  it('notices a stone played into capture', () => {
    const pos = draw(BLACK, ...Array(3).fill('.........'), '....O....', '...O.....', '....O....', ...Array(3).fill('.........'))
    expect(whatGoesWrong(pos, 9, at('E5'), at('F5'))?.text).toMatch(/^The stone just played is lost: White can capture/)
  })
  it('notices a ladder that does not work', () => {
    const pos = ladder(BLACK, true)
    const chase = [at('D7'), at('C6')].map((m) => {
      const reply = group(positionAfter(pos, 9, m).board, 9, at('C7')).liberties[0]
      return whatGoesWrong(pos, 9, m, reply)
    })
    expect(chase.some((f) => f?.kind === 'escape' && /The ladder does not work/.test(f.text))).toBe(true)
  })
  it('notices a missed capture that the opponent then saves', () => {
    const pos = draw(BLACK, ...Array(3).fill('.........'), '...XX....', '..XOO....', '...XX....', ...Array(3).fill('.........'))
    expect(whatGoesWrong(pos, 9, at('A1'), at('F5'))?.text).toMatch(/gives White time to save the 2 white stones at D5.*Black could have captured them/)
  })
  it('stays quiet when the reply is not about any of this', () => {
    expect(whatGoesWrong(inAtari, 9, at('A1'), at('J9'))).toBeNull()
  })
})

describe('wording helpers', () => {
  it('names areas without naming points', () => {
    expect(['A9', 'E9', 'J9', 'A5', 'E5', 'J5', 'E1', 'J1'].map((n) => areaOf(at(n), 9))).toEqual(
      ['the upper left', 'the top', 'the upper right', 'the left side', 'the centre', 'the right side', 'the bottom', 'the lower right'])
    expect(pointName(at('E5'), 9)).toBe('E5')
  })
  it('admits when stones are too few to explain the loss', () => {
    const fact = { kind: 'capture' as const, text: '', stones: [1] }
    expect([isOnlyPart(fact, 3), isOnlyPart(fact, 12)]).toEqual([false, true])
  })
})

describe('explaining a loss', () => {
  const pos = draw(BLACK, ...Array(3).fill('.........'), '...OO....', '..OXX....', '...OO....', ...Array(3).fill('.........'))
  const [A1, F5] = [at('A1'), at('F5')]
  const flat = (n: number) => Array<number>(81).fill(n)

  it('puts what can be proved first, and does not repeat it as an estimate', () => {
    const stones = [at('D5'), at('E5')]
    const why = whyBad(pos, 9, A1, { loss: 6, better: [F5], reply: [F5], change: { stones, own: true, area: 'the centre' } })
    expect(why.map((r) => r.text)).toEqual([
      expect.stringMatching(/already threatening/), 'F5 was the best point for both players, and this lets White have it.',
    ])
  })
  it('leaves out facts too small to matter', () => {
    const why = whyBad(pos, 9, A1, { loss: 40, reply: [F5], change: { stones: [], own: true, area: 'the centre' } })
    expect(why.map((r) => r.text)).toEqual(['Most of the loss is in the centre.'])
  })
  it('words each area properly', () => {
    const said = (area: string) => whyBad(pos, 9, A1, { loss: 5, change: { stones: [], own: true, area } })[0].text
    expect(['the bottom', 'the right side', 'the upper left'].map(said)).toEqual(
      ['at the bottom', 'on the right side', 'in the upper left'].map((w) => `Most of the loss is ${w}.`))
  })
  it('gives no reason rather than a made-up one', () => {
    expect(whyBad(pos, 9, A1, { loss: 5, better: [at('C3')], reply: [at('G7')], change: null })).toEqual([])
  })
  it('gives hints that never name the best point', () => {
    const e = { loss: 6, better: [F5], reply: [F5], change: null }
    const hints = hintsFor(pos, 9, e)
    expect(hints).toHaveLength(3)
    expect(hints[1].stones).toEqual([at('D5'), at('E5')])
    for (const h of hints) expect(h.text).not.toMatch(/[A-J][1-9]/)
  })
  it('reads whose stones changed fate from ownership', () => {
    const { board } = positionAfter(pos, 9, A1)
    const after = flat(0.1)
    for (const s of [at('D5'), at('E5')]) after[s] = -0.9
    expect(whatChanged(board, 9, A1, BLACK, flat(0.5), after)).toMatchObject({ stones: [at('D5'), at('E5')], own: true })
    // White's stones surviving is a loss for Black too.
    const lives = flat(0.5)
    lives[at('C5')] = -0.9
    expect(whatChanged(board, 9, A1, BLACK, flat(0.5), lives)).toEqual({ stones: [at('C5')], own: false, area: 'the left side' })
    expect(whatChanged(board, 9, A1, BLACK, flat(0.5), flat(0.5))).toEqual({ stones: [], own: true, area: null })
  })
})
