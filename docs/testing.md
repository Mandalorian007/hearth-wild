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
with a seeded RNG and no browser. On 2026-12-12 the suite was 34 files, 811 tests, about 15 s.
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

The viewport is 1280×720. Timeouts are 30 s a test and 10 s an expectation unless the test sets
its own. Chromium runs with `--enable-unsafe-webgpu` and, on macOS, `--use-angle=metal`.

**The fixture** (`tests/e2e/fixtures.ts`; specs import `test` and `expect` from it, not from
Playwright) fails any test in which the page logs a console error, throws, logs a `[layout]`
warning, or has an element spilling off the frame (`window.__hwOverflows()` is not empty). A test
that expects an error says so with `allowErrors(page, …)`.

**Shared steps:** `helpers.ts` (boot, `tap` a key across two frames, panels, `shot`),
`play-steps.ts` (the hearth and the road as a player's hands), `journey-steps.ts` (map,
homecoming, ending).

### What each spec covers

| Spec | Build | Covers |
|---|---|---|
| `boot.spec.ts` | both | The production build boots to the title with WebGPU; the title menu by keyboard; dev routes and handles are inert in production; the dev server exposes the ctx and jumps to scenes; with no WebGPU the player gets a message, not a blank page. |
| `story.spec.ts` | dev | New story → prologue → hearth; pages turn back and forth by keyboard; the prologue can be skipped; the whole story clicks through to an ending. |
| `save.spec.ts` | dev | Progress survives a reload and Continue returns to the hearth; a new story over an old one asks first; a corrupt save is repaired and the player is told. |
| `settings.spec.ts` | both | Settings persist; text size makes text larger; Reset story asks, erases the story and keeps settings; How to play shows the rule and the controls and fits one page at the largest text; each volume goes to silent; settings by keyboard alone with focus in sight. |
| `pause.spec.ts` | both | Esc pauses and resumes; the title has no pause; the pause menu by keyboard, to the title; on a road it offers the walk home. |
| `ui-kit.spec.ts` | dev | `?scene=ui`: every widget of the kit, key glyphs, toasts and panels. |
| `hearth.spec.ts` | both | The first visit (light the hearthstone, pick, strike, take the road); a day at home (build, give a job, choose a blessing, rest, open the map); gathering (one press picks, holding keeps picking, pack first); the road sign's light-pack page and the store's top-up; the chip always naming a next thing while work is under way. |
| `expedition.spec.ts` | both | The HUD; four blessing slots on a first trip; the first Hollow teaching strike and sidestep; a gamepad playing the glade with pad glyphs; keyboard movement, strike and sidestep; a strike turning to the Hollow beside you; one-press gathering; High Draught glade 1 cleared by the bot; standing in the cold until a fall and waking at the hearth; the pause menu's walk home; a Warden met, named and broken; the Ringworks loading; the bot and seed inert in production. |
| `befriend.spec.ts` | both | A friend made with a berry and a patient hand; holding through a startle springs the ring and it can still be won; the meadow shows no cost it does not charge; walking home asks first; the meadow route inert in production. |
| `journey.spec.ts` | dev | The map (what is next, what is closed and why, what you carry; keys walk the road and Backspace goes home; a freed region is marked and its chapter page plays once); homecoming for a keeper and for a fall; both endings, the choice turned back, and what Continue says. |
| `touch.spec.ts` | both | With a touch screen emulated: the first visit by touch; on the road the thumb walks and Step and Strike answer with the HUD clear; carried blessings are buttons; a tablet size; a plan placed by touch; How to play's touch column; portrait asks for a turn; a mouse and keyboard player never sees the touch controls. |
| `screens.spec.ts` | dev | Takes pictures, and fails on overflow: title, How to play, settings, every story page, map, homecoming, pause and the end of the road, at 1280×720 and 1920×1080, at 100% and 150% text. |
| `full-run.spec.ts` | dev | The whole story from New story to an ending through the real scenes. Real keys at the hearth and in the meadow; the rules bot (`?bot=1`) holds the controls in the glades. Nothing is passed through `__hw.flow`; `__hw` is only read, to check the save says what the screen says. |

"Both" means the spec uses the production build for some tests and the dev server for others; "dev" means every test runs against the dev server, so the production bundle is exercised only by the "both" specs.

`full-run.spec.ts` takes about 12 minutes at its default pace. `FULL_RUN_PACE=1` plays the bot's
fights in real time (about 30 minutes); `FULL_RUN_SEED` changes the seed (default 11). A fall is
not a failure there: the run wakes at the hearth, reads why, and sets out again. Leave it out of
a quick pass: `pnpm test:e2e --grep-invert "whole story"`.

### Known timing sensitivities

- **The headless GPU is slow.** Headless Chromium here presents a frame every 80 to 115 ms (about 10 a second), even on an empty scene. Tests wait on state (`data-` attributes the scenes publish, the save) and not on a count of frames or a fixed sleep. Frame rate measured in a test says nothing about a real display.
- **Keys must be held across frames.** The game polls input once a frame, so a zero-length press can fall between two frames. Use `tap(page, key)` from `helpers.ts`, which holds the key for two frames.
- **The hearth ignores keys for about 0.25 s after a panel or page closes**, and pause has a 0.25 s cooldown. A test that closes a panel and presses at once will lose the press; wait for the panel to be gone and the prompt to be up.
- **Two things in reach at once.** `hearth.spec.ts` "a day at home" once failed 1 run in 49 when the hearthstone and a keeper were equally near; the scene now breaks the tie. If it comes back, look there first.
- **Long tests set their own timeout** (60 to 240 s; the whole story far more). A machine under load from other worktrees running suites can still push a combat test past it. Rerun alone before blaming the code, then find out why.
- **Ports.** If either port of a worktree's offset is taken, the config picks the next free pair and prints it; a run that fails at once with a port error usually means a server from a killed run is still up. Stop it by its process id.

## Screenshots

Non-negotiable 2 asks that work is looked at as a first-time player. Pictures go to
`docs/design/screens/local/`, which is git-ignored.

- **Every screen outside play:** `pnpm test:e2e tests/e2e/screens.spec.ts`.
- **A scene in play:** start a dev server, open a dev route, look. From a spec, `shot(page, 'name')` from `helpers.ts` waits for the page to settle and writes `docs/design/screens/local/name.png`. `expedition.spec.ts` and `befriend.spec.ts` also leave `expedition-telegraph.png` and `befriend-startle.png` there.
- Dev routes are listed in [architecture.md](architecture.md#dev-routes-inert-in-production-builds).

## The `NODE_ENV` caveat

A shell that exports `NODE_ENV=production` (the build machine for this project does) makes
Vite's dev server report `import.meta.env.DEV === false`. Every dev route and handle is then
inert, with no error to say why. Vitest sees the same
value. So:

```sh
NODE_ENV=development pnpm dev -- --port 5180    # pick a free port; stop it by its process id
```

`playwright.config.ts` already sets `NODE_ENV=development` for its own dev server, so
`pnpm test:e2e` needs nothing. `pnpm check` and `pnpm build` are not affected. Unit tests that
care about `import.meta.env.DEV` allow for both values.

## Never verified by a person or on real hardware

Everything above is a machine checking a machine. As of 2026-12-12 these have not been checked
and no test can stand in for them:

- **Touch on a real phone or tablet.** Only Chromium's emulation, with scripted touch events, at 844×390 and 1180×820. Unknown: thumb reach, palm touches, Safari on iOS (WebGPU support, the address bar, safe areas and notches, the rotate prompt), performance on a phone GPU.
- **A real gamepad.** One test feeds a scripted standard-layout pad through `navigator.getGamepads`. No controller has been held; non-standard layouts, dead zones and glyphs for other pad families are unchecked.
- **Frame rate on an integrated GPU.** The 60 fps target has never been measured on a real display. The headless number is meaningless (above). The baked atlases are large (about 200 MB of textures by the art log's count), which matters most on exactly that hardware.
- **Audio by ear.** Sounds are rendered and measured in unit tests. Nobody has listened to whether it sounds good, whether the mix is balanced, or whether it loops without a seam.
- **The browser suite on Linux or on GitHub's runners.** Only macOS with Metal.
- **Browsers other than Chromium.** Safari, Firefox and Edge have not been opened.
- **Play by a person to the ending.** The owner's first playtest (feedback 1, D-016 to D-018) reported on the strike, the first Warden and the hearth. No person is recorded as having played the later regions or the ending, and the changes made in answer to that playtest have themselves only been checked by tests. Length, difficulty and whether the later hearth teaches itself are known only from the bot and the campaign test.
- **Reading by a person at 150% text or with reduced motion on.** Overflow is tested; comfort is not.
- **The live site after a deploy.** The Pages workflow builds and publishes; no test opens the published URL.
