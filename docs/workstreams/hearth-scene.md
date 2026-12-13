# Workstream: hearth-scene (wave 2)

Read `_common.md`, `_wave2.md`, game-design.md §2, §5, §6, §7, pitch.md ch. 4–8.

## Goal
The hearth, playable and lovely: the traveller walks a painted clearing at the hearthstone where
keepers visibly live and work (walk to sites, gather, haul to the store, eat, sleep), and the
player does the few things only they can: set down plans, hand-gather, assign jobs, upgrade,
light lamps, collect gear, choose blessings for the road, rest until morning, open the map.

## Owns
`games/hearthwild/scenes/hearth/**`, `content/lines/hearth-scene.ts` (new copy only; reuse
`hearth.ts`, `ui.ts`, `tutorial.ts` ids first), `tests/e2e/hearth.spec.ts`.

## Deliverables
1. `scenes/hearth/index.ts` → `createScene(ctx, { tutorial, woke })`. Drives `rules/hearth`
   (`stepHearth`, actions, selectors, `drainEvents`) with real time; draws through `ctx.art.stage`
   (hearth backdrop, buildings, keepers with poses, day/night ambient, lamps and the hearthstone as
   warm lights, a cold Hollow at the edge at night when the rules say one tests the light).
   Saves through `ctx.flow.saveHearth` on meaningful changes and on exit.
2. Traveller movement (WASD/stick), camera, y-sorting, walkable bounds, interact prompts
   (`promptChip`) on the nearest interactable only; gold marks everything interactable.
3. HUD: one objective chip (always says the next useful thing), day clock, store (resources with
   icons), Light and Hearth rank meter, keeper ledger (who is doing what, hungry/tired, tier,
   why idle in words). Panels (kit `openPanel`): build/plans (cost, what it is for, who works it;
   disabled with the reason), keeper card (jobs, switch job, blessing and tier), loadout (slots,
   dimmed blessings and why), gear (staff/cloak/pack: what it needs, collect), store.
4. Build placement: choose a plan, see its footprint in gold where it fits and why not where it
   does not, confirm; raising is visible (keepers haul, progress shown).
5. Tutorial (`tutorial: true`): the first hearth visit per game-design §6, driven by real state
   (not timers): each step names one action, completes when the state shows it done, and ends by
   calling `ctx.flow.completeTutorial()` and pointing at the map. A returning player (`woke`) gets
   one line saying what happened.
6. Sound and motion: `ctx.music('hearthDay'|'hearthNight')`, `hearthCrackle` ambience, sfx on
   build, haul, rank up, gear; keepers' idle/work/sleep poses; motes for Light.
7. The door out: an obvious "Open the map" at the road, disabled with a plain reason when the
   rules say you cannot leave.
8. `tests/e2e/hearth.spec.ts`: tutorial start to finish by real input, build a plan, assign a
   job, rest until morning, open the map; screenshots `hearth-day`, `hearth-night`,
   `hearth-build`, `hearth-ledger`, `hearth-loadout`.

## Done when
`pnpm check`, `pnpm build` and your spec pass; the screenshots read clearly cold; Log written
(what a player sees minute by minute in the tutorial, rules gaps you hit, requests).

## Log

### Wave 2: the hearth scene (branch `ws/hearth-scene`)

**What landed**
- `games/hearthwild/scenes/hearth/index.ts`: `createScene(ctx, params: SceneParams['hearth']): GameScene`.
  Drives `rules/hearth` in real time (`stepHearth`), draws through `ctx.art.stage`, saves through
  `ctx.flow.saveHearth` (on build, job change, rest, pause, exit). Movement, follow camera, y-sort,
  one prompt for the nearest thing, gold ring on it, gold trail to the current objective.
- `world.ts` (pure layout: walking, spots, placement cell, clock/sky, keeper spots), `guide.ts`
  (pure: which objective comes next), `hud.ts` (objective chip, note, clock, store chips, Light and
  rank meter, keeper ledger strip, pack chip, key hints), `panels.ts` (hearthstone: blessings, gear,
  rest; store and pack; plans; ledger; keeper; morning report), `styles.ts`.
- `content/lines/hearth-scene.ts`: every word the scene says.
- `world.test.ts`, `guide.test.ts`: 16 unit tests. `tests/e2e/hearth.spec.ts`: 2 tests.

**How to see it**
`NODE_ENV=development pnpm dev`, then `/?scene=hearth` (tutorial on a fresh save) or
`/?scene=hearth&woke`. In the built game: New story, read the story, and you are in it.
Keys: WASD move, E use (hold where the prompt says hold), J strike, B plans, Tab ledger, Enter
sets a plan down, B or Backspace puts a plan away.

**The tutorial, minute by minute** (the e2e plays it by real input in about 20 s; a new player
takes about a minute)
- 0:00 You stand at the bottom left of a dim meadow. One chip: "Carry your flame to the
  hearthstone". A gold trail leads to it. Nothing else is on screen: no meters, no keys.
- ~0:05 At the stone the prompt says hold E. Holding for 1.2 s lights it: the warm circle opens,
  the clock, Light meter and pack chip appear, a note says what warm light means.
- ~0:10 to 0:25 "Pick berries, 0 of 4". The trail leads to the nearest bush; E kneels and picks.
  Berries go straight to your pack so the count reads on the chip.
- ~0:25 The clock rolls to golden hour over 2.5 s. A Hollow stands at the edge under cold light;
  the camera leans to it; the note says cold light is harm. Objective: strike it.
- ~0:30 Three strikes break it. "The hearth took back 1 light". `completeTutorial()` runs, the
  hearth is saved.
- After: "Take the road to the High Draught", trail to the road sign, E opens the map.
- A returning player who fell (`woke`) gets one line: `tutorial.note.fall`. It is not talked over
  by smaller news while it shows.

**Contracts**
- Test hooks on the HUD root (`.hw-hearth`) `dataset`: `hero` ("x,y"), `goal` ("x,y"), `step`,
  `phase`, `prompt` (spot kind, or `move`, `strike`, `empty`, `place`, `put-away`, `sign-wait`,
  `sign-done`), `placing`, `fits`, `lit`.
- Buttons carry `data-action` (`plan-<building>`, `pin-<keeper>-<job>`, `rest`, `done`, ...); see
  the spec for the ones in use.
- DEV only: `window.__hwHearth = { state(), changed(), panels }`. Not present in production.

**Decisions and rules gaps** (scene-local; none change `rules/`)
- The tutorial runs on a fresh `createHearth(1)` with the clock frozen, and saves only when it is
  done. The tutorial Hollow never attacks.
- The rules know a night Hollow is "showing" but not where it is or that it can be struck. The
  scene places it, lets it be broken once a day, and grants the stalker's low Light with `addLight`.
- A soft-aimed swing steps the traveller in so it lands; without it, strikes from just outside
  reach missed and read as a bug.
- Escape belongs to the shell's pause, so a plan is put away with B or Backspace.

**Open issues, said plainly**
- Gamepad is unverified, and there is no pad binding for `build`.
- Frame rate was not measured. Hot paths reuse scratch objects, but that is by reading, not by
  profiling.
- `scenes/hearth/index.ts` imports `art/index.ts` statically, so the build warns that main's dynamic
  import no longer splits it (`INEFFECTIVE_DYNAMIC_IMPORT`). Harmless, but the lazy chunk is gone.
- Engine toasts sit above panels; at 720p a toast fired just before a panel opens can cover the
  panel title for a few seconds (seen on the dev route, where `addKeeper` fires three at once).
- Idle keepers can stand over the traveller next to the hearthstone; a keeper marked "Asleep in
  its nest" may still be walking there in a screenshot.
- `tutorial.objective.openPlans` names Twigjack rather than the keeper who needs the nest.
- The gear panel scrolls at 720p (three cards do not fit).

**Requests**
- PM: 13 shell e2e tests (pause 3, save 3, screens 2, settings 1, story 4) wait for
  `.hw-screen[data-stub="hearth"]` or `[data-action="finish-tutorial"]`, which this scene replaces.
  Not edited, per `_wave2.md`. They need to play or seed past the tutorial instead.
- Shell: on resume the scene adds keepers for `progress.befriended` that the hearth lacks. If the
  homecoming flow does this itself, say so and the scene's reconcile can go.
- Input: a pad binding for `build`.
