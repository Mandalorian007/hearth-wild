# hearth-polish: the hearth, read cold and made good

**Owns:** `games/hearthwild/scenes/hearth/**`, `games/hearthwild/content/lines/hearth-scene.ts`,
`games/hearthwild/content/lines/tutorial.ts`, `tests/e2e/hearth.spec.ts`.

Read `hearth-scene.md` Log (open issues) first. Then play the first visit and three later days.

Fix, in order of what a first-time player hits:
- Toasts cover a panel's title; several fire at once. Nothing may cover a panel heading.
- A keeper stands on top of the traveller at the hearthstone; a keeper "Asleep in its nest" is
  drawn walking. What the ledger says and what is drawn must agree.
- `tutorial.objective.openPlans` names Twigjack whoever needs the nest.
- Gear panel scrolls at 1280×720: make it fit.
- The night Hollow: see it at night in a screenshot; it must read as frost/harm and the prompt
  must say what to do.
- After an ending the road sign says "Turn back the last page" (PM added, `sign-turn-back`):
  check it reads right, and that the objective chip says something true once the story is told.
- Gamepad: a binding and glyph for plans/`build`; play the first visit on the pad mapping
  (as far as headless allows) and say what you could not check.
- The static import of `art/index.ts` removed main's lazy chunk: import types only if you can.
- Feel: picking, building, raising, resting and the morning report should each have a small,
  clear response (sound, a dab of light, a number that moves). Nothing new, just truthful juice.
- Frame cost: measure `update`+`render` time in dev over a busy day (several keepers, buildings)
  and remove allocations you find. Report numbers.

## Log

### Wave 3: hearth polish (branch `ws/hearth-polish`)

**What landed** (all in `scenes/hearth/**`, the two lines files and `tests/e2e/hearth.spec.ts`)
- News: the scene queues its toasts (`say`) and shows one line at a time; the same line is not
  repeated, a warning goes first, and nothing is shown while a panel is open (a line cut short
  comes back when the panel closes). What a panel action answers with (refusals, "taken up",
  job set, gear asked for) is a status line at the foot of the panel (`.hw-said`, `role=status`),
  never a toast over its heading.
- HUD: the keeper strip and the note sit side by side in one column, so the note is no longer
  under the keeper chips.
- Keepers: a keeper whose place is within 84 px of the traveller waits a step aside (sleepers
  stay in bed). A keeper still walking to bed or supper reads "Going to bed" / "Coming in for
  supper" in the HUD strip, the ledger and its own panel, so words and drawing agree.
- `tutorial.objective.openPlans` is now `{keeper} needs a nest. Open your plans` (the scene's
  own `hearthScene.objective.nestFor` is gone).
- Gear panel: three compact cards across; at 1280×720 its body is 322 px in a 322 px box (was
  679 in 553).
- Night Hollow: when it comes the page leans toward it for 2.6 s (not under "Less motion"), the
  objective chip becomes "A Hollow is at the edge of the light. Strike it" with the gold trail to
  it, the toast says what striking it does, and "Strike with J" shows above the prompt whenever
  it is in reach, even beside a bench or bush.
- After an ending: the sign reads "Press E to turn back the last page and choose again"; with
  nothing left to do the chip reads "The story is told. The hearth is yours".
- Pad: at the hearth the top button (Y) opens and puts away the plans (input context `hearth`:
  `build` gets pad button 3, `eat` keeps Q only; removed on exit and while covered). The Plans
  chip shows the Y glyph.
- Art: the scene imports the art module's types only and takes `effects`/`AMBIENT` from a
  dynamic import (the same module `main.ts` loads).
- Feel: picked goods fly from the bush (or site) to the traveller and the pack chip bumps; each
  knock while helping a build throws a warm spark at the site; setting a plan down sparks; a
  raised or bettered building gets the gold ring of returned light; rest turns the page with a
  sound and the morning report's lines come in one after another (not under "Less motion").
- Fewer allocations each frame: no closures in `interact`, `keeperSpot`, `render`, `drawWorld`;
  indexed loops in `resolveWalk`, `collectSpots` and the draw loops; the HUD's keeper rows and
  the guide's view object are reused.

**How to see it**: `NODE_ENV=development pnpm dev`, `/?scene=hearth` (first visit), or the e2e
spec `tests/e2e/hearth.spec.ts` (screens in `docs/design/screens/local/hearth-*.png`).
`window.__hwHearth.scene` (dev only) is the scene, for measuring.

**Contracts**
- `PanelHost.doing(keeper: KeeperId, said: string): string` (new, `panels.ts`).
- HUD root: `data-step="nightHollow"` while tonight's Hollow is the objective (`data-goal` is
  where it stands).
- Lines: `tutorial.objective.openPlans` takes `{keeper}`; `hearthScene.keeper.pinned` takes
  `{keeper}` and `{job}`; `hearthScene.keeper.auto` takes `{keeper}`;
  `hearthScene.prompt.signTurnBack` has a `{key}`.

**Numbers** (headless Chromium, dev server, day with 6 keepers at work, 13 buildings, 9 nodes,
20 s of walking; the headless GPU presents about 10 frames a second, so only the scene's own
time means anything)
- `update`: mean 0.10 ms, p95 0.3 to 0.5 ms, before and after (1200 calls).
- `render`: mean 0.16 to 0.34 ms, p95 0.3 to 0.6 ms, before and after (about 190 calls). The
  differences between runs are noise.
- Sampled allocation attributed to the hearth scene and rules over the 20 s: 7.4 MB before,
  5.6 MB after. `resolveWalk` 1.05 MB to 0.19 MB, `collectSpots` 0.79 MB to 0.17 MB,
  `drawWorld` 0.73 MB to 0.38 MB. What is left is mostly boxed numbers in unoptimised dev code
  and the two rules helpers below.

**Open issues**
- The art module is still in the main chunk: `scenes/befriend/index.ts` and
  `scenes/expedition/{index,draw,fx,styles}.ts` import it statically (Vite says so in the build
  log). The hearth no longer does.
- Pad was played with a simulated standard gamepad in headless Chromium (first visit start to
  the map, plans with Y, place with A, put away with B, ledger with Select). Not checked: a real
  controller, rumble, other layouts' glyph names, and focus movement inside panels by d-pad
  beyond the first focused button.
- The "story is told" chip was seen by forcing the `stay` goal; reaching it by play needs every
  other errand done.
- A berry bush still shows its pick prompt while the first Hollow is the objective.
- The panel grows by one line when its status line first appears.

**Requests**
- `game/actions.ts`: bind `build` to a pad button for good (and decide where `eat` lives at
  home), then the `hearth` input context can go.
- `scenes/befriend`, `scenes/expedition`: import types only from `../../art` and load the module
  as the hearth does, to get the lazy art chunk back.
- `rules/hearth/core.ts`: `buildingOf` and `waitingTotal` use `for…of`; they are the largest
  remaining allocators on the hearth's frame in dev (0.9 MB and 0.6 MB per 20 s). Indexed loops
  would clear it.
- `docs/DECISIONS.md`: note that at the hearth pad Y is plans; that hearth news shows one line
  at a time and never over a panel; that tonight's Hollow takes over the objective chip.

### Late fix: E at the hearthstone with a keeper beside it
The first full `pnpm test:e2e` run failed 1 of 49 (`hearth.spec.ts` "a day at home"): after closing the gear panel, E opened a keeper that had walked up beside the hearthstone, not the hearthstone. Cause is in the scene, not the test: `collectSpots` in `world.ts` scored the two by distance alone. The hearthstone now wins the tie (score −60) when both are in reach. The spec step also re-walks to the hearthstone inside its retry. After the fix: hearth spec 2 passed three times in a row; full run 49 passed.
