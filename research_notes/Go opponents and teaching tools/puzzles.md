# Go puzzle collections and building an explained puzzle repository

Researched 24 December 2026. Counts were read from live sites or repositories that day unless marked "per audit".
"Per audit" means the figure comes from [gomagic-glicko's PROBLEM-SOURCES.md](https://github.com/tsenoner/gomagic-glicko/blob/main/docs/PROBLEM-SOURCES.md) and its [problem_sources.json](https://github.com/tsenoner/gomagic-glicko/blob/main/data/problem_sources.json). That is a third-party survey from August 2026, compiled by AI agents. I checked some of its claims directly and say where.
Nothing here is legal advice. Rights questions are reported as uncertain.

## Which collections exist, and what are their data quality, access and terms?

### Takeaway
There are hundreds of thousands of Go puzzles online, but almost none come with a clear licence that allows reuse in any product. The best openly licensed set with explanations is Go Game Guru: about 420 problems, non-commercial and share-alike. Truly public-domain material exists mainly as page scans without explanations.

### Cited Findings

**Summary table**

| Source | Problems | Format | Difficulty | Solutions / wrong branches / explanations | Access | Licence or terms |
|---|---|---|---|---|---|---|
| [Go Game Guru weekly](https://github.com/gogameguru/go-problems) | 420 graded (140 easy, 140 intermediate, 140 hard) plus 2 other | SGF | 3 bands; README calls grading "fairly subjective" | Yes / yes / yes | Git clone | LICENSE file is CC BY-NC-SA 4.0 |
| [Sensei's Library](https://senseis.xmp.net/?SLCopyright) | 2,857 (per audit) | Wiki diagrams, SQL dump | 6-value label; 1,012 are "n/a" (per audit) | Varies by page | Wiki dump (per audit) | Open Content License 1.0; no fee for network access, copyleft |
| [Gokyo Shumyo, 1912 edition, National Diet Library (NDL)](https://dl.ndl.go.jp/info:ndljp/pid/912852) | 520 | Page scans | None; 7 topical sections | Not checked in the scan | IIIF images | Marked "PDM" (Public Domain Mark) in the [manifest](https://dl.ndl.go.jp/api/iiif/912852/manifest.json) |
| [Igo Hatsuyoron, 1914 edition, NDL](https://dl.ndl.go.jp/info:ndljp/pid/1183163) | 183 | Page scans | None; very hard | Not checked in the scan | IIIF images | "PDM" in the [manifest](https://dl.ndl.go.jp/api/iiif/1183163/manifest.json) |
| [OGS puzzles](https://online-go.com/api/v1/puzzles/) | 59,546 | JSON move trees | Rank typed by the author | Move trees with a `has_solution` flag; coverage not sampled | Public REST API | Authors keep ownership; the licence runs to OGS only |
| [goproblems.com](https://www.goproblems.com/article/problemratings) | 48,966 (per audit) | SGF | Elo from attempts | Trees with right and wrong branches by convention; coverage not sampled | [Documented API](https://www.goproblems.com/article/api) | Copyright retained on downloads (per audit) |
| [Tsumego Hero](https://tsumego.com/sets) | 11,866 shown on the site | SGF-based | Ranks 30k to 9d, updated from attempts (per audit) | Community-made solutions for at least some sets; not sampled | Website | No reuse grant found; code is marked "proprietary" |
| [101weiqi](https://www.101weiqi.com/) | 187,587 (per audit) | Web | Numeric level | Not checked | Website | No licence grant (per audit) |
| [tasuki collections](https://tsumego.tasuki.org/) | 5,009 across 10 books | PDF, ASCII text | One rank per book | Positions only | PDFs, [git repo](https://github.com/tasuki/tsumego) | No licence stated |
| [sanderland/tsumego](https://github.com/sanderland/tsumego) | 12,640 (per audit); README says "over 10,000" | JSON | By folder | Not sampled | Git clone | MIT-style text for "the Software" only |
| [schancel/go-problem-sgfs](https://github.com/schancel/go-problem-sgfs) | About 1,477 Guanzi Pu, 348 Xuanxuan Qijing, plus thousands from goproblems.com | SGF | Easy/medium/hard for the goproblems part | Main lines for the classics, per [Tsumego Studio](https://github.com/Mil152/tsumego-studio/blob/main/data/SOURCES.md) | Git clone | Unlicense file; provenance doubtful |
| [GoTools problems](https://lie.math.brocku.ca/gotools/htdocs/download.html) | 40,000, computer generated | Own format | Solver effort, not human (per audit) | Solver output | Download page | Search extract says copyrighted, personal use only |

**Details and checks**
- OGS puzzle records include `puzzle_type`, `puzzle_rank`, `move_tree`, `initial_state`, `has_solution`, `attempt_count` and `solved_count`. — [OGS API](https://online-go.com/api/v1/puzzles/)
- OGS terms say the site "does not claim ownership" of user content. Users grant OGS a sublicensable licence. No licence to third parties appears in the text I read. — [OGS terms](https://online-go.com/docs/terms-of-service)
- MakaGO redistributes about 26,000 crawled OGS puzzles but says it "claims no rights" over them. It reports that a quarter of the pool never left the default rank, so many ranks are unreliable. — [MakaGO licensing](https://github.com/Torakushi/MakaGO/blob/main/LICENSES.md), [README](https://github.com/Torakushi/MakaGO)
- goproblems.com documents its API but calls it "primarily" for internal use and asks people not to abuse it. Its [robots.txt](https://www.goproblems.com/robots.txt) disallows `/api/` for crawlers. — [API page](https://www.goproblems.com/article/api)
- Tsumego Hero's repository has no licence file, and its [composer.json](https://github.com/kovarex/tsumego-hero/blob/HEAD/composer.json) says "proprietary". Its set names include books such as Kano Yoshinori volumes 1-4 and the Segoe Tesuji Dictionary. — [Tsumego Hero collections](https://tsumego.com/sets)
- Tasuki's ten books: Cho Chikun Elementary 900, Intermediate 861, Advanced 792; Gokyo Shumyo 520; Xuanxuan Qijing 347; Igo Hatsuyoron 183; Guanzi Pu 1,107; Shikatsu Myoki 120; Wangyou Qingle Ji 37; Gokyo Seimyo 142. — [tasuki](https://tsumego.tasuki.org/)
- Guanzi Pu counts differ: 1,107 at tasuki against 1,477 in the SGF set. Tasuki's import removes duplicates under board symmetry, which may explain part of the gap. — [tasuki problem README](https://github.com/tasuki/tsumego/blob/HEAD/books/problems/README.md)
- WeiqiHub (BSD-3-Clause code) bundles a large offline puzzle set with topics and ranks. Its README does not say where the puzzles came from. — [WeiqiHub](https://github.com/ale64bit/WeiqiHub)
- go-daily is the closest existing product to this idea: daily puzzles plus an AI coach anchored to curated explanations. Its licence (PolyForm Perimeter) bars competing products. — [go-daily](https://github.com/frank99-owl/go-daily)

**Small sets with permissive or stated licences (originality not verified)**
- `thangldw/igo`, Apache-2.0: 210 training problems in Vietnamese. 89 are reading problems "proven by a minimax reader". — [igo](https://github.com/thangldw/igo)
- `lumenworksco/Go-no-Michi`, MIT: described as having 30 proven puzzles. — [Go no Michi](https://github.com/lumenworksco/-_Go-no-Michi)
- `yanshuran/opentsumego`, MIT: 15 solver benchmark puzzles covering ko, seki-like and race cases, plus 4 endgame puzzles. Its 21,000-puzzle database stays closed. — [OpenTsumego](https://github.com/yanshuran/opentsumego)
- MakaGO's 12 tutorial collections have per-move explanations, under CC BY-NC-SA 4.0. — [MakaGO licensing](https://github.com/Torakushi/MakaGO/blob/main/LICENSES.md)

### Inferences
- OGS and goproblems.com are better treated as places to link to than as sources to copy. OGS cannot pass on rights its uploaders never had.
- Sensei's Library content would be awkward in the app. Copyleft applies to the combined work, and a paid online service looks incompatible with the "no fee for network access" clause.

### Gaps
- BlackToPlay: the front page loads as an app and shows KataGo and OGS links and a price. I found no count, terms or method.
- goproblems.com's exact copyright wording was not seen first-hand. A `/terms` page did not render content.
- I did not open 101weiqi's terms (Chinese site) directly.
- I did not open individual puzzle files, so solution quality in most sets is unmeasured.

## What is the copyright position of the classics, modern editions and popular repositories?

### Takeaway
The old works themselves are widely treated as public domain, but the convenient digital versions usually are not clearly licensed. Several popular repositories contain what look like modern in-copyright books, and their licence files do not settle that.

### Cited Findings

**Classics**
- The NDL marks its 1912 Gokyo Shumyo and 1914 Igo Hatsuyoron scans "PDM". I confirmed this in both manifests. The 1914 edition credits Honinbo Shusai as reviser. — [Gokyo manifest](https://dl.ndl.go.jp/api/iiif/912852/manifest.json), [Hatsuyoron manifest](https://dl.ndl.go.jp/api/iiif/1183163/manifest.json)
- The audit warns that a public-domain position does not make a machine-readable file of it public domain. It calls re-keying from a public-domain scan "the only clean-room route". — [audit](https://github.com/tsenoner/gomagic-glicko/blob/main/docs/PROBLEM-SOURCES.md)
- The audit adds that selecting and arranging problems can itself attract copyright in many jurisdictions. — [audit](https://github.com/tsenoner/gomagic-glicko/blob/main/docs/PROBLEM-SOURCES.md)
- Another curated library takes the similar view that old positions are public domain while scans, typesetting and translations "may carry their own rights". — [baduk-study-material licence](https://github.com/benjaminmantle/baduk-study-material/blob/HEAD/LICENSE.md)
- Publication dates conflict. Tasuki gives 1822 for Gokyo Shumyo; Tsumego Studio gives 1812. — [tasuki source](https://github.com/tasuki/tsumego/blob/HEAD/books/content/gokyoshumyo.tex), [Tsumego Studio](https://github.com/Mil152/tsumego-studio/blob/main/data/SOURCES.md)

**Modern authors**
- Forum members state that Japan extended its term to life plus 70 years in 2018, and estimate Maeda's tsumego would be free around 2045 and Segoe's works around 2042. These are unverified forum estimates. — [OGS forum thread](https://forums.online-go.com/t/are-any-go-books-coming-out-of-copyright/37902)

**Repositories that appear to include modern books without shown permission**
- `sanderland/tsumego`: folders are named after Cho Chikun's encyclopedia (900 + 861 + 792 files), a "Tesuji Great Dictionary" (2,632), Lee Changho, Maeda, Hashimoto Utaro, Fujisawa Shuko, Kobayashi Satoru and Ishida Akira titles. The licence covers "the Software", and credits thank "Original Tsumego authors". — [repo](https://github.com/sanderland/tsumego), [CONTRIBUTORS](https://github.com/sanderland/tsumego/blob/HEAD/CONTRIBUTORS)
- `travisgk/tsumego-pdf`: MIT licence, but it states that the licensing status of the Cho Chikun problems "is unclear" and that solutions came from OGS community members. — [LICENSE](https://github.com/travisgk/tsumego-pdf/blob/HEAD/LICENSE)
- Tasuki's FAQ, asked if publishing is legal, answers "I hope so", noting that only positions are published. It "can't tell" where the Cho Chikun problems came from. — [tasuki FAQ](https://tsumego.tasuki.org/faq/)
- `schancel/go-problem-sgfs`: an Unlicense file sits over folders named `goproblems.com` and `Korean Problem Academy`. — [repo](https://github.com/schancel/go-problem-sgfs)
- The audit says 101books was scraped from 101weiqi through a Tor proxy to avoid IP bans, and that `tasuki2sgf` has no licence. — [audit data](https://github.com/tsenoner/gomagic-glicko/blob/main/data/problem_sources.json)
- Tsumego Studio labels its four classic sets "Public Domain", but its files came through `schancel` and `tasuki2sgf`. — [SOURCES.md](https://github.com/Mil152/tsumego-studio/blob/main/data/SOURCES.md)

**Go Game Guru**
- The repository's LICENSE is CC BY-NC-SA 4.0. The audit found the original site used version 3.0. Both are non-commercial and share-alike. — [LICENSE](https://github.com/gogameguru/go-problems/blob/HEAD/LICENSE), [audit data](https://github.com/tsenoner/gomagic-glicko/blob/main/data/problem_sources.json)

### Inferences
- Record two separate facts per puzzle: the licence claimed on the file, and the provenance of the position. They often disagree.
- The strongest route for classics is to key positions from the NDL scans, solve them again with software, and write new explanations.

### Gaps
- Whether a bare Go position is protected by copyright at all is disputed among players. I found no court ruling or legal authority.
- The effect of public-domain marks outside Japan was not researched.
- I did not find confirmed public-domain scans of Xuanxuan Qijing or Guanzi Pu.

## How can original puzzles be generated?

### Takeaway
Two routes work in principle: mine real games with an engine, as Lichess does, or generate and solve small enclosed positions. Lichess's method transfers well for "only move" checks, but Go needs an added local goal and careful ko handling. I found no published, proven Go equivalent.

### Cited Findings

**Lichess pipeline**
- The puzzle database holds 6,217,718 rated and tagged puzzles under CC0. — [Lichess database](https://database.lichess.org/)
- It was built from 600 million analysed games. Interesting positions were re-analysed at 40 meganodes, then tagged automatically. The work took more than 100 years of CPU time. — [Lichess database](https://database.lichess.org/)
- Every player move in a solution is an "only move", except mate in one. Player votes refine tags and popularity. — [Lichess database](https://database.lichess.org/)
- The generator looks for a sudden jump in the evaluation after an opponent's mistake (win-chance change above 0.6). It keeps a solver move only if it beats the second-best move by more than 0.7 on the win-chance scale. It then extends the line while that holds, drops duplicates, and discards one-move results. — [generator.py](https://github.com/ornicar/lichess-puzzler/blob/master/generator/generator.py)
- The original design included a human review step, scoring quality and estimating rating and topics. — [README](https://github.com/ornicar/lichess-puzzler)
- The generator code is AGPL-3.0, unlike the CC0 data. — [repo](https://github.com/ornicar/lichess-puzzler)

**Go generation**
- `cameron-martin/tsumego-solver` generates puzzles by drawing a random enclosed area, filling it with random stones, and keeping positions where the solver proves a result with either side moving first. That confirms status, not that the first move is unique. It has no licence file. — [validation.rs](https://github.com/cameron-martin/tsumego-solver/blob/HEAD/src/generation/validation.rs), [candidate.rs](https://github.com/cameron-martin/tsumego-solver/blob/HEAD/src/generation/candidate.rs)
- GoTools problems were also "randomly generated on a computer". — [Pratola and Wolf](https://ar5iv.labs.arxiv.org/html/cs/0302002) (search extract)
- AI Sensei sells a training mode that turns mistakes in a user's own games into drills. — [AI Sensei](https://ai-sensei.com/news/9aN5r) (search extract)

**Language models as puzzle authors**
- Tsumego Bench, run by the goproblems.com maintainer's GitHub account, asks models for ten original life-and-death problems with full trees, then has a human review them. — [Tsumego Bench](https://github.com/adum/tsumegobench)
- I tallied the eight runs dated 24 September to 22 December 2026 (75 reviewed problems, one reviewer per run). 66 were judged valid, but only 33 were valid, realistic, original and "well pathed" together. Weak solution trees were a common failure. — [run evaluations](https://github.com/adum/tsumegobench/tree/HEAD/runs)

### Inferences
What carries over from Lichess to Go:
- Trigger on a large swing after a real mistake, then require a wide gap between the best and second-best move at every solver turn.
- Use a local measure as well as win rate: change in ownership of the target group, plus score lead.
- Drop near-duplicates under the 8 board symmetries and colour swap.
- Let player attempts set ratings, and votes set quality.

What does not carry over:
- Go often has several correct first moves or move orders. Accept every move that reaches the best result class instead of forcing uniqueness.
- A winning move elsewhere can hide a local problem, so the search must be limited to a region.
- There is no checkmate. Stop lines when life, death, seki or ko is settled.

A practical pipeline:
1. Take games whose records you may use, or self-play games from your own engine.
2. Find mistakes with a large ownership change in one group.
3. Crop to the local region and frame it.
4. Solve with a dedicated solver where the region is enclosed; otherwise use KataGo at high visits.
5. Reject positions with too many correct first moves.
6. Build refutations, tag, draft explanations, then review by hand.

### Gaps
- No arXiv paper on automatic tsumego generation surfaced in one search. One search is not proof that none exists.
- No yield figures were found for mining Go games, so puzzles per thousand games is unknown.

## How can puzzles be solved and verified, including framing, ko and seki?

### Takeaway
Use an exact solver when the group is enclosed and KataGo when it is not, and require agreement or human review. Neither alone is reliable: open boundaries defeat simple solvers, and KataGo can play elsewhere or misjudge rare shapes.

### Cited Findings

**Solvers**
- Kishimoto and Müller's TsumeGo Explorer (2005) uses df-pn(r), a proof-number search adapted for repeated positions. It handles enclosed problems and outperformed GoTools, the leader for 15 years. — [paper](https://webdocs.cs.ualberta.ca/~mmueller/ps/aaai05-tsumego.pdf) (search extract; the PDF did not load)
- A relevance-zone solver with a pattern table solved 83 of 106 book problems within five minutes each, against 68 with an ordinary table. — [arXiv 2512.21365](https://arxiv.org/html/2512.21365v1)
- The same paper found answers that differ from the book in two problems. It also misjudged rare patterns such as ishinoshita (under the stones), at first giving near-certain wrong values. — [arXiv 2512.21365](https://arxiv.org/html/2512.21365v1)
- `tsumego.js` runs in JavaScript but needs a thick outer wall and about 10-25 interior points. It cannot handle open boundaries. GitHub detects no licence. — [tsumego.js](https://github.com/d180cf/tsumego.js)
- Tsumego Studio (MIT code) has a 60.5 KB Rust/WebAssembly solver for the browser. On 140 easy Go Game Guru problems it matched the first move on 63.6% and proved 45.7%. On 20 intermediate ones the match rate was 40%. These are its own benchmarks, and the set includes non-local problems. — [Tsumego Studio](https://github.com/Mil152/tsumego-studio)

**KataGo on local problems**
- With an otherwise empty board, KataGo tends to prefer a big move elsewhere. In one test its answer changed with the surrounding position. Limiting analysis to the corner helped a 40-block network but not a 20-block one. This was version 1.3.2, so it is old. — [Life in 19x19](https://www.lifein19x19.com/viewtopic.php?p=275428)
- Before special training, KataGo and other bots "almost completely" failed Igo Hatsuyoron problem 120. — [Jane Street blog](https://blog.janestreet.com/deep-learning-the-hardest-go-problem-in-the-world/)
- KataGo's `kata-analyze` offers `allow` and `avoid` move limits and per-point `ownership`. — [GTP extensions](https://github.com/lightvector/KataGo/blob/master/docs/GTP_Extensions.md)

**Framing**
- KaTrain includes a "tsumego frame", ported from Lizgoban. It adds a wall around the problem, fills the rest so the local result decides the game, and can add ko threats for either side. It also returns the region to analyse. — [tsumego_frame.py](https://github.com/sanderland/katrain/blob/HEAD/katrain/core/tsumego_frame.py)

**Ko and seki**
- goproblems.com ranks results when living: clean life, seki, favourable multi-step ko, one-step ko taking first, one-step ko taking second, unfavourable multi-step ko. For killing, clean death is best and seki worst. — [best practices](https://www.goproblems.com/article/bestpractices)
- `gasin/tsumego-spec` (MIT) formally defines Dead < Ko < Alive, treats seki as alive, and values kos by passes and threats. It ships JSON test positions, including bent four and ten-thousand-year ko. — [tsumego-spec](https://github.com/gasin/tsumego-spec), [value guide](https://gasin.github.io/tsumego-spec/reading-results.html)

### Inferences
- Run each candidate at least twice: no outside ko threats, then threats for each side. If the result changes, label it a ko.
- Run KataGo with both colours ahead or level, because a side far ahead may not need the local move.
- Use the tsumego-spec fixtures as regression tests for any solver.
- Under-the-stones, large-eye and seki problems should always get human review.
- Do offline verification with a full-strength engine. A browser solver suits answering moves outside the stored tree.

### Gaps
- I found no recent benchmark of current KataGo networks on framed tsumego by category.
- KaTrain's licence was not checked for reuse of the frame code.

## What makes explanations good, and how can they be produced at scale?

### Takeaway
A good explanation shows the opponent's best reply to each tempting wrong move and names one transferable idea. Language models should put solver-proved lines into words, not work out the answer.

### Cited Findings

**Existing quality and guidance**
- Go Game Guru says most online problems have sparse or low-quality solutions, sometimes with mistakes, and aimed to model good technique through detailed solutions. An 8-dan professional co-maintained the set. This is its own claim. — [Go Game Guru](https://github.com/gogameguru/go-problems)
- Tsumego Bench's guide, adapted from goproblems.com, says to cover plausible mistakes for the target level, not every legal move. A wrong branch is incomplete until it shows the refuting reply. — [authoring guide](https://github.com/adum/tsumegobench/blob/HEAD/docs/authoring-guide.md)
- It says correct lines normally end on the solver's move and wrong lines on the refutation, at the first clear point. Every equally good answer must be accepted. — [authoring guide](https://github.com/adum/tsumegobench/blob/HEAD/docs/authoring-guide.md)
- Its rubric rewards "a recognizable lesson, an instructive wrong idea, and an honestly graded difficulty". — [rubric](https://github.com/adum/tsumegobench/blob/HEAD/docs/evaluation-rubric.md)

**Tagging**
- Tsumego Hero's public tags are a useful reference vocabulary. They include snapback, under the stones, damezumari, oiotoshi, nakade, placement, squeeze, 2-1 point, bent four, the L and J groups, carpenter's square and semeai types. — [Tsumego Hero](https://tsumego.com/sets)
- OGS and goproblems.com use only seven broad categories. — [audit](https://github.com/tsenoner/gomagic-glicko/blob/main/docs/PROBLEM-SOURCES.md)
- Lichess assigns tags with code that inspects the solution line. — [tagger](https://github.com/ornicar/lichess-puzzler/tree/master/tagger)

**Language models**
- In the 2026 TsuGO benchmark, the Gemini-3.1-Pro model scored 80.0 on easy problems when choosing among four moves, but 19.0 on hard problems with no candidates given. — [TsuGO](https://arxiv.org/html/2608.13221)
- Failure types included missing candidate moves, coordinate errors and losing track of the board. — [TsuGO](https://arxiv.org/html/2608.13221)
- A 2026 paper warns that explanations can track a verifier's output without being faithful. Its clearest failure was in code, not Go. — [arXiv 2606.21678](https://arxiv.org/abs/2606.21678)

### Inferences
Suggested explanation format:
1. **Goal:** one sentence.
2. **Key idea:** the shape weakness and technique.
3. **Why it works:** main line plus the strongest resistance.
4. **Why the tempting moves fail:** one refutation and one sentence each, for two to four moves.
5. **Remember:** one rule to reuse, linked to similar puzzles.

How to choose tempting wrong moves: use moves rated highly by a human-style or low-visit network but proved to fail. Later, replace guesses with the wrong moves players actually choose.

How to use a language model safely:
- Give it the position, proved lines, final status and detected tags as structured data.
- Require every claim to cite a node in the tree. Insert coordinates from data, not free text.
- Check automatically that cited moves exist, are legal, and match the stated result.
- Have a dan-level player approve each puzzle before it is marked reviewed.

Rule-based tags are realistic for snapback, throw-in, ladder, net, ko, seki and under the stones, because each leaves a visible capture pattern. Eye-stealing placement and shortage of liberties are fuzzier and need review.

### Gaps
- No controlled study was found on which tsumego explanation styles improve learning.
- No measured error rate was found for language models explaining solver-proved Go lines.
- Reviewer time per puzzle is unknown. TsuGO reports about 60 reviewer-hours for 300 problems, but that covered checking answers, not teaching text ([TsuGO](https://arxiv.org/html/2608.13221)).

## How should difficulty be rated, including at launch?

### Takeaway
Start with an estimated rank that is openly provisional, then let attempts correct it. Rating puzzles from attempts is long-standing practice in Go, not a novelty.

### Cited Findings
- goproblems.com gives each problem and user an Elo rating and treats each attempt as a match. It maps Elo to Go ranks using years of site data. — [problem ratings](https://www.goproblems.com/article/problemratings)
- Lichess does the same with Glicko-2, and publishes the rating deviation. — [Lichess database](https://database.lichess.org/)
- OGS has had an open request for Glicko puzzle ratings since February 2022. — [issue 1694](https://github.com/online-go/online-go.com/issues/1694)
- In a simulation, average difficulty error with random pairing fell from about 250 rating points at 10 attempts per puzzle to 167 at 40 and 107 at 160. About 100 points equals one rank, and 467 means nothing learned. — [gomagic-glicko](https://github.com/tsenoner/gomagic-glicko)
- When puzzles unlocked in a fixed order, error was still 287 at 160 attempts. Refitting all attempts together cut it to about 112. — [gomagic-glicko](https://github.com/tsenoner/gomagic-glicko)
- These are simulated players under ideal assumptions, so real results may be worse. — [findings](https://github.com/tsenoner/gomagic-glicko/blob/main/docs/FINDINGS.md)

### Inferences
- Glicko-2 suits a small app because it tracks uncertainty. Show "about 12k (provisional)" until the deviation is low.
- Seed ratings from solver effort, line length, number of plausible wrong moves, and whether a human-style network finds the move at each rank. Give seeds a high deviation.
- Count only the first attempt, without hints. Mix in some random puzzles so ratings do not depend on a fixed path.
- With few users, a periodic joint refit is more useful than live updates alone.
- For a small app, 40 attempts per puzzle over 500 puzzles needs 20,000 attempts. Expect provisional ranks for a long time.

### Gaps
- No public attempt data for Go puzzles with a reuse licence was found.
- The accuracy of any automatic seed for Go is unmeasured here.

## What data schema should a puzzle use?

### Takeaway
Store puzzles as JSON with a full move tree, a result label on every ending, and separate licence and provenance fields. Treat SGF as an import and export format.

### Cited Findings
- Lichess stores ID, position, moves, rating, deviation, popularity, plays, themes and source game. — [Lichess database](https://database.lichess.org/)
- goproblems.com marks correct endings with `RIGHT` in SGF comments, which is a site convention, not standard SGF. — [best practices](https://www.goproblems.com/article/bestpractices)
- goproblems.com and OGS both hold solutions as branching trees. — [best practices](https://www.goproblems.com/article/bestpractices), [OGS API](https://online-go.com/api/v1/puzzles/)

### Inferences
The proposal below follows the app's conventions: points are `y * size + x`, a pass is -1, black is 1 and white is 2.

```ts
type Result = 'alive' | 'seki' | 'ko' | 'dead' | 'captured' | 'saved' | 'connected' | 'cut'

interface PuzzleNode {
  move: number
  by: 1 | 2
  verdict?: 'correct' | 'acceptable' | 'wrong'   // solver moves only
  result?: Result                                // set on every ending
  ko?: { takesFirst: 1 | 2; steps: number }
  tempting?: number                              // 0 to 1, or observed share of wrong answers
  note?: string                                  // short text tied to this move
  next: PuzzleNode[]                             // first child is the default reply
}

interface Puzzle {
  id: string
  version: number                                // raise when the tree or text changes
  size: number
  black: number[]
  white: number[]
  toMove: 1 | 2
  region: number[]                               // area to show and search
  target?: number[]                              // stones to kill, save or connect
  goal: 'live' | 'kill' | 'capture' | 'save' | 'connect' | 'cut' | 'race' | 'endgame' | 'best-move'
  bestResult: Result
  rules: { suicide: boolean; superko: boolean }
  tree: PuzzleNode[]
  tags: { id: string; source: 'rule' | 'human' | 'model' }[]
  difficulty: { seedRank: string; rating: number; deviation: number; attempts: number }
  explanation: {
    idea: string
    whyItWorks: string
    mistakes: { path: number[]; text: string }[]
    remember: string
    lang: string
    author: 'human' | 'model+human' | 'model'
  }
  verification: {
    method: 'exact-solver' | 'katago' | 'human'
    tool: string
    settings?: string
    checkedAt: string
    reviewer?: string
    status: 'draft' | 'verified' | 'reviewed' | 'flagged'
  }
  source: { work?: string; number?: string; url?: string; derivedFrom?: string; keyedBy?: string }
  rights: { licence: string; attribution?: string; commercialUse: boolean; provenanceNote: string }
  symmetryKey: string                            // same for all rotations, reflections and colour swaps
}
```

- The app needs set-up positions first. Its game model derives the board from moves only, so a puzzle needs an initial position before the moves.
- Keep attempts and live ratings in a separate store, so puzzle files stay static and reviewable.
- `rights` and `source` should be required fields, and the build should fail without them.

### Gaps
- No shared open standard for explained Go puzzles was found beyond SGF and site conventions.

## Which starter set could be assembled first with clean rights, and how large would it be?

### Takeaway
Aim for about 150-300 fully explained puzzles first, made from original solver-verified positions and re-keyed public-domain classics. Go Game Guru could add about 420 more if the app stays non-commercial and accepts share-alike terms.

### Cited Findings
- Gokyo Shumyo's 520 problems split into living 103, killing 71, making ko 90, capturing races 96, oiotoshi 40, connecting 74 and various techniques 46. — [tasuki source](https://github.com/tasuki/tsumego/blob/HEAD/books/content/gokyoshumyo.tex)
- Tasuki rates Gokyo Shumyo about 1 dan and Igo Hatsuyoron about 7 dan. — [tasuki](https://tsumego.tasuki.org/)
- The audit's total for reusable Go problems was 3,982: Sensei's Library 2,857, Gokyo Shumyo 520, Go Game Guru 422, Igo Hatsuyoron 183. It says most are unusable in a paid product. — [audit](https://github.com/tsenoner/gomagic-glicko/blob/main/docs/PROBLEM-SOURCES.md)

### Inferences

| Batch | Approximate size | Rights | Work needed | Level |
|---|---|---|---|---|
| A. Original teaching puzzles, hand-made or generated, then solver-verified | 100-200 | Yours | Create, verify, explain, review | 30k-10k |
| B. Gokyo Shumyo, keyed from the NDL scan | 50-100 first, up to 520 | Public Domain Mark on the scan | Key, solve again, write new text | About 5k-3d |
| C. Go Game Guru, kept as a separate pack | About 420 | CC BY-NC-SA | Import SGF, credit, keep share-alike | Easy to hard bands |
| D. Igo Hatsuyoron, keyed from the NDL scan | Up to 183 | Public Domain Mark on the scan | Very hard to verify | High dan; low priority |

- A plus B gives 150-300 explained puzzles that should work for free or paid use. With C the total is about 570-720.
- If every position in A (200), B (520) and D (183) were completed, the clean set would be about 900. Verification and writing are the limits, not the number of positions.
- The sizes for A and the first part of B are planning estimates, not sourced figures.
- Batch A matters most, since the public-domain classics start too hard for beginners.
- Keep C separable from the start. Mixing it into other puzzle files or adapting its text could spread its share-alike and non-commercial terms.
- Avoid importing `sanderland/tsumego`, `tasuki2sgf`, `schancel`, 101books, or bulk OGS and goproblems.com data unless permission is obtained.
- Asking is worthwhile. OGS collection authors, goproblems.com and Go Game Guru's authors could each grant direct permission.

### Gaps
- Whether the app will be commercial is undecided here, and it determines whether batch C is usable.
- The scans' legibility and the time to key each diagram were not tested.
- The originality of the small MIT and Apache sets listed earlier needs checking before use.
