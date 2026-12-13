# Engine conventions audit (ws/engine-conventions)

This audit compares Hearthwild with the conventions of the ThunderClap engine (2.2.1), as the
engine docs and last-rune practise them. Gaps in this lane are fixed. Gaps in other lanes are
listed under Requests. The conventions that came out of it are in
[../engine-conventions.md](../engine-conventions.md).

Sources:
- the package README (the package ships no `docs/`)
- the engine repo: `docs/guide/*.md`, `src/{core,input,audio,ui,save}/README.md`, `CHANGELOG.md`,
  `demos/dungeon`, `templates/platformer`
- last-rune: `main.ts`, `game/`, `ui/panels.ts`, `scripts/`

## Audit

| Area | Engine / last-rune practice | Hearthwild | Verdict |
|---|---|---|---|
| Entry points | Public subpaths only (engine README, "Design rules"); last-rune's `check-boundaries.mjs` | Same check, every code file | ok |
| Layering check | Engine: one direction, browser-only storage. last-rune checks entry points and rules ↛ engine | CLAUDE.md rule 5 asks for more than the check held: transitive engine reach, rules ↛ presentation, no `Math.random` or DOM in rules, content as data, no raw storage | **gap fixed** |
| Boot | `createGame` → null without WebGPU; extend ctx; `crash: true` (core README; last-rune `main.ts`) | Same: `engineOptions`, `createGameCtx`, `crash: true`, `installCrashScreen` fallback, `attachOptional` | ok |
| Lifecycle | The engine flushes the save on hide, background and device loss; device lost → reload screen | `hooks.hide` commits the flow; nothing extra | ok |
| Frame loop | Fixed 60 Hz update; only the top scene updates; pause is a transparent scene (platformer template) | `GameFlow` over `ctx.stack`; pause is a transparent scene named `pause` | ok |
| Clock | `ctx.clock` is the tick clock; "systems read it instead of keeping their own clocks" (core README) | Rules take dt. Wall time where wall time is meant (bake slicing, sprite LRU, music watchdog). `ui/touch.ts` makes its own dt from `performance.now` | ok; one minor **gap requested** (R3) |
| Input: actions | Named actions, `Binding`s, `buttonKeys` (input README) | 21 actions; `BUTTON_KEYS` = Escape + arrows | ok |
| Input: blur | Engine releases keys and pointers on blur or a hidden tab | Nothing extra; touch also drops on blur | ok |
| Input: map Backspace | `buttonKeys` names the keys that reach the game while a button has focus | The map adds a raw `keydown` for Backspace instead | deliberate difference (R4) |
| Panels | `PanelStack`: focus trap, Esc, arrowNav (default vertical, leaves arrows to sliders), `PadNav` | `PanelStack` + `PadNav`; `ui/panels.ts` adds its own Up/Down walker on `ui.root`. It runs before the engine's `document` listener and `preventDefault`s, so the engine's walker stands down. Effect: Up/Down walks off a volume slider instead of nudging it | deliberate difference, worth a comment (R2) |
| Rendering | Create materials once; reuse draw params (render README, dungeon demo) | `art/stage.ts` builds its 5 materials once; perf audit found the draw paths clean | ok |
| Saves: store | One `createSaveStore` with version, migrations, defaults, schema; storage only through it | Same; no raw `localStorage` (now machine-checked) | ok |
| Saves: feedback | Read `persistent` and `loadResult`; tell the player (last-rune) | Toasts for no storage and for a recovered save | ok |
| Saves: schema | Strict schema → defaults, raw copy in `<key>:backup` | Loose `isSaveShaped`, then `repairSave` mends each part on its own | deliberate difference (see below) |
| Audio: unlock, hidden tab | `withAudio` / `attach()` unlock on gesture and suspend while hidden | Engine does it; the music director's watchdog checks `engine.state` | ok |
| Audio: in-game pause | Audio README, "Pause": `audio.pause({keep})` is the call for an in-game pause menu (no demo and not last-rune uses it) | Nothing paused: telegraph wind-ups, the trust hum and the road's wind ran on under the pause menu and landed out of step on resume | **gap fixed** |
| Testing | Rules in Node; Playwright with WebGPU; dev handles behind `import.meta.env.DEV` (testing guide; last-rune) | Same | ok |
| Build / deploy | Vite, `base: './'`, static `dist/` (engine README; last-rune) | Same, plus `check:dist` and `check:public` (last-rune has neither) | ok, ahead |
| Docs | Each convention traceable to a source | `testing.md` gates table had neither `check:public` nor `check:dist`; `architecture.md` said only two layering rules were machine-checked; no conventions page | **gap fixed** |

Where the engine and last-rune disagree: last-rune does not call `audio.pause` from its pause
menu, but the engine's audio README names it as the in-game pause call. Following the engine
docs, Hearthwild now calls it. No other disagreement was found.

## Changes

- `scripts/check-boundaries.mjs`: now checks the whole of CLAUDE.md rule 5 that can be checked
  by machine:
  - rules reach the engine neither directly nor transitively;
  - rules import no `art/ scenes/ ui/ game/ audio/`;
  - no `Math.random`, `Date.now`, `new Date`, `performance`, browser globals or timers in rules
    (tests and `*-print.ts` CLI reports are excepted);
  - content imports only content and `rules/types.ts` (plus the `content/lines/index.ts` →
    `ui/lines.ts` exception) and never reaches the engine;
  - no `localStorage`/`sessionStorage` in game code outside tests.

  The tree passes as it is (186 files).
  - The checker is pure and exported (`checkFiles`).
  - New `scripts/check-boundaries.test.ts`: 7 tests, each rule fires on a fixture and a clean
    tree passes.
- `games/hearthwild/game/pause-audio.ts` (new) and a call in `game/ctx.ts`: while a scene named
  `pause` is on the stack, `ctx.audio.pause({ keep: ['ui', 'music'] })` runs. It unpauses when
  the scene leaves, including when the flow clears the stack under the menu.
  - Music and menu clicks keep playing.
  - The fight's voices freeze in place and resume where they stopped.
  - The settings panel plays no sfx preview, so nothing is silenced that the player expects to
    hear.
  - New `game/pause-audio.test.ts`: 3 tests against the real `SceneStack` and `AudioEngine`.
- Docs:
  - `docs/testing.md`: the gates table and the boundaries, public and dist checks.
  - `docs/architecture.md`: "What the machine checks".
  - New `docs/engine-conventions.md`.
  - `docs/README.md`: hub row.

Verified:
- `pnpm check`: 45 files, 974 tests, up from 43 files and 964.
- `pnpm build` with `check:dist`.
- `E2E_SKIP_BUILD=1 pnpm exec playwright test` on pause, settings, expedition, befriend and
  hearth: 48 passed.

## Deliberate differences, kept

- **Save repair instead of reset.**
  - The engine resets an invalid save to defaults and keeps the raw data in `:backup`.
  - Hearthwild's `repairSave` mends each part on its own, so a broken settings block or a stale
    field never costs a player their hearth or their story.
  - For a cozy game with one slot, that keeps more of the player's data.
  - The cost: a hearth the repair drops (version 1 but failing `isHearthState`) leaves no backup
    copy.
  - `save.test.ts` pins that a freshly created hearth always survives the repair.
- **Up/Down walks off sliders** (`ui/panels.ts`). The engine's `arrowNav` leaves Up/Down to a
  focused slider. Hearthwild's own walker keeps Up/Down for moving between rows, and Left/Right
  for the value. That reads more simply in a settings page that is mostly sliders.
- **Map Backspace** (`scenes/map/index.ts`). Adding Backspace to `BUTTON_KEYS` would also make it
  reach the game on every screen where a button has focus. A listener on the map element alone
  keeps the change local.
- **`check:dist` and `check:public`.** These go beyond last-rune and the engine: the repo is
  public and the build ships dev routes only in DEV.

## Requests

Ranked by effect on players and stability. None is a bug a player hits today.

1. **Expedition and befriend scene owners: a note, nothing to change.**
   - A sound started on the `sfx` bus while the pause menu is up starts frozen and plays on resume
     (audio README, "Pause").
   - Today every menu action goes through `finish()` in `ui/panels.ts`, which pops the pause scene
     before it calls the flow or the pause listeners. That pop unpauses synchronously, so "walk
     home" and "to title" sounds play at once.
   - Keep it that way. Any new pause-menu action that plays a world sound should close the menu
     first.
2. **`games/hearthwild/ui/panels.ts`, the `ctx.ui.root` `keydown` listener (about lines 340-356):
   add one line to the comment.**
   - The comment should say the listener deliberately overrides the engine `PanelStack`'s own
     ArrowUp/Down walking. Through `preventDefault` it takes the place of `arrowNav: 'vertical'`,
     and it differs only on sliders.
   - Why: the engine CHANGELOG (demos/dungeon, ws/demo-polish-2) removed exactly such a handler
     as a duplicate. A later cleanup could do the same here and silently change slider behaviour.
   - Alternative: if Up/Down nudging a slider is acceptable, delete the listener and let the
     engine do it.
3. **`games/hearthwild/ui/touch.ts`, `source.update()` (about line 1796): take dt from
   `ctx.clock.now()` instead of `win.performance.now()`.**
   - Why: the core README, "createGame: the tick clock", says systems read the tick clock
     instead of keeping their own, so touch-driven play replays deterministically with input
     recording.
   - The effect is small: dt is clamped to 0.1 s and the touch source only smooths sticks.
4. **`games/hearthwild/scenes/map/index.ts` (about line 237), the opening-tap guard: no change
   needed.**
   - It compares `performance.now()` with a DOM click, which is wall time on both sides.
   - Listed only so nobody "fixes" it to `ctx.clock`, whose ticks stop while the tab is hidden.
