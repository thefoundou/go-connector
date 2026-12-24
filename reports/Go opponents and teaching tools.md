# Build one study core, then add KataGo

Extend go-connector instead of replacing it, and start with two small pieces that nothing else can do without: games that can start from a set-up position, and a study tree that stores variations. The scenario trainer, the puzzles, handicap games and mistake drills all need them. In parallel, connect KataGo, a free Go engine stronger than any human, behind one engine interface. It supplies the opponents, the analysis and the puzzle checking. Openly licensed opening data is ready to use now for 19x19 corners and for 9x9. Puzzles are the hard part: hundreds of thousands exist online, but almost none are clearly licensed for reuse, so plan to make and check your own. Good explanations are the slowest thing to produce, because engines give numbers rather than reasons and language models still make false claims about Go. Whether the app will ever be commercial matters early, because it decides which content you can build on.

This report is based on research notes and direct checks from 24 December 2026. No engine or outside project was run as part of the research, and nothing here is legal advice. Related work: a separate feature document covers learning from OGS games what players at each rank get wrong.

## What to build, in order

Steps 1 and 2 can run side by side. The order and sizes are judgements, not measured estimates.

| Step | What it delivers | Depends on | Size |
|---|---|---|---|
| 0. Study core | Set-up positions in `Game`, a study tree, tests for turn order, captures and ko | Nothing | Small to medium |
| 1. Scenario trainer, first version | Position editor, move navigation, branches, "play on from here", retry, SGF import and export, local library | 0 | Medium |
| 2. Engine connection | KataGo behind one interface; much stronger opponents on all three board sizes | Nothing for normal games; 0 for set-up positions | Medium to large |
| 3. Puzzle pilot | Puzzle format and about 20 original beginner puzzles, checked by engine and by a person | 0, 1; 2 for checking | Medium |
| 4. Opening explorers | 19x19 corners first, then 9x9 | 1 (navigation) | Medium |
| 5. Game review and mistake drills | Up to three key moments per game, try again, graded hints | 1, 2 | Medium |
| 6. Rank-like opponents | Human-style bots, then measured strength levels, styles and handicap | 2; 0 for handicap | Medium |
| 7. Practice schedule and ratings | Spaced repetition, attempt log, puzzle ratings | 1 or 3; better after 5 | Medium |
| 8. Explanations | Exact tactical facts, then engine-based facts, then sentence templates | 0 for exact facts; 2 for the rest | Large |
| 9. Optional language model | Rewording of checked facts only | 8, plus a test set rated by strong players | Large |

The first useful release is steps 0 and 1: open a position, try moves, play it out against the existing computer player, retry and save. **Hold back automatic mistake grading until KataGo is connected**, because wrong grades teach wrong lessons.

## Decisions you need to make

| Decision | Why it matters | Recommendation |
|---|---|---|
| Will the app ever be commercial? | Non-commercial content, including the best explained puzzle set, would be ruled out | Build the core only from content that allows both. Keep any non-commercial pack separate |
| Where does analysis run? | Drives cost, quality and which devices work | Start with KataGo on your own computer behind the Node server, then add a small in-browser engine |
| Extend this app or adapt Web KaTrain? | Web KaTrain already has much of the scenario trainer | Extend this app and borrow MIT-licensed parts. Try Web KaTrain hands-on first |
| Who is it for first? | Beginners need lessons and simple tactics; stronger players need review and drills | Beginners to about 10 kyu, because the public-domain puzzles start too hard for them |
| Who reviews puzzles and explanations? | Software checks cannot judge whether teaching is good | Find a dan-level (expert amateur) reviewer before writing more than the pilot |
| Will you ask for permissions? | OGS, goproblems.com and Go Game Guru's authors could each unlock material | Yes. Ask early, because replies take time |

**Where analysis runs.** The options differ mostly in who supplies the computing power.

| Option | Good for | Drawbacks |
|---|---|---|
| Browser | Free to host; small networks and single-look human-style moves | Large downloads and memory use; no published speeds for real phones or real graphics cards |
| Your server | Same quality for everyone; phones work | Monthly cost; needs queues and limits |
| Learner's own computer | Strong and free to you | Requires an install, so few casual users will do it |

The app is not hosted yet, so your server and your own computer are currently the same machine. That makes native KataGo behind Node the cheapest way to get trustworthy analysis today, and the same code moves to a hosted server later. This departs from the opponent notes, which suggest starting in the browser. Choose browser-first if a public release without hosting costs matters more than review quality.

**Extend or adapt.** [Web KaTrain](https://github.com/Sir-Teo/web-katrain) is MIT-licensed, was pushed on 23 December 2026 and has 33 stars. Its README lists drills of your own mistakes, spaced repetition, SGF support and play at a chosen human rank. If all you want is a personal study tool, using it as it stands may be enough. This app has things to keep: friend games, OGS support and one tested rules module shared by browser and server. Web KaTrain is also essentially one person's project, so pin a version and keep it behind your own interface.

## Opponents: use KataGo and calibrate the levels yourself

Three terms help here. A *network* is KataGo's trained judgement, stored in a file. A *visit* is one step of reading ahead, so more visits mean stronger, slower play. The *policy* is the network's instant opinion of each move before it reads anything.

KataGo is active, with [v1.19.0 released on 17 December 2026](https://github.com/lightvector/KataGo/releases/tag/v1.19.0). Its [`chinese-ogs` rules](https://github.com/lightvector/KataGo/blob/master/docs/GTP_Extensions.md) match this app: area scoring, positional superko and no suicide. That preset also gives White extra points in handicap games, so set `whiteHandicapBonus` yourself. The [analysis engine](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md) reads and writes one JSON message per line, accepts set-up stones, and lists its points in the same order as this app.

### Human-style play is available, but its rank labels are unreliable

KataGo's Human SL network learned to predict the moves people make, with [profiles from 20 kyu to 9 dan](https://github.com/lightvector/KataGo/blob/master/cpp/configs/gtp_human5k_example.cfg) and for professionals by year from 1800 to 2023. The closest imitation takes [one visit and picks moves in proportion to the policy](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md#human-sl-analysis-guide), so it is cheap to run.

**Do not show those profile names as ranks.** In a sample of ten bots from the [OGS player list](https://online-go.com/api/v1/players/?is_bot=true&page_size=100), eight rated roughly two to seven ranks below their label. Treat that as a direction only: the sample is small and the bots' settings are unknown. Ratings were converted to ranks with [OGS's published formula](https://forums.online-go.com/t/2021-rating-and-rank-adjustments/33389).

The best evidence for evenly spaced levels is an [unmerged KataGo pull request](https://github.com/lightvector/KataGo/pull/1209). It reports steps of about 100 Elo (a rating scale) from 7 dan to 14 kyu, set by one number, λ, that controls how strongly bad moves are suppressed. Four limits come with it:

- It shows even spacing between its own bots, not that its "10 kyu" equals a human 10 kyu.
- Levels from 15 to 25 kyu were nearly tied, so beginners need another method, such as more random move choice.
- It was tuned with one specific large network. Changing the network invalidates the settings, and its board size is not stated.
- It applies to KataGo's move-playing mode. The analysis engine returns the data but does not make the calibrated choice, so you would run that mode separately or rebuild the choice and re-measure it.

### A starting roster

| Opponent | How it works | Where it runs |
|---|---|---|
| First games | The existing computer player at low settings, or Human SL with extra randomness | Browser |
| Beginner to club | Human SL, later tuned with λ | Server; single-look version on desktop browsers |
| Strong amateur | A small or mid-sized KataGo network with little reading | Browser or server |
| Superhuman | The [9x9 specialist network](https://katagotraining.org/extra_networks/) on 9x9; a main network elsewhere | Server |
| Styles | Territory, influence, local fighting and others from [KaTrain](https://github.com/sanderland/katrain#ais) (MIT) | Browser or server |
| Historical | Human SL's professional-year profiles | Browser or server |
| Retro | [GNU Go](https://en.wikipedia.org/wiki/GNU_Go), an older rule-based program under the GPL licence | Server only |

To calibrate, have neighbouring levels play each other on each board size, about 200 games per pair for a first pass. Include GNU Go as a fixed reference. Show bands such as "around 10 kyu", then adjust them from real results. Use fixed visits instead of time limits, so a level plays the same on every device.

Keep the current engine as an offline fallback and stop investing in its strength. It managed 28,656 random games per second on an empty 9x9 board on an M1 Pro, but its rank was never tested. In [GoYomi's own test](https://github.com/KilledByAPixel/GoYomi#how-strong-is-it), a bot using a tiny KataGo network beat GNU Go 20-0 on 9x9.

### Speed and cost

| Setup | Published speed on 19x19 | Caveat |
|---|---|---|
| [Browser engine code, tiny network (b6)](https://github.com/Sir-Teo/web-katrain/blob/main/native/README.md#speed) | 122 visits/s | Measured in Node on a shared server, processor only |
| Same, mid-sized network (b18) | 3.3 visits/s | Same test |
| [Apple M1, b18](https://github.com/lightvector/KataGo/pull/1292) | 124 visits/s | Native KataGo on one rented machine |
| [Apple M4 Max, b18](https://github.com/lightvector/KataGo/pull/1292) | 727 visits/s | Native KataGo on one rented machine |
| [Desktop Intel i5-14600K, b18](https://github.com/lightvector/KataGo/pull/1297) | About 139 visits/s | Native KataGo, 14 threads |

Human SL is the same size as b18, so one human-style move should take very roughly 0.3 to 1.2 seconds on a laptop browser. That is the researchers' estimate. The download is [99.1 MB](https://katagotraining.org/extra_networks/), and you must [host your own copy](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#human-like-moves) because browsers cannot fetch it from the original site.

For hosting, an [8-core shared server at Hetzner](https://www.hetzner.com/cloud/regular-performance/) started at €59.49 a month before VAT in its cheapest location. The notes estimate it could serve hundreds of simultaneous games of single-look human-style play, or about 9 to 17 with 40-visit bots. Nobody measured this, and the 40-visit figure assumes b18, while the published levels used a larger, slower network. Run KataGo's own benchmark before paying for anything.

## Openings and study material: two sources are ready now

*Joseki* are standard corner sequences. *Fuseki* is the whole-board opening.

**19x19 corners: [The Great Joseki Compendium](https://github.com/jonmoses/the-great-joseki-compendium).** Its README describes 6,280 positions counted from 1.2 million ranked OGS games, split into four rank bands from 15 kyu to 1 dan and up, with 140 common mistakes. The data is CC0 (no conditions) and about 0.47 MB compressed, so it can ship with the app. It is also new, by one author, and had one star when checked. The author says nothing was checked against a joseki book, scores used only 250 visits, and corners were judged in isolation. Re-check what you display with your own KataGo.

**9x9: [KataGo's opening books](https://katagobooks.org/).** The [licence](https://katagobooks.org/LICENSE.txt) allows reuse with a notice, but not of the site's own commentary. The main 9x9 file is 1.41 GB compressed, so extract the top lines once, offline. Nobody has opened the archive yet, so that effort is unknown. The book's area-scoring version uses 7 komi (White's compensation for going second) and rules that allow suicide. The app's friend games default to 7.5 komi, so label the book's settings or re-check verdicts for yours.

**13x13: nothing suitable was found.** You would need to combine move counts from OGS games with your own KataGo analysis.

An explorer should show popularity, human win rate and engine score separately, because they answer different questions. It should also show the size of a loss. A move the engine "dislikes" by a point rarely decides a kyu-level game.

### A lesson order most sources roughly support

This is a synthesis of [OGS lessons](https://github.com/online-go/online-go.com/tree/HEAD/src/views/LearningHub/Sections), [Go Magic courses](https://gomagic.org/go-magic-courses-reviewed-by-a-go-teacher/) and reading lists, not an official syllabus. Teachers disagree on details, and ranks differ between servers.

| Stage | Main topics | Board |
|---|---|---|
| New player | Liberties, capture, connection, ko, two eyes, ending a game | 9x9 |
| 30-20 kyu | Ladders, nets, snapback, simple races, basic eye shapes | 9x9, 13x13 |
| 20-10 kyu | Corners first, extensions, good shape, weak groups, basic endgame | 13x13, 19x19 |
| 10 kyu-1 dan | Direction, thickness, invasion or reduction, ko threats, counting | 19x19 |
| Dan | Flexible sacrifice, probing moves, whole-board judgement, precise endgame | 19x19 |

For books, recommend and link: Kano's *Graded Go Problems for Beginners*, Davies' *Tesuji* and *Life and Death*, Kageyama's *Lessons in the Fundamentals of Go*, and Otake's *Opening Theory Made Easy*. All are in copyright. [SmartGo](https://gobooks.com/) sells several of the standard titles as e-books. Books from before 2017 remain useful for tactics and shape, but their opening chapters are dated. For example, invading the corner at the 3-3 point early was once discouraged and is now [normal](https://deepmind.google/blog/innovations-of-alphago/).

## The teaching machine: what exists and what is missing

These findings come from reading the app's code.

| Need | Today | What to add |
|---|---|---|
| Start from any position | `positionOf()` always begins with an empty board, Black to play | Optional `setup`; update `positionOf`, `turnOf` and `newGame` |
| Variations | One flat move list | A study tree in `src/go/study.ts` |
| Navigation | `GameView` shows only the latest position; undo deletes moves | A cursor that moves without deleting |
| Position editor | None | Place and erase stones, choose who plays, paste SGF |
| SGF, the standard Go file format | None | An adapter using [`@sabaki/sgf`](https://github.com/SabakiHQ/sgf) (MIT) |
| Board marks | Ownership layer only | Labels, shapes, heat map and cropped view in `BoardView` |
| Analysis | The engine returns only a move or resignation | One `Analysis` type, an engine adapter and a cache |
| Saving | `localStorage`, which ignores write failures | IndexedDB (a larger browser database) with export |
| Practice schedule | None | [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs) (MIT), which picks when to show a card again |
| Explanations | None | Tactical detectors, facts, templates and checks |

`ts-fsrs` version 6 needs Node 24 or newer, while the app declares 22.18. None of these libraries has been installed and tested with the app's React, Vite and TypeScript versions.

### Use one tree for everything

The teaching notes and the puzzle notes propose different tree shapes. Building both would mean two editors, two importers and two sets of bugs. Use the study tree for all positions, and let a puzzle add its verdicts by node id:

```ts
interface Setup { black: number[]; white: number[]; toPlay: Color }

interface StudyNode {
  id: string
  parent: string | null
  children: string[]          // first child is the main line
  move?: number               // point index, or -1 for a pass
  comment?: string
}

interface Study {
  version: 1
  size: number
  komi: number
  setup?: Setup
  root: string
  nodes: Record<string, StudyNode>
}

interface Puzzle {
  study: Study
  goal: string
  verdicts: Record<string, 'correct' | 'acceptable' | 'wrong'>  // by node id
  // plus result, tags, difficulty, explanation, verification, source, rights
}
```

This keeps the project's rule that the board is never stored: set-up stones are input, like moves. New moves still go through `act()`. Reject set-ups containing groups with no liberties, and start the superko history from the set-up. If a file changes stones mid-game or has one colour play twice in a row, say so clearly instead of silently altering it.

### Make the learner think before the engine speaks

Leave engine help off by default. A [Go teacher's popular OGS post](https://forums.online-go.com/t/ai-enabled-by-default-hurts-teaching/50302) complains that suggestions clutter the board and give students the answers. The strongest evidence comes from chess: in a three-month trial with over 200 club students, those who got tips only when the system chose gained 64%, against 30% for those who could also ask at any time ([Wharton summary](https://knowledge.wharton.upenn.edu/article/when-does-ai-assistance-undermine-learning/)). Only the summary was read, and no equivalent Go trial was found.

A practice round would run like this:

1. The learner commits to a move with no help.
2. The board shows the opponent's best reply.
3. The learner tries again, with hints that go from area, to theme, to candidate moves, to the answer.
4. The app gives one reason and one short line.
5. A different position tests the same idea, and the first one returns later.

Accept any move close to the best one, and say "unclear" when the engine's reading is shallow. Network strength matters here. In [Web KaTrain's test on 20 games](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#which-network-reviews), 70% of the mistakes flagged by a small network held up on deeper checking, against 93% for a stronger one. The stronger network was also the judge, which favours it. For both, the top three moments held up at least 97% of the time, which supports showing only three per game.

### Explain from facts, not from a chatbot

Let code establish what happened, and let templates say it. Captures, atari (one liberty left) and connections can be stated as certain, and so can ladders when the search completes. Whether a group is alive is an engine estimate and should be worded that way. When no reason is found, say so: "The engine prefers K10 by about 3 points. I can't identify a simple reason."

Language models are not yet reliable here. In a [2025 study of a model trained for Go](https://arxiv.org/html/2601.16447), strong amateurs judged only about 55% of its explanations correct, although 96.5% of its moves were accurate. A model could reword checked facts later, with every move and number verified and the template as fallback. No published error rate was found for that setup, so build a test set of 100 to 200 positions rated by strong players first. Leave open-ended "ask the teacher" chat until last.

## Puzzles: make a small, clean, well-explained set

*Tsumego* are life-and-death problems. A *ko* is a repeating capture fight, and *seki* is a standoff where both groups live.

| Batch | Size | Rights | Level |
|---|---|---|---|
| A. Original puzzles | 100-200 (planning estimate) | Yours | 30-10 kyu |
| B. *Gokyo Shumyo*, retyped from the [1912 scan](https://dl.ndl.go.jp/info:ndljp/pid/912852) | 50-100 first, up to 520 | Scan carries a Public Domain Mark | About 5 kyu-3 dan |
| C. [Go Game Guru](https://github.com/gogameguru/go-problems), optional separate pack | About 420 | Non-commercial, share-alike | Easy to hard |

**Go Game Guru is the best existing set with explanations**, but it is usable only if the app stays non-commercial and you accept its share-alike terms. Start with batch A, because the classics are too hard for beginners. A 20-puzzle pilot will show how long checking and writing take, which nobody has measured.

### Generating and checking

Lichess built its chess puzzles by [finding sudden swings after real mistakes](https://github.com/ornicar/lichess-puzzler/blob/master/generator/generator.py) and keeping positions with one clearly best move. The idea carries over to Go with three changes: search only the local area, accept every move that reaches the best result, and stop when the group's fate is settled. No proven Go equivalent was found, and Lichess's code is AGPL, so copy the method and not the code.

Use two checkers, because each fails differently. An exact solver works only when the area is closed off. KataGo handles open positions but may prefer a bigger move elsewhere, so add surrounding stones that make the local result decide the game. KaTrain's [`tsumego_frame.py`](https://github.com/sanderland/katrain/blob/HEAD/katrain/core/tsumego_frame.py) does this. Check each puzzle with and without outside ko threats, and label it a ko if the answer changes. A person should always review seki, large eye spaces and "under the stones" problems.

Do not ask a language model to invent puzzles unsupervised. In [Tsumego Bench](https://github.com/adum/tsumegobench), 66 of 75 reviewed problems were valid, but only 33 were also realistic, original and well worked out. That is the researchers' own tally, with one reviewer per run.

### What each explanation should contain

Cover the goal, the key idea, why it works, why two to four tempting wrong moves fail, and one rule to remember. A wrong move is not explained until the opponent's [refuting reply is shown](https://github.com/adum/tsumegobench/blob/HEAD/docs/authoring-guide.md). Choose the tempting moves from those Human SL likes but the solver refutes, then replace those guesses with learners' real wrong answers.

Show difficulty as provisional, for example "about 12 kyu (provisional)". In [one simulation](https://github.com/tsenoner/gomagic-glicko), typical error was still 167 rating points, or more than one rank, after 40 attempts per puzzle. Those were simulated players under ideal conditions.

## What you can bundle, link to, or must ask about

"Read directly" means a researcher read the licence or rights statement. It does not prove that the person granting the licence held the rights.

| Material | Stated terms | How well verified |
|---|---|---|
| **Can be bundled, with notices where required** | | |
| KataGo code | [MIT-style](https://github.com/lightvector/KataGo/blob/master/LICENSE) | Licence file cited; bundled libraries have their own terms |
| Main KataGo networks, Human SL, 9x9 network | [Permissive, MIT-like](https://katagotraining.org/network_license/) | Licence page cited |
| Older g170 networks (b6, b10) | [CC0](https://katagotraining.org/network_license/) | Licence page cited |
| KataGo opening books | [MIT-style](https://katagobooks.org/LICENSE.txt); site commentary excluded | Read directly |
| Great Joseki Compendium data | [CC0](https://github.com/jonmoses/the-great-joseki-compendium/blob/HEAD/LICENSE-DATA); code MIT | Read directly; README confirmed today. Derived from OGS games |
| Web KaTrain, `@sabaki/sgf`, `ts-fsrs` | MIT | Confirmed today through GitHub |
| KaTrain code | [MIT](https://github.com/sanderland/katrain/blob/main/LICENSE); icons and one font restricted | Licence file cited |
| *Gokyo Shumyo* 1912 and *Igo Hatsuyoron* 1914 scans | Public Domain Mark | Read in the library's records; effect outside Japan not researched |
| *The Game of Go* (Smith, 1908) | [Public domain in the USA](https://www.gutenberg.org/ebooks/66632) | Project Gutenberg listing; check other countries |
| **Can be bundled only with conditions or care** | | |
| *Shape Up!* (Matthews and Kim) | CC BY-SA: adapted text must be shared alike | [Author's 2015 forum post](https://www.lifein19x19.com/viewtopic.php?p=177118) |
| Go Game Guru puzzles | [CC BY-NC-SA 4.0](https://github.com/gogameguru/go-problems/blob/HEAD/LICENSE): non-commercial, share-alike | File read directly, but a survey says the original site used 3.0, and GitHub identifies no standard licence |
| [Learn to Play Go Already!](https://learn-go.netlify.app/) | CC BY-NC 4.0: non-commercial | Site statement |
| [Joe's Go Database](https://pjreddie.com/projects/jgdb/), [CWI games](http://homepages.cwi.nl/~aeb/go/games/) | Compilers claim no rights | Uncertain: sources unnamed, or partly from a paid collection |
| GNU Go, Pachi (GPL engines) | Run on your server. Sending them to browsers brings source-sharing duties | The notes' reading of the licences |
| **Link only** | | |
| Josekipedia, Waltheri, Tsumego Hero, 101weiqi | No reuse permission found | Uncertain; 101weiqi's terms were not read |
| Sensei's Library | Reported as Open Content License | Uncertain; see the disagreements below |
| Modern books, Go Magic | In copyright, or free to view only | Publisher and site pages |
| **Ask permission first** | | |
| OGS Joseki Explorer text | No data licence found; some entries cite commercial books | OGS terms read; they grant nothing to third parties |
| OGS puzzles | Authors keep ownership | Same; OGS may not be able to grant this for its users |
| OGS game archive | ["Redistributed with permission"](https://za3k.com/ogs/) | Read directly: OGS's admin [said research use is fine](https://forums.online-go.com/t/can-we-get-an-sgf-database-dump/38837) if respectful of players, but declined to give a formal licence |
| goproblems.com | Copyright reportedly retained | Survey only; exact wording not seen |
| Community networks such as Lionffen | [Not covered by KataGo's licence](https://katagotraining.org/network_license/) | Licence page cited |
| **Avoid unless rights are cleared** | | |
| [`sanderland/tsumego`](https://github.com/sanderland/tsumego) | MIT-style text covers "the Software" only | Folders are named after modern books; GitHub identifies no standard licence |
| `schancel/go-problem-sgfs`, 101books, `tasuki2sgf` | Doubtful or missing | Folder names checked for the first; the others rest on the survey |

The "survey" is a [third-party source list compiled by AI agents](https://github.com/tsenoner/gomagic-glicko/blob/main/docs/PROBLEM-SOURCES.md) in August 2026, and only some of its claims were checked. Record the licence and the origin of every puzzle as two separate required fields, because they often disagree. The positions in old classics are widely treated as public domain, but no court ruling on bare Go positions was found.

## Where the notes disagree

| Topic | Disagreement | How this report handles it |
|---|---|---|
| First engine location | Opponent notes say browser first; teaching notes leave it open and want a strong engine for grading | Native KataGo first, browser second |
| KataGo rules setting | One file says use `chinese-ogs`; another says set each rule explicitly | Use `chinese-ogs`, set the handicap bonus yourself, and test ko and suicide cases |
| Sensei's Library | One file could not read the licence page; another lists its terms, partly from the survey | Link only until someone reads the page |
| OGS game archive | Its README says OGS gave permission; one researcher saw no explicit approval to redistribute. A later check of the thread found OGS's admin approving research use without a formal licence | Fine for research; ask OGS before using games in the app |
| Calibrated levels | The same file gives the even range as 8 dan to 14 kyu, then 7 dan to 14 kyu | Use 7 dan, because the 8 dan level was set by hand |
| *Gokyo Shumyo* date | 1822 or 1812, depending on the source | Leave the date out until checked |

## Start here

Build step 0 first. While that is under way, do four quick checks that could change the plan:

1. Use Web KaTrain for a few study sessions and note what you would miss from it.
2. Run KataGo's benchmark on your Mac with the b18 network.
3. Play the current engine against GNU Go to find its real level.
4. Write to OGS about using aggregated game data and joseki text in a public app.

The engine and the data are mostly solved problems. The lasting value of this app will come from the part no one can hand you: a small set of positions where every tempting wrong move has a checked, readable answer.
