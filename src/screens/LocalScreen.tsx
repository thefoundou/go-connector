import { useState } from 'react'
import { BLACK, WHITE } from '../go/board.ts'
import { type Action, type Game, RuleError, SIZES, act, newGame, turnOf } from '../go/game.ts'
import { GameView } from '../ui/GameView.tsx'
import { Fold } from '../ui/Sheet.tsx'
import { openInStudy } from '../ui/studyInbox.ts'
import { useSaved } from '../ui/saved.ts'
import { Choice, KomiField, sizeOptions } from '../ui/SetupFields.tsx'

export function LocalScreen() {
  const [game, setGame] = useSaved<Game>('local-game', newGame(9, 7.5))
  const [size, setSize] = useState(game.size)
  const [komi, setKomi] = useState(game.komi)
  const [error, setError] = useState<string | null>(null)

  const onAct = (action: Action) => {
    try {
      // One pair of hands accepts the score for both players.
      const next =
        action.type === 'accept' ? act(act(game, BLACK, action), WHITE, action) : act(game, turnOf(game), action)
      setGame(next)
      setError(null)
    } catch (e) {
      if (!(e instanceof RuleError)) throw e
      setError(e.message)
    }
  }

  return (
    <GameView game={game} names={{ black: 'Black', white: 'White' }} me="both" onAct={onAct} error={error}>
      {game.phase === 'play' && game.moves.length > 0 && (
        <button onClick={() => setGame({ ...game, moves: game.moves.slice(0, -1), resumedAt: Math.min(game.resumedAt, game.moves.length - 1) })}>
          Undo
        </button>
      )}
      {game.phase === 'finished' && <button onClick={() => openInStudy(game, null)}>Open this game in Study</button>}
      <Fold label="New game" open={game.moves.length === 0 || game.phase === 'finished'}>
        <Choice legend="Board" value={size} options={sizeOptions(SIZES)} onChange={setSize} />
        <KomiField value={komi} onChange={setKomi} />
        <button className="primary" data-close="" onClick={() => { setGame(newGame(size, komi)); setError(null) }}>
          Start new game
        </button>
      </Fold>
    </GameView>
  )
}
