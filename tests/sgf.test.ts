import { describe, expect, it } from 'vitest'
import { BLACK, PASS, WHITE } from '../src/go/board.ts'
import { RuleError, positionOf, whyIllegal } from '../src/go/game.ts'
import { decodeSgf, studyFromSgf, studyToSgf } from '../src/go/sgf.ts'
import { ROOT, type Study, addMove, gameAt, mainLine, newStudy, nodeOf, setComment } from '../src/go/study.ts'

const end = (study: Study) => gameAt(study, mainLine(study).at(-1)!)
/** The shape of a study without its ids, which depend on the order moves were added. */
const shape = (study: Study, id = ROOT): unknown => {
  const { move, comment, children } = nodeOf(study, id)
  return { move, comment, children: children.map((c) => shape(study, c)) }
}

describe('reading SGF', () => {
  it('reads a plain game', () => {
    const { study, notices } = studyFromSgf('(;GM[1]FF[4]SZ[9]KM[6.5]PB[Ann]PW[Bo]RE[B+R];B[ee];W[cc];B[])')
    expect(notices).toEqual([])
    expect([study.size, study.komi]).toEqual([9, 6.5])
    expect(end(study).moves).toEqual([40, 20, PASS])
    expect(study).not.toHaveProperty('setup')
  })
  it('keeps branches in order, with their notes', () => {
    const { study } = studyFromSgf('(;SZ[9]C[top];B[aa]C[one](;W[ba];B[ca])(;W[bb]C[two]))')
    const [a] = nodeOf(study, ROOT).children
    const [b, c] = nodeOf(study, a).children
    expect(nodeOf(study, ROOT).comment).toBe('top')
    expect(gameAt(study, b).moves).toEqual([0, 1])
    expect(gameAt(study, c).moves).toEqual([0, 10])
    expect(nodeOf(study, c).comment).toBe('two')
  })
  it('reads a problem with set-up stones, rectangles and the player to move', () => {
    const { study } = studyFromSgf('(;SZ[9]AB[aa:cb][ee]AW[ii]PL[W])')
    expect(study.setup).toEqual({ black: [0, 1, 2, 9, 10, 11, 40], white: [80], toPlay: WHITE })
  })
  it('accepts set-up stones in the node after the root', () => {
    const { study, notices } = studyFromSgf('(;SZ[9]C[a];AB[ee]AW[dd]C[b];W[cc])')
    expect(study.setup).toEqual({ black: [40], white: [30], toPlay: WHITE })
    expect(nodeOf(study, ROOT).comment).toBe('a\n\nb')
    expect(notices).toEqual([])
  })
  it('lets White start a handicap game', () => {
    expect(studyFromSgf('(;SZ[9]HA[2]AB[cg][gc];W[ee])').study.setup?.toPlay).toBe(WHITE)
    expect(studyFromSgf('(;SZ[9]HA[2]AB[cg][gc])').study.setup?.toPlay).toBe(WHITE)
  })
  it('reads old spellings, "tt" passes and equal width and height', () => {
    expect(end(studyFromSgf('(;SiZe[9:9];Black[ee];White[tt])').study).moves).toEqual([40, PASS])
  })
  it('handles escapes and line breaks in notes', () => {
    const { study } = studyFromSgf('(;SZ[9]C[a \\] b \\\\ c\\\nd\r\ne (;x\\)])')
    expect(nodeOf(study, ROOT).comment).toBe('a ] b \\ cd\ne (;x)')
  })
  it('defaults to 19x19 and merges identical branches', () => {
    const { study } = studyFromSgf('(;(;B[dd];W[pp])(;B[dd];W[dp]))')
    expect(study.size).toBe(19)
    expect(nodeOf(study, ROOT).children).toHaveLength(1)
    expect(nodeOf(study, nodeOf(study, ROOT).children[0]).children).toHaveLength(2)
  })
})

describe('checking SGF', () => {
  it.each([
    ['', /not look like/], ['hello', /not look like/], ['{"a":1}', /not look like/],
    ['(;SZ[9];B[ee]', /incomplete/], ['(;SZ[9];B[ee', /incomplete/], ['(;SZ[9]);B[ee]', /incomplete/],
    ['(;SZ[9]B)', /incomplete/], ['(;SZ[9]?)', /incomplete/],
    ['(;GM[3])', /different game/], ['(;SZ[7])', /uses 7/], ['(;SZ[19:13])', /uses 19:13/], ['(;SZ[abc])', /uses abc/],
    ['(;SZ[9]AB[zz])', /not on the board/], ['(;SZ[9]AB[ab][ba]AW[aa])', /liberty/],
    [`(;C[${'x'.repeat(1_000_001)}])`, /too big/],
  ])('refuses %.40s', (text, why) => {
    expect(() => studyFromSgf(text)).toThrow(RuleError)
    expect(() => studyFromSgf(text)).toThrow(why)
  })
  it('refuses more moves, or deeper branches, than the screen can show', () => {
    const many = Array.from({ length: 5100 }, (_, i) => `(;B[${'abcdefghi'[i % 9]}${'abcdefghi'[Math.floor(i / 9) % 9]}];W[ii])`)
    expect(studyFromSgf(`(;SZ[9]${many.join('')})`).notices).toHaveLength(1)
    const points = Array.from({ length: 361 }, (_, i) => String.fromCharCode(97 + (i % 19), 97 + Math.floor(i / 19)))
    const big = points.slice(0, 20).flatMap((a) => points.slice(20).map((b) => `(;B[${a}];W[${b}])`))
    expect(() => studyFromSgf(`(;SZ[19]${big.join('')})`)).toThrow(/too many/)
    const deep = points.slice(0, 200).map((p, i) => `(;${i % 2 ? 'W' : 'B'}[ss])(;${i % 2 ? 'W' : 'B'}[${p}]`)
    expect(() => studyFromSgf(`(;SZ[19]${deep.join('')}${')'.repeat(200)})`)).toThrow(/nested/)
  })
  it('stops a branch at an illegal move and keeps the rest', () => {
    const { study, notices } = studyFromSgf('(;SZ[9];B[ee](;W[ee];B[aa])(;W[dd])(;W[zz]))')
    expect(end(study).moves).toEqual([40, 30])
    expect(notices.join()).toMatch(/1 branch stopped early because of an illegal move at E5/)
    expect(notices.join()).toMatch(/not on the board/)
  })
  it('judges ko from the whole line', () => {
    const { study, notices } = studyFromSgf('(;SZ[9]AB[de][cf][dg]AW[ee][ff][eg][df];B[ef];W[df])')
    expect(end(study).moves).toHaveLength(1)
    expect(notices.join()).toMatch(/illegal move at D4/)
  })
  it('stops where stones change in the middle of a game', () => {
    const { study, notices } = studyFromSgf('(;SZ[9];B[ee];W[dd];AB[aa];B[bb])')
    expect(end(study).moves).toEqual([40, 30])
    expect(notices.join()).toMatch(/middle of a game/)
  })
  it('adds a pass when one colour plays twice', () => {
    const { study, notices } = studyFromSgf('(;SZ[9];B[ee];B[dd];W[cc])')
    expect(end(study).moves).toEqual([40, PASS, 30, 20])
    expect(notices.join()).toMatch(/1 pass\)/)
  })
  it('says when it opened only one of several games, or changed the komi', () => {
    const { study, notices } = studyFromSgf('(;SZ[9]KM[375])(;SZ[9])')
    expect(study.komi).toBe(7.5)
    expect(notices.join()).toMatch(/2 games.*375/)
  })
  it('never crashes on damaged files, and only ever returns legal games', () => {
    const good = '(;GM[1]SZ[9]KM[5.5]AB[aa][bc]AW[ee]PL[W]C[no\\]te];W[cc](;B[dd];W[])(;B[tt];W[df];B[fd]))'
    const bits = '()[];:\\BWACZ9atz '
    for (let run = 0; run < 3000; run++) {
      let text = good
      for (let n = 0; n <= run % 4; n++) {
        const i = Math.floor(Math.random() * text.length)
        text = text.slice(0, i) + (run % 2 ? bits[Math.floor(Math.random() * bits.length)] : '') + text.slice(i + 1)
      }
      let study: Study
      try {
        study = studyFromSgf(text).study
      } catch (e) {
        if (!(e instanceof RuleError)) throw new Error(`${text}\n${(e as Error).stack}`)
        continue
      }
      for (const id of Object.keys(study.nodes)) {
        const { parent, move } = nodeOf(study, id)
        if (parent !== null) expect(whyIllegal(positionOf(gameAt(study, parent)), study.size, move!)).toBeNull()
      }
    }
  })
})

describe('reading file encodings', () => {
  const bytes = (...parts: (string | number[])[]) =>
    new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...new TextEncoder().encode(p)] : p)))
  it('uses the encoding the file names', () => {
    expect(decodeSgf(bytes('(;CA[GB2312]C[', [0xce, 0xa7, 0xc6, 0xe5], '])'))).toContain('C[围棋]')
    expect(decodeSgf(bytes('(;CA[Shift_JIS]C[', [0x88, 0xcd, 0x8c, 0xe9], '])'))).toContain('C[囲碁]')
  })
  it('falls back when the name is wrong or missing', () => {
    expect(decodeSgf(bytes('\uFEFF(;C[é])'))).toBe('(;C[é])')
    expect(decodeSgf(bytes('(;CA[nonsense]C[é])'))).toContain('é')
    expect(decodeSgf(bytes('(;C[', [0xe9], '])'))).toBe('(;C[é])')
  })
})

describe('writing SGF', () => {
  it('writes a file other programs can read', () => {
    let study = newStudy(9, 7.5, { black: [40], white: [], toPlay: WHITE })
    study = addMove(study, ROOT, 30).study
    study = addMove(study, ROOT, PASS).study
    study = setComment(study, ROOT, 'a ] b \\ c')
    expect(studyToSgf(study)).toBe(
      '(;GM[1]FF[4]CA[UTF-8]AP[Go Connector]SZ[9]KM[7.5]RU[Chinese]AB[ee]PL[W]C[a \\] b \\\\ c]\n(;W[dd])\n(;W[]))\n')
  })
  it('gives back the same study for random trees', () => {
    for (let run = 0; run < 60; run++) {
      const toPlay = run % 2 ? WHITE : BLACK
      let study = run % 3 ? newStudy(9, 0.5) : newStudy(9, 0.5, { black: [40, 41], white: [3], toPlay })
      for (let i = 0; i < 60; i++) {
        const ids = Object.keys(study.nodes)
        const from = ids[Math.floor(Math.random() * ids.length)]
        try {
          const next = addMove(study, from, Math.random() < 0.05 ? PASS : Math.floor(Math.random() * 81))
          study = Math.random() < 0.2 ? setComment(next.study, next.id, `n${i} [x] \\ ]\nline (;`) : next.study
        } catch (e) {
          if (!(e instanceof RuleError)) throw e
        }
      }
      const back = studyFromSgf(studyToSgf(study))
      expect(back.notices).toEqual([])
      expect(shape(back.study)).toEqual(shape(study))
      expect(back.study.setup).toEqual(study.setup)
      expect(back.study.komi).toBe(study.komi)
    }
  })
})
