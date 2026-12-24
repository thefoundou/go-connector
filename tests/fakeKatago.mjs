// Stands in for KataGo in tests: same protocol, no thinking. Komi picks the behaviour.
import { createInterface } from 'node:readline'

const say = (m) => process.stdout.write(`${JSON.stringify(m)}\n`)
createInterface({ input: process.stdin }).on('line', (line) => {
  const q = JSON.parse(line)
  if (q.action === 'terminate') return say({ id: q.terminateId, turnNumber: 0, noResults: true })
  if (q.komi === 1) process.exit(3)
  if (q.komi === 2) return
  if (q.komi === 3) return say({ id: q.id, error: 'bad query' })
  // Black's lead after each move of a ten-move game: first glance, then a longer look.
  const quick = [0, 0, 5, -5, -4, -4, 3, 2.5, 2.5, -1, 0]
  const careful = [0, 0, 6, -6, -6, -6, -5.5, 2.5, 2.5, -1, 0]
  const policy = Array(q.boardXSize ** 2 + 1).fill(-1)
  policy[12] = 1
  // Reports turns out of order, as KataGo may.
  for (const turnNumber of (q.analyzeTurns ?? [q.moves.length]).toReversed())
    say({
      id: q.id, turnNumber, humanPolicy: q.includePolicy && policy,
      rootInfo: { scoreLead: q.komi === 6 ? (q.maxVisits < 20 ? quick : careful)[turnNumber] : turnNumber === q.moves.length ? -4 : 3, winrate: q.komi === 4 ? 0.001 : 0.5, visits: q.maxVisits },
      moveInfos: q.komi === 5 ? [{ move: 'pass', visits: 9, scoreLead: -4, pv: ['pass'] }] : [
        { move: 'D4', visits: 90, scoreLead: -4, pv: ['D4', 'E5'] },
        { move: 'J9', visits: 9, scoreLead: -2, pv: ['J9'] },
        { move: 'A1', visits: 1, scoreLead: 50, pv: ['A1'] },
      ],
      // For checking what was asked.
      query: q,
    })
})
