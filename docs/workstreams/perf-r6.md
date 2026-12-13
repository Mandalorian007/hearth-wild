# perf-r6 log

Branch `ws/perf-r6`, cut from `main` at `8826ef4`. Scope: `_round6.md` → perf-r6.

Files changed: `art/stage.ts`, `art/index.ts`, new `art/stage.test.ts`, new `tests/e2e/perf.spec.ts`,
this log. `art/atlas.ts`, `art/shaders.ts`, `art/ink.ts` and `game/kit.ts` needed nothing.

The measuring scripts and their raw output are in `docs/design/screens/local/perf-r6/`
(git-ignored): `probe.mjs` (the matrix), `journey.mjs` (a session across scenes), `quick.mjs`
(the hearth, one number), `gcs.mjs` (collections in a natural run), `same.mjs` (pictures of two
trees). One trap for whoever measures next: Vite's watcher ignores `.claude/`, so a dev server
in a worktree never picks up an edit. Start it again after every change.

## The short version

- **Frame script time is not the problem.** A frame's update and render take 0.3 to 0.5 ms at
  the median in every scene, and about 1 ms at the 99th percentile on a quiet machine. That is
  3 % of a 60 fps frame. The GPU pass set takes 1.5 to 3.4 ms on the machine measured.
- **A frame allocates 7 to 19 KB**, almost all of it 12-byte heap numbers that V8 makes when a
  fraction crosses a call it did not inline. Arrays, strings and closures per frame: a few, all
  listed under Requests. The young collector runs every two to three seconds and takes about
  0.5 ms (2 ms under 4× throttle); the longest seen in a 30 s run was 8 ms (12 ms throttled).
- **The one large finding: the hearth doubles its allocation once the traveller has been
  anywhere else.** 9 KB a frame on the first visit, 18.4 KB after one road and one meadow, and
  it never comes back down. Cause: each scene hands `Stage.pushSprite` its own shape of options
  object. Past four shapes V8 stops specialising the reads, and every read of a fractional
  field then makes a heap number (about 80 bytes a sprite, 99 sprites at the hearth).
  **This lane's files cannot fix it alone**: the fix is that every caller builds its options
  with one factory. The factory (`spriteOpts()`) is in `art/stage.ts` now; the callers are other
  lanes' files. With the four callers moved over (a 30-line patch, below), the hearth after a
  journey measured **7.5 KB a frame instead of 19.5 KB**, and the first visit 8.0 KB instead
  of 8.9 KB.
- A guard test, `tests/e2e/perf.spec.ts`: four scenes, budget 32 KB a frame and 8 ms of script
  time at the median. It passed 12 of 12 with the machine at a load average of 27, and fails
  when a frame is made to allocate 48 KB more or to take 10 ms.

## 1. Per-frame allocations

### How they were found

The loop is stopped and frames are driven by hand, so a measure covers whole frames. Bytes per
frame is the heap's growth over a batch of frames that starts on a full collection, less the
same round trip with no frames. Attribution is V8's sampling heap profiler, told to keep what
a collection frees. Reading the code for `new`, literals, closures, `for…of`, template strings
and array methods came second: most of what reading finds, V8 removes (escape analysis), and
most of what the profiler finds cannot be seen by reading (boxed numbers).

### What a frame allocates (baseline, `8826ef4`, 600 warm frames, median of 9 batches)

| Scene | Effects Full | Effects Light | On stage |
|---|---|---|---|
| Hearth, early (day 1) | 8,911 B | 8,903 B | 73 sprites |
| Hearth, late save, day | 10,443 B | 10,432 B | 99 sprites, 5 fx |
| Hearth, late save, night | 12,074 B | 12,077 B | 99 sprites, 29 fx |
| Road, 6 Hollows | 16,149 B (12.6 to 19.0 K) | 16,643 B (11.2 to 19.5 K) | 15 sprites, 28 to 59 fx |
| Warden fight | 15,035 B | 14,192 B | 12 sprites, 21 to 50 fx |
| Meadow | 6,869 B | 6,884 B | 2 sprites, 29 fx |

The same matrix on this branch: 8,861 / 8,864, 10,404 / 10,400, 12,064 / 12,089, road 15,201 /
14,710, Warden 14,974 / 14,416, meadow 6,738 / 6,876. That is the same within the spread: this
lane's changes alone neither cost nor save anything that can be measured here. The gain needs
the callers (below).

The engine's own floor is about 3.3 KB a frame of that (input update, the renderer's encode,
`packPostUniforms`): measured with a scene drawing nothing. Not ours to change.

The Effects setting changes only the road, and there only the count of effect sprites, not the
bytes.

Where the early hearth's bytes come from (sampled, bytes per frame): `drawWorld` 1,447, the
engine's input update 1,068, the renderer's encode 986 + 341 + 244, `drawGround` 383,
`pathMarker` 371, `packPostUniforms` 204. All of the game's share is heap numbers.

### The session finding (median bytes per frame, hearth on a late save at night, 99 sprites)

| | Baseline | This branch | This branch + callers patch |
|---|---|---|---|
| Hearth, first visit | 8.9 to 10.3 K | 8.9 to 10.2 K | 8.0 to 9.3 K |
| Road | 10.3 to 15 K | 10.3 to 15.9 K | 10.1 to 15.6 K |
| Meadow | 4.7 to 6.4 K | 4.6 to 6.0 K | 4.5 to 5.9 K |
| Hearth, after that journey | 18.4 to 18.7 K | 19.5 to 19.9 K | **7.5 to 7.8 K** |
| Hearth, later | 17.8 to 18.0 K | 18.9 to 19.1 K | **6.8 to 7.0 K** |

The middle column is about 1 KB worse than the baseline after a journey: the price of the
guard described next, paid only while callers still pass their own shapes. It was judged worth
it because the guard is what makes the right-hand column hold whatever a caller passes later.

### What changed in my files

**`art/stage.ts`**

- `spriteOpts()` and `resetSpriteOpts(o)`, exported (also from `art/index.ts`), with the type
  `SpriteScratch`. One class behind them, so every options object has one layout: every field
  present, every number stored as a double from its first write, `NaN` meaning "not given" for
  `frame` and `sortY`. `SpriteOpts` is unchanged for callers: any object still works.
- `pushSprite` reads one layout only. An options object that did not come from `spriteOpts()`
  is copied into a private scratch first (`adopt`). So a stray literal anywhere (a new scene, the
  title's cover, the gallery) can no longer change how the hot reads compile for everyone else.
- The rare paths moved out of `pushSprite` into `onStage` (a sprite still to paint) and
  `frostTwin` (a companion's frost light). `performance.now()` is read once a frame in `begin`,
  not once per lazy sprite.
- One trap worth knowing, found by bisecting a 700 B/frame loss: `list.key[i] =
  Number.isNaN(sortY) ? y : sortY` made V8 box a number per sprite; the same thing written as two
  stores (`if … list.key[i] = y; else list.key[i] = sortY;`) does not. There is a comment at the
  line.

**`art/index.ts`**: `Backdrops` kept one map keyed by `plate:${id}` and built that string and a
closure on every call, and scenes ask for their ground every frame. Now three maps keyed by the
plain id; a hit allocates nothing. Too small to show in the measure (under the spread), kept
because it is the rule.

**Known items from the brief.** `art/stage.ts`: the hex colours of `dab` and friends were
already cached at `8826ef4` (`hexCache`), and the draw lists are typed arrays made once; what
was left is the above. The fireflies (`art/effects.ts:21`, road-r6's file) allocate nothing of
their own at `8826ef4`: two `dab` calls with constant strings, cached. Nothing to request there
beyond line 11 (below).

### Not done, and why

- **The callers.** Not my files. See Requests 1 to 3; the patch is there.
- **The engine's 3.3 KB a frame.** Not ours.
- **The boxed numbers inside scene code** (`drawWorld`, `drawGround`, `pathMarker`, the road's
  `draw`). They move with V8's inlining decisions, and they fall as a session ages. Chasing
  them one by one is not worth a line of anyone's lane until the shape fix is in and the
  numbers are taken again.

## 2. Frame time

### What was measured, on what

Playwright's headless Chromium with `--enable-unsafe-webgpu --use-angle=metal`, the dev build,
1280×720. The adapter it reports is the machine's own Apple-silicon GPU through Metal: **not
software WebGPU, and not an integrated Intel or AMD GPU.** CPU throttling is DevTools'
`Emulation.setCPUThrottlingRate` at 4. Frames were driven by hand, one per animation frame,
after 600 warm frames; 360 frames per measure.

### Script time of a frame (update + render), ms, quiet machine

| Scene | 1× p50 | 1× p95 | 1× p99 | 4× p50 | 4× p95 | 4× p99 |
|---|---|---|---|---|---|---|
| Hearth, early | 0.3 to 0.4 | 0.7 to 0.8 | 0.9 to 1.0 | 0.2 | 1.8 to 2.1 | 3.2 to 3.3 |
| Hearth, late, day | 0.4 to 0.5 | 0.6 to 0.9 | 0.8 to 1.1 | 0.2 | 1.0 to 1.7 | 3.2 to 3.3 |
| Hearth, late, night | 0.4 | 0.8 to 0.9 | 1.0 to 3.6 | 0.3 | 2.1 to 3.4 | 3.3 to 8.0 |
| Road, 6 Hollows | 0.4 | 0.8 | 1.1 to 1.2 | 0.2 to 0.3 | 2.4 to 2.6 | 3.5 to 17.6 |
| Warden fight | 0.4 | (loaded) | (loaded) | 0.3 | 3.4 | 7.1 |
| Meadow | 0.3 | 0.5 to 0.8 | 0.6 to 1.3 | 0.2 | 2.1 to 2.8 | 6.2 to 9.9 |

Each cell is the range over Effects Full and Light; the two did not differ beyond the spread.
Hearth and road rows are the baseline; Warden and meadow rows are this branch, because the
baseline runs of those two were taken while nine other lanes had the machine (load average over
20) and their tails were worthless (p95 5 to 40 ms with a 0.4 ms median). The Warden's 1× tail
was never caught on a quiet machine.

Under the 4× throttle the median does not rise; a stall of about 3 ms appears at the 99th
percentile instead. That is how the throttle works (it holds the thread back in slices), so
"4× slower" is not what these numbers show.

Frames over 16 ms on a quiet machine: one in 360 on the road at 1× (54 ms, in `update`, not
repeated), four in 360 on the road at 4× with Effects Light (to 37 ms; machine load suspected,
since the Full run beside it had none).

### GPU time (timestamp queries on the machine's GPU, 1280×720)

Mean 1.5 to 3.4 ms a frame, p95 2.8 to 6.7 ms. By pass: scene 0.4 to 2.1 ms, bloom 0.4 to
1.2 ms, composite 0.16 to 0.44 ms. 7 to 10 draw calls a frame, 53 to 189 instances. The
largest single pass is the hearth's scene pass at night (2.1 ms: 99 sprites, 11 lights).

### Collections in a natural 30 s run (baseline, loop running)

| | Young collections | Median | Longest | Total |
|---|---|---|---|---|
| Hearth, 1× | 11 | 0.48 ms | 1.08 ms | 6 ms |
| Hearth, 4× | 8 | 2.1 ms | 3.2 ms | 13 ms |
| Road, 1× | 13 | 0.48 ms | 8.2 ms | 15 ms |
| Road, 4× | 16 | 2.2 ms | 12.1 ms | 46 ms |

No full collection in any of them.

### Boot

Ready in 0.9 to 1.3 s on a quiet machine (the atlas bake is 0.47 to 0.65 s of it). After
ready, 3 to 5 long tasks adding up to 340 to 400 ms, the longest 155 to 176 ms: the sounds
being built on the main thread (`audio/index.ts:159`). The first seconds of play share the
thread with that. Request 6.

### Worst offenders, in order

1. The options shapes at `pushSprite` (Requests 1 to 3): 10 KB a frame at the hearth for the
   rest of the session.
2. The sounds built on the main thread after boot (Request 6): up to 176 ms in one task while
   the first scene is already on screen.
3. The engine's per-frame floor, 3.3 KB.
4. The hearth's scene pass at night on the GPU, 2.1 ms: the only GPU number that would matter
   on a weak GPU, and the one to measure first on a real one.

### What these numbers can show

- Script time per frame is small everywhere, with wide margin: at 0.4 ms a frame, a CPU ten
  times slower still spends a quarter of the frame.
- Allocation per frame, exactly, and where it comes from; that it is steady (no leak: the heap
  returns to the same size after each collection); that collections are short.
- The relative cost of scenes and passes: the hearth at night is the heaviest picture, the road
  the heaviest script.
- That Effects Light does not change script time or bytes; it only thins the effect sprites.

### What they cannot show

- **60 fps on an integrated GPU.** The GPU here is far faster than the target, and this is not
  software WebGPU either. Fill rate, the cost of the light map and bloom at a laptop's native
  resolution, and thermal throttling are unmeasured. The GPU times above are a floor.
- What a player's display does: headless Chromium paces animation frames irregularly (16 to
  117 ms between frames here), so nothing was learned about dropped frames.
- A slow CPU: the throttle holds back the main thread only (not the GPU process, not V8's
  compiler threads) and shows up as stalls, not as a slower median.
- The production bundle: all of this is the dev build (the dev handles that stop the loop are
  not in production, by rule 9). Minified code inlines differently; the bytes will differ, the
  shape finding should not.
- Tails. Nine lanes shared the machine; the p99 and maximum columns are the least sure numbers
  here, and anything measured under load is marked.
- One caveat on the fights in the matrix: its batches were 120 frames, and the guard test later
  showed that a collection inside a batch makes it read low. The road's spread (11 to 20 K) is
  partly that. The guard's own road number, from 20-frame batches and agreed by the sampler, is
  17.5 to 19.6 K after 900 warm frames.

## 3. The guard: `tests/e2e/perf.spec.ts`

Four tests: the hearth, a road fight with five Hollows or more, a Warden fight, the meadow.
Each: boot on the dev server, wait out the sounds, stop the loop, play the scene once by hand
to warm the code (900 frames), start it again, reach the busy moment, measure.

- **Bytes per frame, two ways, the larger counts.** Heap growth over nine 20-frame batches
  (median), and the sampling profiler over 120 frames. The first is exact but reads low when
  a collection falls in a batch, which is just what a bad regression causes (tried: 48 KB more
  a frame read as 10 KB more). The second cannot be lowered by a collection.
- **Budget 32 KB a frame**: about twice the heaviest scene (the road, 18 to 19.6 K), four
  times the hearth. Over budget, the scene is played 900 frames more and measured again, three
  rounds; it fails only if all three are over. A loaded machine optimises late, never early.
- **A measure under 1 KB fails** as a measure of nothing (the engine alone allocates 3 KB).
- **Median script time under 8 ms**: twenty times what the scenes take. The median, because a
  loaded machine owns the tail.
- **Only the busy moment counts.** A fight ends; a batch is kept only if the fight was on
  before and after it, otherwise the scene is started again.
- The numbers go in each test's annotations (`frame cost`), so a report shows them.

Checked that it fails: with `new Array(6000).fill(0.5)` added to `Stage.begin`, hearth and
road fail (56 to 67 K sampled); with ten times that, the hearth fails (489 K); with a 10 ms
busy-wait in `begin`, the hearth fails on time (median 10.1 ms). Checked that it holds under
load: 12 of 12 passed while `pnpm check` ran beside it at a load average of 27.

What it will not catch: the shape regression above (10 KB at the hearth is inside the budget;
a per-scene budget tight enough to catch it would not be sturdy), and anything on the GPU.

## Gates

- `pnpm check`: pass. Boundaries ok (196 files), check-public ok (276 files), 50 test files,
  1037 tests.
- `pnpm build`: pass, check-dist ok (17 files, 5 scripts).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/perf.spec.ts --repeat-each=2`: 8 of 8.
- `art/stage.test.ts`: 2 tests (the factory's defaults; one layout whatever was written).

## Verified and assumed

Verified: every number above, by the scripts named.

That drawing still behaves, as far as checked: `tests/e2e/hearth.spec.ts` and
`tests/e2e/befriend.spec.ts` run once on this branch, 19 of 19; and pictures of the hearth and
the Warden fight from `8826ef4` and from this branch read side by side (sprites, flips, sort
order, frost light all there). The pictures could not be compared byte for byte: the loop runs
for a different real time before a script can stop it, so two runs of one tree differ too.

Assumed, not measured:
- That a real session is in the slow state from the title on. The title's cover
  (`art/cover.ts`) alone passes four literal shapes, and the hearth's and the road's make six.
  The journey measured here began at the hearth by the dev route, so "first visit" above may be
  kinder than what a player gets.
- That the production bundle behaves the same way.
- That the e2e specs not named above still pass: by `docs/testing.md` a lane runs only its own
  spec. The change to `pushSprite` touches every sprite drawn, so the PM's full run at merge is
  the check that matters.

Seen once, not mine, not chased: `tests/e2e/boot.spec.ts:55-58` ("dev routes and handles are
inert in the production build") failed once at the `__hw` globals check while the machine was
loaded, and passed when run again alone. It runs on the production build, which this lane's
change does not reach in any way that adds a global. Whoever owns the spec may want to wait on
`__hwOverflows` instead of reading the globals straight after boot.

## Proposed decisions

- **One options layout for sprites.** Every caller of `stage.world.sprite`, `stage.fx.sprite`
  and friends builds its reusable options with `spriteOpts()` and clears it with
  `resetSpriteOpts()`. No object literals as sprite options in `update` or `render` paths. For
  `docs/DECISIONS.md` if the PM agrees; `docs/architecture.md` would carry the one-line rule.
- **Performance on the target is unverified until someone runs the game on an integrated
  GPU.** Nothing in this repo's tooling can stand in for that. Worth a line in
  `docs/testing.md` under what is not tested.

## Requests

Lines are as at `8826ef4`.

**1. hearth-r6: `scenes/hearth/index.ts:410-423`.** Build the scratch with the factory.
```ts
// import { spriteOpts } from '@game/art';
private readonly o: Opts = spriteOpts() as Opts;
```
`type Opts` at line 226 can become `SpriteScratch`; `so()` at 2448 can call
`resetSpriteOpts(this.o)` (note the factory's `frame` and `sortY` rest at `NaN`, not
`undefined`, and `scale`/`alpha`/`reveal` at 1).

**2. road-r6: `scenes/expedition/draw.ts:216-228`** (same change; `type Opts` at 62, `reset(so)`
at 995, `put` at 1009), and **`art/effects.ts:11`**:
```ts
const so: SpriteOpts = spriteOpts(); // was { alpha: 1, scale: 1 }
```

**3. No round-6 owner: `scenes/befriend/index.ts:153-155`** (three literals → `spriteOpts()`, the
keeper's with `flip` set after), **`art/cover.ts:34` and `67-74`** (four literal shapes on the
title), `scenes/_dev/gallery.ts:235-387` (dev only, low priority).

Measured with 1, 2 and the befriend part of 3 applied: the right-hand column of the session
table. The whole patch is 30 lines.

**4. Strings built every frame.**
- `scenes/befriend/index.ts:765`: `` stage.field(`${this.params.region}:gold`, HORIZON) ``.
  Build the id once in `enter`.
- `scenes/expedition/draw.ts:203-208`: `spriteOf` builds `` `warden.${el}` `` or
  `` `hollow.${h.kin}` `` on each call; called per Hollow per frame at 263 and 267. Keep the id
  on the mark (it is already there as `m.sprite`) or in a small table by kin.

**5. road-r6, lower priority (small, and V8 removes some of them once warm).**
- `rules/combat/boss.ts:295`: `members.sort` with a closure, in the fight's step.
- `for…of` over arrays in step and draw paths: `rules/combat/sim.ts` 155, 163, 250, 395, 415,
  434, 444, 503, 527; `hollows.ts` 54, 145, 234, 237; `core.ts` 43, 84, 253, 336, 558, 565;
  `traveller.ts` 89, 148, 205, 266, 318, 341, 365, 397, 446, 489, 544, 709, 734, 788; `boss.ts`
  279, 291, 297, 356, 363; `scenes/expedition/draw.ts` 253, 279, 333, 349, 400, 401, 435, 501,
  906, 941; `scenes/expedition/index.ts` 1133, 1142 (in `syncHud`, every frame); `fx.ts` 107;
  `hud.ts` 48, 180. An indexed loop never allocates an iterator; these do until the optimiser
  removes them, and after any deopt.

**6. audio-r6: `audio/index.ts:159-162`.** `prepare` builds every sound on the main thread
right after boot: 3 to 5 long tasks, 340 to 400 ms together, the longest 155 to 176 ms, while
the first scene is on screen. It already yields between sounds (`breathe`, line 111); the long
ones are single sounds. Options: build the longest in slices, or build on first use with the
few boot-critical ones first.

**7. hearth-r6, lower priority.** `for…of` in `scenes/hearth/index.ts` 555, 575, 619, 1857, 1870
and `scenes/hearth/world.ts` 396, 616, 629 (check which run per frame); `Math.hypot` in
`world.ts` at 100, 106, 121, 553, 581, 599, 631, 674 (slower than `Math.sqrt(x*x+y*y)` in V8
and a boxing site when not inlined; `nearestSpot` at 336 is called every frame from
`index.ts:707`).

**8. docs-r6: `docs/testing.md`.** Name `tests/e2e/perf.spec.ts` (what it guards, that it runs
on the dev server because it needs the dev handles, and that performance on an integrated GPU
is not tested by anything).

**9. Engine (upstream, no action here).** About 3.3 KB a frame with nothing drawn: the input
update and the renderer's encode.
