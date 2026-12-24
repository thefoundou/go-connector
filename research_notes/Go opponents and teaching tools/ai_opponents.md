# Building a library of computer opponents for a Go web app

Research date: 24 December 2026. "Measured" means someone published or I ran a test; "estimate" is marked as such. Repository facts (licence, last push, releases, file sizes) were read directly from the GitHub API or HTTP headers on that date. No weights were downloaded.

**Short version for the report writer**
- The obvious backbone is KataGo: MIT code, permissive weights, superhuman, and it supports the app's exact rules through the `chinese-ogs` preset.
- KataGo's Human SL network is the best source of human-like opponents. A human-like move needs only about one network evaluation, so it can run in the browser or on a cheap CPU server.
- **Human SL rank labels are not reliable strengths.** Most Human SL bots on OGS rate several ranks below their label. An unmerged KataGo pull request gives a measured, evenly spaced ladder from 8d to 14k.
- Full KataGo already runs in the browser in open-source MIT projects, measured on desktop CPUs. Phone and real-GPU browser speeds are not published.

## KataGo: release, networks, hardware, speed, protocol

### Takeaway
KataGo is very active (v1.19.0, 17 Dec 2026), and its strongest networks are now transformers. For this app the useful networks are small or mid-sized (b6, b10, tf2-b10c384, b18) plus the 9x9 specialist; the largest networks matter only for a GPU-backed top opponent.

### Cited Findings
**Release and status**
- Latest release is v1.19.0 (17 Dec 2026). It makes transformers much faster on AMD GPUs and Macs, and convnets 2.2x to 3.4x faster on x86 AVX2 CPUs. — [v1.19.0 release](https://github.com/lightvector/KataGo/releases/tag/v1.19.0)
- Transformer support arrived in v1.17.0 (29 Jul 2026): "generally much stronger given the same compute cost". — [v1.17.0 release](https://github.com/lightvector/KataGo/releases/tag/v1.17.0)
- Backends: CUDA/TensorRT (NVIDIA), ROCm (AMD), ONNX/OpenVINO/DirectML (Intel and others), OpenCL, Metal (Mac), Eigen (CPU). — [v1.19.0 release](https://github.com/lightvector/KataGo/releases/tag/v1.19.0)

**Main networks** (Elo is KataGo's own self-play scale on the training site, not human ranks)

| Network | Elo | Download | Notes |
|---|---|---|---|
| kata1-tf3-b11c768-s12652M (3 Dec 2026) | 14633.8 ± 16.1 | 262.0 MB | strongest confidently rated |
| kata1-tf3-b10c512-s3203M (25 Aug 2026) | 14171.0 ± 12.7 | 94.3 MB | |
| kata1-tf2-b10c384-s2941M | 13710 | 38.2 MB (19 MB in half precision) | small transformer |
| kata1-b18c384nbt-s9996604416 | 13624 | 97.9 MB (49 MB in half precision) | convnet |
| g170e-b10c128 | not looked up | 5.6 MB as served by Web KaTrain | old small net |
| g170-b6c96 | not looked up | 3.8 MB | old tiny net |

— Elo for the first two: [network list](https://katagotraining.org/networks/); Elo for the next two and all half-precision/small sizes: [Web KaTrain engine doc](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md) and [README](https://github.com/Sir-Teo/web-katrain#models); full sizes from HTTP headers on [media.katagotraining.org](https://katagotraining.org/networks/)

**Special networks** — all from [Extra Networks](https://katagotraining.org/extra_networks/) (sizes from HTTP headers)
- **9x9 specialist** `kata9x9-b18c384nbt-20231025` (97.9 MB): "likely one of the strongest" for 9x9 even against newer nets; not expected to work on other sizes. It has rated up to 200 Elo above the then-current main nets in fast 9x9 tests, with large caveats. — [9x9 release notes](https://github.com/lightvector/KataGo/releases/tag/v1.13.2-kata9x9)
- **Lionffen b6c64** (2.2 MB): very small, **19x19 only**, may match historical 10-block nets at equal visits, weak on very large dragons and capturing races.
- **Lionffen b24c64** (4.8 MB): may compete with old 15-block nets; tuned for head-to-head play and described as fragile when behind.
- **Rect15 b20c256**: trained on boards up to 15x15, so it covers 13x13; far less trained than the main nets.
- **Human SL** `b18c384nbt-humanv0` (99.1 MB): see next section.
- No 13x13-specialised net is listed.

**Measured speed: CPU**
- Intel i5-14600K, 14 threads, 19x19, visits/s after the December 2026 optimisation: g170-b10c128 ~1,700; b18c384nbt ~139; small transformer b10c384 ~118; tf3-b11c768 ~17. Peak memory: 649 MB, 260 MB and 882 MB for the last three. — [KataGo PR 1297](https://github.com/lightvector/KataGo/pull/1297)

**Measured speed: Apple Silicon (Metal), 19x19**

| Machine | b18c384nbt | tf3-b11c768 | tf2-b10c384 |
|---|---|---|---|
| M4 Max, 40-core GPU, 16 threads, search visits/s | 727 | 231 | not given |
| M1, 8-core GPU, 16 threads, search visits/s | 124 | not given | not given |
| M4 Max, raw evaluations/s at batch 1 / 32 | 222 / 710 | 112 / 201 | 320 / 999 |
| M1, raw evaluations/s at batch 1 / 16 | 61.8 / 102.7 | 24.7 / 28.4 | 100.5 / 136.2 |

— [KataGo PR 1292](https://github.com/lightvector/KataGo/pull/1292) (30 Nov 2026; tested only on these two rented machines)
- M4 Pro with a tf3-b11c768 net: about 54 to 58 visits/s before PR 1292. — [KataGo PR 1270](https://github.com/lightvector/KataGo/pull/1270)

**Analysis engine protocol** — [Analysis_Engine.md](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md)
- Run `katago analysis -config C -model M [-human-model H]`. One JSON object per line on stdin and stdout. It is fully asynchronous; replies can arrive out of order and are matched by `id`. The docs name "the backend of an analysis server or website" as an intended use.
- Key query fields: `id`, `moves` (e.g. `[["B","Q4"],["W","D4"]]`), `initialStones`, `rules`, `komi`, `boardXSize`, `boardYSize`, `analyzeTurns`, `maxVisits`, `includePolicy`, `includeOwnership`, `priority`, `reportDuringSearchEvery`, `allowMoves`/`avoidMoves`, `overrideSettings`. Actions include `terminate`, `terminate_all`, `query_version`, `clear_cache`.
- Replies carry `moveInfos` (move, visits, winrate, scoreLead, prior, humanPrior, pv, order), `rootInfo`, and optional `policy`, `humanPolicy`, `ownership`. Arrays are row-major from the top left; policy arrays have one extra final entry (pass).
- Search parameters must go inside `overrideSettings`; as top-level keys they have no effect.
- **Rules match:** `chinese-ogs` = positional superko, area scoring, no suicide, no tax. `chinese` uses only simple ko, and `tromp-taylor` allows suicide. — [GTP_Extensions.md](https://github.com/lightvector/KataGo/blob/master/docs/GTP_Extensions.md)

### Inferences
- The app's index scheme (`y * size + x`, top left 0) lines up directly with KataGo's row-major policy and ownership arrays.
- Send `chinese-ogs`, and set `whiteHandicapBonus` explicitly: that preset gives White N points in handicap games, which the app may not.
- For CPU use, b10c128 and b18 are the practical choices. The strongest transformer is about 8x slower than b18 on CPU.

### Gaps
- No primary NVIDIA visits/s figures were found for the December 2026 release. Searches returned only Lc0 (chess) numbers.
- No published Elo for these networks specifically on 9x9 or 13x13.

## KataGo Human SL: ranks, configuration, weaknesses, accuracy

### Takeaway
Human SL imitates the *move choices* of players from 20k to 9d, and pros from 1800 to 2023, using one evaluation per move. Its play is usually weaker than its label, most visibly on OGS, and labels below about 15k barely differ in strength. Treat profiles as styles and calibrate strength separately.

### Cited Findings
**What it is**
- Released July 2024 with v1.15.0, trained on "a large number of human games" to predict moves across ranks and periods. — [v1.15.0 release](https://github.com/lightvector/KataGo/releases/tag/v1.15.0)
- Profiles: `rank_20k`…`rank_9d` (modern openings), `preaz_20k`…`preaz_9d` (pre-AlphaZero openings), `proyear_1800`…`proyear_2023`, and pairs such as `rank_5k_1d` for mismatched players. Rank gaps above 9 may be out of distribution. — [gtp_human5k_example.cfg](https://github.com/lightvector/KataGo/blob/master/cpp/configs/gtp_human5k_example.cfg)

**How to configure it**
- Closest imitation: **one visit, full temperature** (sample in proportion to the policy, do not take the top move). This should hold "up to mid-high dan level". Even a few visits of search make it stronger than the profile. — [Human SL guide](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md#human-sl-analysis-guide)
- Recipe through the analysis engine: set `humanSLProfile` and `ignorePreRootHistory: false` in `overrideSettings`, request `includePolicy: true`, and sample `humanPolicy`. To fix passing, use more than 50 visits, pass only if KataGo's top move is a pass, and otherwise exclude pass from sampling. — [Human SL guide](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md#human-like-play)
- Example GTP config: `humanSLChosenMoveProp = 1.0`, `humanSLChosenMoveIgnorePass = true`, temperature 0.85 falling to 0.70 but only for moves below 1% probability, `maxVisits = 40` (used only for pass and resign decisions), and lenient resignation. — [gtp_human5k_example.cfg](https://github.com/lightvector/KataGo/blob/master/cpp/configs/gtp_human5k_example.cfg)
- Lower temperature imitates the *majority vote* of a rank, which removes many blunders and plays stronger. — [same config](https://github.com/lightvector/KataGo/blob/master/cpp/configs/gtp_human5k_example.cfg)
- For human style at higher strength, sample with probability proportional to `humanPrior * exp(utility / λ)` (`humanSLChosenMovePiklLambda`). Smaller λ suppresses bad moves. Only searched moves are suppressed, so the config advises hundreds or thousands of visits plus `humanSLRootExploreProbWeightless`. — [Human SL guide](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md#how-to-get-stronger-human-style-play)

**Known weaknesses**
- Can pass too early at weak ranks; raw net falls short at high dan because it does not read; its win rates and scores are biased in handicap games and after big swings. — [Human SL guide](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md#human-sl-analysis-guide)
- Users on OGS reported beating the "10k" setting while estimating themselves at 18k to 20k (Nov–Dec 2025). Anecdotal. — [OGS thread](https://forums.online-go.com/t/human-like-katago-v1-15-x-models-real-strength/58843)

**Evidence on accuracy, as an opponent: OGS bot ratings**
I read bot accounts from OGS's public player API on 24 Dec 2026. Rating is OGS's `overall` figure.

| OGS account | Label | OGS rating | About |
|---|---|---|---|
| Kata20k-HumanSL | 20k | 599 ± 64 | 26.9k |
| 15k-kgs-humanlike-kata | 15k | 803 ± 68 | 20.2k |
| Kata10k-HumanSL | 10k | 1106 ± 77 | 12.8k |
| 10k-kgs-humanlike-kata | 10k | 1089 ± 70 | 13.1k |
| Kata5k-HumanSL | 5k | 1681 ± 112 | 3.1k |
| 5k-kgs-humanlike-kata | 5k | 1323 ± 68 | 8.6k |
| Kata1d-HumanSL | 1d | 1715 ± 72 | 2.6k |
| 1d-kgs-humanlike-kata | 1d | 1739 ± 71 | 2.3k |
| Kata5d-HumanSL | 5d | 1842 ± 90 | 0.9k |
| KataGo-HumanSL9D | 9d | 2537 ± 108 | 7.5d |

— [OGS players API, is_bot=true](https://online-go.com/api/v1/players/?is_bot=true&page_size=100). The rank column is my conversion with `30 - 23.15 * ln(rating/525)`, from memory of OGS's formula, not checked against a source.

**Evidence on accuracy: a calibrated ladder**
- An **open, unmerged** KataGo PR (last updated 13 Sep 2026) ships 33 configs from 8d to 25k. From 7d to 14k each rung is tuned to about 100 Elo below the next, by λ, over 576 to 1,256 even games per rung. Settings: 40 visits, `winLossUtilityFactor = 0`, main net `kata1-b28c512nbt-s8326494464-d4628051565`, `preaz_<rank>` profiles. — [KataGo PR 1209](https://github.com/lightvector/KataGo/pull/1209)
- Sample λ values: 8d 0.06 (hand-set anchor), 5d 0.1324, 1d 0.1917, 5k 0.216, 10k 0.3725, 12k 0.463, 13k 0.83, 14k 3.4. — [KataGo PR 1209](https://github.com/lightvector/KataGo/pull/1209)
- **From 15k to 25k the ranks are nearly tied**: gaps between neighbours were −1 to +86 Elo, and most were under 50. The author says a real deep-kyu staircase needs another lever, such as temperature. — [KataGo PR 1209](https://github.com/lightvector/KataGo/pull/1209)
- The author warns that changing the main net invalidates the calibration, and that it applies to GTP `genmove`; the analysis engine returns the data but does not make the calibrated choice. — [KataGo PR 1209](https://github.com/lightvector/KataGo/pull/1209)

**Evidence on accuracy, as a rank estimator** (a different question from playing strength)
- Web KaTrain, 48 sides of ranked OGS games (20k to 4d): rank correlation 0.79, median error 2.7 ranks, 31 of 48 within four ranks. — [engine doc, Playing level](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#playing-level)
- A study of about 6,000 OGS games with a Human SL estimator on a KGS-style scale found many pre-2021 double-digit-kyu OGS players looked much stronger than their OGS rank; 2021–2024 was close to the diagonal. — [OGS thread](https://forums.online-go.com/t/quantifying-ogss-rank-deflation-over-time/60048)

### Inferences
- In that OGS sample, eight of ten bots rate about 2 to 7 ranks *below* their label. The two "5k" bots differ by more than five ranks, so configuration matters as much as the profile. Treat this as directional: operators' settings, dates and board sizes are unknown, and one poster says [bot games no longer count for ranking](https://forums.online-go.com/t/quantifying-ogss-rank-deflation-over-time/60048).
- PR 1209 proves even *spacing* among its own bots. It does not prove that its "10k" equals a human 10k.
- For beginners (weaker than about 15k), do not rely on `rank_18k` versus `rank_20k`. Use higher temperature, blending in random or low-ranked moves, handicap, or a deliberately simple engine.

### Gaps
- Human SL accuracy on 9x9 and 13x13: no measurement found. PR 1209's description does not state its board size.
- Exact training data size and sources: not stated in the release notes. Web KaTrain says the net was trained on KGS games; I did not find that in a KataGo source.
- OGS refused (HTTP 403) when I asked for these bots' individual profiles, so game counts and settings are unknown. I did not retry.

## Running networks in the browser

### Takeaway
This is feasible today with MIT-licensed code. Desktop laptops can run Human SL moves in roughly a second or less, and tiny nets at 100 or more visits per second on CPU alone. Phones can probably run small nets, but nobody has published real-phone measurements.

### Cited Findings
**Existing ports**

| Project | Approach | Licence | Status (last push) |
|---|---|---|---|
| [Web KaTrain](https://github.com/Sir-Teo/web-katrain) | Real KataGo C++ in WASM by default; also a TypeScript/TensorFlow.js engine (WebGPU, WASM, CPU). Human SL and KaTrain-style bots included | MIT | very active, 23 Dec 2026; essentially one maintainer; 33 stars |
| [katago-web](https://github.com/JuneKim0712/katago-web) | npm package: KataGo 1.18.1 in WASM plus ONNX Runtime WebGPU | MIT | 16 Dec 2026; 0 stars; young |
| [katago-webgpu](https://github.com/saigo-online/katago-webgpu) | Hand-written WGSL backend with CPU fallback | "other" (not read) | 20 Sep 2026; 3 stars |
| [y-ich/KataGo](https://github.com/y-ich/KataGo) | Early WASM/TF.js port | KataGo-style | last push Jan 2024; stale |
| [GoYomi](https://github.com/KilledByAPixel/GoYomi) | 9x9 teaching game, b6c96 in TF.js, levels tested against GNU Go | **GPL-3.0** | 4 Oct 2026 |
| [go-coach](https://github.com/geekhuashan/go-coach) | Single-thread WASM KataGo, b10 and six Human SL levels, web/iOS/Android | MIT (own code) | 21 Dec 2026 |

**Measured speed, CPU only (WASM)**
- KataGo C++ in WASM, Node, one search thread, shared 4-vCPU x86 machine, visits/s: b6 122 (19x19), ~200 (13x13), ~330 (9x9); b18 3.3 (19x19). — [Web KaTrain native README](https://github.com/Sir-Teo/web-katrain/blob/main/native/README.md#speed)
- Same machine, two threads, b18 at 19x19, visits/s: Chromium 4.5, Firefox 3.9, WebKitGTK 2.5. Start-up with b18 cached: about 1.5 to 2.5 s. — [same](https://github.com/Sir-Teo/web-katrain/blob/main/native/README.md#speed)
- TensorFlow.js WASM, one thread, per evaluation: b6 at 9x9 ~10 ms, at 19x19 ~40 ms; b18 at 9x9 ~260 ms, at 19x19 ~1.1 to 1.3 s. — [Web KaTrain runtime decision](https://github.com/Sir-Teo/web-katrain/blob/main/docs/runtime-decision.md)
- A policy-only "18 kyu" bot (b6, 9x9) replied in 0.16 to 0.28 s per move in the finished app. — [engine doc](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#analysis-modes-and-ai)
- The small transformer is about 4x **slower** than b18 on TF.js WASM (4.1 s against 1.0 s), despite its smaller download. — [engine doc](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#transformer-nets-model-version-17)

**WebGPU**
- Web KaTrain states plainly that no speed has been measured on a real GPU. — [native README](https://github.com/Sir-Teo/web-katrain/blob/main/native/README.md#the-network-on-the-gpu)
- WebGPU ships in Chrome/Edge 113, Firefox 141 and Safari 26. — [web.dev](https://web.dev/blog/webgpu-supported-major-browsers)

**Runtime choice**
- TensorFlow.js: last release 4.22.0, 21 Oct 2024, Apache-2.0. ONNX Runtime Web: 1.31.1, 26 Oct 2026, MIT. — [npm tfjs](https://www.npmjs.com/package/@tensorflow/tfjs), [npm onnxruntime-web](https://www.npmjs.com/package/onnxruntime-web)
- On single-thread WASM the two are level once written alike. ONNX Runtime costs a 3.8 MB gzipped download (7.0 MB for the WebGPU build) against 0.14 MB for TF.js WASM. — [runtime decision](https://github.com/Sir-Teo/web-katrain/blob/main/docs/runtime-decision.md)

**Memory and phones**
- Built-in KataGo uses about 810 MB with b18 and about 500 MB with the small transformer. — [engine doc](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#transformer-nets-model-version-17)
- go-coach's b10 engine: about 12 MB to download, about 83 MiB of WASM memory (measured on an M4 Mac). Its Human SL mode downloads about 98 MB. It adapts from 4 to 64 visits by timing the device's first move. Tests used simulators and emulators; **real phones were not verified**. — [LOCAL_KATAGO.md](https://github.com/geekhuashan/go-coach/blob/HEAD/docs/LOCAL_KATAGO.md)
- Web KaTrain's developer reported testing on an iPhone where it "works well" (27 Jan 2026), after an earlier crash report. No numbers. — [OGS thread](https://forums.online-go.com/t/web-katrain-browser-based-katrain-clone-with-in-browser-katago-analysis-webgpu-wasm/59096)

**Deployment constraints**
- Threaded WASM needs `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. — [katago-web README](https://github.com/JuneKim0712/katago-web#browser-requirements--headers-coop--coep)
- The Human SL file's host sends no CORS headers, so browsers cannot fetch it directly; the app must host its own copy. — [engine doc](https://github.com/Sir-Teo/web-katrain/blob/main/docs/engine.md#human-like-moves) (my header request also showed no `access-control-allow-origin`)

### Inferences
- Human SL has the same trunk size as b18, so a one-evaluation move should take roughly 0.3 s (C++ WASM) to 1.2 s (TF.js) at 19x19 on a laptop-class core, and about 0.25 s at 9x9. **Estimate**, from b18 timings.
- Stored in half precision, Human SL should shrink to about 50 MB, as b18 did (98 to 49 MB). **Estimate**.
- Phone guidance (**estimate**): b6 and b10 are reasonable; b18-sized nets risk memory limits and a heavy download, so offer them as opt-in or serve them from the server.
- The cross-origin headers could affect any third-party embeds or images in the app. A single-threaded build avoids them.

### Gaps
- No published real-phone or real-GPU browser benchmarks. This needs testing on target devices before committing.

## Server-side options: KataGo behind Node, concurrency, cost

### Takeaway
One long-running KataGo analysis process behind Node fits the design, and a CPU server is enough for Human SL and moderate-strength play. A GPU is needed only for many simultaneous strong games or fast full-game review.

### Cited Findings
- The analysis engine is asynchronous and batches across positions and games; `numAnalysisThreads` sets how many positions run at once, and `priority` orders them. — [Analysis_Engine.md](https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md)
- Existing wrappers: [stubbi/katago-server](https://github.com/stubbi/katago-server) (Rust REST API, MIT, pushed 20 Dec 2026, Docker images) and Web KaTrain's dependency-free Node WebSocket bridge, [katago-bridge.mjs](https://github.com/Sir-Teo/web-katrain/blob/main/scripts/katago-bridge.mjs) (MIT), which includes token and origin checks.
- [gtp2ogs](https://github.com/online-go/gtp2ogs) (MIT, pushed 4 Dec 2026) connects any GTP engine to OGS.

**Prices read 24 Dec 2026**

| Option | Price | Source |
|---|---|---|
| Hetzner CPX32, 4 shared vCPU, 8 GB | from €30.49/month | [Hetzner](https://www.hetzner.com/cloud/regular-performance/) |
| Hetzner CPX42, 8 shared vCPU, 16 GB | from €59.49/month | [Hetzner](https://www.hetzner.com/cloud/regular-performance/) |
| Hetzner CCX23, 4 dedicated vCPU, 16 GB | from €73.49/month | [Hetzner](https://www.hetzner.com/cloud/general-purpose/) |
| Hetzner CCX33, 8 dedicated vCPU, 32 GB | from €117.99/month | [Hetzner](https://www.hetzner.com/cloud/general-purpose/) |
| RunPod RTX A5000 pod | $0.27/hour | [RunPod](https://www.runpod.io/pricing) |
| RunPod RTX 3090 pod | $0.50/hour | [RunPod](https://www.runpod.io/pricing) |
| RunPod RTX 4090 pod | $0.89/hour | [RunPod](https://www.runpod.io/pricing) |
| RunPod serverless, A4000 class | $0.58/hour while running | [RunPod](https://www.runpod.io/pricing) |

Hetzner prices exclude VAT, are for the cheapest location (Helsinki), and are much higher in the US (CPX41, 8 vCPU: €120.99).

### Inferences
- An always-on GPU pod costs about $197/month (A5000) to $650/month (4090), from the hourly rates × 730.
- Capacity (**estimate**): the i5-14600K does ~139 b18 visits/s. An 8-vCPU cloud server might manage a quarter to a half of that, 35 to 70 evaluations/s. If each user moves every 10 s:
  - Human SL with 2 evaluations per move: roughly 175 to 350 simultaneous games.
  - A 40-visit calibrated Human SL bot: roughly 9 to 17 simultaneous games.
  - A 400-visit strong bot: 1 or 2 games.
- Serverless GPU suits occasional review jobs, but a cold start must load the engine and network, so it is poor for move-by-move play.
- Practical design: spawn once with `child_process.spawn`, keep a map of `id` to promise, cap visits on the server, queue per user, send `terminate` when a game is abandoned, and restart on exit. This also fits the project rule that the server must not trust the browser.
- Loading both a main net and Human SL needs roughly 1.3 to 1.5 GB of RAM on CPU (**estimate** from 649 MB for one b18).

### Gaps
- No measured KataGo throughput on Hetzner or RunPod machines was found. Benchmark with `katago benchmark` before buying.

## Other engines and bots

### Takeaway
Few alternatives add strength; their value is variety. KaTrain's strategies (MIT) give the most distinct *styles* for the least work, and Pachi and GNU Go give authentic older "computer" opponents but are GPL.

### Cited Findings

| Engine | Strength claim | Licence | Status | Where it can run |
|---|---|---|---|---|
| [Pachi](https://github.com/pasky/pachi) | README: ~KGS 7d on 9x9. On 19x19: 4d (5–15k playouts, darkforest dcnn), 3d (default dcnn), 2k (MCTS only, 5–10k playouts) | GPL-2.0 | v12.90, 15 Apr 2026; active | server; no browser port found |
| GNU Go 3.8 | ~5–7k on 9x9 ([Wikipedia](https://en.wikipedia.org/wiki/GNU_Go), uncited) | [GPL-3.0](https://en.wikipedia.org/wiki/GNU_Go) | last stable [Feb 2009](https://ftp.gnu.org/gnu/gnugo/) | server; Emscripten port [gnugo.js](https://github.com/dna2ai/gnugo.js) (one release, 2021) |
| [Leela Zero](https://github.com/leela-zero/leela-zero) | superhuman with GPU | GPL-3.0 | last release Apr 2019, last push May 2024 | server; superseded by KataGo |
| [Fuego](https://sourceforge.net/projects/fuego/) | MCTS; amateur level | LGPL-3.0 per SourceForge | appears dormant | server |
| [Michi](https://github.com/pasky/michi) | often beats GNU Go on 9x9 on an old laptop; ~2 stones weaker than GNU Go on 19x19 | MIT per README | 2018 | 540 lines of Python; easy to port |
| [KaTrain AIs](https://github.com/sanderland/katrain) | calibrated about 18k to 4d | MIT code (fonts and icons differ) | active, 17 Dec 2026 | logic ported to TypeScript in Web KaTrain |

- KaTrain styles: Calibrated Rank, Simple (settles territory), ScoreLoss, Policy, Weighted, Local, Tenuki, Territory, Influence, KataJigo (aims to win by half a point), AntiMirror, Human-like, Historical Pro. — [KaTrain README](https://github.com/sanderland/katrain#ais)
- KaTrain's style bots have published Elo grids, and a table mapping Elo to ranks (e.g. 10k = 493, 1k = 1071, 3d-equivalent = 1264). — [constants.py](https://github.com/sanderland/katrain/blob/main/katrain/core/constants.py)
- The calibrated bot picks from a limited random subset of moves, was tuned in 2020 partly against GNU Go and Pachi, and is "a bit tenuki happy". — [README](https://github.com/sanderland/katrain#ais), [issue 74](https://github.com/sanderland/katrain/issues/74)
- **Reality check from OGS (24 Dec 2026):** GNU Go accounts range from 1014 to 1782, roughly 15k to 2k by the conversion above. `60b Katago 1 playout` and `kata-6b` (visit count unknown) both sit near 2440, about 6.5d. — [OGS players API](https://online-go.com/api/v1/players/?is_bot=true&page_size=100)
- OGS bots for near-beginners exist: `amybot-beginner` was tuned to about 22k by varying reading depth and adding evaluation noise. — [OGS thread](https://forums.online-go.com/t/20k-30k-bots-on-ogs/51239)
- GoYomi's yardstick: GNU Go 3.8 at top level lost all 20 games to its mid-level "River", a b6 KataGo net. — [GoYomi README](https://github.com/KilledByAPixel/GoYomi#how-strong-is-it)

### Inferences
- The app already plans OGS support, so OGS bots are a ready-made extra library that needs no hosting. Availability depends on their operators.
- Leela Zero and Fuego add little beyond nostalgia. GNU Go is the more interesting retro opponent, because it plays rule-based Go with recognisable mistakes.

### Gaps
- Fuego's last release date and gnugo.js's true licence: its npm entry says MIT, but it is built from GNU Go, which is GPL. Treat it as GPL.
- Which OGS bots are online now was not checked.

## Making a strong engine play weaker, and calibrating it

### Takeaway
Sample human-like moves for *style*, use λ or temperature for *strength*, and use visits only for the top levels. Then calibrate with your own round-robin on each board size, anchored to at least one bot with a known human rating.

### Cited Findings
- **Few visits alone does not make a beginner bot.** A one-visit 60-block KataGo account rates about 6.6d on OGS. — [OGS players API](https://online-go.com/api/v1/players/?is_bot=true&page_size=100)
- Human SL with λ gives about 100 Elo per step from 7d to 14k. — [PR 1209](https://github.com/lightvector/KataGo/pull/1209)
- Restricting choice to a random subset of moves ("blinded policy") gives rank-like strength. — [KaTrain README](https://github.com/sanderland/katrain#ais)
- Score-loss selection chooses moves by expected points lost. — [KaTrain README](https://github.com/sanderland/katrain#ais)
- GoYomi's lower levels use the raw network without search and looser sampling; each level beat the one below in 7 to 9 games of 10. — [GoYomi README](https://github.com/KilledByAPixel/GoYomi#how-strong-is-it)
- v1.19.0 adds `visitCapContempt`, which models the opponent as an engine limited to a few visits and exploits it; useful for handicap play against weaker people. — [v1.19.0 release](https://github.com/lightvector/KataGo/releases/tag/v1.19.0)
- An open PR would allow negative λ, deliberately preferring worse human-like moves. — [PR 1262](https://github.com/lightvector/KataGo/pull/1262)
- The KataGo binary includes a `match` command for pools of bots sharing GPU batches. — [KataGo README](https://github.com/lightvector/KataGo#how-to-use)

**Comparison of methods** (last column is my judgement)

| Method | Cost per move | Feels human? |
|---|---|---|
| Human SL sampling at full temperature | 1–2 evaluations | best |
| Human SL + λ | ~40 visits | very good; best measured spacing |
| KaTrain rank / blinded policy | 1 evaluation | fair; odd tenukis |
| Score-loss target | tens of visits | fair; steady small mistakes |
| Limited visits | any | poor; plays like an expert with gaps |
| Random blunders | tiny | poor |
| Handicap or reverse komi | none | opponent stays strong; good for learning |

### Inferences
**Suggested calibration procedure**
1. Play neighbouring levels against each other on 9x9, 13x13 and 19x19 separately, alternating colours. About 600 games per pair gave a ±28 Elo interval in PR 1209; 200 is enough for a first pass.
2. Anchor the scale with GNU Go run locally and with bots that hold OGS ratings.
3. Show names and rough bands ("around 10 kyu"), not exact ranks, and adjust from real users' results: move the band if players near it win far more or less than half.
4. Self-play exaggerates differences; Michi's author says the same of [self-play testing](https://github.com/pasky/michi#understanding-and-hacking).

**Suggested roster**

| Level | 9x9 and 13x13 | 19x19 | Runs in |
|---|---|---|---|
| First games (~25k+) | existing MCTS at very low playouts, or Human SL 20k with raised temperature | Human SL 20k, raised temperature | browser |
| Beginner (~15–20k) | Human SL `rank_18k`, sampled | same | browser or server |
| Casual (~10k) | Human SL with λ ≈ 0.37 | same (PR 1209 rung) | server, or strong laptop |
| Club (~5k) | λ ≈ 0.22 | same | server |
| Strong club (~1d) | λ ≈ 0.19 | same | server |
| Expert (~5d+) | λ ≈ 0.13, or raw b10/b18 policy | same | server |
| Superhuman | 9x9 net on 9x9; b18 with a few hundred visits on 13x13 | b18 or tf3 with a few hundred visits | server; desktop browser with patience |
| Styles | Territory, Influence, Local, Tenuki, Jigo (KaTrain logic) | same | browser or server |
| Eras | `preaz_*` and `proyear_*` profiles, e.g. 1850 or 1990 | 19x19 mainly | browser or server |
| Retro | GNU Go (server, GPL) | same | server |

The λ values were tuned with a specific b28 main net. They are starting points and must be re-measured with any other net, and again for small boards.

### Gaps
- No published calibration of any of these methods against humans on 9x9 or 13x13.

## Licences: code and weights

### Takeaway
KataGo, its official networks, KaTrain and the main browser ports are all permissive: the app can ship or host them, commercially or not, if it keeps the notices. GPL engines are fine to *run on your server*, but sending them to the browser triggers source obligations.

### Cited Findings

| Item | Licence | What it means here |
|---|---|---|
| KataGo code | [MIT-style](https://github.com/lightvector/KataGo/blob/master/LICENSE), with separately licensed bundled libraries | host or ship; include notices |
| kata1 and "KataGo"-labelled networks (includes Human SL and the 9x9 net) | [permissive, MIT-like](https://katagotraining.org/network_license/) | host or ship; include notice |
| g170 networks (b6c96, b10c128) | [CC0](https://katagotraining.org/network_license/) | no conditions |
| Zhizi networks | [separate MIT-style licence](https://katagotraining.org/network_license/) | host or ship; include their notice |
| Community nets (Lionffen, FD3, M2) | [not covered; commercial terms not necessarily specified](https://katagotraining.org/network_license/) | ask the author first |
| KaTrain | [MIT code](https://github.com/sanderland/katrain/blob/main/LICENSE); icons and one font restricted | reuse logic, not assets |
| Web KaTrain, katago-web, gtp2ogs, go-coach | MIT | reuse with notices |
| Michi | [MIT per README](https://github.com/pasky/michi#readme) | reuse with notice |
| Pachi | GPL-2.0 | server use only is simplest |
| GNU Go, Leela Zero, GoYomi | GPL-3.0 | same |
| Fuego | LGPL-3.0 | source for modifications if shipped |
| Kaya, Ogatak | AGPL-3.0 | avoid copying code: it covers network use too |

- GPLv3 text: "Mere interaction with a user through a computer network, with no transfer of a copy, is not conveying." — [GPLv3 text in Leela Zero](https://github.com/leela-zero/leela-zero/blob/next/COPYING)
- Pachi's README says private changes may be used "to have your bot play on the internet", but releasing the program requires releasing source. — [Pachi README](https://github.com/pasky/pachi#licence)

### Inferences
- A GPL engine as a separate server process, spoken to over GTP, sends no copy to users, so the app's own code should not be affected.
- Compiling GNU Go to WASM and serving it *does* give users a copy: you must offer the corresponding source, and tightly linking it with app code raises the question of whether the whole bundle must be GPL.
- Add an in-app "Credits and licences" page carrying KataGo's code and network notices.
- This is a reading of the licences, not legal advice.

### Gaps
- katago-webgpu's exact licence terms were not read.

## Improving the existing MCTS versus adopting KataGo

### Takeaway
Classical improvements would make the current engine a better mid-level bot, but cannot approach even a tiny KataGo net. Keep it as a beginner and offline fallback, and spend the effort on KataGo.

### Cited Findings
**What the current engine is** (from reading `src/ai/engine.ts`)
- RAVE search with random playouts guided only by "capture or escape next to the last move". No pattern matching, no ladder reading, only a mild prior against isolated first-line moves, a new tree each turn and a single thread.

**Measured on 24 Dec 2026** (Node 26, Apple M1 Pro, empty board; my run)
- Raw playouts/s: 28,656 (9x9), 13,505 (13x13), 5,816 (19x19).
- "Medium" (2,000 playouts) took 90 ms on 9x9 and 174 ms on 13x13. "Hard" finished its 60,000 playouts in 2.3 s on 9x9, but hit its 5 s limit on 13x13.
- No strength test was run.

**What classical upgrades have achieved elsewhere**
- Pachi on 19x19: 2k with MCTS and patterns alone, 3d to 4d with a policy network added, at similar playout counts. The network is used only at the root. — [Pachi README](https://github.com/pasky/pachi#how-to-run)
- Pachi also says that at *large* playout counts, the network adds about one stone. — [Pachi README](https://github.com/pasky/pachi#deep-learning)
- Michi (540 lines: 3x3 patterns, capture and atari checks, priors, RAVE) "can often win against GNUGo on 9×9". Its author believed a fast version would reach about KGS 4k on 19x19; a C rewrite reached about GNU Go level at 3.3 s per move. — [Michi README](https://github.com/pasky/michi#readme)
- The smallest KataGo net does far better: GoYomi's b6 "River" beat GNU Go 20–0 on 9x9. — [GoYomi README](https://github.com/KilledByAPixel/GoYomi#how-strong-is-it)

### Inferences
**Expected gains (estimates, not measurements)**

| Change | Effort | Likely gain |
|---|---|---|
| 3x3 patterns and better self-atari rules in playouts | days | large relative to now |
| Michi-style priors at new nodes (captures, patterns, distance to last move) | days | large; mostly 13x13 |
| Ladder reading | days | removes the most embarrassing mistakes |
| Tree reuse between moves, thinking on the opponent's time | small | modest |
| Splitting work across workers | days | modest |
| Training your own tiny policy net | weeks, plus data and a pipeline | pointless while free b6/b10 nets exist |
| Using g170-b6c96 (3.8 MB, CC0) | days, reusing MIT code | far larger than all of the above |

- With all the classical changes, expect roughly GNU Go level on 9x9 (single-digit kyu), and not a good 19x19 opponent.
- The "medium" level uses only about 3% (9x9) to 6% (13x13) of its time allowance on this machine. More playouts would be a free strength gain if a stronger medium is wanted.
- Time limits make strength vary by device. Bots with a stated rank should use fixed visits, not fixed seconds.

**Recommended architecture**
1. **Now, browser:** add KataGo in a web worker with g170-b6c96 (about 4 MB) and b10c128, for all three board sizes. Start by evaluating Web KaTrain's WASM build or katago-web. This should give a much stronger opponent than today's "hard" (probably dan level; to be tested) plus policy-based style bots, with no hosting.
2. **Next, Human SL:** self-host the file, run it in the browser on desktops as an opt-in download, and fall back to the server on phones.
3. **When hosted:** one KataGo analysis process behind Node on a CPU server, for calibrated Human SL levels, stronger play and review.
4. **Later:** a GPU only if usage demands it.

### Gaps
- The present engine's rank is unknown. Playing it against GNU Go or a b6 net would settle it quickly.
- katago-web and Web KaTrain are young, each largely one person's work. Pin versions and keep the engine behind the app's own interface so it can be swapped.
