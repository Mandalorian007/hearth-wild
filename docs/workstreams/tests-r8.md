# tests-r8: the suite's make

## Batch on pm/merge-hearth at 219510c (home, road polish, befriend, home-try)

Three whole runs of `chromium-webgpu` (five workers, inside the queue), fixing between them:

| Run | Head | Result | Time | Load before, after |
|---|---|---|---|---|
| 1 | 42980d0 (home + road polish) | 322 of 335, 13 failed | 20.3 min | 6.7, 2.0 |
| 2 | 37bd889 (all four trains, first fixes) | 334 of 336, 2 failed | 16.4 min | 7.8, 4.1 |
| 3 | a2b4a95 | 335 of 336, 1 failed | 16.6 min | 2.3, 4.5 |

The walker (`full-run`) once, at a2b4a95: passed, 21.1 min, game speed 1.00x.

Each fix and its cause:

- `hud-fit.spec.ts` (all ten): the busy page was measured while the first-tonic moment (D-054)
  covered Menu and the prompt. The fixture takes each moment by itself (`fixtures.ts`); the
  spec now waits for it to be gone. (My first try pressed the moment too, and the two presses
  raced: "Element is not attached".) No layout fault: the level box is measured with the rest.
- `panels.spec.ts:275` at 1180x820: the test opened the book with Escape on a touch page. That
  turns the game to keys, the Esc chip widens the top row and the tabs wrap; the next finger
  turns it back, the row closes up between the touch and its click, and the click landed on the
  line below Settings. The test now opens the book with Menu on touch sizes and checks the tab
  is selected. The game's part (a hand that changes mid-press reflows the row under it) is
  real but needs a keyboard and a finger at once: noted for the PM, not changed.
- `touch.spec.ts:643`: a first-day book has no Keepers page (pages come with keepers and
  plans); the tablet test turns to Hearth.
- `ending.spec.ts:121`: the book on the ending has no Resume; Escape shuts it.
- `menu.spec.ts:772` (667x375): the "try it on the straw Hollow" line made the wear column five
  lines and pushed "Start it" 6 px under the fold. Product, `scenes/hearth/menu/styles.ts`:
  on a phone the column's lines are set closer (line-height 1.2, gap 0.12em).
- `expedition.spec.ts:406`: after the ring breaks the prompt is `glade.mending` now (D-064); the
  ring's words are the befriending page's caption. The test follows that.
- `gamepad.spec.ts:638` (failed in runs 1 and 2, passed alone): it expected the pack untouched
  after Y, but a bite at home is real (D-055) and is drawn from the pack first. It now counts
  one berry fewer at the hearth, pack and store together, as the keys test does.
- Words, product: `expedition.next.meadow` (shown only on a freed region's replay) said "to the
  meadow"; it says "to go home". How to play said the straw Hollow is "by the hearthstone" and
  that "nothing you try at home is spent" (both untrue since home-try), and headed befriending
  "In a meadow"; now "by the south road. It never hits back." and "Making a friend".
- Reporter: a failed list comparison no longer prints the list's brackets as findings.

Open, not papered over:

- `hearth.spec.ts:947`, line 1012: after Backspace puts a plan away, one tap of J did not
  strike within 5 s. Failed once in three whole runs; 3 of 3 alone. Not diagnosed. If it is the
  game (a press lost in the frames after a plan is put away), a player would feel it.
- Wardens sim on CI: CI runs Node 22 and this machine Node 25; rules use `Math.sin`, `cos`,
  `atan2`, `hypot` (about 180 calls), whose last bits may differ between V8 versions. That is
  the cheap suspect for the 27 against 21 flame, ahead of the platform. Not tuned, not proven.
- Workers: still five (Playwright's default here). Five against eight was not measured.

## Interim: the first whole run on the merged road work (pm/merge-hearth at 95058b5)

`chromium-webgpu`, new make, 5 workers, load 4.9 before and 4.0 after: **296 passed, 2 failed of
298 in 15.8 min.** Median game speed 0.96x, slowest 0.66x. Neither failure is a fault in the game.

| Test | Line | Alone | Sorted as | Cause and fix |
|---|---|---|---|---|
| `expedition.spec.ts` "lighting the lamp on a rod earths that pair for good" | 1326, prompt never `light` | 1 fail in 10 | stale choreography (the test's) | The lamp is at (760, 1216), offered within 150. The test walked to 110 west of it "to within 40", so it could stop 152 away. Now to within 20. |
| `hearth.spec.ts` "held Strike turns to the Hollow and keeps swinging till it breaks" | 923, faces away | 4 in 10; 0 in 15 on plain sleeps, 9 in 15 on game-time sleeps | harness (mine) | The fixture's game-time `waitForTimeout` stretched a 150 ms key hold to about 300 ms, and the traveller walked out of the Hollow's 520 px turn range. Waits under half a second are plain sleeps again; longer ones count play to within a frame. |

After both fixes: the two tests and `kit.spec.ts`, three times each, 33 passed of 33 (at load 14,
beside the PM's own run). No second whole run yet.

Also found by repeating `kit.spec.ts`: `walkTo` could stop inside its 45 px slack while the
fact it walks for wanted it nearer (2 in 10 on the toy). It now keeps closing on the longer axis.

## Since: the queue

One browser run at a time across all checkouts (`tests/e2e/kit/queue.ts`, taken in the global
setup, unit-tested in `scripts/e2e-queue.test.ts`). Still owed: the whole project alone at 5
and 8 workers, for the worker count and the known wall time.

Branch `ws/tests-r8`, cut from `pm/merge-hearth`, with `pm/merge-hearth` merged in again at
"D-062 Wardens as built, D-063 how lanes test". Phase 1 of two: the make of the browser suite
(config, fixture, shared helpers, reporter, gate, docs). No spec body another lane holds was
rewritten; `play-steps.ts` and `full-run.spec.ts` were not touched.

## What was measured

All on one ten-core machine, headless Chromium with WebGPU.

### The one whole-suite run (the under-load sample)

Old make (the base before this lane), `chromium-webgpu` project, 5 workers, on a built `dist/`.

| | |
|---|---|
| Result | 254 passed, 5 failed of 259, 17.8 min |
| Load (1 min) | 4.72 at the start, 14.59 at the end, 25 to 34 in between |
| Company | three other checkouts running Playwright, five or six other Vite servers |

It is a sample of what a lane used to see, not a baseline: nothing was quiet. No second whole
run was made (PM's order: none until the machine is quiet), so **the table has one column, the
five were not run alone ten times by this lane, and there is no before/after rate over three
whole runs yet.** That is phase 2's first job.

| Test | Failing line | What it said | Sorted as | Evidence |
|---|---|---|---|---|
| `gamepad.spec.ts` "a road fight: strike, sidestep, a blessing and a berry" | 717 | expected > 0, got 0 | stale choreography | road-seams-r8: Greenwake 1 now starts behind a hedge gate that opens with a lamp; the test walked the old open road |
| `touch.spec.ts` "on the road: the thumb walks, Step and Strike answer, the HUD stays clear" | 508 | expected > 0, got 0 | harness | `Fingers` sent `touchEnd` listing the fingers that stay; Chromium ends the points it is given, so the walking thumb was lifted instead |
| `touch.spec.ts` "the free stick: starts under the thumb, follows it, walks and runs" | 774 | expected 700, got 780 | stale choreography (by the PM's account; road-seams-r8's log names the fixed-stick test instead: check which when re-running) | a wind lane now carries a standing traveller |
| `touch.spec.ts` "tap to walk: a tap goes there, a hold steers, a tap on a thing uses it" | 870 | expected >= -20, got -133.5 | stale choreography | the tapped place lay inside the wind lane |
| `touch.spec.ts` "tap to walk: a finger on the thing, or on Use, never turns into a walk" | 1348 | Use never went live in 10 s | stale choreography | the nearest glow is now across a drop |

The sorting is road-seams-r8's and the PM's (fixes in `d9221b6`, merged here), not my own
re-run. None was a product bug, none was load: on that run the load was the loud suspect and
the wrong one. That is the argument for failures that say where the game stood.

### How the game's clock behaves under load

A probe page counting frames and engine time, own dev server, load about 28:

| Place | Mean frame | Worst frame | Game speed against the wall |
|---|---|---|---|
| `?scene=hearth` | 66.8 ms | 617 ms | 0.74x |
| a glade | 89.3 ms | 1033 ms | 0.57x |
| a glade, vsync and frame limit off | 2.3 ms | long stalls remain | 0.84x (and a core burnt per page: rejected) |

The engine runs at most 8 steps (133 ms) in a frame and drops the rest. So under load a test's
wall-clock wait covers less play than it says. This is the mechanism behind "passes alone,
fails in the suite".

### The new make on real specs

`hearth`, `pause`, `befriend`, `perf` specs (36 tests), built `dist/`:

| Workers | Load at start | Result | Time | Game speed: median, slowest | Tests under 0.8x |
|---|---|---|---|---|---|
| 5 | 4.6 | 36 passed | 1.6 min | 0.96x, not recorded | 9 |
| 3 | 9.3 (another lane's Playwright running) | 36 passed | 2.3 min | 0.97x, 0.74x | 2 |
| 5 | 9.2 | 36 passed | 1.5 min | 0.98x, 0.79x | 1 |

`kit.spec.ts` 9 of 9, `boot.spec.ts` passed. Three runs of 36 are too few to choose a worker
count: it stays at Playwright's default, and the config says so.

`pnpm gate --only=suite` on the busy machine refused with exit 2 and named the other
checkouts' runs. The gate has not yet been run end to end (it needs a quiet machine).

## Classes of fragility, and what answers each

| Class | Where it showed | Answer in shared code |
|---|---|---|
| A sleep standing in for a fact | `waitForTimeout` across the specs; `shot` slept 350 ms | `until(page, what, ok)`; the scenes' `data-*` |
| Wall-clock waits on a frame-driven game | every hand-rolled walk and poll loop | budgets in game seconds (`until`, `walkTo`, `gameSeconds`); the fixture makes `page.waitForTimeout` wait game time, so the specs not yet moved gain it too |
| Polls sized for an idle machine | 10 s expectations around fights | the same; and a failure now prints its game speed |
| A key pressed before the scene can take it; a press and its assertion racing a frame | prompts, pages that settle | `press(page, key, { ready, ok })`: once, held two frames, never again; `answerPage` waits for settling |
| The harness lying about input | `Fingers` | moved to `kit/fingers.ts`, proven by `kit.spec.ts` on a page that only records touches |
| Stale choreography | the five above | no shared fix can find a moved gate; the rule (ask the game for a place with the property) and `walkTo('goal')` are in `docs/testing.md`. Phase 2 |
| The dev server changing under a run | hot reload while a lane edits | `vite.e2e.config.ts`: hot reload and watching off |
| A stale `dist/` | the version test, across commits | `E2E_SKIP_BUILD` refused when the game's sources differ from what was built; the version test compares the release part |
| A cold server eating the first tests' boot wait | first tests of a run | `kit/warm.ts` loads the game once from each server first, and says so plainly if it will not boot |
| Retries hiding a one-in-ten | CI had one retry | `retries: 0` everywhere |
| A dirty measurement read as a verdict | three rounds | `kit/machine.ts`: every run prints load and other checkouts' runs; the gate refuses |
| Storage and order | none found yet | every test already has a fresh context. Not proven: needs `--repeat-each` and a shuffled whole run in phase 2 |

## What changed

- `tests/e2e/kit/`: `clock`, `facts`, `wait`, `pages`, `walk`, `fingers` (for specs, through
  `./kit`); `machine`, `reporter`, `dist`, `warm` (for the make). `tests/e2e/kit.spec.ts` tests
  the first set on toy pages.
- `tests/e2e/fixtures.ts`: same exports. Adds the game clock, game-time `waitForTimeout`, the
  `game-speed` note, and on failure `facts`, `console`, `screen` and a `where` line.
- `tests/e2e/helpers.ts`: `tap` and `shot` wait frames and game time. Names and signatures kept.
- `playwright.config.ts`: no retries, warm-up, the reporter, stale `dist/` refused, output in
  `test-results/run`, traces only with `E2E_TRACE=1`, the dev server from `vite.e2e.config.ts`.
- `scripts/gate.ts`, `pnpm gate`: build once, check, suite, walker, one summary, isolated
  re-check labelled as such, refusal on a busy machine, non-zero on any failure.
- `tests/e2e/boot.spec.ts`: the one assertion changed, in "every build says which version it
  is". It demanded the dev and built versions be equal, which fails whenever `dist/` is reused
  across a commit that does not touch the game. It now demands the same release and a
  well-formed version on both. Narrower claim, stated here so nobody reads it as a loosening
  that slipped by.
- `docs/testing.md`: the gate, "you touched X, run these specs", ten rules for a test that will
  not rot, the kit, how to read a failure.

## Still red, and whose

Nothing is known red: the two failures of the one whole run are fixed and passed three times
each, but the whole project has not been run again since. `full-run.spec.ts` was not run.

## The whole-story walker: a design for hearth-r8

Today `full-run.spec.ts` knows the story: `followChip` switches on `data-step` names, there is
a fixed `ROAD` list and `PLAN_SPOTS`, and pages are closed by name in a known order. Each new
page, moment or verb breaks it somewhere far from the change. The walker should play as a
stranger does: read what the screen offers and take it.

One loop, one decision per turn, in this order:

1. `const f = await facts(page)`.
2. **A page is open** (panel, moment, story page, ending page): `answerPage(page)`. It waits
   for the page to settle and presses its one way on. A page with a real choice (which plan,
   which road, the last choice) is the only place the walker holds an opinion: a small table
   keyed by the page's kind, each entry a rule over the offers on show ("the first plan I can
   afford", "the first road not yet walked"), never an index or a label.
3. **A prompt is up** ("Press E to …"): use it, with `press(page, key, { what, ok })` where
   `ok` is "the facts changed". The key comes from the prompt's own glyph, not from a table.
4. **There is a goal marker** (`data-goal`): `walkTo(page, 'goal', (d) => Boolean(d.prompt))`.
5. **Enemies are near** (`data-hollows` > 0 in a glade): the fighting step that exists today,
   budgeted in game time.
6. **Nothing is offered**: this is the finding. Fail with "the screen offers nothing to do"
   and the facts. A stranger would be stuck here too, so it is a product bug by non-negotiable 2.

Around the loop:

- **A stall detector, not a script.** Keep the last few fact signatures (screen, step, prompt,
  objective, open page). If nothing has changed for 20 s of game time, fail with the facts and
  the last three decisions. No per-step timeouts to tune.
- **Milestones are asserted, the route is not.** The test claims the story's landmarks happen
  in order (first night survived, first friend, each region turned, the ending reached) by
  watching facts go by. It does not claim which pages come between them.
- **Time.** On the dev server, `fastForward` across anything that only takes time (nights,
  work under way, long walks once the direction is proven), with `until` so it stops at the
  first new offer. This is where the 30 minutes come down.
- **The log is the report.** One line per decision ("hearth · step=build · chip "Build a nest"
  → walk to goal → prompt site → E"), attached to the test. A failure then reads as a story.

What the game must publish for this to hold (ask the owning lanes, do not work round it in the
walker): every step that wants the player somewhere sets `data-goal`; every page marks its one
way on (`data-main`) when it has more than one button; glades publish what is left to do.
Where the walker today needs a hard-coded spot (`PLAN_SPOTS`), the hearth should answer "where
does this plan fit" itself.

## Requests

- road-seams-r8 (`touch.spec.ts`): import `Fingers` from `./kit` and delete the local copy;
  the kit's is the same class with `liftAll` and `tapOn` added.
- `.github/workflows/e2e.yml`: its comment says CI turns retries on. It no longer does.
- hearth-r8: the walker design above; `play-steps.ts` has its own walk loops on wall-clock
  budgets, which `walkTo` replaces.
- Scenes: publish `data-goal` and `data-main` wherever they are missing (list to come from
  phase 2, as specs move over).

## Phase 2 needs

1. The PM's word that the machine is quiet. Then: three whole-suite runs on this make, the
   five failed tests alone ten times, a 3 against 5 worker comparison over the whole suite, a
   shuffled or `--repeat-each=2` run for order, and `pnpm gate` end to end three times with
   its timing. Then fill the gaps this log names: the suite's quiet time in `docs/testing.md`,
   the worker count in `playwright.config.ts`, the load threshold in `kit/machine.ts`.
2. The open lanes merged, so spec bodies can move onto the kit: about four hand-rolled walk
   loops, the `waitForTimeout` calls, the `Date.now()` polls.
3. hearth-r8's go-ahead to rebuild the walker as above.
