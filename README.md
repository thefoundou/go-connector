# go-connector

Webapp to play Go on: two people at one screen, online with a friend, against
the computer, or in your games on [OGS](https://online-go.com).

## Run it

Needs Node 22.19 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
```

Other commands:

```sh
npm test           # rules, computer player, game server, OGS format
npm run build      # type-check and build into dist/
npm start          # serve dist/ and the game server on one port (8787)
```

## Ways to play

- **One screen**: 9×9, 13×13 or 19×19, with undo. The game is kept if you reload.
- **With a friend**: start a game and share the link. The first two people get
  seats and anyone else watches. Reopening the link in the same browser gives
  you your seat back. Your friend needs to be able to reach your server, so a
  `localhost` link only works on your own computer.
- **Computer**: three levels on 9×9 and 13×13, running in your browser. With
  KataGo set up (below), five more on every board size.
- **Study**: set up any position, try moves and branches, and play it out against
  the computer. Each retry is kept as a branch. One study is kept in your browser.
  Open and save studies as SGF, the usual Go file format. **Score** counts what each
  side has secured so far, and **Influence** shows who is stronger where. Both are rough
  guesses that run in your browser, except that KataGo judges influence when it is set up.
  With KataGo, ask for
  the score, the best moves and how many points the last move lost, or review a
  whole game: it finds the three costliest moves, lets you retry each one, and says
  why a move was bad when it can.
- **My mistakes** (needs KataGo): save the costly moves a review finds, and practise
  them on later days. A good first answer moves one further out, and a miss brings it
  back tomorrow. They are kept in your browser.
- **OGS**: watch a public game by link or number, or sign in to play your own
  active games. Your finished games are listed too, with the final board: step
  through one, or open it in Study, which counts area whatever rules the game used.
  Where OGS has a KataGo review, the list shows roughly how many moves were good, and
  each game its costliest moves. With your own KataGo, Study lets you retry those.
  Starting new OGS games still happens on online-go.com.

## Signing in to OGS

1. Register an app at <https://online-go.com/oauth2/applications/> as a **public**
   client with the **authorization code** grant and this redirect URI:
   `http://localhost:5173/ogs-callback`
2. `cp .env.example .env` and set `OGS_CLIENT_ID`.
3. Restart `npm run dev`.

When you host the app, add `https://your-domain/ogs-callback` as a redirect URI too.
Set `OGS_ORIGIN=https://beta.online-go.com` to use the OGS test site, which needs
its own client ID.

Watching games was checked against messages and pages from the live site, and some
of those games are now test data. Signing in and playing a move have been tried by
hand on the live site. Ranks are the ones players had when the game began, so they
can differ from the current rank OGS shows.

If OGS refuses the sign-in, check the app you registered: `invalid_client` can mean it
is not public, and `unauthorized_client` that its grant is not authorization code.

## KataGo (optional)

[KataGo](https://github.com/lightvector/KataGo) is a free, very strong Go engine.
The server starts it when first needed and stops it after ten idle minutes. It uses
about 1 GB of memory while running.

```sh
brew install katago     # about 360 MB, with a strong network included
mkdir -p models
curl -L -o models/b18c384nbt-humanv0.bin.gz https://media.katagotraining.org/uploaded/networks/models_extra/b18c384nbt-humanv0.bin.gz
```

The second download (99 MB) adds the opponents that play like people. Their names
give an order, not a rank. To use other files, set the paths in `.env`.

Anyone who can reach your server can use its KataGo. Requests are checked and limited
to eight at a time, but add your own rate limit before putting it on the internet.

## Hosting on Cloudflare

The site, friend games and OGS run on Cloudflare Workers (`worker/`, set up in
`wrangler.jsonc`). KataGo does not, so the hosted app hides what needs it. Each
friend game is a Durable Object: it survives restarts and is forgotten two days
after the last move, once nobody is in it.

`npm run dev:cloudflare` runs that version on your computer, on port 8787.

Merging to `main` tests, builds and deploys (`.github/workflows/ci.yml`). Set up once:

1. In Cloudflare, create an API token from the "Edit Cloudflare Workers" template,
   and copy your account ID.
2. In this repository's GitHub settings, under Environments, production, limit deployment
   branches to `main`, then add the environment secrets `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID`.
3. For OGS sign-in, register an app as above with
   `https://<your address>/ogs-callback`, and add its client ID there as the
   environment variable `OGS_CLIENT_ID`.

## Rules

Area scoring, no suicide, and positional superko (no whole-board position may
repeat). After two passes, players mark dead stones and both accept the score.
OGS games follow whatever rules OGS applies.

## Code

| Path | What it does |
| --- | --- |
| `src/go/` | Rules, scoring, study trees and SGF files. No UI or network code; the server uses it too. |
| `src/ai/` | Computer player (Monte Carlo tree search) in a web worker, and the reasons given for mistakes. |
| `src/ogs/` | OGS sign-in, realtime socket and game format. |
| `src/screens/`, `src/ui/` | One screen per way to play, plus shared pieces. |
| `server/room.ts` | Friend games. Applies the rules itself. Shared by both servers. |
| `server/rooms.ts` | Keeps friend games in memory for the Node server. |
| `worker/` | The hosted server, with friend games as Durable Objects. |
| `server/katago.ts`, `server/engineApi.ts` | Runs KataGo and answers move and analysis requests. |
| `server/ogsProxy.ts` | Forwards five OGS REST calls and nothing else. |

On the Node server, friend games live in memory, so restarting it ends them. The
Cloudflare version keeps them.
