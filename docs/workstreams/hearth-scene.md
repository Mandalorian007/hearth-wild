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
