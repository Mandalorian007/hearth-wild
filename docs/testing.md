# Testing

How each gate is run, how to write a browser test that will not rot, what to run when you have
touched what, how to read a failure, what the browser specs cover, how to take screenshots, and
what nobody has checked yet. Tooling and the definition of done are in
[engineering.md](engineering.md).

## The gates

| Command | What it does | When |
|---|---|---|
| `pnpm check` | `typecheck` (tsc), `lint` (Biome), `check:boundaries`, `check:public`, `test` (Vitest), in that order | Before every commit; CI on every push and pull request to `main` |
| `pnpm build` | typecheck, a Vite production build in `dist/`, then `check:dist` | Before reporting done; CI; the Pages deploy |
| `pnpm gate` | "Is this branch clean?": builds once, then `pnpm check`, the browser suite, the whole-story walker; one summary; exit 0 only when all of it passed. See [The gate](#the-gate) | By the PM at merge, on a quiet machine |
| `pnpm exec playwright test <specs>` | The named browser specs, headless Chromium with WebGPU | By a lane before hand-back: the specs [its changes call for](#you-touched-x-run-these-specs), once |
| `pnpm fix` | Biome autofix | When lint complains |

Each part of `pnpm check` runs alone too: `pnpm typecheck`, `pnpm lint`, `pnpm check:boundaries`,
`pnpm check:public`, `pnpm test`. `pnpm check:dist` checks an existing `dist/`.

**Unit tests** (Vitest) sit beside the code as `*.test.ts` under `games/`. The rules run in Node
with a seeded RNG and no browser. On 2026-12-13 (`main` at `8826ef4`) the suite was 49 files,
1035 tests, under 10 s on an idle machine.
The heavy ones are `rules/campaign.test.ts` (the whole book, headless: bot loot → hearth → next
kit, D-012), `rules/combat/bot.test.ts` (every stage is won by the bot and lost by standing
still), and the `audio/*.test.ts` files, which render every sound and measure it because nobody
can listen in a test run.

**Boundaries** (`scripts/check-boundaries.mjs`, tested by `scripts/check-boundaries.test.ts`):
- the engine is imported only through its public entry points, from every code file;
- `rules/` does not import the engine, directly or through anything it imports, and imports
  nothing from `art/`, `scenes/`, `ui/`, `game/` or `audio/`;
- `rules/` (outside tests and the `*-print.ts` command-line reports) uses no `Math.random`, wall
  clock, timer or browser global;
- `content/` imports only `content/` and `rules/types.ts` (plus `content/lines/index.ts` →
  `ui/lines.ts`), and never reaches the engine;
- no game file outside tests touches `localStorage` or `sessionStorage`: the save store does.

**Public repo** (`scripts/check-public.mjs`): no email addresses (bar the two no-reply ones), home
directory paths or credentials in any file git would commit.

`scripts/check-public.test.ts` tests it.

**Production build** (`scripts/check-dist.mjs`): `dist/` holds no dev handles, dev route reads,
dev scenes or dev markup, and the version stamp is baked in.

**One file or one test:** `pnpm test games/hearthwild/rules/befriend.test.ts`,
`pnpm test -t "name of the test"`.

**No skipped or flaky tests, and no retries.** A test that fails one run in fifty has a cause;
find it and fix it. Nothing in this repo runs a failed test again to see whether it passes: the
gate's re-check of a failure is labelled as a re-check and never turns it into a pass.

## The gate

```sh
pnpm gate                      # everything: build, check, suite, walker
pnpm gate --only=build,check   # the parts that need no browser (any time, any load)
pnpm gate --only=suite         # the browser suite alone, on the dist/ already built
pnpm gate --skip=walker        # all but the whole-story walker
pnpm gate --help
```

| Part | What runs | About |
|---|---|---|
| `build` | `pnpm build`, once; every browser run after it serves this `dist/` | 20 s |
| `check` | `pnpm check` | 40 s |
| `suite` | the `chromium-webgpu` project: every spec but the whole story | 16.5 min on a quiet machine (2026-12-13: 336 tests, five workers, load 2.3 on 10 cores at the start; 16.4 and 16.6 min in two runs). The whole story (`full-run`) alone: 21.1 min |
| `walker` | the `full-run` project: `full-run.spec.ts` | 15 to 30 min |

It ends with one summary: each part passed or failed with its time, and for every failed
browser test its name, **why** in one line, the **line** of the spec that failed, **where** the
game stood (place, step, prompt, open page), how fast the game was running if that was slow, and
the **re-check**. The logs and the summary are kept in `test-results/gate/`.

**The re-check.** Each failed test of the suite is run once more, alone (one worker). The answer
is "failed again alone" (the game or the test is wrong whatever the machine does) or "passed
alone" (it needs company to fail: load, or another test's leavings). Both are failures of the
gate. The re-check is evidence for whoever fixes it, nothing else. `--no-recheck` leaves it out;
`--recheck-walker` adds the walker to it (another half hour).

**The gate refuses a busy machine.** Browser tests measured beside another checkout's suite
fail for the machine, not for the branch: the game's clock slows down when frames come late
(below), and for three rounds that was read as "the tests are flaky". So the gate reads the load
average and looks for Playwright runs that belong to other checkouts
(`tests/e2e/kit/machine.ts`) and will not start the browser parts while there is one, or while
the one-minute load is over half the core count. `--anyway` overrides it, and the summary then
says the result is a list of suspects and not a verdict. Every Playwright run, gate or not,
prints the same reading at its start and end.

## One browser run at a time

Every Playwright run on this machine, from any checkout, waits its turn (`tests/e2e/kit/queue.ts`):
a lock file in the system temp folder (`hearthwild-e2e.lock`) holds the running run's pid and
checkout. A second run prints who it is waiting for every 30 s, takes over a dead run's lock,
and gives up after 30 minutes (`E2E_QUEUE_MINUTES`) with the holder's pid. `E2E_NO_QUEUE=1`
skips it and is for CI only. The reason, measured on ten cores: three runs at once made load 20
and 62 browser processes, and a whole suite had done 62 of 290 tests in 4 minutes; slow clocks
failed tests, failed tests were re-run, the re-runs made load.

Rules that go with it:

- **Never wait for a run with a `pgrep -f` loop.** The pattern matches the waiting shell
  itself, so the loop never ends (two were found four hours old). The queue does the waiting.
- **Never leave a server running.** Stop dev servers, previews and screenshot servers by pid
  before hand-back; Playwright stops the ones it starts.
- **`--repeat-each` above 3** only for a test already seen to fail, and only through the
  queue (which is every run, unless you turned it off).
- Not measured yet: the whole `chromium-webgpu` project alone on a quiet machine at 5 and at 8
  workers. Until it is, workers stay at Playwright's default (half the cores).

## You touched X, run these specs

A lane runs `pnpm check`, then the specs for what it changed, once, in the foreground
(`E2E_SKIP_BUILD=1 pnpm exec playwright test <specs>` after one `pnpm build`). It does not run
the whole suite or the walker: the PM does, with the gate. More than one row may apply.

| You changed | Run |
|---|---|
| `scenes/hearth/` | `hearth.spec.ts space.spec.ts`, and `touch.spec.ts gamepad.spec.ts -g hearth` when input or prompts changed |
| `scenes/expedition/`, `scenes/combat-kit/`, `rules/combat/` | `expedition.spec.ts pause.spec.ts perf.spec.ts`, and `touch.spec.ts gamepad.spec.ts -g "road\|Hollow\|fight\|walk"` |
| `scenes/befriend/`, `rules/befriend*`, the Warden's glade in `scenes/expedition/` | `befriend.spec.ts`, and `touch.spec.ts gamepad.spec.ts -g meadow` (the two tests still carry the old word in their titles: making a friend is played in the Warden's mended glade, D-064) |
| `scenes/map/`, `scenes/homecoming/` | `journey.spec.ts journey-shell.spec.ts` |
| `scenes/story/`, `scenes/title/`, `content/lines/` story pages | `story.spec.ts boot.spec.ts screens.spec.ts` |
| `scenes/ending/` | `ending.spec.ts journey.spec.ts` |
| `ui/panels.ts`, `ui/kit.ts`, `ui/styles.ts`, `ui/theme.ts`, `ui/press-guard.ts`, `ui/toast-place.ts` | `panels.spec.ts ui-kit.spec.ts settings.spec.ts pause.spec.ts screens.spec.ts` |
| `ui/moment*.ts` | `moment.spec.ts` |
| `ui/touch.ts` | `touch.spec.ts kit.spec.ts` |
| gamepad input (`game/actions.ts`, pad glyphs) | `gamepad.spec.ts`, and `expedition.spec.ts -g gamepad` |
| `game/save.ts`, `game/settings.ts` | `save.spec.ts settings.spec.ts` |
| `game/flow.ts`, `game/run.ts`, `game/ctx.ts`, `main.ts` | `boot.spec.ts save.spec.ts story.spec.ts journey.spec.ts pause.spec.ts` (and tell the PM: the walker crosses every seam of the flow) |
| `stormwatch/` | `stormwatch.spec.ts` |
| `rules/` other than the above, `content/` tables | `pnpm check` covers the rules; add the spec of the scene that shows the change |
| `art/`, `audio/` | `perf.spec.ts`, and `screens.spec.ts` when a picture outside play changed; look at your own screenshots |
| player-facing copy in `content/lines/` | the spec of the scene that says the line (tests read prompts and buttons by their words) |
| `tests/e2e/kit/`, `fixtures.ts`, `helpers.ts`, `playwright.config.ts` | `kit.spec.ts boot.spec.ts`, then ask the PM for a whole-suite run: every spec stands on these |
| `play-steps.ts`, `journey-steps.ts`, `ending-steps.ts` | every spec that imports the file you changed (`grep -l`), and tell the PM: the walker stands on them |
| `vite.config.ts`, `index.html`, `package.json` | `pnpm build`, `boot.spec.ts` |

## Writing a browser test that will not rot

A test should fail only when the game is wrong, and say what is wrong when it does. Three
rounds of red runs came from the same few habits; each has a helper in `tests/e2e/kit/`
(import from `./kit`) that replaces it.

**1. Wait for a fact, never for a time.** The scenes publish what is true as `data-*` on their
root (`data-step`, `data-prompt`, `data-status`, `data-hollows`, …). Wait for the fact:

```ts
await expect(screen(page, 'hearth')).toHaveAttribute('data-prompt', 'hearthstone');
await until(page, 'the last Hollow to break', async () => (await facts(page)).data.hollows === '0', { game: 20 });
```

If the fact you need is not published, publish it from the scene (one `hud.fact()` line) and
wait for that. A `waitForTimeout` standing in for a fact is a bug with a delay on it.

**2. Count game time, not wall time.** The game is a fixed-step sim fed by frames; the engine
drops time when a frame takes longer than 133 ms (8 steps), and headless Chromium is never far
from that. On a busy machine the game runs at half speed (measured: 0.57x in a glade at load
28). "The Hollow reaches you within 6 seconds" is true of game seconds only. So budgets in the
kit are game seconds: `until(…, { game: 20 })`, `walkTo(…, { game: 14 })`,
`gameSeconds(page, 2)`. `page.waitForTimeout(ms)` of half a second or more is game time in this suite
(the fixture sees to it): never shorter than `ms`, longer when the game is running slow. Shorter
ones are plain sleeps: a key hold cannot afford the frame it costs to ask the page. Never write
a loop on `Date.now()`.

**3. On the dev server, do not wait at all for things that only take time.** `fastForward(page,
seconds, until?)` runs the sim that many game seconds ahead at once through the loop's own
`tickOnce` (the night passing, a cooldown, a long walk by the bot). It is the game's own update
with the game's own step, so what it reaches is what a player would reach. It needs
`window.__hw`, so it is for dev-server tests only; a production-build test waits in game time.

**4. One press, then its effect.** `press(page, key, { what, ok, ready })` waits until the scene
can take the key (`ready`: the prompt is up, the page has settled), presses once, held across two
frames, and waits for the effect. It never presses twice: a press the game drops is a bug. When
it fails it says which key, what for, and what the screen showed at the press. `tap(page, key)`
in `helpers.ts` is the bare press for when the effect is asserted on the next line.
`holdUntil(page, key, what, ok)` holds until a fact and always lets go.

**5. Walk by the game's own way-finding.** `walkTo(page, 'goal', (d) => d.prompt === 'store')`
steers toward the gold marker the scene publishes (`data-goal`), steps round what blocks it,
lets go of every key, and stops when the fact is true. Give a point (`[x, y]`) or a function
for a moving thing when there is no marker. Do not copy another walk loop into a spec: there
were four, each with its own wall-clock budget.

**6. Ask the game for a place with the property you need.** "The nearest Hollow", "somewhere
on the road", a coordinate copied from one layout: all of these broke when a glade was
reshaped. If a test needs "a glow with no drop between it and me" or "a spot the plan fits",
have the scene (or a dev hook) answer that question, and walk there.

**7. Get past pages the way a player does.** `answerPage(page)` waits until the page on top
takes a press and presses its one way on; `answerPages(page, { stop })` does so until none is
left. They know no page by name, so a new page or moment between two steps of your test does
not break it. A page with a real choice needs `choose` to say which.

**8. Own your state.** Every test has a fresh browser context: an empty save, default settings.
Build the state you need in the test (a dev route, `__hw.flow`, or by playing), never in a
test that runs before. Order and worker count must not matter: `--repeat-each=2` and `-g` on
your one test must both pass.

**9. Input harnesses are tested too.** `Fingers` (real touches, several at once) lives in the
kit and `kit.spec.ts` proves it on a page that only records touches: it once lifted the wrong
finger and every touch test built on it was a little false. A new way of faking input (a pad, a
pen) goes in the kit with its own proof.

**10. No retries, no skips, no wider net.** A timeout is raised only with the measurement that
justifies it written beside it. An assertion is not loosened to pass; if it was wrong, say in
the commit what the right claim is.

### The kit

| Helper | Use |
|---|---|
| `until(page, what, ok, { game })` | Wait for a fact, on the game's clock. `what` finishes "waited for …" in the failure |
| `press(page, key, { what, ok, ready })` | One press and the effect it must have |
| `holdUntil(page, key, what, ok)` | Hold a key until a fact, then let go |
| `walkTo(page, to, done, { game })` | Walk by keys toward the marker, a point or a moving thing |
| `answerPage(page, choose?)`, `answerPages(page, opts)` | Get past the page or moment on top as a player would |
| `facts(page)`, `sayFacts(f)` | What the screen says: place, `data-*`, prompt, objective, open pages and their buttons, toasts |
| `gameSeconds(page, s)` | Wait `s` seconds of play |
| `fastForward(page, s, until?)` | Dev server: run the sim `s` game seconds ahead now |
| `frames(page, n)` | Wait `n` drawn frames |
| `gameClock(page)`, `gameSpeed(a, b)` | Read the clock; how fast the game ran between two readings |
| `Fingers.on(page)` | Real touches: `press`, `move`, `lift`, `tap`, `pressOn`, `tapOn`, `liftAll` |

`helpers.ts` keeps what is about this game's screens (`boot`, `screen`, `action`, `panel`,
`readStory`, `startStory`, `skipTutorial`, `openMap`, `shot`, `tap`); `play-steps.ts`,
`journey-steps.ts` and `ending-steps.ts` are a player's hands in each place.

## When a test fails

1. **Read the end of the run.** The reporter prints, for each failure, `why` (one line),
   `line` (the spec's line, and the helper's if it was thrown there), `where` (what the screen
   said: `hearth · step=build · prompt=site · page hw-plans-panel [close, choose] · chip "Build
   a nest"`), and `pace` when the game ran under 0.8x. Then the counts, the game's speed over
   the run, and the machine before and after. The same is in `test-results/e2e-summary.json`.
2. **Was the machine quiet?** If the run says it was not, or `pace` is low, you have a suspect,
   not a verdict. Run the one test alone: `E2E_SKIP_BUILD=1 pnpm exec playwright test
   tests/e2e/x.spec.ts:123`.
3. **Open the attachments** in `test-results/run/<test>/`: `facts` (everything the screen
   published, as JSON), `console` (the page's last 200 console lines and navigations), `screen`
   (a picture at the moment of failure).
4. **Sort it** before fixing it, and say which in the commit:
   - *the game is wrong*: fails alone, every time; the facts show a state a player could not
     want. Fix the game.
   - *stale choreography*: the game changed shape and the test still walks the old one. Fix the
     test by asking the game where things are (rule 6), not by new coordinates.
   - *timing*: passes alone, fails in company, pace low or a wall-clock wait in the test. Move
     it onto facts and game time (rules 1 to 3).
   - *order*: fails only after some other test, or only with `--repeat-each`. Find the shared
     state (rule 8).
   - *harness*: the test's own tooling lied (a fake input, a stale `dist/`). Fix it in the kit
     and prove it in `kit.spec.ts`.
5. **Need more?** `E2E_TRACE=1` keeps a Playwright trace for failed tests (slow; one test at a
   time). `--headed` shows the browser. `--repeat-each=10` on one test finds a one-in-ten.

## CI

- `.github/workflows/ci.yml`: `pnpm check` and `pnpm build` on every push and pull request to `main`.
- `.github/workflows/pages.yml`: `pnpm check`, `pnpm build`, then deploys `dist/` to GitHub Pages on every push to `main`.
- `.github/workflows/e2e.yml`: the browser suite, started by hand only. It is not a gate. Two runs on GitHub's runners (2026-12-13, software WebGPU) had many tests fail on time limits and hit the job's 30 minute limit; the suite is gated locally on macOS instead.

## The browser suite

```sh
pnpm exec playwright install chromium     # once on a fresh machine
pnpm gate                                 # the verdict (above)
pnpm test:e2e:fast                        # every spec but the whole story
pnpm test:e2e:full                        # only the whole story
pnpm exec playwright test tests/e2e/hearth.spec.ts        # one file
pnpm exec playwright test tests/e2e/hearth.spec.ts:120    # one test by its line
pnpm exec playwright test -g "a day at home"              # tests by name
```

Playwright starts two servers itself and stops them afterwards:

- a **production build** served by `vite preview` (`PREVIEW_URL`): what players get. Without
  `E2E_SKIP_BUILD=1` every run builds first. With it the `dist/` already there is served, and the
  run refuses to start if that `dist/` is not this source (built from a commit whose game files
  differ from `HEAD`, or older than a file under `games/`): a stale build used to show up as a
  version test failing for no fault of the branch.
- a **dev server** (`DEV_URL`): the only place the `?scene=…` routes and `window.__hw` exist. It
  runs from `vite.e2e.config.ts`, which is the game's config with hot reload and file watching
  off: a file saved while a run is going does not reload the pages under test.

Before the first test the game is loaded once from each server (`tests/e2e/kit/warm.ts`), so the
first tests do not spend their boot wait on a cold server, and a game that does not boot at all
is reported once, plainly, instead of as every test timing out.

Both ports are chosen inside 5300 to 5399 from a hash of the worktree's path
(`tests/e2e/ports.ts`), with `--strictPort`, and a server that is already running is never reused,
so worktrees never test each other's build (D-030). `E2E_PORT_OFFSET` fixes the choice.
`E2E_CHROMIUM_ARGS` replaces the browser flags. `E2E_WORKERS` sets how many browsers run at once.

On 2026-12-13 the suite lists 337 tests in 26 spec files (`pnpm exec playwright test --list`): two projects,
`chromium-webgpu` (every spec but the whole story) and `full-run` (the whole story, one test).

The viewport is 1280×720 unless a spec sets its own (the touch, panels and settings specs set
phone and tablet sizes; journey uses 1600×900). Timeouts are 30 s a test and 10 s an expectation
unless the test sets its own. Chromium runs with `--enable-unsafe-webgpu` and, on macOS,
`--use-angle=metal`. There are no retries, locally or in CI.

**The fixture** (`tests/e2e/fixtures.ts`; specs import `test` and `expect` from it, not from
Playwright) does four things for every test:

- it fails the test if a page logs a console error, throws, logs a `[layout]` warning, or has
  an element spilling off the frame (`window.__hwOverflows()` is not empty). A test that expects
  an error says so with `allowErrors(page, …)`;
- it counts game time on every page and makes `page.waitForTimeout` wait in game time;
- on failure it attaches `facts`, `console` and `screen` and gives the reporter the `where` line;
- it notes how fast the game ran in the test (`game-speed`).

**Shared steps:** `kit/` (above), `helpers.ts` (boot, `tap` a key across two frames, panels,
`shot`), `play-steps.ts` (the hearth and the road as a player's hands), `journey-steps.ts` (map,
homecoming), `ending-steps.ts` (the ending's pages).

### What each spec covers

| Spec | Build | Covers |
|---|---|---|
| `kit.spec.ts` | neither | The shared helpers themselves, on toy pages that only record what reached them: `Fingers` lifts the finger it is told to and leaves the others down; the game clock never runs ahead of the wall; `press` waits until the place can take the key, lands once and waits for its effect; a failed wait or press says what it was for and where things stood; a page is answered by its one way on after it has settled, and a page with two is not guessed at; a walk goes round a wall and lets go of every key. |
| `boot.spec.ts` | both | The production build boots to the title with WebGPU; the title menu by keyboard; dev routes and handles are inert in production; the dev server exposes the ctx and jumps to scenes; with no WebGPU the player gets a message, not a blank page. |
| `story.spec.ts` | dev | New story → prologue → hearth; pages turn back and forth by keyboard; the prologue can be skipped; the whole story clicks through to an ending. |
| `save.spec.ts` | dev | Progress survives a reload and Continue returns to the hearth; a new story over an old one asks first; a corrupt save is repaired and the player is told. |
| `settings.spec.ts` | both | Settings persist; text size makes text larger; Reset story asks, erases the story and keeps settings; How to play shows the rule and the controls and fits one page at the largest text; each volume shows its level and goes to silent; settings by keyboard alone with focus in sight; no touch rows for a keyboard player; on a phone the page scrolls and Close stays in reach. |
| `pause.spec.ts` | both | Esc pauses and resumes; the title has no pause; the pause menu by keyboard, to the title; on a road it offers the walk home, asks once in its own words, and a scene can give the question its words and its result. |
| `ui-kit.spec.ts` | dev | `?scene=ui`: every widget of the kit, key glyphs, toasts and panels. |
| `hearth.spec.ts` | both | The first visit (light the hearthstone, pick, strike, take the road); a day at home (build, give a job, choose a blessing, rest, open the map); gathering (a tap picks nothing, a hold picks one, holding on keeps picking; D-033); the road sign's light-pack page and the store's top-up; the chip always naming a next thing while work is under way; a passing keeper never taking the store's prompt (D-038); a keeper greeted by a hold and opened by a tap; Escape closing one layer at a time; the supper the store keeps (D-042); held Strike turning to the night Hollow and swinging until it breaks. |
| `expedition.spec.ts` | both | The HUD; four blessing slots on a first trip; the first Hollow teaching strike and sidestep; a scripted gamepad playing the glade with pad glyphs; keyboard movement, strike and sidestep; a strike turning to the Hollow beside you; gathering by holding (a tap picks nothing); High Draught glade 1 cleared by the bot; standing in the cold until a fall and waking at the hearth; the pause menu's walk home; a Warden met, named and broken; a second round starting on a full bar; a cooling blessing saying it is not ready; the Warden's gold name; the Hollow count only falling; the stone shell and the cold wick each saying what to do (D-043); the Ringworks loading; the bot and seed inert in production. |
| `befriend.spec.ts` | both | Through a Warden's fall (the bot holds the fight on the dev clock): the glade mends with the fight's buttons put away, the ring brings the creature, and the befriending is played there by keys at 1280×720 and by touch at 667×375 (D-064); the rest on the mended glade's dev route. A friend made by reading the creature and offering when it is curious (D-036, D-040); a mistimed berry kept, with a second push or footsteps startling it (D-051); arriving with no berries; the berries shown being the pack, and an empty hand still making a friend; a press while it turns back spending nothing; a key held as the meadow opens doing nothing until let go; the keeper that will not eat from the hand; walking home asking first; the meadow route inert in production; on a phone, the thumb walks up and the gold button offers, is plainly not live on arrival, and a tap by habit spends no berry. |
| `journey.spec.ts` | dev | The map (what is next, what is closed and why, what you carry; keys walk the road and Backspace goes home; a freed region is marked and its chapter page plays once); homecoming for a keeper, for a fall and for a walk home from the mended glade; both endings, the choice turned back, and what Continue says. |
| `touch.spec.ts` | both | With a touch screen emulated (844×390, also 667×375, 932×430 and 1180×820): the first visit by touch; Pause under a slow thumb and a quick one; on the road the thumb walks and Sidestep and Strike answer with the HUD clear; carried blessings are buttons; a plan placed by touch; How to play's touch column; portrait asks for a turn; the free stick; tap to walk (a tap goes there, a hold steers, a thing is used, Hollows are struck, a place with no way says so, a finger on the thing or on Use is never a walk; D-034, D-041); a tap on a Hollow strikes it; tap to walk while making a friend; left-handed buttons; the touch settings remembered; a change of place dropping the held thumb; buttons apart, no key names and the corners published at each size; a mouse and keyboard player never sees the touch controls. |
| `screens.spec.ts` | dev | Takes pictures, and fails on overflow: title, How to play, settings, every story page, map, homecoming, pause and the end of the road, at 1280×720 and 1920×1080, at 100% and 150% text; and the map on a phone (844×390). |
| `panels.spec.ts` | dev | D-044: at 667×375, 844×390, 1180×820 and 1280×720, at 100% and 150% text, every panel fits, scrolls its body, keeps its last button row in reach and has nothing pressable under 44 px on touch; Left and Right move between the two answers of a question; Escape in Gear closes one layer; touch rows come first in settings; no key names on touch; a toast stays clear of the chips; a page that opens after a fight ignores presses still in flight (`ui/press-guard.ts`); How to play scrolls by keys and pad, describes Use as the gold button reads, and on a small phone (667×375) shows the one column for the hand in use with nothing cut off; in the mended glade the prompt reads "Offer" as the button does; Start opens and closes pause. |
| `gamepad.spec.ts` | dev | A stand-in pad (`navigator.getGamepads()`, standard mapping) plays the game: the title and its menus; How to play's pad column in the names of the pad in hand (Xbox, PlayStation, Nintendo) and "Not in this place" where an action has no pad button; a hearth task (gather by hold, Plans on R3, Y eats, B is Sidestep with a plan in hand and R3 puts it away); the whole fighting kit at the hearth on the road's buttons with nothing spent; the road, making a friend in the mended glade, the map, settings and pause. D-046, D-047. |
| `moment.spec.ts` | dev | The "you got something" moment (`ui/moment.ts`) in its dev room: every kind at every size; no press lets it go before its guard is down, then a key, a click, a tap or a pad's A or B does; a small one takes no press and no focus; three queued show one at a time; with less motion there is no burst; each fits a phone and a laptop at both ends of the text size. D-050. |
| `perf.spec.ts` | dev | The frame cost guard: with the loop stopped and frames driven by hand, the hearth, a road fight with many Hollows, a Warden fight and the mended glade each stay inside an allocation budget and a (generous) time budget per frame. It measures the JS heap and CPU time headless; it says nothing about a GPU. |
| `journey-shell.spec.ts` | dev | The shell read cold at a phone's landscape size and a laptop's: one walk of the whole road per size, every page between the title and the end of the book saying what to do next and what its buttons do. |
| `ending.spec.ts` | dev | The last choice and the finale: the answer's pages, the player's own hearth painted from the save, the story in numbers, the closed book with its thank-you and the one Discord link; every page waits before it reads a press, closes only by its own buttons, works by keys, pad and touch, and fits at both sizes and text sizes. |
| `space.spec.ts` | dev | Room at the hearth (D-049): the light's edge and a plan in hand, moving a building by keys, click and touch, a hearth level arriving as a moment. |
| `stormwatch.spec.ts` | both | Stormwatch (D-058) switched off in the committed build (no request off the game's origin, no control, nothing stored) and switched on against a fake hub on 127.0.0.1. |
| `full-run.spec.ts` | dev | The whole story from New story to an ending through the real scenes. Real keys at the hearth and for making a friend; the rules bot (`?bot=1`) holds the controls in the glades. Nothing is passed through `__hw.flow`; `__hw` is only read, to check the save says what the screen says. |

"Both" means the spec uses the production build for some tests and the dev server for others; "dev" means every test runs against the dev server, so the production bundle is exercised only by the "both" specs.

`full-run.spec.ts` takes about 12 to 17 minutes at its default pace (16.8 min in the round-5
follow-ups run, on a loaded machine). `FULL_RUN_PACE=1` plays the bot's
fights in real time (about 30 minutes); `FULL_RUN_SEED` changes the seed (default 11). A fall is
not a failure there: the run wakes at the hearth, reads why, and sets out again. Leave it out of
a quick pass: `pnpm test:e2e --grep-invert "whole story"`.

### Known timing sensitivities

- **The game's clock slows under load.** Headless Chromium here presents a frame every 65 to 115 ms. The engine runs at most 8 steps (133 ms) of game in a frame and drops the rest, so when frames come later than that the game runs slower than the wall: 0.74x at an idle hearth and 0.57x in a glade, measured at load 28 on ten cores (`workstreams/tests-r8.md`). Every "passes alone, fails in the suite" of rounds 6 to 8 that was looked into had a wall-clock wait in it. Tests wait on facts and count game time ([rules 1 to 3](#writing-a-browser-test-that-will-not-rot)). Frame rate measured in a test says nothing about a real display.
- **Keys must be held across frames.** The game polls input once a frame, so a zero-length press can fall between two frames. `press` from the kit and `tap(page, key)` from `helpers.ts` hold the key for two frames.
- **The hearth ignores keys for about 0.25 s after a panel or page closes.** A test that closes a panel and presses at once will lose the press; wait for the panel to be gone and the prompt to be up. Pause has no cooldown (D-039): only the press that closed a panel is swallowed until it is released.
- **A plan in hand: wait for the `place` prompt, not for `data-fits`.** A spot outside the warm light also fits, and its first Enter only asks (D-039). Under load `raiseNest` in `hearth.spec.ts` stopped on such a spot and failed (round-5 follow-ups; open as hearth-r6 item 1).
- **Held input does not cross a scene change** (D-041), and the befriending ignores input held into it until it is released (D-040). A test that holds a key through a change must let go and press again.
- **Two things in reach at once.** `hearth.spec.ts` "a day at home" once failed 1 run in 49 when the hearthstone and a keeper were equally near; the scene now breaks the tie. If it comes back, look there first.
- **Long tests set their own timeout** (60 to 240 s; the whole story far more). The test timeout is wall time, so a machine under load can still push a long fight past it: that is why whole-suite runs belong to the gate on a quiet machine, and why the report prints each failure's game speed. A test that fails only under load is still a test to make sturdy (facts and game time, not sleeps).
- **Ports.** If either port of a worktree's offset is taken, the config picks the next free pair and prints it; a run that fails at once with a port error usually means a server from a killed run is still up. Stop it by its process id.

## Screenshots

Non-negotiable 2 asks that work is looked at as a first-time player. Pictures go to
`docs/design/screens/local/` (a lane uses `docs/design/screens/local/<lane>/`), which is
git-ignored.

- **Every screen outside play:** `pnpm test:e2e tests/e2e/screens.spec.ts`.
- **A scene in play:** start a dev server, open a dev route, look. From a spec, `shot(page, 'name')` from `helpers.ts` waits for the page to settle and writes `docs/design/screens/local/name.png`. `expedition.spec.ts` and `befriend.spec.ts` also leave `expedition-telegraph.png` and `befriend-startle.png` there.
- Dev routes are listed in [architecture.md](architecture.md#dev-routes-inert-in-production-builds).

## The `NODE_ENV` caveat

A shell that exports `NODE_ENV=production` (the build machine for this project does) makes
Vite's dev server report `import.meta.env.DEV === false`. Every dev route and handle is then
inert, with no error to say why. Vitest sees the same
value. So:

```sh
NODE_ENV=development pnpm exec vite --port 5180 --strictPort   # pick a free port; stop it by its process id
```

`playwright.config.ts` already sets `NODE_ENV=development` for its own dev server, so
`pnpm test:e2e` needs nothing. `pnpm check` and `pnpm build` are not affected. Unit tests that
care about `import.meta.env.DEV` allow for both values.

## Never verified by a person or on real hardware

Everything above is a machine checking a machine. As of 2026-12-13 (round 6 merged, round 7 in
flight) these have not been checked and no tool used here can check them: a real phone, a real
gamepad, an integrated GPU, and sound by ear. In full:

- **Touch on a real phone or tablet.** Only Chromium's emulation, with scripted touch events, at 667×375, 844×390, 932×430 and 1180×820. Unknown: thumb reach, palm touches, a real coarse pointer, momentum scrolling in panels, Safari on iOS (WebGPU support, the address bar, safe areas and notches, the rotate prompt), the buzz, performance on a phone GPU. Every round-5 touch log says the same: emulation is not a phone.
- **A real gamepad.** `gamepad.spec.ts` feeds a scripted standard-layout pad through `navigator.getGamepads` and plays the title, the hearth (with the fighting kit), the road, the befriending, the menus and settings; the PlayStation and Nintendo names are checked from the pad's id string alone. No controller has been held: non-standard layouts, dead zones, a real R3 click under a thumb that is also steering, rumble and how a real browser reports each pad family are unchecked.
- **Frame rate on an integrated GPU.** The 60 fps target has never been measured on a real display. The headless number is meaningless (above). CPU time for update and render was measured headless (0.08 to 0.26 ms a frame, `workstreams/perf-audit.md`); GPU time never. Texture memory is about 75 MB after the plates work, up to about 108 MB with several big figures on stage (by the plates log's count), which matters most on exactly that hardware. The Effects: Light setting (D-039) was made for slow GPUs and has not been tried on one. `perf.spec.ts` guards allocation and CPU time per frame, headless; it is not a frame rate and not a GPU.
- **Audio by ear.** Sounds are rendered and measured in unit tests. Nobody has listened on speakers to whether it sounds good, whether the mix is balanced, or whether it loops without a seam. That includes the sounds added in round 5 (the "curious" chirp, the "no", the late supper).
- **The browser suite on Linux or on GitHub's runners.** Only macOS with Metal. Two runs on GitHub's runners timed out (see CI).
- **Browsers other than Chromium.** Safari, Firefox and Edge have not been opened.
- **Play by a person to the ending.** The owner's playtests (feedback 1 and 2, D-016 to D-018, D-033, D-036) reported on the strike, the first Warden, the hearth, gathering and befriending; a third note asked for the fighting kit at the hearth (round 6). No person is recorded as having played the later regions or the ending, and the changes made in answer to those playtests have themselves only been checked by tests and by agents playing cold (`workstreams/cold-keys*.md`, `cold-touch*.md`). Length, difficulty and whether the later hearth teaches itself are known only from the bot and the campaign test.
- **Reading by a person at 150% text or with reduced motion on.** Overflow is tested; comfort is not.
- **The live site after a deploy.** The Pages workflow builds and publishes; no test opens the published URL. It was opened by hand once, early; not after rounds 4 or 5.
- **The whole browser suite on `main` after the last round-5 merge.** All 138 passed before the follow-ups merge; after it only four specs and the whole story were run, on the follow-ups branch.
