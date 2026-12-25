# go-connector

Webapp to play Go: one screen, online with a friend, against the computer, or on
OGS (online-go.com). TypeScript, React and Vite, with a small Node server.
See README.md for setup and the code map.

## Commands

- `npm run dev`: Vite on 5173 plus the game server on 8787
- `npm test`: all tests; `npx vitest run tests/game.test.ts` for one file
- `npm run build`: type-check, then build. Run it before `npm test`: the Cloudflare
  tests are skipped without a built site

Run `npm test` and `npm run build` before calling a change done.

## Conventions

- `src/go/` holds the rules and is shared by browser and server. Keep it free of
  UI, network and Node code. Rule changes go through `act()` in `game.ts`.
- A `Game` is plain JSON and the board is always derived from `setup` (optional
  starting stones) and `moves`. Do not store board state separately.
- A `Study` (`src/go/study.ts`) is a tree of moves for exploring variations.
  `gameAt()` turns any node into a `Game`. Node ids are never reused.
- Points are indexes (`y * size + x`, top left is 0) and a pass is -1. Colours
  are 1 for black and 2 for white.
- Node runs `server/` directly from TypeScript with no build step. Use `.ts`
  extensions in imports and only erasable syntax (no enums, no parameter
  properties).
- The server must not trust the browser: validate in `server/room.ts`.
- There are two servers: Node (`server/`, for local use, with KataGo) and Cloudflare
  (`worker/`, hosted, without). Both use `server/room.ts` and `server/ogsProxy.ts`, so
  keep those two to web standards: no Node imports.
- Deploys happen when `main` is merged to. Do not run `wrangler deploy` by hand.
- Before any Cloudflare work, read `~/.claude/cloudflare.md` if it exists: the account,
  deploy rules and IDs shared with other projects. This repo is public, so do not copy
  account details into it.
- `server/ogsProxy.ts` forwards an exact list of paths. Add to it deliberately,
  and never log tokens.
- The browser asks OGS directly for finished games' boards and reviews
  (`src/ogs/summaries.ts`), because OGS limits requests per address and visitors would
  share the server's. Keep them going through its `Pacer`. Quick reviews are sound for
  losses of 5 points or more (`BIG_LOSS`), but rarely say what the better move was.
- On phones, screens with a board (`.play`) fit the screen and never scroll. Put anything
  beyond the main controls in a `Sheet` or `Fold` (`src/ui/Sheet.tsx`).
- KataGo is optional: everything must still work when `/config` says `engine: null`.
  `server/engineApi.ts` replays each game before the engine sees it, and sets the
  search size itself. Do not let the browser choose it.
- Reasons for mistakes (`src/ai/explain.ts`): state as fact only what `tactics.ts`
  can prove. Word anything from KataGo as KataGo's view, and say nothing rather
  than guess. Hints must never name the best point.
- `src/ai/engine.ts` has its own fast board. A test checks it against the real
  rules, so keep that passing when changing either one.

## Known gaps

- OGS: on the live site, a real account has signed in, listed and opened its games,
  reloaded, played a move and signed out. Passing, resigning, marking dead stones,
  undo, Canadian time and signing in from `localhost` are unchecked. The list of
  finished games was checked with real games but a stand-in sign-in.
- On the Node server, friend games live in memory, so a restart ends them.
- The app is live at https://go-connector.ryanfoundoulis.workers.dev, with OGS
  sign-in.
