import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Reply } from '../src/ai/engine.ts'
import type { Estimate } from '../src/ai/estimate.ts'
import { type Moment, WORTH_REVIEWING, costliest, spread, whatChanged } from '../src/ai/review.ts'
import { type Analysis, type KataLevel, type ReviewMessage, KATA_LEVELS } from '../src/engineProtocol.ts'
import { type Color, BLACK, PASS, WHITE, other, pointName } from '../src/go/board.ts'
import { type Game, type Position, RuleError, newGame, positionAfter, positionOf, whyIllegal } from '../src/go/game.ts'
import { EngineError, type Katago, type KataResult } from './katago.ts'

const MAX_BODY = 64 * 1024
const MAX_MOVES = 1000
const MAX_REVIEW_MOVES = 500
/** Each review keeps KataGo working for up to a minute or so. */
const MAX_REVIEWS = 2

/**
 * The rank each human-style level imitates. These are KataGo's names for its
 * training data, not measured strengths, so the app never shows them as ranks.
 */
const PROFILES: Record<Exclude<KataLevel, 'katago'>, string> = {
  casual: 'rank_15k',
  club: 'rank_8k',
  advanced: 'rank_2k',
  expert: 'rank_4d',
}

/** Handles /engine/move, /engine/analysis, /engine/influence and /engine/review. Nothing is stored. */
export async function handleEngine(engine: Katago | null, path: string, req: IncomingMessage, res: ServerResponse) {
  const reply = (status: number, body: object) => {
    if (res.headersSent) res.end(`${JSON.stringify(body)}\n`)
    else res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body))
  }
  /** Sent a line at a time, and the final answer is the last line. */
  const report = (message: ReviewMessage) => {
    if (!res.headersSent) res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' })
    res.write(`${JSON.stringify(message)}\n`)
  }
  const work = path === '/move' ? move : path === '/analysis' ? analyse : path === '/influence' ? influence : path === '/review' ? review : null
  if (!work) return reply(404, { error: 'Unknown request.' })
  if (req.method !== 'POST') return reply(405, { error: 'Unknown request.' })
  // Browsers do not let other sites send this type here, so they cannot use up the engine.
  if (!req.headers['content-type']?.startsWith('application/json')) return reply(415, { error: 'Send JSON.' })
  if (!engine) return reply(503, { error: 'KataGo is not set up on this server.' })

  const gone = new AbortController()
  res.on('close', () => gone.abort())
  try {
    let text = ''
    for await (const chunk of req) {
      text += chunk
      if (text.length > MAX_BODY) return reply(413, { error: 'That game is too long.' })
    }
    reply(200, await work(engine, JSON.parse(text), gone.signal, report))
  } catch (e) {
    if (e instanceof RuleError || e instanceof SyntaxError) reply(400, { error: e instanceof RuleError ? e.message : 'The server could not read that.' })
    else if (e instanceof EngineError) reply(503, { error: e.message })
    else {
      console.error(e)
      reply(500, { error: 'Something went wrong on the server.' })
    }
  }
}

/** Rebuild the game from what the browser sent, checking every move against the rules. */
function readGame(input: unknown): { game: Game; pos: Position } {
  const { size, komi, setup, moves } = (input ?? {}) as Partial<Game>
  if (!Array.isArray(moves) || moves.length > MAX_MOVES) throw new RuleError('That game is too long.')
  if (setup && !(Array.isArray(setup.black) && Array.isArray(setup.white))) throw new RuleError('That position is not valid.')
  const game = newGame(size!, komi!, setup ?? undefined)
  let pos = positionOf(game)
  for (const at of moves) {
    const problem = whyIllegal(pos, game.size, at)
    if (problem) throw new RuleError(problem)
    pos = positionAfter(pos, game.size, at)
  }
  return { game: { ...game, moves: [...moves] }, pos }
}

const letter = (c: Color) => (c === BLACK ? 'B' : 'W')

function toQuery({ size, komi, setup, moves }: Game) {
  const name = (at: number) => (at === PASS ? 'pass' : pointName(at, size))
  const first = setup?.toPlay ?? BLACK
  return {
    boardXSize: size, boardYSize: size, komi,
    // The same rules as src/go: area scoring, positional superko, no suicide. The
    // handicap bonus is off because the app does not give one.
    rules: 'chinese-ogs', whiteHandicapBonus: '0',
    initialStones: [
      ...(setup?.black ?? []).map((at) => ['B', name(at)]),
      ...(setup?.white ?? []).map((at) => ['W', name(at)]),
    ],
    initialPlayer: letter(first),
    moves: moves.map((at, i) => [letter(i % 2 ? (3 - first) as Color : first), name(at)]),
  }
}

/** KataGo's "D4", or "pass". Its columns skip I, like the app's. */
function readPoint(name: string, size: number): number {
  if (name.toLowerCase() === 'pass') return PASS
  return (size - Number(name.slice(1))) * size + 'ABCDEFGHJKLMNOPQRST'.indexOf(name[0])
}

async function move(engine: Katago, body: { game?: unknown; level?: unknown } | null, signal: AbortSignal): Promise<Reply> {
  const level = body?.level as KataLevel
  if (!KATA_LEVELS.includes(level)) throw new RuleError('Unknown level.')
  const human = level !== 'katago'
  if (human && !engine.human) throw new EngineError('The human-style network is not set up on this server.')
  const { game, pos } = readGame(body?.game)

  const [r] = await engine.query({
    ...toQuery(game),
    // For the human levels the search only decides when to pass or resign.
    maxVisits: human ? 24 : 160,
    ...(human && {
      includePolicy: true,
      // People answer the last move, so this network needs to see it.
      overrideSettings: { humanSLProfile: PROFILES[level], ignorePreRootHistory: false },
    }),
  }, signal)

  const ahead = pos.turn === BLACK ? 1 : -1
  const lead = r.rootInfo.scoreLead * ahead
  const chance = pos.turn === BLACK ? r.rootInfo.winrate : 1 - r.rootInfo.winrate
  if (game.moves.length > game.size * 3 && chance < 0.02 && lead < -game.size) return { type: 'resign' }

  const best = r.moveInfos.length ? readPoint(r.moveInfos[0].move, game.size) : PASS
  if (!human || best === PASS) return { type: 'move', at: best }
  return { type: 'move', at: pickHuman(r.humanPolicy ?? [], (at) => !whyIllegal(pos, game.size, at)) ?? best }
}

/** Choose at random, in proportion to how often people at that level would play each move. */
function pickHuman(policy: number[], legal: (at: number) => boolean): number | null {
  // The last entry is passing, which the search decides.
  const chances = policy.slice(0, -1)
  const top = Math.max(0, ...chances)
  // Moves hardly anyone plays add up over a whole board, so leave them out.
  const options = chances.flatMap((p, at) => (p > 0 && p >= top / 100 && legal(at) ? [{ at, p }] : []))
  let left = Math.random() * options.reduce((sum, o) => sum + o.p, 0)
  for (const o of options) if ((left -= o.p) <= 0) return o.at
  return options.at(-1)?.at ?? null
}

/** KataGo's first choice in a position and how it continues. */
const bestLine = (r: KataResult, size: number) => (r.moveInfos[0]?.pv ?? []).map((p) => readPoint(p, size))

/** What the move between two results changed. `game` must reach at least that far. */
function changeAt(game: Game, move: number, before: KataResult, after: KataResult) {
  if (!before.ownership || !after.ownership) return null
  const pos = positionOf({ ...game, moves: game.moves.slice(0, move) })
  return whatChanged(pos.board, game.size, game.moves[move - 1], other(pos.turn), before.ownership, after.ownership)
}

async function analyse(engine: Katago, body: { game?: unknown } | null, signal: AbortSignal): Promise<Analysis> {
  const { game, pos } = readGame(body?.game)
  const n = game.moves.length
  const results = await engine.query({
    ...toQuery(game),
    maxVisits: 120, analysisPVLen: 7, includeOwnership: true,
    // The position before the last move shows how much that move gave up.
    analyzeTurns: n ? [n - 1, n] : [0],
  }, signal)
  const now = results.at(-1)!
  const mover = pos.turn === BLACK ? 1 : -1
  const lead = now.rootInfo.scoreLead
  // A move read only a few times has no score worth showing.
  const candidates = now.moveInfos.filter((m, i) => !i || m.visits >= 5).slice(0, 3)
  return {
    lead,
    best: candidates.map((m) => ({
      at: readPoint(m.move, game.size),
      loss: Math.max(0, (candidates[0].scoreLead - m.scoreLead) * mover),
      line: m.pv.map((p) => readPoint(p, game.size)),
      // KataGo's first choice stays first; the others go by what they cost.
    })).sort((a, b) => a.loss - b.loss),
    // The other player made the last move.
    lastLoss: n ? Math.max(0, (results[0].rootInfo.scoreLead - lead) * -mover) : null,
    instead: n ? bestLine(results[0], game.size) : null,
    change: n ? changeAt(game, n, results[0], now) : null,
  }
}

/** Who KataGo expects to own each point. */
async function influence(engine: Katago, body: { game?: unknown } | null, signal: AbortSignal): Promise<Estimate> {
  const { game, pos } = readGame(body?.game)
  // One look by the network, without a search. It is over ten times faster, which matters when
  // stepping through moves, and hardly ever picks a different side.
  const [r] = await engine.query({ ...toQuery(game), maxVisits: 1, includeOwnership: true }, signal)
  if (!r.ownership) throw new EngineError('KataGo could not judge this position.')
  const lean = r.ownership.map((v) => Math.round(v * 100) / 100)
  const dead = lean.flatMap((v, at) => (pos.board[at] && v * (pos.board[at] === BLACK ? 1 : -1) < -0.3 ? [at] : []))
  return { dead, lean }
}

let reviews = 0

/** Find the three costliest moves in a game, each from a different part of it. */
async function review(
  engine: Katago, body: { game?: unknown; side?: unknown } | null, signal: AbortSignal, report: (m: ReviewMessage) => void,
): Promise<{ moments: Moment[] }> {
  const side = (body?.side ?? null) as Color | null
  if (side !== null && side !== BLACK && side !== WHITE) throw new RuleError('Choose whose moves to review.')
  const { game } = readGame(body?.game)
  // The passes that end a game are not mistakes, and there is nothing after them to judge.
  let last = game.moves.length
  while (last && game.moves[last - 1] === PASS) last--
  if (!last) throw new RuleError('There are no moves to review yet.')
  if (last > MAX_REVIEW_MOVES) throw new RuleError(`Only games of up to ${MAX_REVIEW_MOVES} moves can be reviewed.`)
  if (reviews >= MAX_REVIEWS) throw new EngineError('KataGo is busy with other reviews. Try again in a minute.')

  const first = game.setup?.toPlay ?? BLACK
  const query = { ...toQuery(game), analysisPVLen: 7, priority: -1 }
  /** One result for each move count in `turns`, at that index. */
  const look = async (turns: number[], maxVisits: number, numSearchThreads: number, from: number, to: number, includeOwnership = false) => {
    const at: KataResult[] = []
    const results = await engine.query({ ...query, analyzeTurns: turns, maxVisits, includeOwnership, overrideSettings: { numSearchThreads } }, signal,
      (n) => report({ progress: from + ((to - from) * n) / turns.length }))
    for (const r of results) at[r.turnNumber] = r
    return at
  }
  /** What each move cost, costliest first. */
  const costs = (at: KataResult[]) => costliest(Array.from(at, (r) => r?.rootInfo.scoreLead), first, side)

  reviews++
  try {
    // A quick look at every move finds the suspects. A longer look at those decides,
    // because quick scores can be several points out. One thread per position is by far
    // the fastest way through a whole game.
    const quick = await look(Array.from({ length: last + 1 }, (_, i) => i), 4, 1, 0, 0.4)
    const suspects = spread(costs(quick)).slice(0, 6).filter((m) => m.loss > WORTH_REVIEWING / 2)
    if (!suspects.length) return { moments: [] }
    const turns = [...new Set(suspects.flatMap((m) => [m.move - 1, m.move]))].sort((a, b) => a - b)
    const careful = await look(turns, 100, 2, 0.4, 1, true)
    const checked = new Set(suspects.map((m) => m.move))
    return {
      moments: costs(careful)
        .filter((m) => checked.has(m.move) && m.loss >= WORTH_REVIEWING).slice(0, 3)
        .map((m) => ({
          ...m, better: bestLine(careful[m.move - 1], game.size), reply: bestLine(careful[m.move], game.size),
          change: changeAt(game, m.move, careful[m.move - 1], careful[m.move]),
        })),
    }
  } finally {
    reviews--
  }
}
