# Testing

How each gate is run, what the browser specs cover, where timing is delicate, how to take
screenshots, and what nobody has checked yet. Tooling and the definition of done are in
[engineering.md](engineering.md).

## The gates

| Command | What it does | When |
|---|---|---|
| `pnpm check` | `typecheck` (tsc), `lint` (Biome), `check:boundaries`, `check:public`, `test` (Vitest), in that order | Before every commit; CI on every push and pull request to `main` |
| `pnpm build` | typecheck, a Vite production build in `dist/`, then `check:dist` | Before reporting done; CI; the Pages deploy |
| `pnpm test:e2e` | Playwright, headless Chromium with WebGPU | By the PM at merge. A workstream runs only the spec files its brief names |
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

**No skipped or flaky tests.** A test that fails one run in fifty has a cause; find it and fix it.

## CI

- `.github/workflows/ci.yml`: `pnpm check` and `pnpm build` on every push and pull request to `main`.
- `.github/workflows/pages.yml`: `pnpm check`, `pnpm build`, then deploys `dist/` to GitHub Pages on every push to `main`.
- `.github/workflows/e2e.yml`: the browser suite, started by hand only. It is not a gate. Two runs on GitHub's runners (2026-12-13, software WebGPU) had many tests fail on time limits and hit the job's 30 minute limit; the suite is gated locally on macOS instead.

## The browser suite

```sh
pnpm exec playwright install chromium     # once on a fresh machine
pnpm test:e2e                             # everything (long: see full-run below)
pnpm test:e2e:fast                        # every spec but the whole story (219 tests)
pnpm test:e2e:full                        # only the whole story
pnpm test:e2e tests/e2e/hearth.spec.ts    # one file
pnpm test:e2e -g "a day at home"          # one test by name
```

Playwright starts two servers itself and stops them afterwards:

- a **production build** served by `vite preview` (`PREVIEW_URL`): what players get. `E2E_SKIP_BUILD=1` reuses an existing `dist/`.
- a **dev server** (`DEV_URL`): the only place the `?scene=…` routes and `window.__hw` exist.

Both ports are chosen inside 5300 to 5399 from a hash of the worktree's path
(`tests/e2e/ports.ts`), with `--strictPort`, and a server that is already running is never reused,
so several worktrees can test at once without testing each other's build (D-030).
`E2E_PORT_OFFSET` fixes the choice. `E2E_CHROMIUM_ARGS` replaces the browser flags.

After round 6 and the join lane (`ws/join-r7`) the suite lists 220 tests in 18 spec files
(`pnpm exec playwright test --list`): two projects, `chromium-webgpu` (219 tests) and `full-run` (1).
The whole suite takes about half an hour on five workers.

The viewport is 1280×720 unless a spec sets its own (the touch, panels and settings specs set
phone and tablet sizes; journey uses 1600×900). Timeouts are 30 s a test and 10 s an expectation unless the test sets
its own. Chromium runs with `--enable-unsafe-webgpu` and, on macOS, `--use-angle=metal`.

**The fixture** (`tests/e2e/fixtures.ts`; specs import `test` and `expect` from it, not from
Playwright) fails any test in which the page logs a console error, throws, logs a `[layout]`
warning, or has an element spilling off the frame (`window.__hwOverflows()` is not empty). A test
that expects an error says so with `allowErrors(page, …)`.

A lane's own gate is its spec twice over, so a test that passes once by luck shows:
`E2E_SKIP_BUILD=1 pnpm exec playwright test <spec> --repeat-each=2`.

**Shared steps:** `helpers.ts` (boot, `tap` a key across two frames, panels, `shot`),
`play-steps.ts` (the hearth and the road as a player's hands), `journey-steps.ts` (map,
homecoming, ending).

### What each spec covers

| Spec | Build | Covers |
|---|---|---|
| `boot.spec.ts` | both | The production build boots to the title with WebGPU; the title menu by keyboard; dev routes and handles are inert in production; the dev server exposes the ctx and jumps to scenes; with no WebGPU the player gets a message, not a blank page. |
| `story.spec.ts` | dev | New story → prologue → hearth; pages turn back and forth by keyboard; the prologue can be skipped; the whole story clicks through to an ending. |
| `save.spec.ts` | dev | Progress survives a reload and Continue returns to the hearth; a new story over an old one asks first; a corrupt save is repaired and the player is told. |
| `settings.spec.ts` | both | Settings persist; text size makes text larger; Reset story asks, erases the story and keeps settings; How to play shows the rule and the controls and fits one page at the largest text; each volume shows its level and goes to silent; settings by keyboard alone with focus in sight; no touch rows for a keyboard player; on a phone the page scrolls and Close stays in reach. |
| `pause.spec.ts` | both | Esc pauses and resumes; the title has no pause; the pause menu by keyboard, to the title; on a road it offers the walk home, asks once in its own words, and a scene can give the question its words and its result. |
| `ui-kit.spec.ts` | dev | `?scene=ui`: every widget of the kit, key glyphs, toasts and panels. |
| `hearth.spec.ts` | both | The first visit (light the hearthstone, pick, strike, take the road); a day at home (build, give a job, choose a blessing, rest, open the map); gathering (a tap picks nothing, a hold picks one, holding on keeps picking; D-033); the road sign's light-pack page and the store's top-up; the chip always naming a next thing while work is under way; a passing keeper never taking the store's prompt (D-038); a keeper greeted by a hold and opened by a tap; Escape closing one layer at a time; the supper the store keeps (D-042); held Strike turning to the night Hollow and swinging until it breaks. |
| `expedition.spec.ts` | both | The HUD; four blessing slots on a first trip; the first Hollow teaching strike and sidestep; a scripted gamepad playing the glade with pad glyphs; keyboard movement, strike and sidestep; a strike turning to the Hollow beside you; gathering by holding (a tap picks nothing); High Draught glade 1 cleared by the bot; standing in the cold until a fall and waking at the hearth; the pause menu's walk home; a Warden met, named and broken; a second round starting on a full bar; a cooling blessing saying it is not ready; the Warden's gold name; the Hollow count only falling; the stone shell and the cold wick each saying what to do (D-043); the Ringworks loading; the bot and seed inert in production. |
| `befriend.spec.ts` | both | A friend made by reading the creature and offering when it is curious (D-036, D-040); a mistimed berry kept, with a second push or footsteps startling it (D-051); arriving with no berries; the berries shown being the pack, and an empty hand still making a friend; a press while it turns back spending nothing; a key held as the meadow opens doing nothing until let go; the keeper that will not eat from the hand; walking home asking first; the meadow route inert in production; on a phone, the thumb walks up and the gold button offers, is plainly not live on arrival, and a tap by habit spends no berry. |
| `journey.spec.ts` | dev | The map (what is next, what is closed and why, what you carry; keys walk the road and Backspace goes home; a freed region is marked and its chapter page plays once); homecoming for a keeper, for a fall and for a walk home from the meadow; both endings, the choice turned back, and what Continue says. |
| `touch.spec.ts` | both | With a touch screen emulated (844×390, also 667×375, 932×430 and 1180×820): the first visit by touch; Pause under a slow thumb and a quick one; on the road the thumb walks and Sidestep and Strike answer with the HUD clear; carried blessings are buttons; a plan placed by touch; How to play's touch column; portrait asks for a turn; the free stick; tap to walk (a tap goes there, a hold steers, a thing is used, Hollows are struck, a place with no way says so, a finger on the thing or on Use is never a walk; D-034, D-041); a tap on a Hollow strikes it; tap to walk in a meadow; left-handed buttons; the touch settings remembered; a change of place dropping the held thumb; buttons apart, no key names and the corners published at each size; a mouse and keyboard player never sees the touch controls. |
| `screens.spec.ts` | dev | Takes pictures, and fails on overflow: title, How to play, settings, every story page, map, homecoming, pause and the end of the road, at 1280×720 and 1920×1080, at 100% and 150% text; and the map on a phone (844×390). |
| `panels.spec.ts` | dev | D-044: at 667×375, 844×390, 1180×820 and 1280×720, at 100% and 150% text, every panel fits, scrolls its body, keeps its last button row in reach and has nothing pressable under 44 px on touch; Left and Right move between the two answers of a question; Escape in Gear closes one layer; touch rows come first in settings; no key names on touch; a toast stays clear of the chips; a page that opens after a fight ignores presses still in flight (`ui/press-guard.ts`); How to play scrolls by keys and pad, describes Use as the gold button reads, and on a small phone (667×375) shows the one column for the hand in use with nothing cut off; in a meadow the prompt reads "Offer" as the button does; Start opens and closes pause. |
| `gamepad.spec.ts` | dev | A stand-in pad (`navigator.getGamepads()`, standard mapping) plays the game: the title and its menus; How to play's pad column in the names of the pad in hand (Xbox, PlayStation, Nintendo) and "Not in this place" where an action has no pad button; a hearth task (gather by hold, Plans on R3, Y eats, B is Sidestep with a plan in hand and R3 puts it away); the whole fighting kit at the hearth on the road's buttons with nothing spent; the road, the meadow, the map, settings and pause. D-046, D-047. |
| `moment.spec.ts` | dev | The "you got something" moment (`ui/moment.ts`) in its dev room: every kind at every size; no press lets it go before its guard is down, then a key, a click, a tap or a pad's A or B does; a small one takes no press and no focus; three queued show one at a time; with less motion there is no burst; each fits a phone and a laptop at both ends of the text size. D-050. |
| `perf.spec.ts` | dev | The frame cost guard: with the loop stopped and frames driven by hand, the hearth, a road fight with many Hollows, a Warden fight and the meadow each stay inside an allocation budget and a (generous) time budget per frame. It measures the JS heap and CPU time headless; it says nothing about a GPU. |
| `journey-shell.spec.ts` | dev | The shell read cold at a phone's landscape size and a laptop's: one walk of the whole road per size, every page between the title and the end of the book saying what to do next and what its buttons do. |
| `full-run.spec.ts` | dev | The whole story from New story to an ending through the real scenes. Real keys at the hearth and in the meadow; the rules bot (`?bot=1`) holds the controls in the glades. Nothing is passed through `__hw.flow`; `__hw` is only read, to check the save says what the screen says. |

"Both" means the spec uses the production build for some tests and the dev server for others; "dev" means every test runs against the dev server, so the production bundle is exercised only by the "both" specs.

`full-run.spec.ts` takes about 12 to 17 minutes at its default pace (16.8 min in the round-5
follow-ups run, on a loaded machine). `FULL_RUN_PACE=1` plays the bot's
fights in real time (about 30 minutes); `FULL_RUN_SEED` changes the seed (default 11). A fall is
not a failure there: the run wakes at the hearth, reads why, and sets out again. Leave it out of
a quick pass: `pnpm test:e2e --grep-invert "whole story"`.

### Known timing sensitivities

- **The headless GPU is slow.** Headless Chromium here presents a frame every 80 to 115 ms (about 10 a second), even on an empty scene. Tests wait on state (`data-` attributes the scenes publish, the save) and not on a count of frames or a fixed sleep. Frame rate measured in a test says nothing about a real display.
- **Keys must be held across frames.** The game polls input once a frame, so a zero-length press can fall between two frames. Use `tap(page, key)` from `helpers.ts`, which holds the key for two frames.
- **The hearth ignores keys for about 0.25 s after a panel or page closes.** A test that closes a panel and presses at once will lose the press; wait for the panel to be gone and the prompt to be up. Pause has no cooldown (D-039): only the press that closed a panel is swallowed until it is released.
- **A plan in hand: wait for the `place` prompt, not for `data-fits`.** A spot outside the warm light also fits, and its first Enter only asks (D-039). Under load `raiseNest` in `hearth.spec.ts` stopped on such a spot and failed (round-5 follow-ups; open as hearth-r6 item 1).
- **Held input does not cross a scene change** (D-041), and the meadow ignores input held into it until it is released (D-040). A test that holds a key through a change must let go and press again.
- **Two things in reach at once.** `hearth.spec.ts` "a day at home" once failed 1 run in 49 when the hearthstone and a keeper were equally near; the scene now breaks the tie. If it comes back, look there first.
- **Long tests set their own timeout** (60 to 240 s; the whole story far more). A machine under load from other worktrees running suites can still push a combat test past it. Rerun alone before blaming the code, then find out why: a test that fails only under load is still a test to make sturdy (wait on state, not on time). In round 5, hearth "while work is under way" and touch "a tap on a Hollow strikes it (stick)" each needed a retry once under load.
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
- **A real gamepad.** `gamepad.spec.ts` feeds a scripted standard-layout pad through `navigator.getGamepads` and plays the title, the hearth (with the fighting kit), the road, the meadow, the menus and settings; the PlayStation and Nintendo names are checked from the pad's id string alone. No controller has been held: non-standard layouts, dead zones, a real R3 click under a thumb that is also steering, rumble and how a real browser reports each pad family are unchecked.
- **Frame rate on an integrated GPU.** The 60 fps target has never been measured on a real display. The headless number is meaningless (above). CPU time for update and render was measured headless (0.08 to 0.26 ms a frame, `workstreams/perf-audit.md`); GPU time never. Texture memory is about 75 MB after the plates work, up to about 108 MB with several big figures on stage (by the plates log's count), which matters most on exactly that hardware. The Effects: Light setting (D-039) was made for slow GPUs and has not been tried on one. `perf.spec.ts` guards allocation and CPU time per frame, headless; it is not a frame rate and not a GPU.
- **Audio by ear.** Sounds are rendered and measured in unit tests. Nobody has listened on speakers to whether it sounds good, whether the mix is balanced, or whether it loops without a seam. That includes the sounds added in round 5 (the "curious" chirp, the "no", the late supper).
- **The browser suite on Linux or on GitHub's runners.** Only macOS with Metal. Two runs on GitHub's runners timed out (see CI).
- **Browsers other than Chromium.** Safari, Firefox and Edge have not been opened.
- **Play by a person to the ending.** The owner's playtests (feedback 1 and 2, D-016 to D-018, D-033, D-036) reported on the strike, the first Warden, the hearth, gathering and befriending; a third note asked for the fighting kit at the hearth (round 6). No person is recorded as having played the later regions or the ending, and the changes made in answer to those playtests have themselves only been checked by tests and by agents playing cold (`workstreams/cold-keys*.md`, `cold-touch*.md`). Length, difficulty and whether the later hearth teaches itself are known only from the bot and the campaign test.
- **Reading by a person at 150% text or with reduced motion on.** Overflow is tested; comfort is not.
- **The live site after a deploy.** The Pages workflow builds and publishes; no test opens the published URL. It was opened by hand once, early; not after rounds 4 or 5.
- **The whole browser suite on `main` after the last round-5 merge.** All 138 passed before the follow-ups merge; after it only four specs and the whole story were run, on the follow-ups branch.
