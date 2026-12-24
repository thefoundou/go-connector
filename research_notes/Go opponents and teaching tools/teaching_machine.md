# Teaching machine for Go: features, technical parts, teaching method, gaps

Researched 24 December 2026. Repository facts (licence, last push, npm release) were read from the GitHub API and npm registry that day. "Suggestion" marks this researcher's own design opinion. Code statements come from reading the go-connector source, cited by file path.

## 1. What do the best existing tools do, and what do users complain about?

### Takeaway
Finding mistakes is a solved, common feature. The weak spots are explaining *why*, avoiding clutter and answer-spoiling, and turning mistakes into repeat practice. The closest existing match to this project is Web KaTrain (MIT, browser, TypeScript), which already does much of the scenario trainer and should be studied before building.

### Cited Findings

**Established tools**

| Tool | What it does for learners | Licence / status |
|---|---|---|
| KaTrain | Teaching game that automatically undoes sufficiently bad moves; dots coloured by points lost and sized by whether the mistake was punished; expected-territory overlay; region-limited analysis; insert-move mode; "tsumego frame" to help the engine on corner problems; performance report — [README](https://github.com/sanderland/katrain) | MIT code with bundled third-party parts — [LICENSE](https://github.com/sanderland/katrain/blob/master/LICENSE); pushed 2026-12-17 |
| AI Sensei | Cloud review, jump between biggest mistakes, quiz functions, trial board, territory prediction, points/percent toggle. Free plan is 10 KataGo playouts with about 4-move variations; paid plans go up to 4,000 playouts and about 18 moves — [FAQ](https://ai-sensei.com/faq) | Closed service |
| AI Sensei Training Mode | Saves key positions from your games and schedules them "like flashcards"; also Quiz and Challenge modes. The vendor says no other tool has this — [vendor guide, June 2026](https://ai-sensei.com/news/sf4Pj/the-best-go-analysis-tools-in-2026-a-complete-guide); contradicted by [Web KaTrain](https://github.com/Sir-Teo/web-katrain) and [Masame](https://github.com/Slymaster/masame), which both list spaced repetition | Vendor claim, promotional |
| OGS AI review | Launched in 2019 with a win-rate chart, suggested moves and sequences. The fast version covered only the top 3 game-changing moves; full reviews were for supporters — [announcement](https://forums.online-go.com/t/the-integrated-ai-review-feature-for-ogs/21143) | Site code AGPL-3.0, pushed 2026-12-21 — [repo](https://github.com/online-go/online-go.com) |
| Lizzie / LizzieYzy | Analysis viewers. The vendor guide above calls Lizzie "purely an analysis viewer" | GPL-3.0; last pushed 2024-07-20 ([Lizzie](https://github.com/featurecat/lizzie)) and 2024-04-06 ([LizzieYzy](https://github.com/yzyray/lizzieyzy)) |
| Sabaki | SGF editor that connects to outside engines | MIT, pushed 2026-12-24 — [repo](https://github.com/SabakiHQ/Sabaki) |
| Go Magic | Structured site: courses, puzzles, a skill tree, tests, bots, and simplified games such as Atari Go — [site](https://gomagic.org/) | Closed service |

**Newer open-source projects that overlap strongly with this one**
- **Web KaTrain** ([repo](https://github.com/Sir-Teo/web-katrain), [MIT](https://github.com/Sir-Teo/web-katrain/blob/main/LICENSE), pushed 2026-12-21) runs KataGo in the browser. It lists guided review, mistake drills, spaced-repetition cards, "play on from here", move trees, set-up stones, a score-estimation quiz, SGF and an IndexedDB library.
  - [Play it out](https://github.com/Sir-Teo/web-katrain/blob/main/docs/play-it-out.md): try a move from a reviewed game, face a realistic reply, compare lines, then save for tomorrow. A move within one point of the preferred move can count as solved. Failed or shallow searches give no grade. It says its progress figures "cannot establish rank improvement".
  - [Level-aware mistakes](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#mistakes-for-your-level): ranks a mistake higher when players about eight ranks stronger make it less often. The authors say its teaching value is untested on players.
- **Kaya** ([repo](https://github.com/kaya-go/kaya), AGPL-3.0, pushed 2026-12-21): web and desktop study app with variation tree, edit mode, ownership heatmap and photo-to-SGF.
- **Masame** ([repo](https://github.com/Slymaster/masame), MIT, pushed 2026-12-23): asks you to try a move *before* showing KataGo's reply; spaced repetition; step-through of two variations side by side.
- **GoAgent** ([repo](https://github.com/wimi321/GoAgent), MIT) and **EchoGo** ([repo](https://github.com/yiqiu-go/yiqiu-go.github.io), MIT code, Apache-2.0 explanation model): engine-grounded language explanations. See section 4.

**What users complain about** (individual posts, not surveys)
- **AI on by default spoils thinking.** A Go teacher wrote that suggestions clutter the board, contradict the lesson and show students the answers. The post had 35 likes. Another player abandoned some reviews because of the clutter — [OGS forum, Jan 2024](https://forums.online-go.com/t/ai-enabled-by-default-hurts-teaching/50302)
- **Long engine lines hide the point.** The same thread describes readers losing a 3-move idea inside a 16-move suggestion.
- **"Wrong" with no reason.** A 9-kyu HJJ Go user said problems are marked wrong and vanish, and that they had tried one problem 40 to 50 times. Another user disagreed, saying that handing over solutions does not build reading — [OGS forum, 2024](https://forums.online-go.com/t/hjj-go-pros-and-cons/53113)
- **Bots too strong or unnatural for beginners** — [OGS forum, 2020](https://forums.online-go.com/t/the-problem-with-go-ai-isnt-that-its-too-easy-its-that-its-too-hard/28969)
- **Point-loss cut-offs miss teachable errors.** One blogger argues that small opening mistakes often carry the most reusable lesson, while big losses in messy fights may teach only "I misread" — [Resigning in Sente, 2022 (opinion)](https://resigning-in-sente.github.io/review/2022/08/27/how-review)
- **Installation and stability.** KaTrain's most-reacted issues include freezes, macOS and engine-start problems, plus a request to edit the board freely — [issues](https://github.com/sanderland/katrain/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc)

### Inferences
- Default to "think first, reveal later". Engine help should be off during play and practice.
- Existing tools rank mistakes by size. A teaching tool should also ask whether the mistake is understandable and likely to recur.
- Reusing MIT code from Web KaTrain is legally simpler than reusing Kaya, OGS site or Lizzie code (AGPL/GPL).

### Gaps
- ZBaduk returned only a loading page, so nothing about it is verified.
- OGS review was checked only through its 2019 announcement; current limits were not confirmed.
- No Reddit threads were retrieved. Life in 19x19 was not read directly.
- Features of the newer projects come from their own documentation. None was run.

## 2. Which features should a scenario trainer have?

### Takeaway
All the requested features exist somewhere, so feasibility is not in doubt. The strongest evidence concerns *how help is offered*: unlimited on-demand answers hurt learning in a randomized chess study.

### Cited Findings
- **Limit on-demand answers.** Over 200 chess-club students trained for three months. Those with system-timed tips gained 64%; those who could also request tips at any time gained 30%. By the end they asked for the best move every three to four moves. The article suggests delays or per-session limits — [Wharton summary](https://knowledge.wharton.upenn.edu/article/when-does-ai-assistance-undermine-learning/), [paper](https://doi.org/10.2139/ssrn.5604932)
- **A tested "retry your mistakes" loop.** Lichess rewinds to before the error, asks for a better move, evaluates alternatives live, and accepts any move losing under 0.04 on its winning-chances scale. It skips moves found in the opening database — [retroCtrl.ts](https://github.com/lichess-org/lila/blob/master/ui/analyse/src/retrospect/retroCtrl.ts)
- **Lichess thresholds.** Drops of 0.1, 0.2 and 0.3 in winning chances mark inaccuracy, mistake and blunder — [Advice.scala](https://github.com/lichess-org/lila/blob/master/modules/tree/src/main/Advice.scala)
- **KaTrain thresholds** are in points: 0.5, 1.5, 3, 6 and 12 — [config.json](https://github.com/sanderland/katrain/blob/master/katrain/config.json)
- **Level-scaled thresholds.** Web KaTrain's "mistake" floor is 3 points at 1 dan and about 9.6 at 20 kyu — [engine.md](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#game-report-accuracy)
- **Opponent of chosen strength from any position.** KataGo's human-trained model has profiles from 20 kyu to 9 dan. Its docs say one visit with proportional sampling is the closest match to a rank, and that adding search makes it stronger than that rank — [Human SL guide](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md#human-sl-analysis-guide)

### Inferences
**Suggested feature list, in priority order**

| Feature | Suggested behaviour |
|---|---|
| Set up any position | Place or erase stones, choose side to move and komi, paste SGF. Reject groups with no liberties |
| Play on from here | Choose side and opponent strength. The attempt becomes a branch and the original stays intact |
| Branches, undo, retry | Undo moves the cursor and never deletes. Retry returns to the scenario start |
| Commit, then check | Learner plays a move before any evaluation appears |
| Hint ladder | 1) area of the board, 2) the theme, 3) two or three candidate moves, 4) the answer. Add a short delay and record hints used |
| Mistake detection | Accept near-equal moves. Grade "unclear" when the search is shallow or unstable |
| Guess the move | Score by points lost against the engine, not by matching the game move alone |
| Drills from own mistakes | Suggest at most about three per game; let the learner reject them |
| Overlays | Territory from engine ownership; influence as a separate, clearly approximate view. Off by default |
| Compare lines | Your move and its punishment beside the better move, 3 to 6 moves each |

Every item needs game trees except mistake detection. "Set up any position" also needs set-up stones.

### Gaps
- No controlled Go study was found comparing these features.
- The chess result was read from the university's summary, not the full paper. It tested move reveals, not graded hints, so the hint ladder is an extrapolation.

## 3. Technical parts and libraries

### Takeaway
SGF, tree, board and scheduling libraries exist under permissive licences and are active. Recommended (suggestion): keep the app's own rules and SVG board, use `@sabaki/sgf` for parsing, write a small typed tree, and add `ts-fsrs` later.

### Cited Findings

**SGF FF[4] rules that affect the design**
- SGF stores a tree of nodes, each holding properties; the first child line is the main line — [SGF FF[4]](https://www.red-bean.com/sgf/sgf4.html)
- Move properties (`B`, `W`) and set-up properties (`AB`, `AW`, `AE`, `PL`) must not share a node. Unknown properties should be preserved — [SGF FF[4]](https://www.red-bean.com/sgf/sgf4.html)
- Set-up stones overwrite points without capturing, so illegal positions are possible. `PL` sets the side to move — [properties](https://www.red-bean.com/sgf/properties.html)
- Viewers should execute moves even if illegal — [KO property](https://www.red-bean.com/sgf/properties.html)
- Teaching marks are standard: `C` comment, `LB` label, `TR`/`SQ`/`CR`/`MA` shapes, `AR` arrow, `BM` bad move, `TE` tesuji, `HO` hotspot — [properties](https://www.red-bean.com/sgf/properties.html)
- Points are two letters, column then row, from the top left. Pass is `[]` or, on smaller boards, `[tt]`. `HA` places no stones; handicap needs `AB` — [Go-specific rules](https://www.red-bean.com/sgf/go.html)

**Libraries**

| Library | Use | Licence | Status and notes |
|---|---|---|---|
| [@sabaki/sgf](https://github.com/SabakiHQ/sgf) | Parse and write SGF | MIT | 3.6.0, 2026-12-12. No bundled types; CommonJS. In browsers use `parse`, not `parseFile`. Writes every colon unescaped, so composed text containing colons needs care |
| [@sabaki/immutable-gametree](https://github.com/SabakiHQ/immutable-gametree) | Immutable tree, same node shape as the parser | MIT | 1.10.0, 2026-12-12. No bundled types |
| [@sabaki/go-board](https://github.com/SabakiHQ/go-board) | Board rules | MIT | 1.5.0, typed. Duplicates `src/go` |
| [Shudan](https://github.com/SabakiHQ/Shudan) | Board component with heat map, markers, lines, partial board | MIT | 1.9.0, 2026-12-08. Built for Preact; docs say it works with React 18+ through a bundler alias, but its types are Preact's ([docs](https://github.com/SabakiHQ/Shudan/blob/master/docs/README.md)) |
| [goban](https://github.com/online-go/goban) (OGS) | Full board, canvas and SVG | Apache-2.0 | npm 8.3.226 (Feb 2026), repo pushed 2026-12-19. A separate `goban-engine` package serves Node |
| [@sabaki/influence](https://github.com/SabakiHQ/influence) | Cheap influence map | MIT | 1.3.0. "Home-grown heuristics"; treats every stone as alive |
| [BesoGo](https://github.com/yewang/besogo) | Embeddable SGF editor | MIT (some assets CC) | Pushed 2025-06-21; npm copy is a 2020 alpha |
| [WGo.js](https://github.com/waltheri/wgo.js) | Board and player | npm says MIT; GitHub detects no licence | Pushed 2025-07-26; npm 3.0 alpha from 2021 |
| [jGoBoard](https://github.com/jokkebk/jgoboard) | Realistic board | **CC BY-NC 4.0** | Non-commercial only; avoid |
| [Tenuki](https://github.com/aprescott/tenuki) | Board and rules | MIT | Last pushed 2022; avoid |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | Review scheduling | MIT | 6.0.1, 2026-11-22. v6 requires Node 24+, while this app declares 22.18+. That matters for server use and tests |
| [glicko2](https://www.npmjs.com/package/glicko2) | Ratings | MIT | 1.2.4, 2026-10-29, typed |
| [idb](https://www.npmjs.com/package/idb) / [Dexie](https://www.npmjs.com/package/dexie) | Browser database | ISC / Apache-2.0 | 8.0.4 and 4.4.7, both October 2026 |

**KataGo analysis engine** ([documentation](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md)); [permissive MIT-style licence](https://github.com/lightvector/KataGo/blob/master/LICENSE) with bundled third-party parts
- One JSON object per line in and out, asynchronous, matched by `id`.
- Input: `moves`, `initialStones`, `initialPlayer`, rules, komi, board size, `analyzeTurns`, `maxVisits`. For a set-up position it says to leave `moves` empty and not invent an order.
- Per move: `winrate`, `scoreLead`, `visits`, `prior`, `humanPrior`, `order`, `pv`. Per position: `rootInfo`, optional `ownership`, `ownershipStdev`, `policy`, `humanPolicy`.
- Ownership runs from -1 to 1, row by row from the top left. All values follow the configured `reportAnalysisWinratesAs` perspective.
- `allowMoves` and `avoidMoves` restrict the search. `scoreStdev` is documented as biased high, so use it only as a relative signal.

**How much analysis is enough**
- On 20 ranked OGS games, Web KaTrain's small network marked moves as losing 3+ points, of which 70% held up in a deeper check; a stronger network reached 93%. The top three moments held up 97% and 98% of the time. The judge was the stronger network itself, which favours it — [measurements](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#which-network-reviews)
- It uses a shallow pass over all moves, then re-searches the 12 costliest — [review process](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#review-game)

### Inferences
- `pointName()` in `src/go/board.ts` already produces KataGo-style names (skips I), and the app's point order matches the ownership array. The adapter is small; passes and colours need mapping.
- The app uses whole-board superko, no suicide and area scoring. Set matching KataGo rules explicitly instead of relying on a named preset.
- **Board (suggestion):** extend `BoardView.tsx`. It already has keyboard control, screen-reader text, ghost stones and an ownership layer. Add marks, labels, a 0-to-1 heat layer and a cropped view.
- **Storage (suggestion):** IndexedDB in the browser first, with JSON/SGF export. `src/ui/saved.ts` uses localStorage and silently ignores write failures, which is unsuitable for a study library. Add accounts and a server database only when syncing across devices is needed.
- Cache analysis separately from games, keyed by position, side to move, rules, komi, network and visits.

### Gaps
- No library was installed, so React 19, Vite 8 and TypeScript 7 compatibility is untested.
- Whether MIT covers the WGo.js repository was not resolved.

## 4. Turning engine numbers into explanations, and how far to trust language models

### Takeaway
Use code to establish facts, templates to state them, and a language model only as an optional rewriter whose claims are checked. Grounding clearly reduces false statements but does not make models pick the right idea to teach.

### Cited Findings

**Reliability**
- **Go, specialised model.** LoGos, trained for Go, chose accurate moves in 96.5% of cases reviewed by strong amateurs, but only about 55% of explanations were judged correct. From its table of 226 responses, 40 (18%) were incorrect and 61 (27%) ambiguous. Misused Go terms were a named problem — [LoGos, NeurIPS 2025](https://arxiv.org/html/2601.16447)
- **Go, general models.** In the same paper the best general model scored 34.3% on move prediction, against 67.4% for KataGo's imitation of an 18-kyu player. The models tested predate late 2026.
- **Life and death.** A 2026 benchmark found current models "far from stable tsumego solving", and that longer reasoning did not necessarily mean better search — [TsuGO](https://arxiv.org/abs/2608.13221)
- **Chess, current models.** GPT-5.4 without tools made incorrect sub-claims 22.0% of the time; smaller open models exceeded 40%. Tools improved accuracy substantially, but the best configurations covered only about 58% of expert ideas — [ACT-Eval, 2026](https://arxiv.org/html/2608.04240)
- **AI judges are not enough.** The same paper says standard LLM-as-a-judge checks cannot reliably detect these errors.
- **Transfer.** Explanations often name position-specific details instead of reusable ideas. On Go, the four best models scored 0.16 to 0.25 with direct prompting and about 0.30 with the authors' method — [Press & Golubev, 2026](https://arxiv.org/html/2610.23166)
- **Fluent is not faithful.** Training a model so verifier facts can be decoded from its text did not guarantee honest explanations — [Ananthula & Kumarappan, 2026](https://arxiv.org/abs/2606.21678)

**What grounding helps**
- In a chess study, human-rated correctness rose from 0.36 (GPT-4o) to 0.43 with engine output and 0.60 with engine output plus ranked concepts. References to illegal moves or missing pieces fell from 0.46 to 0.20, but wrong positional claims stayed at 0.28 — [CCC, NAACL 2025](https://arxiv.org/html/2410.20811)

**Working open-source patterns for Go**
- EchoGo compares analysis before and after a move, then derives facts with ids: loss, best move, reply, group status change, area swing, captures, atari and self-atari. It names stones' shapes with geometric rules — [facts.ts](https://github.com/yiqiu-go/yiqiu-go.github.io/blob/main/src/core/facts.ts), [shape.ts](https://github.com/yiqiu-go/yiqiu-go.github.io/blob/main/src/core/shape.ts)
- Its checker rejects text that cites missing facts, misquotes the loss, contradicts the grade or advises the wrong side — [verify.ts](https://github.com/yiqiu-go/yiqiu-go.github.io/blob/main/src/core/verify.ts). Its thresholds are labelled provisional.
- GoAgent matches shapes in all orientations and grades its wording by confidence, from "can state clearly" to "do not lead with this" — [design note](https://github.com/wimi321/GoAgent/blob/main/docs/SHAPE_RECOGNITION_ENGINE.md)

### Inferences
**Suggested detectors, by how far they can be trusted**

| Concept | Method | Confidence |
|---|---|---|
| Capture, atari, self-atari, liberties, connection, cut | Exact board logic | Certain |
| Ladder | Forced two-liberty search on the real board, including ladder breakers | Certain if the search completes |
| Net, snapback, capturing race | Bounded local search | State only when the search proves it |
| Eye shape, vital point | Known-shape table plus local search | Medium; open groups are hard |
| Group status | Mean ownership of the group before and after | Engine estimate, not proof |
| Territory swing | Sum of ownership change by region | Good for size, not cause |
| Direction, thickness, influence | Heuristics plus ownership | Low; phrase cautiously |

**Suggested pipeline**
1. Analyse before and after the move at equal visits. Drop findings that change between searches.
2. Build a facts record with ids, evidence and confidence.
3. Pick **one** main reason: proven tactic, then group status, then territory swing, then "bigger move elsewhere".
4. Show the punishing line for the played move, cut to the point where the fact becomes visible.
5. Render a template, for example: "This leaves your three stones at D4 in atari. White captures at E4, about 8 points."
6. If a model rewrites it, require fact ids for each claim. Replay every move mentioned and check every coordinate, count and number. On failure, show the template.
7. If no reason is found, say so: "The engine prefers K10 by about 3 points. I can't identify a simple reason."

- A before/after comparison shows correlation. "Your group weakened" may be true without being why the move lost points.
- "Ask the teacher" chat is the riskiest feature because questions fall outside the prepared facts. Leave it until last, and require engine calls for new claims.

### Gaps
- No published error rate was found for current models explaining Go *with* KataGo facts. The team should build its own test set of about 100 to 200 positions rated by strong players.
- EchoGo and GoAgent publish no independent accuracy results that were found.

## 5. What learning research applies?

### Takeaway
Best supported: explanatory feedback, spaced review, and guidance that fades with skill. Evidence for *tactical reading* specifically is thin, and no trial of Go training for amateurs was found. Treat scheduling details as design choices to test.

### Cited Findings

**Feedback**
- In computer-based learning, explanations had larger effects (0.49) than giving the correct answer (0.32) or only right/wrong (0.05), across 40 studies — [Van der Kleij et al., 2015](https://doi.org/10.3102/0034654314564881) *(figures seen in a search extract; full text not read)*
- Across 435 studies, feedback averaged d = 0.48 with large variation, and information content mattered. Earlier work on immediate versus delayed timing was described as inconsistent — [Wisniewski et al., 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC6987456)

**Practice**
- Deliberate practice explained 26% of performance variance in games — [Macnamara et al., 2014](https://www.psychologie.uzh.ch/dam/jcr:658d39fe-2f4b-467f-9ae2-ffeb25caf2b6/McNamara.PsychSci.25.2014.pdf). A chess and music reanalysis put it at about one third of reliable variance — [Hambrick et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4101876). Practice matters, but other factors matter too.
- Professional Go decisions improved after open-source AI showed its reasoning, not after AlphaGo's moves alone — [study of professional moves](https://zenodo.org/record/5095147). This is observational and about professionals.

**Spacing**
- A 2025 meta-analysis of classroom studies found d = 0.54 for spaced over massed practice — [PMC12189222](https://pmc.ncbi.nlm.nih.gov/articles/PMC12189222/). A 2020 mathematics study reported weaker or absent effects for procedural skills — [Educational Psychology Review](https://link.springer.com/10.1007/s10648-020-09572-8)
- **FSRS** predicts recall probability. In its maintainers' benchmark FSRS-7 had lower log loss than FSRS-6 (0.340 vs 0.346) — [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark). FSRS-6 beat Anki's SM-2 for 99.6% of users, but the authors say the comparison cannot be fully fair — [benchmark article](https://expertium.github.io/Benchmark.html)
- `ts-fsrs` v6 defaults to FSRS-7 and is MIT — [repo](https://github.com/open-spaced-repetition/ts-fsrs)

**Guidance and difficulty**
- Assistance that helps novices can hinder experts; faded worked examples are a recognised bridge — [expertise reversal overview](https://en.wikipedia.org/wiki/Expertise_reversal_effect) *(secondary source)*
- Elo can treat each answer as a match between learner and item, estimating both — [Pelánek, 2016](https://www.fi.muni.cz/~xpelanek/publications/CAE-elo.pdf). A recent simulation study warns that such ratings are generally not unbiased — [PMC12784335](https://pmc.ncbi.nlm.nih.gov/articles/PMC12784335)
- Lichess rates puzzles this way with Glicko; repeat attempts do not change the rating — [PuzzleFinisher.scala](https://github.com/lichess-org/lila/blob/master/modules/puzzle/src/main/PuzzleFinisher.scala)
- The "85% success" rule comes from learning algorithms on two-choice tasks, not from people studying games — [Wilson et al., 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579)

### Inferences
**Suggested teaching loop**
1. **Attempt:** commit to a move with no engine help.
2. **Consequence:** show the opponent's best reply on the board at once.
3. **Retry:** one more try, with a hint if wanted.
4. **Explain:** one reason and one short line.
5. **Transfer:** a different position with the same idea.
6. **Review:** schedule it for later.

- In full games, hold most feedback until the end; in drills, give it immediately. This is a judgement, since timing evidence is mixed.
- New concepts start with a worked example, then a partly completed line, then an unaided problem.
- FSRS was tuned on flashcards. Repeating an identical position may train memory of the answer, so rotate, mirror or swap colours, and mix in fresh positions of the same theme.
- Suggested grading: unaided = Good, hint used = Hard, failed or revealed = Again.
- Keep separate ratings for game strength and for problems. Rate only first, unaided attempts. Glicko suits small data because it tracks uncertainty.
- Report honest measures such as "first-try success on new ladder problems", not a claimed rank gain.

### Gaps
- No evidence was found on repeated-tactics methods in chess, or on tsumego training outcomes.
- No meta-analysis settling feedback timing was retrieved.

## 6. What must change in the current code, without storing the board?

### Takeaway
The derived-board rule survives intact. Store the starting position and the steps as data, and derive every board by walking from the root to the chosen node. Keep `Game` linear for live play and add a separate study tree that converts any path into a `Game`.

### Cited Findings
All from this repository:
- `src/go/game.ts`: `Game` holds a flat `moves` list. `positionOf()` always starts from an empty board with Black to play, and `turnOf()` uses move-count parity. Both assume no set-up position.
- `src/ai/engine.ts`: `chooseMove()` and `estimateDead()` get the board through `positionOf()`, so they would work from set-up positions once that function does. The engine returns only a move or resignation, although it computes visits and win rates internally.
- `src/ui/GameView.tsx`: always shows the latest position. There is no cursor, move navigation or analysis panel.
- `src/screens/ComputerScreen.tsx` and `LocalScreen.tsx`: undo deletes moves.
- `server/rooms.ts`: creates games from size and komi only, and uses `moves.length` to detect stale actions.
- `src/ui/BoardView.tsx`: `owner` is a three-value overlay, hidden on live stones. There are no labels, arrows, heat values or cropping.

### Inferences
**Suggested model**

```ts
// src/go/game.ts: optional, so existing saved games still load
interface Setup { black: number[]; white: number[]; toPlay: Color }
interface Game { /* existing fields */ setup?: Setup }

// src/go/study.ts: new, plain JSON, no UI or network code
interface StudyNode {
  id: string
  parent: string | null
  children: string[]            // first child is the main line
  move?: number                 // point index or -1
  comment?: string
  marks?: Mark[]
  extra?: Record<string, string[]>  // unknown SGF properties, kept for export
}
interface Study { version: 1; size: number; komi: number; setup?: Setup; root: string; nodes: Record<string, StudyNode> }

gameAt(study, nodeId): Game     // walk root to node, collect moves
```

- Set-up stones are **input**, like moves, so storing them does not store a derived board.
- The cursor belongs in UI state, not in `Study`. Undo moves the cursor.
- Adding a move calls `act()` on `gameAt(...)`, so rule changes still go through one place. If the move already exists as a child, move to it.
- Attempts, review schedules and engine analysis are separate records that refer to a study and node.
- A cache of derived positions is fine if it is in memory and never saved.

**Edge cases**
- Validate set-ups: unique in-range points, no overlap, every group has a liberty.
- Superko history begins at the set-up. An active ko cannot be inferred from stones alone, so allow an optional banned point later if problems need it.
- SGF allows set-up changes mid-tree. In version one, start a new study from that point and warn the user, instead of silently altering the record.
- SGF files may contain moves this app forbids. Show them as imported but flag them; do not crash or drop them.
- Colours need not alternate in SGF. Either store a colour per move or refuse such files with a clear message in version one.

**Gap list**

| Need | Today | Change | Size |
|---|---|---|---|
| Start from any position | Missing | `setup` in `Game`; update `positionOf`, `turnOf`, `newGame`; validation | Small |
| Variations | Missing | `study.ts` plus tests | Medium |
| Move navigation and tree | Missing | Cursor, controls, tree view | Medium |
| Position editor | Missing | Edit mode on the board | Small to medium |
| SGF | Missing | Adapter outside `src/go`, or library-free inside it | Medium |
| Marks, heat map, crop | Partial | Extend `BoardView` | Medium |
| Analysis data | Missing | One `Analysis` type and an engine adapter | Medium to large |
| Explanations | Missing | Facts, templates, checks | Large |
| Library and progress | localStorage only | IndexedDB, versioned records, export | Medium |
| Friend games from a position | Missing | Validate `setup` in `rooms.ts` | Small, optional |

### Gaps
- Sizes are judgement, not measured estimates.
- Tree speed on very large SGF files was not tested.

## 7. Minimum version and build order

### Takeaway
The smallest useful product is: open or set up a position, try moves, play it out against the computer, retry, and save it. Automatic mistake detection should wait for a strong analysis engine, because wrong grading would teach wrong lessons.

### Cited Findings
- Even strong networks and shallow searches mislabel some moves, as the measurements in section 3 show — [Web KaTrain](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#which-network-reviews)
- The current engine is Monte Carlo search with at most 60,000 random playouts and a 5-second limit, offered on 9x9 and 13x13 — `src/ai/engine.ts`, `src/screens/ComputerScreen.tsx`

### Inferences
**Suggested phases**

| Phase | Delivers | Depends on |
|---|---|---|
| 0. Foundations | `setup`, study tree, tests for turn order, captures and ko from set-ups | Nothing |
| 1. **Minimum version** | Position editor, navigation, branches, play on from here, retry, SGF import/export, local library, hand-written scenarios with checked answers and comments | 0 |
| 2. Analysis | KataGo adapter, territory overlay, best lines, stored analysis, "unclear" state | 0, engine choice |
| 3. Practice from mistakes | Game review, up to three key moments, try-again drill, guess the move, hint ladder | 1, 2 |
| 4. Review and progress | FSRS scheduling, attempt log, topic success rates, problem rating | 1; better with 3 |
| 5. Explanations | Exact tactics, then group and territory facts, then templates | 2 |
| 6. Optional language layer | Checked rewriting, then limited questions | 5 and a rated test set |

- Exact tactical facts (atari, capture, ladder) need no engine and could ship in Phase 1.
- Phase 4's scheduler can run on hand-made scenarios before Phases 2 and 3.
- Accounts are not needed until learners want to sync between devices.

**Decisions to settle first**
1. Where analysis runs: in the browser, on the server, or on the learner's computer. This drives cost, privacy and Phase 2.
2. Main audience. Beginners need lessons and exact tactics; stronger kyu players need review and drills.
3. Build on the existing app or adapt MIT parts of Web KaTrain. A short code review of that project is worth doing before Phase 2.

**Suggested checks before each phase ships**
- Phase 1: SGF files survive import and export with branches, comments and unknown properties intact.
- Phase 2: orientation and colour perspective verified on asymmetric positions.
- Phase 3: a strong player agrees with most selected key moments.
- Phase 5: near-zero false claims for tactics marked certain; the system stays silent when unsure.

### Gaps
- No user research exists yet on who the learners are.
- Engine hosting cost and device speed belong to the opponent-engine research.
