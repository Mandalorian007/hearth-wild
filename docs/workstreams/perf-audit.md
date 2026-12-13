# Performance audit

Read-only audit of `main` at `b0ab747`. No game file was changed. Line numbers are for that commit.

## Verdict

- **CPU is not the risk.** The game's own work per frame is 0.08–0.26 ms of main-thread CPU (p99 ≤ 0.8 ms, worst single frame 6.9 ms) in every scene. With a 4× CPU throttle every scene still runs above 430 frames a second when uncapped. No frame used more than 8 ms of CPU in any 15 s trace.
- **Allocation is small but not zero.** 2.8–6.1 KB per frame (170–370 KB/s at 60 fps). About 2.8 KB of that is the engine's floor; the hearth and the expedition add 2.3–3.3 KB of their own. Minor collections cost 0.5–1 ms each (worst 4.7 ms at 1×). Retained heap does not grow (≤ 0.4 MB over 22 s, heap 7–9 MB).
- **The GPU is unmeasured.** This run used an Apple M4 GPU, not an integrated-class one. 60 fps on an integrated GPU depends on fill rate (full-screen post, additive lights, soft dabs), which this audit cannot see. See "What this cannot tell".
- The fixes below are therefore mostly hygiene against non-negotiable 7 and insurance for slow phones. Only fix 1 is a per-frame DOM rebuild.

## Method

- Chromium 160 (Playwright, new headless), 1280×720, WebGPU on the host GPU. Flags: `--enable-unsafe-webgpu --use-angle=metal`.
- **Adapter actually used:** vendor `apple`, architecture `metal-3`, `isFallbackAdapter: false` (Apple M4, 10 cores). Not SwiftShader, and not an integrated-class GPU.
- Dev build: `NODE_ENV=development pnpm dev`. Production build: `pnpm build` + `vite preview`. Production has no dev routes, so only the title and the late-game hearth (through "Continue") were measured there.
- Scenes: title; hearth with a fresh save (`?scene=hearth`: day 1, 0 keepers, 1 building); hearth with a late save (the `ideal` campaign from `rules/campaign.ts` written to the save store: day 15, 6 keepers, 17 buildings); map (`?scene=map`); `?scene=expedition&dest=ringworks&stage=1&bot=1`; two Warden stages (`dest=stormfield&stage=3`, `dest=ringworks&stage=2`, both with the bot); befriend (`?scene=befriend&region=stormfield&bot=1`).
- **Headless frame pacing is broken on this machine**: `requestAnimationFrame` fires at 15–23 Hz even on `about:blank`, with 75–145 ms gaps between frames. So frame pacing was not measured. Instead the page ran **uncapped** (`--disable-frame-rate-limit --disable-gpu-vsync`): the frame interval is then the full cost of a frame, and "frames over 16.7 ms" are frames that would have been dropped at 60 Hz.
- The machine was heavily loaded by other jobs throughout (load average 6–29 on 10 cores). Wall-clock tails are therefore noise: the map, which draws nothing, shows the same long frames as the expedition. To separate the game from the machine, a second pass recorded a Chromium trace and read **thread CPU time** of each animation-frame callback, which is not inflated when the process is descheduled.
- Per scene: rAF deltas for 22 s; JS time inside rAF; `Performance.getMetrics` (layouts, style recalcs, heap); `MinorGC`/`MajorGC` trace events; heap after a forced GC at start and end; `ctx.renderer.stats`; 15 s of `HeapProfiler` sampling including objects already collected (dev build), normalised to bytes per frame.
- 4× throttle is `Emulation.setCPUThrottlingRate`. It slows the main thread only, not the GPU process.
- Scripts and raw JSON are in the git-ignored `docs/design/screens/local/perf/`.

## Results

### Frame cost, uncapped, wall clock (dev build unless marked)

`dt` is the time between frames. `>16.7` counts frames out of ~15,000–25,000 in 22 s; under 1% in every row and present on the empty map, so read it as machine noise, bounded above.

| Scene | CPU | fps | dt mean / p95 / p99 / worst (ms) | JS in rAF mean / p95 (ms) | >16.7 / >33 / >50 ms | Minor / major GC (total ms) | Draw calls / sprites |
|---|---|---|---|---|---|---|---|
| Title | 1× | 1030 | 0.97 / 2.2 / 5.4 / 42 | 0.38 / 1.0 | 62 / 2 / 0 | 64 / 7 (43 / 12) | 9 / 67 |
| Title | 4× | 585 | 1.71 / 4.5 / 8.7 / 2469 (one stall) | 0.44 / 3.1 | 33 / 15 / 10 | 129 / 6 (157 / 32) | 9 / 67 |
| Hearth, early | 1× | 815 | 1.22 / 3.6 / 13.1 / 117 | 0.43 / 0.8 | 122 / 36 / 19 | 138 / 5 (179 / 36) | 7 / 115 |
| Hearth, early | 4× | 568 | 1.76 / 6.0 / 13.7 / 130 | 0.64 / 3.3 | 82 / 17 / 6 | 57 / 2 (205 / 10) | 7 / 115 |
| Hearth, late | 1× | 891 | 1.12 / 2.6 / 7.6 / 229 | 0.49 / 1.1 | 83 / 14 / 3 | 68 / 6 (44 / 11) | 8 / 157 (max 177) |
| Hearth, late | 4× | 671 | 1.48 / 4.6 / 11.6 / 108 | 0.59 / 3.3 | 99 / 8 / 4 | 53 / 5 (80 / 29) | 8 / 157 |
| Map | 1× | 834 | 1.20 / 3.5 / 6.7 / 114 | 0.54 / 1.9 | 98 / 6 / 1 | 33 / 7 (18 / 7) | 0 / 0 |
| Map | 4× | 691 | 1.45 / 5.1 / 12.5 / 78 | 0.40 / 3.1 | 91 / 7 / 1 | 42 / 5 (50 / 27) | 0 / 0 |
| Expedition, Ringworks 1 | 1× | 1090 | 0.91 / 1.9 / 4.4 / 39 | 0.48 / 1.3 | 142 / 2 / 0 | 63 / 6 (26 / 8) | 9–10 / 81 (max 121) |
| Expedition, Ringworks 1 | 4× | 930 | 1.07 / 3.8 / 5.9 / 33 | 0.48 / 3.2 | 77 / 0 / 0 | 65 / 6 (96 / 29) | 9–10 / 82 |
| Warden, Stormfield 3 | 1× | 922 | 1.08 / 2.8 / 7.9 / 97 | 0.48 / 1.4 | 79 / 14 / 5 | 65 / 5 (49 / 9) | 9 / 84 (max 121) |
| Warden, Stormfield 3 | 4× | 964 | 1.03 / 3.6 / 6.5 / 39 | 0.42 / 3.1 | 119 / 2 / 0 | 67 / 7 (79 / 22) | 9 / 84 |
| Warden, Ringworks 2 | 1× | 1158 | 0.86 / 1.6 / 3.6 / 57 | 0.47 / 1.2 | 101 / 2 / 1 | 58 / 6 (25 / 9) | 9 / 58 (max 71) |
| Warden, Ringworks 2 | 4× | 667 | 1.50 / 4.9 / 11.0 / 99 | 0.50 / 3.2 | 61 / 9 / 5 | 49 / 3 (86 / 16) | 9 / 58 |
| Befriend | 1× | 1017 | 0.98 / 2.4 / 7.5 / 102 | 0.38 / 1.0 | 115 / 8 / 2 | 37 / 7 (32 / 11) | 9 / 32 |
| Befriend | 4× | 654 | 1.53 / 5.1 / 11.2 / 58 | 0.42 / 3.1 | 72 / 12 / 2 | 31 / 5 (94 / 30) | 9 / 32 |
| Title (production) | 1× | 857 | 1.16 / 3.4 / 12.9 / 75 | 0.37 / 0.9 | 138 / 18 / 6 | 42 / 5 (38 / 18) | not exposed |
| Title (production) | 4× | 438 | 2.28 / 6.9 / 18.4 / 162 | 0.68 / 3.3 | 118 / 29 / 12 | 43 / 3 (111 / 22) | not exposed |
| Hearth, late (production) | 1× | 915 | 1.09 / 2.4 / 5.8 / 70 | 0.52 / 1.2 | 120 / 10 / 1 | 116 / 6 (41 / 8) | not exposed |
| Hearth, late (production) | 4× | 618 | 1.61 / 5.4 / 11.7 / 102 | 0.59 / 3.2 | 58 / 12 / 2 | 93 / 3 (138 / 34) | not exposed |

Production and dev builds cost the same per frame. Layouts per frame: 0 in title, hearth and map; 0.15–0.3 in expeditions; 0.6 in befriend (the trust meter).

### Frame cost by main-thread CPU time (dev, 1×, 15 s trace)

This is the table to trust for the game's own cost.

| Scene | rAF CPU mean / p95 / p99 / p99.9 / worst (ms) | Frames > 2 / 4 / 8 ms | Style recalcs per frame | Minor GC n (total, worst ms) | Major GC n (total ms) |
|---|---|---|---|---|---|
| Title | 0.19 / 0.37 / 0.47 / 0.62 / 4.6 | 7 / 2 / 0 | 0.96 | 16 (16.8, 2.0) | 0 |
| Hearth, early | 0.19 / 0.36 / 0.46 / 0.73 / 4.1 | 10 / 2 / 0 | 0 | 19 (14.4, 1.3) | 4 (6.5) |
| Hearth, late | 0.15 / 0.39 / 0.49 / 2.69 / 5.1 | 17 / 3 / 0 | 0.98 | 21 (19.6, 3.9) | 1 (3.5) |
| Map | 0.08 / 0.22 / 0.31 / 0.55 / 4.9 | 12 / 5 / 0 | 0.97 (2 paints per frame) | 8 (11.4, 4.7) | 1 (2.7) |
| Expedition, Ringworks 1 | 0.12 / 0.33 / 0.45 / 0.68 / 6.9 | 13 / 5 / 0 | 0.97 | 25 (16.6, 1.1) | 0 |
| Warden, Stormfield 3 | 0.17 / 0.38 / 0.51 / 1.01 / 5.0 | 10 / 5 / 0 | 0.96 | 24 (13.5, 0.9) | 3 (7.6) |
| Warden, Ringworks 2 | 0.26 / 0.52 / 0.79 / 2.17 / 3.1 | 6 / 0 / 0 | 0.98 | 29 (11.9, 1.6) | 1 (1.8) |
| Befriend | 0.20 / 0.39 / 0.51 / 0.98 / 2.5 | 2 / 0 / 0 | 0.98 | 7 (9.1, 2.6) | 4 (10.5) |

The one style recalc per frame is a running CSS animation (`hw-flicker` on a `.hw-flame` span; the map's stop glow), about 0.03–0.07 ms each. The early hearth has none.

### Allocation (dev, sampled, includes short-lived objects)

| Scene | Bytes per frame | KB/s at 60 fps | Top allocators (bytes per frame) |
|---|---|---|---|
| Map | 2,781 | 167 | Engine only: render-pass `encode` 1,021 + 356 + 251, input `update` 195, renderer `render` 178, `packPostUniforms` 175, `beginFrame` 113 |
| Befriend | 3,244 | 195 | Engine floor, `Stage.field` 213, scene `render` 100 |
| Title | 3,928 | 236 | Engine floor, `fireflies` 335, cover `tree` 277, `Stage.field` 212, cover `render` 207 |
| Hearth, early | 5,095 | 306 | `drawWorld` 1,471 (29%), engine floor, `Stage.pathMarker` 349, `drawGround` 221 |
| Hearth, late | 5,162 | 310 | `drawWorld` 1,522 (29%), engine floor, `Stage.pathMarker` 399, `Stage.field` 112 |
| Warden, Ringworks 2 | 5,281 | 317 | Engine floor, `StageDraw.draw` 570, `pushSprite` 369, `hollow` 331, `strikeSparks` 189 |
| Expedition, Ringworks 1 | 5,713 | 343 | Engine floor, `StageDraw.draw` 799, `hollow` 471, `pushSprite` 309, fx `draw` 272 |
| Warden, Stormfield 3 | 6,125 | 367 | Engine floor, `StageDraw.draw` 832, `pushSprite` 774, `hollow` 328, `pathMarker` 201, `telegraph` 166 |

The engine floor is the map row: about 2.8 KB per frame with nothing drawn. The game-side functions listed contain no object literals in their bodies. The likely source is boxed numbers: the shared sprite-option scratch objects have fields that hold `undefined` between sprites and fractional numbers during them, which makes V8 store each number as a heap object. A Node micro-test supports this only in part (4× more collections with `undefined`-reset fields than with numeric fields), so confirm with the DevTools allocation timeline before and after a fix.

The bot runs add a little allocation that real play does not have (`rules/combat/bot.ts:138,202`).

### Long frames

- Instrumenting `structuredClone`, `localStorage.setItem` and `JSON.stringify` on the late hearth for 30 s: autosave clones took 1.2 + 0.4 ms and 2.6 ms, the write 0.7 ms, for a 9.7 KB save. One 30 s interval callback took 5.7 ms. Nothing else over 1 ms.
- No animation frame used more than 8 ms of CPU in any scene. The wall-clock long frames in the first table are the loaded machine.
- So on this hardware there is no hitch source in steady play. On a device 5× slower the autosave is about 15–20 ms once every 10 s: one dropped frame.

### Boot and bundle

| Measure | Value |
|---|---|
| Atlas bake (`ctx.art.info.bakeMs`, dev) | 515–660 ms typical; 1,050–2,700 ms when the machine was contended or throttled 4× (one sample: 1,567 ms at 4×) |
| Atlas | 835 frames on 2 pages: 4096×3984 and 4096×840 (about 79 MB of RGBA8 texture memory before mipmaps) |
| Ready / first frame, dev | 720–950 ms (bake is about 70% of it) |
| Ready / first frame, production | 690–930 ms; first rAF 670–910 ms |
| `index` JS | 940,272 B (gzip 298,049, brotli 248,620) |
| `renderer` JS | 77,688 B (gzip 25,175) |
| `audio` JS | 24,304 B (gzip 9,483) |
| `gallery` + `audio-scene` JS (dev-only scenes, emitted as lazy chunks) | 10,878 + 4,158 B |
| CSS / HTML | 1,148 / 1,518 B |
| Fonts | woff2 189,300 B; woff fallbacks 201,292 B |

The engine is tree-shaken (no voxel, XR, navmesh, glTF or networking code in the bundle). Vite warns about the 500 kB chunk and about an ineffective dynamic import of `art/index.ts`.

## Ranked fixes

Impact is judged for a slow phone or a weak integrated GPU, since nothing is slow on the test machine. Paths are under `games/hearthwild/`.

| # | Fix | Impact | Where | Lane |
|---|---|---|---|---|
| 1 | The hearth hint chip is cleared and rebuilt every frame while a hint shows. `interact()` calls `hud.setHint('', null, 'plain')` unconditionally, then sets the real hint; `setHint` only gates on its key, so both calls rebuild DOM. Each rebuild also marks the touch layer dirty. Collect the hint in locals and call `setHint` once at the end of `interact()`. Found by reading; not confirmed by a probe. | High (the only per-frame DOM rebuild: nodes, strings, style and layout work every frame near any spot) | `scenes/hearth/index.ts:906`, `:1007`, `:1044`, `:1119-1127`, `:1137`; `scenes/hearth/hud.ts:340-351` | hearth scene |
| 2 | Shared sprite options allocate about 1.5 KB per frame on the hearth and 1.6–2.1 KB per frame on expeditions. Reset numeric fields to numeric sentinels instead of `undefined` (`sortY`, `progress`, `frame`, `tint`), or pass them as plain arguments. | Medium (30% of all hearth allocation; halves the game's share of minor GCs) | `scenes/hearth/index.ts:1834-1851` (`so()`), `:2012` (`drawWorld`), `:1913` (`drawGround`); `scenes/expedition/draw.ts:243`, `:426`, `:581`; `scenes/expedition/fx.ts:114`; `art/stage.ts:775-825` (`pushSprite` reads `opts.x ?? default`), `:375`; `art/effects.ts:21`, `:144`; `art/cover.ts:25,58-64` (15 option literals per title frame) | hearth scene, expedition scene, art |
| 3 | Engine floor of about 2.8 KB per frame in every scene, including an empty one: render-pass `encode` wrappers (about 1.0 + 0.36 + 0.25 KB), `packPostUniforms` (0.17 KB), and input `update()` calling `getGamepads()` every tick (0.16–0.19 KB). Reuse descriptors and poll pads only while one is connected. | Medium (46–100% of each scene's allocation) | engine package, read-only here | engine (request) |
| 4 | `refreshHud` runs at 5 Hz although the sim ticks at 1 Hz, allocating about 250 objects per run with 8 keepers (`nextGoal`, `stockChips`, `warmthProgress`, `ledgerRows` twice, a regex in `hearthLine`), and re-runs `applyGoal`. Run it on the sim tick or when dirty; compute `ledgerRows` once. | Medium | `scenes/hearth/index.ts:604`, `:1726`, `:1750-1753`, `:1762`; `rules/hearth/guide.ts:116,171,194,217`; `rules/hearth/selectors.ts:52,156,238`; `content/lines/hearth.ts:337`; `scenes/hearth/world.ts:505-522` | hearth scene, rules |
| 5 | The touch layer's `MutationObserver` watches the whole HUD and triggers `rescan()` for keyboard and gamepad players too. Observe only in touch mode. | Medium with fix 1 unfixed, low after | `ui/touch.ts:671`, `:811-816` | ui |
| 6 | Autosave runs every 10 s whether or not anything changed (`this.dirty \|\| this.step === null` is always true after the tutorial), and the flow commit runs beside it: two whole-save `structuredClone`s and two synchronous `localStorage` writes per 10 s. Save only when dirty, write once, and schedule it in idle time. | Low here (about 4 ms per 10 s), one dropped frame per 10 s on a slow phone | `scenes/hearth/index.ts:607`, `:365`; `game/flow.ts:466-483` | hearth scene, shell |
| 7 | Expedition HUD writes per frame: test facts (`tx`, `ty`, `nodex`, `nodey` and others) are written as `data-*` attributes on the screen root in production, 0.4–1 times per frame while moving; the goal marker and the off-screen arrow set a template-string `transform` most frames of a Warden fight (0.65 and 0.17 per frame). Gate position facts to dev, and move transforms to quantised custom properties or skip unchanged values. | Low to medium (root attribute changes invalidate style for the whole HUD) | `scenes/expedition/index.ts:954-1012` (`:992-993`); `scenes/expedition/hud.ts:268-273`, `:496`, `:568` | expedition scene |
| 8 | Cap fill-heavy effects for weak GPUs: up to 6 cold lights per telegraph, 21 blight-air dabs and 14 pollen dabs per frame, on top of a full-screen post pass. Add a quality step (fewer lights and dabs) that trips when measured frame time stays high. Unmeasured: needs a real integrated GPU. | Unknown, potentially the highest | `scenes/expedition/draw.ts:411-423`, `:603-613`, `:644`, `FROST_LIGHTS` at `:28`; `art/stage.ts:995-1008` | expedition scene, art |
| 9 | Combat sim allocates a fresh `{x, y}` path marker per sub-step; `Stage.pathMarker` costs 200–400 bytes per frame. Use a scratch object. | Low | `rules/combat/sim.ts:503,508,522`; `art/stage.ts:375` | rules, art |
| 10 | Boot and download: the atlas bake blocks first frame for 0.5–0.65 s on a fast desktop (1.5 s or more at 4×); one 940 kB chunk; dev-only scenes ship as chunks; woff fallbacks double the font payload. Split expedition and befriend code behind dynamic imports, drop the dev chunks and woff files from production, and consider baking the title's frames first. | Low for frame rate, medium for first load on a phone | `art/index.ts` (ineffective dynamic import), build config, `art/sprites.ts` (bake) | art, shell |

Smaller items, in the same order of value:

- Trust hum re-issues `setRate` and `setGain` every frame; return early when trust moved less than 0.01. `audio/index.ts:227-231`, called from `scenes/befriend/index.ts:329`. Lane: befriend, audio.
- `line(id, {…})` with params builds an object, a regex and a closure each frame near a spot. `scenes/hearth/index.ts:973,1024,1056,1082,1093,1122`. Lane: hearth scene.
- Template-string gate keys each frame. `scenes/hearth/hud.ts:326,341`. Lane: hearth scene.
- `canPlace` allocates while carrying a plan. `scenes/hearth/index.ts:1316,1327`; `rules/hearth/core.ts:270,301`. Lane: hearth scene, rules.
- Ungated `root.dataset.*` writes. `scenes/hearth/index.ts:1716-1720`, `:1780-1784`. Lane: hearth scene.
- Befriend: palette string per render (`scenes/befriend/index.ts:454`), veil opacity string during the fade (`:228`), `hasAttribute` reads (`:395-396`). Lane: befriend.
- Touch: `getBoundingClientRect` and template strings per pointer move. `ui/touch.ts:578,581,610`. Lane: ui.
- Keeper tick allocations, which matter for `simulateAway` and resting until morning. `rules/hearth/keepers.ts:322,483`. Lane: rules.
- O(n²) passes over hollows; fine at current counts. `rules/combat/hollows.ts:52-65,234-247,272-304`. Lane: rules.
- Per-event allocations (event emit, sfx options, telegraph specs): acceptable. `rules/combat/core.ts:32-34,222-240`; `rules/combat/boss.ts:112,116,273-290`; `scenes/expedition/index.ts:537-859`.

## Clean

No per-frame problem found in:

- `art/stage.ts` (typed-array y-sort, no string building), `art/effects.ts`, `art/sprites.ts` (bake only).
- `scenes/expedition/draw.ts` and `fx.ts` (scratch objects and pools); the expedition HUD's `sync` (gated and quantised: cooldown sweeps move in 24 or 48 steps).
- `scenes/hearth` update and render outside the items above; `world.ts` helpers; `stepHearth` on non-tick frames; gated HUD setters.
- Map (update polls input, render is one clear), title, story, ending, homecoming (the hearth still renders underneath it).
- Audio has no per-frame hook; music runs on a 150 ms interval (`audio/music.ts:134`).
- `rules/combat` step paths, the RNG, and `line()` without params.
- No `querySelector` in a loop, no layout read in `update` or `render`, no retained heap growth.

## What this cannot tell

- **Integrated-GPU frame rate.** The run used an Apple M4 GPU through Metal. Fill rate, overdraw, the post pass, and two 4096-wide atlas pages on a small shared-memory GPU are all untested. Test on a real Intel UHD or older integrated machine and on a mid-range phone before claiming non-negotiable 7.
- **Real frame pacing.** Headless rAF was capped near 20 Hz by the environment, so no 60 Hz dropped-frame count exists. The uncapped numbers bound CPU cost only.
- **Tail latency.** Other jobs loaded the machine (load average up to 29). Worst-case and p99 wall-clock figures are upper bounds, not properties of the game.
- **GPU-process and compositor time.** CPU throttling and the CPU trace cover the page's main thread only.
- **Real play.** Expeditions were driven by the dev bot with one seed; a late save came from the scripted `ideal` campaign (6 keepers, 17 buildings), not the largest possible hearth. Touch input, a gamepad, and audio output were not exercised.
- **Production draw statistics and bake time** are not exposed without the dev handle.
- **Whether boxed numbers explain fix 2.** The sampler names the functions, not the object type.
