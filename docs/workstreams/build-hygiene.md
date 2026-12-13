# build-hygiene (round 2)

Lane: build, CI and code hygiene. Branch `ws/build-hygiene`.

## What changed

| File | Change |
|---|---|
| `vite.config.ts` | `define` for `__APP_VERSION__` and `__APP_COMMIT__`; chunk groups `engine` and `rules`; the PM's `server.watch.ignored` line |
| `globals.d.ts` (new), `tsconfig.json` | the two globals typed; the file added to `include` |
| `games/hearthwild/main.ts` | `#app[data-version]`; dev-scene globs only in DEV; art imported eagerly |
| `scripts/check-dist.mjs` (new) | fails `pnpm build` if dev code is in `dist/` or the version is not baked in |
| `scripts/check-public.mjs` (new) + `.test.ts` | the public-repo guard, part of `pnpm check` |
| `package.json` | `check:public`, `check:dist`, `test:e2e:fast`, `test:e2e:full`; `build` ends with `check:dist` |
| `playwright.config.ts` | two projects: `chromium-webgpu` (all but the full run) and `full-run` |
| `.github/workflows/pages.yml` | release label `v<version>+<sha7>` (optional name in front) |
| `.github/workflows/e2e.yml` | quick suite on push to main; `fast` / `full` / `all` by hand |
| `.github/workflows/ci.yml` | comment only (the gate now includes the two new checks) |
| `biome.json` | schema 2.6.4 → 2.6.11 (the installed Biome) |
| `tests/e2e/boot.spec.ts` | dev-inert test covers every dev route; new version test |
| `tests/e2e/helpers.ts` | unused `stub()` removed |

## 1. Version in the build

**The global is `__APP_VERSION__`** (a `string`, e.g. `"0.1.0+abc1234"`): the package.json
version, `+`, the 7-character commit. `__APP_COMMIT__` is the commit alone. Both are replaced
with string literals by Vite in dev, in the build and in unit tests; typed in `globals.d.ts`.
The commit is `GITHUB_SHA` in CI, else `git rev-parse --short=7 HEAD`, else `"dev"`.

- Title scene (not my file): `editionMark(__APP_VERSION__)` already gives `v0.1.0`, so
  `releaseLabel()` can fall back to it: `import.meta.env.VITE_RELEASE_LABEL ?? __APP_VERSION__`.
- `main.ts` sets `#app[data-version]` to it in every build (for bug reports and e2e).
- `pages.yml` now builds with `VITE_RELEASE_LABEL="v0.1.0+abc1234"` (push), or
  `"<name> v0.1.0+abc1234"` when run by hand with a name. Before, a push gave
  `main-<40-char sha>`, which has no edition number, so the title printed nothing. The label is
  also written to the workflow run summary. The `label` input is now optional (default empty).

## 2. Biome

`biome.json` named schema 2.6.4; the lockfile installs 2.6.11. Schema URL aligned.
`pnpm lint`: "Checked 177 files. No fixes applied.", no info or warning lines.
(`package.json` still says `^2.6.4`; not changed, since that would touch the lockfile.)

## 3. Bundle and code-splitting

`pnpm build` script sizes, minified (gzip):

| Before (`9e8653a`) | | After | |
|---|---|---|---|
| `index` | 940.27 kB (302.42) | `engine` | 495.67 kB (157.18) |
| `renderer` (engine, fetched late) | 77.68 kB (25.52) | `index` (scenes, art, UI) | 350.77 kB (115.29) |
| `audio` (fetched late) | 24.30 kB (9.58) | `rules` (rules + content) | 171.78 kB (54.31) |
| `gallery` (dev scene) | 10.87 kB (4.65) | `audio` (fetched late) | 24.33 kB (9.60) |
| `audio-scene` (dev scene) | 4.15 kB (2.17) | runtime | 0.22 kB |
| **total** | **1057.27 kB** | **total** | **1042.77 kB** |

What the history says: the scenes were never lazy. In `8a36410` the scene glob was
`{ eager: true }`. The one lazy chunk was `art/index.ts`, imported dynamically by `main.ts`; it
went into the main chunk once scenes imported art statically. That chunk bought nothing for load
time anyway: `main.ts` awaits the art bake before the title.

What I did, from my files:
- **`engine` chunk** (the engine package, 47% of the script). It changes only on a dependency
  bump, so a returning player keeps it cached across game releases (Pages deploys on every push
  to main). It also now holds the engine's forward renderer, which the engine imports
  dynamically at boot: before, that was a second round trip after the main script ran; now it
  is preloaded with the rest.
- **`rules` chunk** (rules + content: they import nothing outside themselves, so no cycle
  between chunks; checked in the built files' import lists).
- All three are `modulepreload`ed from `index.html`, fetched in parallel. No chunk is over
  500 kB, so the size warning is gone without raising its limit.
- The two dev-scene chunks no longer ship (15 kB).
- `main.ts` imports art eagerly, so it is no longer one of the two causes of
  `INEFFECTIVE_DYNAMIC_IMPORT`. The other cause is Request 1.

What I did not do: lazy-load `expedition` and `befriend`. Measured with a probe build, they are
79.6 kB and 8.7 kB minified (25.9 + 3.6 kB gzip): 8% of the script, on a path every player
reaches in the first minutes. The scene factories are synchronous
(`game/ctx.ts:116`, `scenes[name](ctx, params)`), so from `main.ts` it would need a stand-in
scene that swaps itself for the real one when the chunk arrives. Not worth the risk for 8%;
Request 2 says what a proper version needs.

## 4. The zero-vertex `warm` warning

Chrome logs once per page load (not per frame; counted 1 in 3 s on the title, dev and build):
`Calling [RenderPassEncoder "warm"].Draw with a vertex count of 0 is unusual.`

It is the engine's pipeline warmer, by design:
`node_modules/@thunderclap-engine/engine/dist/render/core/warm.js:76` (`pass.draw(0)` in a 1×1
scratch pass labelled `warm`), queued by every `FullscreenPass` when it is made
(`render/fullscreen.js:78` → `:93`). The game makes those passes through the engine's post
stack: `createGame` in `main.ts`, and `ctx.post.set(PICTURE_BOOK_POST)` in `main.ts`
(`attachOptional`). The empty draw moves WebKit's first-draw shader compile (hundreds of ms)
to load time; see the engine CHANGELOG, "Pipeline warming (B13)".

Not fixed, on purpose: the only switch is turning the warmer off
(`pipelineWarmer(device).enabled = false`), which trades a harmless Chrome notice for a stall in
Safari. It is a `warning`, not an error, so the e2e console guard does not trip. An engine-side
fix (Request 5) would be to draw into a zero-size scissor or otherwise avoid `draw(0)`.

## 5. Dev routes are inert in production

- `scripts/check-dist.mjs` runs at the end of `pnpm build` and fails it if `dist/` holds: a
  chunk named like a dev scene; any `__hw…` global other than `__hwOverflows`; a read of a dev
  query (`.get('scene')`, `bot`, `seed`, `kit`, `dest`, `stage`, `region`, `chapter`, `woke`,
  `nogpu`); a dev scene factory or its markup; or an unreplaced `__APP_VERSION__`. It also
  requires the version string to be present.
- Negative test, by hand: built `main`'s `main.ts` into a scratch dir; the check failed with 7
  problems (the `gallery` and `audio-scene` chunks and their factories). So before this branch,
  two dev scenes shipped as unreachable chunks; now they are not built.
- `tests/e2e/boot.spec.ts` (against `vite preview`): seven routes (`?scene=ui&nogpu`,
  `gallery`, `audio`, `expedition…&bot=1&seed=7`, `befriend…&bot=1`, `hearth&woke`, `?dev`) each
  show the title and nothing else, no engine message, `window` has no `__hw…` key but
  `__hwOverflows`, and no dev-scene script is requested.
- Dev still works: `?scene=gallery` and `?scene=audio` open on the dev server (looked by hand),
  `?scene=expedition` and `?nogpu` in `boot.spec.ts`.

## 6. Dead code, with evidence (listed, not deleted, unless it was in my files)

Method: for every `export`, a whole-word search over `games/`, `tests/`, `scripts/`; for every
line key, a search for the quoted key and for template prefixes (`` `ui.keeper.${…}` ``).

**Deleted (my file):** `stub()` in `tests/e2e/helpers.ts`: no importer, and nothing in `games/`
sets `data-stub` any more.

**Exports with no reference anywhere, not even in their own file:**
- `art/ink.ts:84` `lerp`, `:92` `kf`
- `art/painters/backdrops.ts:457` `cardGround`
- `audio/bank.ts:1292` `isSfxName`
- `rules/combat/geom.ts:145` `shapeAnchor`
- `rules/types.ts:79` `ELEMENT_OF_KEEPER`
- types: `content/lines/expedition-scene.ts:80` `ExpeditionSceneLineId`,
  `scenes/hearth/guide.ts:65` `GoalStep`, `ui/lines.ts:89` `ShellLineId`

**Exports used only by tests (not by the game):** `content/lines/combat.ts:156` `combatLine`,
`content/lines/ui.ts:356-381` `keeperWork`, `elementName`, `regionBlurb`, `paramsOf`, `fmt`,
`content/regions.ts:490` `stageById`, `rules/befriend.ts:154` `runBefriend`,
`audio/mixdown.ts:12` `mixdown`, `audio/moods.ts:393` `barSignature`,
`audio/bank.ts:126` `SFX_CEILING`. (Test kits and the `*_PARAMS` tables are test support by
design and are left out.)

**Dead selector halves:** `tests/e2e/hearth.spec.ts:16` and `tests/e2e/touch.spec.ts:287`
still accept `.hw-screen[data-stub="map"]`, which nothing renders.

**Line keys with no use in the game.** 1003 keys; 301 are reachable only through a template
prefix and were not judged. 3 are used only by a test: `prompt.gather` (`combat.ts:109`; the
scenes use `expedition.prompt.gather` and `hearthScene.prompt.gather`),
`story.ending.cold.turnBack` (`story.ts:176`), `tutorial.howto.rule` (`tutorial.ts:139`).
129 have no quoted use and no prefix use:
- `content/lines/ui.ts` (72): all of `ui.title.*` but `edition` and `turnBack` (12),
  `ui.pause.*` but `toHearth` (6), `ui.settings.*` (23), `ui.common.{back,next,skip,yes,no,saved}`,
  `ui.hearth.*` (9), `ui.map.{ringworks,ringworks.blurb,goHome,freed,notYet,next,packEmpty}`,
  `ui.plans.{cancel,noFit,new}`, `ui.ledger.pin.{auto,change}`, `ui.fall.body`,
  `ui.hearthstone.bench`, `ui.homecoming.quiet`. The shell prints its own `shell.*` copy
  (`ui/lines.ts`) for these screens, so this is a second, unused set.
- `content/lines/tutorial.ts` (36): `tutorial.howto.*` (10: `title`, `ruleGold`, `ruleFrost`,
  `controls`, `loop`, `loop.1-4`, `fall`, `close`), 25 `tutorial.note.*` (`flame`, `telegraph`,
  `flits`, `stageClear`, `warden`, `wardenGuard`, `trustRing`, `haulage`, `blessingReady`,
  `echo`, `homecoming`, `care`, `dimmed`, `wick`, `tonic`, `pin`, `watering`, `brute`,
  `hesitates`, `stone`, `ringReturned`, `forge`, `chain`, `lamps`, `mending`),
  `tutorial.prompt.letGo`.
- `content/lines/hearth.ts` (7): `chip.{rank,day,dusk,night,plan,planFree}`, `new.upgrades`.
- `content/lines/hearth-scene.ts` (6): `hearthScene.thing.reeds`, `.place.walk`,
  `.hud.keepers`, `.plans.none`, `.hearthstone.restNow`, `.gear.wait`.
- `content/lines/expedition-scene.ts` (2): `expedition.gathered`, `expedition.exit.open`.
- `content/lines/journey.ts` (2): `journey.map.pick`, `journey.home.kept`.
- `content/lines/story.ts` (3): `story.ringwright.{before,middle,after}`.
- `ui/lines.ts` (1): `shell.back`.

Caveat: a key built some other way (an id held in a rules table under a different quoting, or
passed through a variable) would be missed by this search. Check each before deleting. The 25
unused `tutorial.note.*` lines are worth a design look, not just a delete: they are teaching
notes that were written and never shown.

## 7. e2e gates

- `pnpm test:e2e:fast`: project `chromium-webgpu`, 80 tests in 12 files (everything but
  `full-run.spec.ts`).
- `pnpm test:e2e:full`: project `full-run`, 1 test (the whole story; about 12 minutes by its
  own header, 16 by the playtest log).
- `pnpm test:e2e`: both, 81 tests in 13 files, as before.
- `pnpm exec playwright test <files>` still works for any spec; it runs in whichever project
  holds the file.
- The full-run spec is untouched. It is one test, so no worker setting shortens it; the win is
  only that the other 80 no longer wait for it, and that it can run alone without 4 other
  browsers taking frames from it. Workers are left at Playwright's default (half the cores).
- `e2e.yml`: push to main runs `fast`; by hand, choose `fast`, `full` or `all`. Still not a
  merge gate and Pages does not wait for it. No secrets.

## 8. Public-repo guard

`pnpm check:public` (`scripts/check-public.mjs`, wired into `pnpm check` before the unit tests)
reads every tracked file and every new unignored file, and fails on: an email other than
`noreply@anthropic.com` or `…@users.noreply.github.com`; a `/Users/<name>` or `/home/<name>`
path; a GitHub / npm / Anthropic / OpenAI / AWS / Google / Slack token shape, a JSON web token,
or a private key block. There is no per-file allow-list.

**It found nothing on the current tree** (217 text files), so nothing was hidden or excused.
That it can find things is shown by `scripts/check-public.test.ts` (6 tests: each kind is
flagged, the two no-reply addresses and package versions such as `pnpm@10.27.0` are not).
It does not look at git history, only at the files as they are now.

## 9. PM note: file watchers and `.claude/`

- `vite.config.ts` has the `server.watch.ignored` line (same four globs), just above `build:`.
  I wrote it from the PM's description, not from the commit (it was not on local `main` when I
  looked, `b0ab747`): if main's formatting differs, take main's.
- Other watchers: none sees `.claude/`. Playwright's dev webServer is that same Vite server;
  `vite preview` does not watch; `testDir` is `tests/e2e`. `vitest run` does not watch, and
  `vitest` (watch mode) uses Vite's watcher, so the same ignore applies; its `include` globs are
  rooted (`games/**`, `tests/unit/**`, `scripts/**`), so worktree copies are not collected.
  Biome skips `.claude/worktrees/` through `.gitignore` (`vcs.useIgnoreFile`).
  `check-boundaries` walks only `games`, `tests`, `scripts`, `tools`. `check-public` asks git
  for the file list. `tsc` includes only `games`, `tests/unit`, the configs and `scripts`.
  This is by reading the configs; I could not run a watcher from the main checkout.

## Verified, and how

- `pnpm check`: typecheck, Biome (177 files, no warnings or infos), boundaries (167 files),
  `check:public` (217 files), unit tests **817 passed in 35 files** (811 in 34 before; +6 are
  the guard's tests).
- `pnpm build`: passes, `check-dist: ok`. One warning left (Request 1).
- `pnpm exec playwright test tests/e2e/boot.spec.ts tests/e2e/save.spec.ts`: **9 passed**
  (boot 6, save 3), 0 failed, 0 skipped, 17 s.
- `playwright test --list` per project: 80 + 1 = 81.
- Console at boot read with a script against `vite preview` and the dev server.

## Not verified

- **Anything on GitHub's runners.** `pages.yml`'s new label step, `e2e.yml` on push, and the
  `timeout-minutes` expression were not run (I never push). `e2e.yml` has still never been seen
  green on Linux/SwiftShader; its 30 and 75 minute limits are guesses. The workflow files were
  not even parsed by a YAML tool here (none installed); read by eye only.
- **How long `test:e2e:fast` takes.** The shared rules forbid running the whole suite. The PM's
  first run will give the number.
- The rest of the e2e suite against the new chunking: only boot and save were run. The chunk
  split changes no module, only which file each lands in, and both servers booted and played
  through save/continue, but the other 72 tests were not run on this branch.
- Returning-player cache behaviour of the `engine` chunk on Pages (reasoned from the stable
  content hash, `engine-D1mb6ifT.js` across four builds here, not measured in a browser).
- Safari. The warm draw exists for it; I did not look at its console.

## Requests

1. **`scenes/hearth/index.ts:184`** (`void import('../../art').then(…)`, type at `:178`): make
   it a static import. Art is already in the main script (every other scene imports it
   statically), so this dynamic import splits nothing and is the last cause of the
   `INEFFECTIVE_DYNAMIC_IMPORT` warning in every `pnpm build`.
2. **Lazy scenes, if wanted** (`game/flow.ts` `SceneFactories`, `game/ctx.ts:116`): let a
   factory return `GameScene | Promise<GameScene>` and have the flow hold the current scene
   until it resolves. `main.ts` can then give `expedition`, `befriend`, `homecoming`, `ending`
   as `() => import(…)`. Gain: at most 88 kB minified (30 kB gzip) off first load. My advice:
   do not, unless load time on phones becomes a complaint.
3. **`scenes/title/title-scene.ts:24`**: `releaseLabel()` could fall back to
   `__APP_VERSION__`, so local and preview builds print their edition too (see section 1).
4. **Dead code** in section 6: owners to delete or wire up. `tests/e2e/hearth.spec.ts:16` and
   `tests/e2e/touch.spec.ts:287`: drop the `[data-stub="map"]` half.
5. **Engine (upstream, not this repo):** `PipelineWarmer.warm` uses `pass.draw(0)`
   (`dist/render/core/warm.js:76`), which Chrome reports once per page as unusual.
6. **Docs (docs-sync lane):** `README.md:58` and `CLAUDE.md` "Commands" could name
   `pnpm test:e2e:fast` / `:full`, `pnpm check:public`, and that `pnpm check` now includes the
   public guard and `pnpm build` the dist check.
