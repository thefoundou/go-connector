import { useEffect, useRef, useState } from 'react'
import { type AnyLevel, Thinker, isKata } from '../ai/client.ts'
import { type Color, BLACK, WHITE, other } from '../go/board.ts'
import { type Action, type Game, RuleError, SIZES, act, newGame, turnOf } from '../go/game.ts'
import { GameView } from '../ui/GameView.tsx'
import { LevelField, useEngine } from '../ui/LevelField.tsx'
import { Fold } from '../ui/Sheet.tsx'
import { openInStudy } from '../ui/studyInbox.ts'
import { useSaved } from '../ui/saved.ts'
import { Choice, KomiField, sizeOptions } from '../ui/SetupFields.tsx'

interface Match {
  game: Game
  me: Color
  level: AnyLevel
}

export function ComputerScreen() {
  const [match, setMatch] = useSaved<Match>('computer-game', { game: newGame(9, 7.5), me: BLACK, level: 'medium' })
  const [draft, setDraft] = useState({ size: match.game.size, komi: match.game.komi, me: match.me, level: match.level })
  const [error, setError] = useState<string | null>(null)
  /** Why the computer has not moved, until the player tries again. */
  const [failed, setFailed] = useState<string | null>(null)
  const engine = useEngine()
  const thinker = useRef<Thinker>(null)
  thinker.current ??= new Thinker()
  const { game, me, level } = match
  const computer = other(me)
  const computersTurn = game.phase === 'play' && turnOf(game) === computer
  const thinking = computersTurn && !failed

  useEffect(() => {
    const t = thinker.current!
    const update = (next: Game) => setMatch((m) => ({ ...m, game: next }))
    if (thinking) t.move(game, level, (reply) => update(act(game, computer, reply)), setFailed)
    // When counting starts, suggest which stones are dead. The player has the last word.
    else if (game.phase === 'scoring' && !game.dead.length)
      t.dead(game, (dead) => dead.length && update({ ...game, dead }))
    return () => t.stop()
    // Marking stones by hand must not trigger a new suggestion, so `game` is keyed by its moves.
  }, [game.moves, game.phase, thinking, level, computer])

  const onAct = (action: Action) => {
    try {
      let next = act(game, me, action)
      if (action.type === 'accept') next = act(next, computer, action)
      setMatch({ ...match, game: next })
      setError(null)
      setFailed(null)
    } catch (e) {
      if (!(e instanceof RuleError)) throw e
      setError(e.message)
    }
  }

  const undo = () => {
    // Step back to the player's own turn.
    const back = computersTurn ? 1 : 2
    setFailed(null)
    const moves = game.moves.slice(0, -back)
    setMatch({ ...match, game: { ...game, moves, resumedAt: Math.min(game.resumedAt, moves.length) } })
  }
  const canUndo = game.phase === 'play' && game.moves.length >= (computersTurn ? 1 : 2)

  return (
    <GameView
      game={game} me={me} onAct={onAct} error={failed ?? error}
      names={me === BLACK ? { black: 'You', white: 'Computer' } : { black: 'Computer', white: 'You' }}
      status={thinking ? 'Computer is thinking…' : failed ? 'The computer has not moved' : game.phase === 'play' ? 'Your turn' : undefined}
    >
      {failed && <button className="primary" onClick={() => setFailed(null)}>Try again</button>}
      {canUndo && <button onClick={undo}>Take back</button>}
      {game.phase === 'finished' && <button onClick={() => openInStudy(game, me)}>Open this game in Study</button>}
      <Fold label="New game" open={game.moves.length === 0 || game.phase === 'finished'}>
        <LevelField
          engine={engine} value={draft.level}
          // The built-in player is too weak for a full board.
          onChange={(level) => setDraft({ ...draft, level, size: isKata(level) ? draft.size : Math.min(draft.size, 13) })}
        />
        <Choice
          legend="You play" value={draft.me} onChange={(me) => setDraft({ ...draft, me })}
          options={[{ value: BLACK, label: 'Black' }, { value: WHITE, label: 'White' }]}
        />
        <Choice legend="Board" value={draft.size} options={sizeOptions(isKata(draft.level) ? SIZES : [9, 13])} onChange={(size) => setDraft({ ...draft, size })} />
        <KomiField value={draft.komi} onChange={(komi) => setDraft({ ...draft, komi })} />
        <button
          className="primary" data-close=""
          onClick={() => {
            setMatch({ game: newGame(draft.size, draft.komi), me: draft.me, level: draft.level })
            setError(null)
            setFailed(null)
          }}
        >
          Start new game
        </button>
      </Fold>
    </GameView>
  )
}
