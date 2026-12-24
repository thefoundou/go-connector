# Openings, game records and Go literature

Researched 24 December 2026. Not legal advice. "Checked directly" means the licence file, terms source or live API was read for these notes. Page summaries came through an automated page reader, so re-read any wording that a decision depends on.

**Reuse at a glance**

| Source | Use in the app | Basis |
|---|---|---|
| KataGo opening books (9x9, 8x8, 7x7 and smaller) | Include, with notice | MIT-style licence, checked directly |
| The Great Joseki Compendium (19x19 corners) | Include | CC0 data, checked directly; very new, single author |
| Joe's Go Database, CWI collection | Include with care | Compilers disclaim rights; no formal licence text seen |
| OGS game dump (za3k) | Derive statistics; ask OGS first if not research | Permission wording limited |
| *Shape Up!* (book) | Include or adapt under share-alike | CC BY-SA, confirmed by author in 2015 |
| *The Game of Go* (Smith, 1908) | Include (US) | Public domain in the USA |
| OGS Joseki Explorer | Link; ask before copying | No data licence found |
| Josekipedia, Waltheri | Link only | No reuse terms found |
| Sensei's Library | Link only for now | Official licence page could not be read |
| Learn to Play Go Already! | Link, or adapt non-commercially | CC BY-NC 4.0 |
| Modern commercial books | Recommend and link | In copyright |

## 1. Opening (fuseki) and corner-sequence (joseki) sources

### Takeaway
Two sources are ready to include: KataGo's small-board books (MIT-style) and The Great Joseki Compendium (CC0, 19x19). The best-known human-curated references (OGS Joseki Explorer, Josekipedia, Waltheri) publish no reuse terms that I could find, so treat them as link-only.

### Cited Findings

**KataGo opening books**
- Books exist for 9x9, 8x8, 7x7, 6x6, 6x5, 7x5 and 8x5, each in Tromp-Taylor (area) and Japanese-like versions. The 9x9 books use komi 7 (Tromp-Taylor) and 6 (Japanese-like) and were last updated 2026-02-26. There is no 13x13 or 19x19 book. — [KataGo books](https://katagobooks.org/)
- The licence covers the viewable and downloadable books and lets anyone use, copy, modify, publish and sell them, provided the copyright and permission notice is kept. The rest of the site, including the highlights commentary, is all rights reserved. Checked directly. — [LICENSE.txt](https://katagobooks.org/LICENSE.txt)
- Compressed download sizes, from HTTP headers only: 9x9 Tromp-Taylor 1.41 GB, 9x9 Japanese 1.36 GB, 8x8 Tromp-Taylor 1.21 GB, 7x7 about 0.26 GB each, 6x6 Tromp-Taylor 50 MB. — [KataGo books downloads](https://katagobooks.org/)
- Books are offered as HTML pages online and .tar.gz archives for offline viewing. — [KataGo books](https://katagobooks.org/)
- Positions carry win rates and score estimates. The 2026 update is about 70% larger than the 2024 version. Many deep positions flipped, but the author found no major main line that reversed. — [2026 update post](https://forums.online-go.com/t/katago-9x9-opening-books-update-2026-version/59460)
- The 2024 expansion used GoQuest games: variations seen in at least 5 games received at least 1 million visits, out to 24 ply (reported from a search extract). — [2024 update post](https://forums.online-go.com/t/updated-9x9-opening-books/53623)

**The Great Joseki Compendium**
- It holds 6,280 corner positions and 643 settled lines counted from 1.2 million ranked, even 19x19 OGS games (January 2018 to August 2021). Frequencies are split into 15k-10k, 9k-5k, 4k-1k and 1d+. — [README](https://github.com/jonmoses/the-great-joseki-compendium)
- KataGo scored each position twice, at 250 visits, with different surrounding stones. Sequences leaving one side 4 or more points behind are listed separately as 140 mistakes. — [README](https://github.com/jonmoses/the-great-joseki-compendium)
- Data (`data/`, `sgf/`) is CC0 1.0 and code is MIT. The licence file was checked directly. — [LICENSE-DATA](https://github.com/jonmoses/the-great-joseki-compendium/blob/HEAD/LICENSE-DATA)
- `data/joseki.json` is 3.6 MB, about 0.47 MB gzipped (measured). Fields include counts, frequency per 10,000 corners, yearly trend, win rate, score, point loss of the last move, KataGo's next move and follow-ups. The file loads cleanly and its totals match the README. — [joseki.json](https://github.com/jonmoses/the-great-joseki-compendium/blob/HEAD/data/joseki.json)
- The author's stated limits: nothing was checked against a joseki book; low-visit scores cannot rank lines half a point apart; ladder-dependent lines may be mis-scored; the corner is read in isolation. — [README](https://github.com/jonmoses/the-great-joseki-compendium)
- Maturity: created 15 November 2026, 2 commits, 1 star when checked. — [Repository](https://github.com/jonmoses/the-great-joseki-compendium)

**OGS Joseki Explorer**
- Editing is limited to approved contributors, to avoid vandalism and poor content. — [Launch post](https://forums.online-go.com/t/the-ogs-joseki-dictionary-is-live/22818)
- One request to its endpoint returned JSON without sign-in: description text, category (such as IDEAL, GOOD, MISTAKE, TRICK), next moves, tags and source. The root reported 19,922 child positions. — [OGS joseki API](https://online-go.com/oje/positions?id=root&mode=0)
- The OGS client calls this `/oje/` path a relic of a separate project and says it would be nice to move to the normal API, so its stability is not assured. — [joseki-utils.ts](https://github.com/online-go/online-go.com/blob/HEAD/src/views/Joseki/joseki-utils.ts)
- Listed sources for its positions include commercial books and individual teachers. — [Source list](https://online-go.com/oje/josekisources)
- OGS's terms say it does not claim ownership of user content; users license that content to OGS. The terms grant no licence to third parties that I could find. — [Terms source](https://github.com/online-go/online-go.com/blob/HEAD/src/views/docs/legal.tsx)
- The client code is AGPL-3.0; that covers the code and says nothing explicit about the joseki data. — [LICENSE](https://github.com/online-go/online-go.com/blob/HEAD/LICENSE)

**Josekipedia**
- It is crowdsourced with an edit history. The overview page calls it free to study and contribute to, but the reader found no licence, download or API. — [Overview](https://www.josekipedia.com/info/overview.php)

**Waltheri's pattern search**
- It lists 85,518 games by 2,711 professionals, last updated 2024-06-01, with full-board, corner and manual search. The page shows a copyright notice and no reuse terms or API. (Its own text also says "almost 70,000" games.) — [About](https://ps.waltheri.net/about/)
- It has a separate 9x9 section. — [Waltheri](https://ps.waltheri.net/)

**Others**
- Kogo's Joseki Dictionary is listed by the British Go Association (BGA) as a free file with a large variety of joseki. That is a price, not a licence. — [BGA](https://britgo.org/node/959)
- Forum users say Kogo's draws on the Ishida dictionary and *38 Basic Joseki*, and that compilation copyright could apply. — [Life in 19x19](https://prod.lifein19x19.com/viewtopic.php?p=73640)
- Dinkelhuber, a GPL-3.0 browser explorer for 9x9, covers over 400,000 OGS games with counts, win rates and average ratings per move, filterable by rules, komi and strength. — [Repository](https://github.com/yannikkellerde/dinkelhuber)

### Inferences
- The compendium fits the app well: small enough to ship as a static asset, already split by rank, and its mistakes file suits "why is this wrong?" lessons. Because it is new and from one author, spot-check it with the app's own KataGo before relying on its verdicts.
- The 9x9 books are too large to bundle. A practical route is a one-off offline extraction of the top lines into compact JSON, shipping the licence notice.
- Do not copy the text from the KataGo highlights page; only the books are openly licensed.
- For OGS Joseki Explorer, a "view this position on OGS" link carries little risk. Copying descriptions carries more, given contributors' own rights and book-derived sources.

### Gaps
- No licence statement found for OGS joseki data, Josekipedia, Waltheri or Kogo's. Silence is not permission.
- I did not open a KataGo book archive, so the effort to parse its HTML is unknown.
- Josekipedia's total size and current activity were not established.

## 2. Game-record collections and the legal position

### Takeaway
Large SGF collections are easy to obtain, and the moves of a game are widely treated as facts. Annotations, curated collections and live commercial reuse are different: each can carry rights or liability.

### Cited Findings

**Collections**

| Collection | Size | Format | Terms |
|---|---|---|---|
| [Joe's Go Database](https://pjreddie.com/projects/jgdb/) | 500,000+ professional and top amateur games | SGF, 194 MB tar.gz | Author releases it into the public domain; sources unnamed |
| [CWI (Brouwer)](http://homepages.cwi.nl/~aeb/go/games/) | 90,000+ Japanese professional games, plus 517 9x9 games | SGF, 47 MB tar.gz | Compiler claims no rights and calls the games public domain; some parts derive from GoGoD |
| [OGS dump, 2025](https://za3k.com/ogs/) | About 56 million games, 2013 to 2025-05 | SGF 13 GB, or JSON 43 GB; samples of 1,000 and 100,000 | "Redistributed with permission"; no named licence |
| [OGS dump, 2021](https://za3k.com/ogs/readme.txt) | 27,086,420 games | SGF or JSON | See below |
| [Fox dataset](https://github.com/featurecat/go-dataset) | 21.1 million games, 18k to 9p, 10.6 GB | Archives by rank | Repository marked GPL-3.0; downloaded from the Fox server, no permission statement seen |
| [computer-go-dataset](https://github.com/yenw/computer-go-dataset) | Includes 1,516,031 Tygem 9d games and AI games | Custom text and SGF | No licence declared |
| [GoGoD](https://gogodonline.co.uk/) | 136,000+ games | SGF | Paid, $25; asserts any copyright that applies |
| [Go4Go](https://go4go.net/go/games) | Size not established | SGF | Daily free limit; full set needs a paid subscription |
| [PGD](https://arxiv.org/abs/2205.00254) | 98,043 professional games, 1950 to 2021 | SGF plus AI analysis | Built from Go4Go data; its GitHub repository returned "not found" when checked |

**OGS data in detail**
- The 2021 README says OGS gave permission for the crawl, and that an OGS representative said research use is fine. It advises asking OGS about anything else. — [README](https://za3k.com/ogs/readme.txt)
- The same README says individual players were not asked, chat is excluded, private games are omitted and ranks in the SGF files are likely wrong. — [README](https://za3k.com/ogs/readme.txt)
- The original thread shows OGS steering people to its JSON endpoint and asking to be contacted about bulk downloads. My reading of the first page found no explicit approval of redistribution, which is weaker than the README's account. — [Dump thread](https://forums.online-go.com/t/can-we-get-an-sgf-database-dump/38837)
- In June 2025 OGS asked the crawlers to stop because servers were overloaded, and to coordinate before resuming. — [2025 thread](https://forums.online-go.com/t/2025-ogs-game-dump/56505)

**Legal position on records**
- South Korea: the Seoul High Court (reported September 2024) ruled against the Korea Baduk Association, treating game records as public-domain information anyone may use. — [Asia Business Daily](https://view.asiae.co.kr/en/article/2024090211221928518)
- Japan: game records are generally viewed as factual and unlikely to be protected by copyright. Real-time or same-day commercial reuse has still led to tort liability in shogi cases, and one of these was reported as under further appeal. — [APAA, June 2026](https://apaaonline.org/article/free-use-or-free-riding-recent-cases-on-game-records-in-japanese-chess-shogi/)
- GoGoD's position is that individual records are assumed free of copyright (it calls this strictly untested), while added commentary and collections are copyrightable. — [GoGoD](https://gogodonline.co.uk)
- A Sensei's Library copyright discussion draws the same line: records and positions are facts, but composed problems are creative works (reported from a search extract). — [Sensei's Library forum](https://senseis.xmp.net/?topic=2819)

### Inferences
- Lowest-risk content: bare moves of historical games, plus the app's own commentary.
- Avoid: copying other people's annotations, republishing a paid collection, and relaying live professional games.
- Publishing aggregate statistics from OGS games is safer than redistributing the games, since usernames are personal data. A short message to OGS would settle whether a public, non-research app is acceptable.
- A GPL tag on scraped data does not show that the uploader had rights to grant.

### Gaps
- No US, EU or Chinese court ruling on Go records was found. EU database rights, which can protect collections, were not researched.
- Fox and Tygem server terms were not checked.

## 3. Building an opening explorer

### Takeaway
The standard recipe is to hash each position, reduce it to one canonical orientation, then count moves and results per position. Existing projects show this works from OGS games in a browser.

### Cited Findings
- Zobrist hashing, which combines per-stone random values with XOR, is the general technique for identifying board positions. — [Wikipedia](https://en.wikipedia.org/wiki/Zobrist_hashing)
- The board has 8 rotations and reflections. A database can store all 8, or store one canonical form, for example the minimum of the eight signatures. — [CWI signature notes](https://homepages.cwi.nl/~aeb/go/misc/signatures.html)
- Dyer signatures identify a whole game by moves 20, 40, 60 and 31, 51, 71, which helps remove duplicates. They work poorly on small boards, where games may end too early. — [CWI signature notes](https://homepages.cwi.nl/~aeb/go/misc/signatures.html)
- The compendium's method for corners: take stones in each 9x9 quadrant during the first 100 moves, stop after more than 8 quiet moves, map to one corner and one mirror, and name sides by who played first. It keeps positions seen 50 times and at least once per 10,000 corners in some band. — [README](https://github.com/jonmoses/the-great-joseki-compendium)
- It filters to ranked, even, finished games of 30+ moves with both players in one band, and drops likely bots by name and game volume. It hides win rates below 200 decided games. — [README](https://github.com/jonmoses/the-great-joseki-compendium)
- The author reports about an hour of counting and six hours of KataGo on a laptop. Its build scripts are MIT. — [README](https://github.com/jonmoses/the-great-joseki-compendium)
- SabakiHQ's `sgf` parser and `go-board` JavaScript libraries are MIT and were updated in December 2026. — [sgf](https://github.com/SabakiHQ/sgf), [go-board](https://github.com/SabakiHQ/go-board)

### Inferences
- **Fit with this app:** boards are derived from a flat move list, so an explorer can replay moves, apply the 8 index transforms and look up a key. Keep the transforms pure, in shared rules code.
- **Key contents:** board size, stones, side to move and any ko point. Keep komi and rules as filters, because they change evaluations, especially on 9x9.
- **Mapping back:** store the transform used, so suggested moves can be rotated back. When a position is itself symmetric, merge equivalent moves.
- **Show separately:** popularity, human win rate and engine score. Human win rate reflects who chose the move as well as its quality.
- **Suggested order:** (1) corner explorer from the compendium; (2) 9x9 explorer from a trimmed KataGo book; (3) 13x13 built from filtered OGS games plus engine analysis, since no ready source was found.

### Gaps
- I found no published benchmark for storage or lookup speed at this scale.
- The number of usable 13x13 games in the OGS dump was not measured.

## 4. Strategy and tactics curriculum by level

### Takeaway
Sources broadly agree on order: capture and connection first, then life and death and basic shape, then opening direction, then attack, invasion, counting and endgame value. Rank boundaries are loose and differ by source.

### Cited Findings
- **OGS Learn to Play Go** runs from rules (capture, ko, two eyes) through cutting, ladders, nets, snapback and capturing races. Its four beginner levels add seki, throw-ins, miai, endgame, haengma (how stones move), shape, opening and joseki. Taken from the lesson file names. — [OGS lesson source](https://github.com/online-go/online-go.com/tree/HEAD/src/views/LearningHub/Sections)
- **Go Magic courses**, reviewed by teacher Marco Henkel (published by Go Magic, so not independent) — [Review](https://gomagic.org/go-magic-courses-reviewed-by-a-go-teacher/):
  - 30-20k: rules, atari, ko, nets, snapbacks, cutting and connecting, life and death, corners, territory and influence.
  - 20-10k: common mistakes, opening direction, tenuki, basic endgame, common 3-3 invasions.
  - 10-1k: endgame values, sente, enclosures and corner invasions, attachments, probes.
  - Up to 5d: attachments and probing moves continue.
- **A CC0 community study guide** suggests daily life and death at every level. It would defer joseki memorisation for beginners and joseki dictionaries until dan level. — [baduk-study-material](https://github.com/benjaminmantle/baduk-study-material)
- **Go Magic's reading lists** move from proverbs, opening basics and life and death (20-11k), to joseki, connection, attack and defence, positional judgment and endgame (10-4k), to invasion and reduction, post-joseki play and professional games (3k-1d). — [20-11k](https://gomagic.org/go-literature-going-wide/), [10-4k](https://gomagic.org/go-literature-deep-10k-4k/), [3k-1d](https://gomagic.org/go-literature-road-to-dan-guide-3k-1d/)
- **Kageyama's** *Lessons in the Fundamentals of Go* opens with ladders and nets, then cutting and connecting. The BGA suggests it from about 15k and again at single-digit kyu. — [LibraryThing](https://www.librarything.com/a/36421), [BGA](https://www.britgo.org/node/5364)
- Teachers disagree on order. Robert Jasiek advises against the Elementary Go Series at about 5-10k, while others use it as a core text. — [Life in 19x19](https://lifein19x19.com/viewtopic.php?f=17&t=13336), [recommended reading](https://github.com/benjaminmantle/baduk-study-material/blob/HEAD/docs/recommended-reading.md)

### Inferences
Suggested lesson ladder, synthesised from the sources above; it is not an official syllabus:

| Stage | Core lessons | Best board |
|---|---|---|
| Beginner | Liberties, capture, atari, connection, ko, two eyes, ending a game | 9x9 |
| 30-20k | Ladder, net, snapback, double atari, false eyes, simple capturing races, basic eye shapes | 9x9, then 13x13 |
| 20-10k | Corner-side-centre, extensions, enclosures, good and bad shape, weak groups, simple 3-3 sequences, throw-ins, basic endgame | 13x13, then 19x19 |
| 10k-1d | Direction of play, thickness, attack for profit, invasion versus reduction, ko threats, sente and gote values, rough counting | 19x19 |
| Dan | Sabaki, probes, aji, positional judgment, joseki choice by whole board, precise endgame, AI review | 19x19 |

- Sabaki and influence are introduced earlier in some materials; the table shows where they become a main focus.
- The compendium's rank bands can choose which corner sequences appear at each stage.

### Gaps
- No official rank-by-rank syllabus from the American, British or European associations was found.
- Rank labels are not aligned across servers and associations.

## 5. Recommended books and publication status

### Takeaway
The Elementary Go Series, *Graded Go Problems for Beginners*, Kageyama and Otake recur across lists. All are in copyright, so recommend rather than reproduce them. *Shape Up!* and Arthur Smith's 1908 book are the clearest reusable texts.

### Cited Findings

**Commonly recommended (in copyright)**

| Book | Concepts | Level | Status found |
|---|---|---|---|
| *Graded Go Problems for Beginners* 1-4 (Kano) | Capture, life and death, tactics | [30k to about 15k and stronger](https://britgo.org/node/5363) | [Vol. 1 listed as printed to order](https://readings.com.au/product/9784906574469/graded-go-problems-for-beginners-volume-one--yoshinori-kano--2016--9784906574469) |
| *Go: A Complete Introduction* (Cho) | Rules, tactics, strategy | [Beginner](https://www.britgo.org/node/5363) | [E-book](https://gobooks.com/) |
| *Learn to Play Go* (Janice Kim) | Structured beginner course | [Beginner](https://gobooks.info/bib-difficulty.html) | [Vols 1-3 seen as e-books](https://gobooks.com/) |
| *Opening Theory Made Easy* (Otake) | Twenty opening and shape principles | [Mid-kyu](https://www.britgo.org/node/5364) | Not confirmed |
| *Lessons in the Fundamentals of Go* (Kageyama) | Ladders, nets, connection, study attitude | [About 15k up](https://www.britgo.org/node/5364) | [Kiseido paperback listed](https://www.schweitzer-online.de/en/buch/Kageyama/Lessons-Fundamentals-Go/9784906574285/A19991683/) |
| *Tesuji* (Davies) | Tactical techniques by purpose | [20-10k and beyond](https://www.britgo.org/node/5364) | [E-book, $11.99](https://gobooks.com/) |
| *Life and Death* (Davies) | Standard living and dead shapes | [About 15-5k](https://gobooks.info/bib-difficulty.html) | [E-book, $11.99](https://gobooks.com/) |
| *Attack and Defense* (Ishida, Davies) | Territory, power, attack, invasion | [10-4k](https://gomagic.org/go-literature-deep-10k-4k/) | [E-book, $11.99](https://gobooks.com/) |
| *The Endgame* (Ogawa, Davies) | Counting, sente and gote, tesuji | [10-4k](https://gomagic.org/go-literature-deep-10k-4k/) | [E-book, $11.99](https://gobooks.com/) |
| *Positional Judgment* (Cho) | Fast counting, choosing a plan | [10-4k](https://gomagic.org/go-literature-deep-10k-4k/) | Not confirmed |
| *Joseki Revolution* (Shibano) | AI-era corner sequences | [10-4k](https://gomagic.org/go-literature-deep-10k-4k/) | [Shop listing](https://game-go.shop/go-books/joseki-revolution-overthrowing-conventional-wisdom/) |
| *Invasions & Reductions* (Iwamoto) | Invading and reducing frameworks | [3k-1d](https://gomagic.org/go-literature-road-to-dan-guide-3k-1d/) | Not confirmed |

- SmartGo sells e-books for iPhone, iPad, Mac and Android and as EPUB, marks some titles as out of print on paper, and carries a 2026 copyright date. — [SmartGo Books](https://gobooks.com/)

**Openly licensed or free**
- *Shape Up!* (Matthews and Kim): Charles Matthews confirmed in January 2015, after speaking to his co-author, that it is released under CC BY-SA, and agreed derived works need no permission. — [Life in 19x19](https://www.lifein19x19.com/viewtopic.php?p=177118)
  - A search extract from another thread quotes Matthews saying the work is copyright and mentions a deleted PDF link. A CC licence sits alongside copyright, so this need not conflict; I did not read that thread or establish its date. — [Other thread](https://lifein19x19.com/viewtopic.php?p=96965)
- *Relentless* (Lee Sedol v Gu Li) is free on SmartGo. A community ledger lists it as CC BY-NC-SA 4.0; I did not confirm this with the publisher. — [SmartGo Books](https://gobooks.com/), [ledger](https://github.com/benjaminmantle/baduk-study-material/blob/HEAD/docs/provenance.md)
- *81 Little Lions* (9x9 primer) is a free PDF hosted by OGS. The same ledger lists it as CC BY-NC-ND 4.0, which would allow non-commercial sharing but no adaptation. — [PDF](https://cdn.online-go.com/81_little_lions/Immanuel%20deVillers%20-%2081%20Little%20Lions%20-%20An%20Introduction%20to%20the%209x9%20Board%20for%20Advanced%20Beginners%20-%20Revised%20Edition%20(2019).pdf), [ledger](https://github.com/benjaminmantle/baduk-study-material/blob/HEAD/docs/provenance.md)

**Public domain**
- Arthur Smith, *The Game of Go* (1908): listed as public domain in the USA, with HTML, EPUB and text versions. The author died in 1929. — [Project Gutenberg](https://www.gutenberg.org/ebooks/66632)
- Horace Cheshire, *Goh or Wei Chi* (1911): scanned at the Internet Archive. — [Archive.org](https://archive.org/details/cu31924023392479)

### Inferences
- US works published before 1931 are out of copyright as of 2026, on the usual 95-year rule (general knowledge, not sourced here). That covers Smith and Cheshire in the US. Smith is also likely clear in life-plus-70 countries, given his 1929 death.
- Both books are period pieces. They suit history pages and diagrams of old games better than modern strategy teaching.
- Adapting *Shape Up!* would require attribution and releasing the adapted lesson text under the same licence. Keep it separate from other content.

### Gaps
- Edward Lasker's *Go and Go-Moku* (1934, revised 1960): only an unsourced forum comment says it is public domain. US renewal records were not checked, so treat it as in copyright.
- Korschelt's *Theory and Practice of Go*: the original dates from the 1880s, but I found nothing on the English translation's status.
- Current status of Slate & Shell and Board N'Stones, and Kiseido's own catalogue, could not be confirmed.
- BGA prices date from 2015, and Carlton's bibliography was last updated in 2005, so neither shows current availability.

## 6. Free online teaching resources and reuse terms

### Takeaway
Many good free resources exist, but few permit copying into another app. Plan to write original lessons and link out.

### Cited Findings
- **OGS Learn to Play Go:** lessons are in the AGPL-3.0 client repository. Files in its `assets` folder are excluded from the AGPL and should not be reused without further research. Checked directly. — [LICENSE](https://github.com/online-go/online-go.com/blob/HEAD/LICENSE), [assets licence](https://github.com/online-go/online-go.com/blob/HEAD/assets/LICENSE)
- **Interactive Way to Go (modern remake):** covers rules through basic opening ideas in many languages, with recent activity (November 2026). It was rewritten with Hiroki Mori's permission. GitLab reports no licence for the repository. — [Site](https://way-to-go.gitlab.io/), [repository](https://gitlab.com/way-to-go/way-to-go.gitlab.io)
- **Learn to Play Go Already!:** rules, techniques, whole-board strategy and a glossary, under CC BY-NC 4.0. — [Site](https://learn-go.netlify.app/)
- **Sensei's Library:** the site refused automated access, so its copyright page was not read. A search extract of its forum says contributions are made under the Open Content License. — [Forum topic](https://senseis.xmp.net/?topic=2819)
  - Wikipedia's Go project says that licence is not directly compatible with CC BY-SA. — [WikiProject Go](https://en.wikipedia.org/wiki/Wikipedia:WikiProject_Go)
- **Go Magic:** some courses are free, including rules and 13x13 fundamentals, and the site says about 20% of content will stay free. That is free access, not reuse permission. — [Free content](https://gomagic.org/free)
- **Video:** forum users recommend Nick Sibicky's recorded beginner classes on YouTube, watched oldest first. — [OGS forum](https://forums.online-go.com/t/is-there-a-video-series-for-terrible-beginners/6692)
- **baduk-study-material:** its own guides are CC0, but it also hosts third-party files it flags as unclear, including rebuilt modern problem books. — [Licence](https://github.com/benjaminmantle/baduk-study-material/blob/HEAD/LICENSE.md), [provenance](https://github.com/benjaminmantle/baduk-study-material/blob/HEAD/docs/provenance.md)

### Inferences
- Copying OGS lesson code would bring AGPL duties, including offering source to network users. Using it as a checklist of topics does not.
- CC BY-NC material blocks later commercial use. Avoid building core lessons on it unless the app will stay non-commercial.
- Take only the CC0 guide text from baduk-study-material, not its files in bulk.

### Gaps
- Exact Sensei's Library terms need a person to open its copyright page.
- YouTube channels beyond Sibicky and Go Magic were not verified.
- The American Go Association's *The Way to Go* booklet is described as free, but its reproduction terms were not found.

## 7. How AI changed opening theory and teaching

### Takeaway
The clearest changes are the direct 3-3 invasion becoming normal and the small-knight enclosure losing favour. Fundamentals of reading, connection, and weak and strong groups still stand.

### Cited Findings

**Research evidence**
- A 2023 PNAS study of over 5.8 million professional moves (1950-2021) found decisions improved after superhuman AI appeared, alongside more novel moves. It is observational. — [arXiv](https://arxiv.org/abs/2303.07462)
- A 2025 PNAS Nexus study of nearly 70,000 professional games (2003-2021) found opening choices changed significantly while move diversity fell. — [PNAS Nexus PDF](https://ide.mit.edu/wp-content/uploads/2025/05/pgaf138.pdf?x89601)

**Direct 3-3 invasion of a 4-4 stone**
- DeepMind highlighted it in 2017 as contrary to conventional theory but sound, noting AlphaGo omitted the exchanges humans usually played. — [DeepMind](https://deepmind.google/blog/innovations-of-alphago/)
- A 2017 European Go Federation article explains that leaving out the hane-and-connect exchange is what makes it work, and warns it was too early to discard the 4-4 point. — [EGF](https://www.eurogofed.org/index.html?id=127)
- In OGS amateur games it rose from 301 per 10,000 corners in 2018 to 708 in 2021 (to August). It appears in 1,248 per 10,000 corners at 1d+ against 443 at 15k-10k, and KataGo scores it even. These counts cover the first 100 moves, so not all are early invasions. — [joseki.json, position "X4-4 O3-3"](https://github.com/jonmoses/the-great-joseki-compendium/blob/HEAD/data/joseki.json)

**Enclosures and other shifts**
- For a 3-4 stone, the two-point high enclosure became the bots' favourite and the small-knight enclosure the least favoured, per an experienced OGS author's guide. — [Mark5000's guide](https://forums.online-go.com/t/mark5000s-guide-to-the-opening-v2/19390)
- Shibano's *Joseki Revolution* also examines why the small-knight enclosure declined and the two-space one rose. — [Shop description](https://game-go.shop/go-books/joseki-revolution-overthrowing-conventional-wisdom/)
- The same guide says approaching a 4-4 stone no longer demands a local answer, named fusekis matter less, and splitting moves on the side have largely disappeared. — [Mark5000's guide](https://forums.online-go.com/t/mark5000s-guide-to-the-opening-v2/19390)
- Commenters there caution that bot-style openings need strong reading, so beginners may still do better with corners-sides-centre. — [Mark5000's guide](https://forums.online-go.com/t/mark5000s-guide-to-the-opening-v2/19390)

### Inferences

| Older advice | Suggested current teaching |
|---|---|
| Never invade 3-3 early | Playable early; teach the main lines and the wall it gives away |
| Exchange hane-and-connect at once | Often better held back |
| Always answer an approach | Consider playing elsewhere; compare urgency |
| Small-knight enclosure is the default | Several enclosures work; small knight is still playable |
| Memorise named fusekis | Learn purposes: corners, weak groups, direction |

- "Less favoured by AI" often means a loss of a point or less, which rarely decides kyu games. Lessons should show the size of a loss, not just right or wrong.
- Books written before 2017 remain useful for tactics, life and death, shape and endgame. Flag their joseki and fuseki chapters as dated.

### Gaps
- The bot-preference claims come mainly from an older forum guide. Recheck them with a current KataGo network.
- The PNAS Nexus paper was read at abstract level only, so no specific openings are cited from it.
- No controlled evidence was found on whether AI-style openings help kyu players improve.

## 8. 9x9 and 13x13 material

### Takeaway
9x9 is well served by KataGo's openly licensed book. For 13x13 I found no openly licensed opening source, so the app would have to generate its own.

### Cited Findings

**9x9**
- KataGo's 9x9 book finds four first moves that all appear optimal: 4-4, 5-5 (centre), 4-5 and 3-5. The 3-4 point is doubtful and may lose for Black. — [9x9 highlights](https://katagobooks.org/9x9highlights.html)
- Best play leaves Black about 7 points ahead before komi under area scoring and 6 under Japanese rules. — [9x9 highlights](https://katagobooks.org/9x9highlights.html)
- After a 4-4 opening and White's opposing 4-4, Black needs to attach; taking another 4-4 point favours White. — [9x9 highlights](https://katagobooks.org/9x9highlights.html)
- The author warns that the book covers only main lines and may misjudge deep positions. — [9x9 highlights](https://katagobooks.org/9x9highlights.html)
- Mark5000's principles: favour the centre, use knight's moves to attack, avoid opening on 3-3, value sente, follow quiet moves with active ones, and pick a plan early. — [Principles of 9x9 Go](https://forums.online-go.com/t/principles-of-9x9-go/39306)
- Game sources: CWI has 517 9x9 games, and Dinkelhuber draws on over 400,000 OGS games. — [CWI](http://homepages.cwi.nl/~aeb/go/games/), [Dinkelhuber](https://github.com/yannikkellerde/dinkelhuber)

**13x13**
- One self-described non-expert suggests corners first, then approaches or enclosures, then extensions of 4-5 points. Enclosures are rarer because an approach often doubles as an extension, and 19x19 joseki can change value. — [OGS forum, 2016](https://forums.online-go.com/t/13x13-tips-and-general-guidance/8630)
- Another thread notes how little 13x13 study material exists and argues third-line territory is relatively stronger there. A commenter disagreed. — [OGS forum](https://forums.online-go.com/t/how-to-start-a-game/31280)
- Go Magic has a "Fundamentals of Go on 13x13" course for about 25-20k. — [Review](https://gomagic.org/go-magic-courses-reviewed-by-a-go-teacher/)
- A community 9x9 and 13x13 explorer was announced in 2016 as a beta. I did not check whether it still runs. — [Life in 19x19](https://lifein19x19.com/viewtopic.php?p=200132)

### Inferences
- 9x9 is the best place to launch an opening trainer: the data is openly licensed, strong and complete enough for main lines. Match the app's komi and rules to the book in use, because verdicts shift with both.
- For 13x13, combine move frequencies from filtered OGS games with KataGo analysis of common positions. Label the results as engine-derived.
- 13x13 works well as a teaching bridge, but its opening advice should be presented as guidance rather than settled theory.

### Gaps
- No professional 13x13 collection, book or authoritative guide was found.
- A page reporting KataGo's fair 13x13 komi as about 6.5 could not be opened, so that figure is unverified.
