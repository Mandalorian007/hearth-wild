# Engine conventions

How Hearthwild uses the ThunderClap engine (`@thunderclap-engine/engine` 2.2.1). Each line gives
the convention, where Hearthwild follows it, and its source. The sources are the package README,
the engine repo (`docs/guide/*.md`, `src/*/README.md`, `demos/dungeon`, `templates/platformer`),
and last-rune, a finished game on the same engine. When last-rune and the engine docs disagree,
this file follows the engine docs. Audit and history: [workstreams/engine-conventions.md](workstreams/engine-conventions.md).

## Entry points and boundaries

- **Import only the public entry points** (`@thunderclap-engine/engine/<subpath>` from the
  package's `exports`; never `dist/` or `src/`). Enforced by `pnpm check:boundaries`. Source: the
  package README, "Design rules"; last-rune `scripts/check-boundaries.mjs`.
- **The game logic does not know the engine.** `rules/` is pure TypeScript that runs in Node. The
  boundary check also follows imports transitively, and holds rules to no presentation layer, no
  `Math.random`, no wall clock and no browser global (see [architecture.md](architecture.md)).
  Source: the engine README, "Design rules" 2 (one direction: games import the engine) and the
  core README's tick clock; last-rune's `rules/` layout and its Node-run rules tests.

## Boot and lifecycle

- **One `createGame` call, one ctx.** `main.ts` calls `createGame(engineOptions(...))`. That
  returns null without WebGPU, and the engine shows its own unsupported screen. `createGameCtx`
  then extends the engine ctx with `Object.assign` (`flow`, `settings`, `panels`, …). Source: the
  core README, "createGame"; last-rune `main.ts` and `game/ctx.ts`.
- **Crash screen on.** `crash: true`, plus `installCrashScreen` as the fallback for a failed boot.
  Source: the core README ("crash"); last-rune `main.ts`.
- **Optional modules attach by glob.** `attachOptional` loads `art/` and `audio/` if they exist, so
  the game boots while they are still being written. Source: last-rune `main.ts`.
- **The engine owns hide, background and device loss.** It flushes the save on hide, on
  `host.lifecycle` going to background and on device loss. `hooks.hide` commits the flow first. Device loss shows the engine's reload screen. The game
  adds no `visibilitychange` listener of its own. Source: the core README, "Lifecycle".

## Frame loop and clock

- **Fixed 60 Hz update, variable render; only the top scene updates.** All scene changes go
  through `GameFlow` on top of `ctx.stack`. The pause menu is a transparent scene named `pause`,
  so the sim beneath it stops, as in the platformer template's pause scene. Source: the core
  README, "SceneStack"; `templates/platformer/src/scenes/pause.ts`.
- **Time comes from the loop.** Rules take `dt`; scenes pass the loop's dt. `ctx.clock` is the
  tick clock for anything that must replay. Wall time (`performance.now`) is used only where wall
  time is meant: bake time-slicing (`art/atlas.ts`), the sprite cache's LRU (`art/stage.ts`), and
  the music director's 150 ms watchdog, which checks `engine.state === 'running'`. Source: the
  core README, "createGame: the tick clock".

## Input

- **Actions, not keys.** 21 named actions (`game/actions.ts`) are bound through the engine's
  `Binding`s. Rebinding and glyphs come from the engine. Source: `docs/guide/input.md`.
- **`buttonKeys`** lists the keys that still reach the game while a DOM button has focus:
  Escape and the arrows. Source: the input README; last-rune `game/actions.ts`.
- **Touch is an `ActionSource`** (`ui/touch.ts`) that feeds the same actions. Source: the input
  README, "ActionSource".
- **Releasing keys on blur is the engine's job.** The game adds nothing. Source: the input README.

## Rendering

- **Materials are created once and reused; draw params are scratch objects.** `art/stage.ts`
  builds its five materials at construction and reuses them every frame (non-negotiable 7; the
  per-frame allocation audit is in [workstreams/perf-audit.md](workstreams/perf-audit.md)).
  Source: the render README; `demos/dungeon/main.ts`.
- **All art is procedural.** Textures are baked from code into an atlas at boot. Source:
  `demos/dungeon/atlas.ts` (baked atlas); CLAUDE.md rule 4.

## Saves

- **One engine save store**: `createSaveStore({game, slot, version, migrations, defaults,
  schema})`. Nothing else touches `localStorage` (the boundary check enforces this). Source: the
  engine README, "Design rules" 4 (browser-only storage through `Host.storage`); the save README;
  last-rune `game/save.ts`.
- **Tell the player when storage is not there.** If `persistent` is false, `startGame` shows
  `shell.toast.noStorage`. If `loadResult === 'recovered'`, it shows `shell.toast.recovered`.
  Source: the save README, "loadResult"; last-rune `game/ctx.ts`.
- **Deliberate difference: a loose schema, then a field-by-field repair.** The engine's model is
  a strict schema that falls back to defaults, with the raw data kept in `<key>:backup`.
  Hearthwild's schema (`isSaveShaped`) only checks the outline. `repairSave` then mends each part
  on its own: a bad settings block does not cost the player their hearth, and a bad hearth does
  not cost them their story progress. `save.test.ts` checks that a valid hearth always survives
  the repair. The cost: a hearth the repair drops leaves no `:backup` copy. Only a version-1
  hearth that fails `isHearthState` can be dropped this way.

## Audio

- **Unlock, and pause while hidden, come from `withAudio`/`attach()`.** The game never resumes
  the context itself. Source: the audio README, "Unlock and the iframe" and "Background and pause".
- **Buses:** music on `music`, the world on `sfx`, menu sounds on `ui`. Volumes come from the
  settings. Source: the audio README, "Buses".
- **The in-game pause uses `audio.pause` / `audio.unpause`.** While the `pause` scene is on the
  stack, every bus except `ui` and `music` freezes in place: telegraph wind-ups, the trust hum and
  the road's wind. They resume where they stopped. Wired in `game/pause-audio.ts`, tested in
  `game/pause-audio.test.ts`. Source: the audio README, "Buses" → "Pause". (Neither last-rune nor
  the engine's demos do this. The README names `pause` as the call for an in-game pause menu.)

## UI

- **Panels go through the engine's `PanelStack`** (`ctx.ui.stack.push`), which traps focus,
  closes on Esc and works with the pad through `PadNav`. Pages are built with the engine's `h`
  and `button` helpers and the parchment theme. Source: `docs/guide/ui-and-hud.md`; last-rune
  `ui/panels.ts`.
- **The pause menu is a transparent scene that pushes one modal panel.** Source:
  `templates/platformer/src/scenes/pause.ts`.

## Testing

- **Rules are tested in Node; the browser is tested with Playwright on headless WebGPU.** Dev
  handles exist only under `import.meta.env.DEV`. Specs drive the game through them and through
  real input. Source: `docs/guide/testing-your-game.md`; last-rune `tests/e2e/`.

## Build and deploy

- **Vite, `base: './'`, a static `dist/` on GitHub Pages.** The engine sits in its own chunk.
  Source: the engine README, "Quick start"; last-rune `vite.config.ts`.
- **Ahead of last-rune:** `check:dist` refuses a production build that contains dev routes or
  handles, or that lacks the version stamp. `check:public` keeps emails, home paths and
  credentials out of the public repo.
