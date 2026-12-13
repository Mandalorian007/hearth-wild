# Workstream: expedition-scene (wave 2)

Read `_common.md`, `_wave2.md`, game-design.md §2, §3, §4, §6, §7, pitch.md ch. 2–3, 9.

## Goal
The blight, playable and readable: real-time solo combat driven by `rules/combat`, and the
befriending minigame driven by `rules/befriend`. It must feel good (weight, hit-stop, clear
telegraphs) and be honest: every frost shape on the ground is exactly where and when harm lands.

## Owns
`games/hearthwild/scenes/expedition/**`, `scenes/befriend/**`, `content/lines/expedition-scene.ts`
(new copy only; reuse `combat.ts`, `story.ts` (`wardenLines`), `tutorial.ts`, `ui.ts` first),
`tests/e2e/expedition.spec.ts`, `tests/e2e/befriend.spec.ts`.

## Deliverables
1. `scenes/expedition/index.ts` → `createScene(ctx, { destination, stage })`: fixed-step
   `stepCombat` with input mapped from actions (move, strike, sidestep, four blessing slots, eat,
   tonic, interact; mouse aim and stick aim), render interpolation, camera follow with soft
   bounds, region backdrop/palette, y-sorted sprites with poses from sim state, frost ground
   telegraphs (shape, fill timing = wind-up), the lantern as a warm light, cold lights on
   Hollows, brambles/hazards, loot nodes (gold), the exit (gold, says why it will not take you
   yet), Light motes flying home to the lantern.
2. Every `CombatEvent` has a visible and audible answer (hit, hurt, break, blessing cast and
   effect, shell/guard break, Warden phase, ring cracked, ring returned, stage clear, fall).
   Hit-stop and shake respect settings.
3. HUD: lantern flame meter (the health; warm, guttering when low), berries/tonics with key
   glyphs, blessing slots with icon, cooldown sweep, dimmed state and key glyph, Warden guard and
   phase pips, one objective chip, the stage hints from content (`hints`) shown as prompt chips
   when the traveller enters them, stage n of N.
4. Wardens: intro line (`wardenLines(region).before`), fight, the ring breaks and they kneel
   (`after`), nobody dies. Ringworks: both stages and the Ringwright; ends through the flow
   (`stageCleared` after the last stage goes to the ending scene).
5. Run plumbing through `scenes/expedition/run-seam.ts` (contract C9 in `_wave2.md`): kit and
   carry-over in, `StageResult` out on clear, fall and retreat. Pause offers "Walk home" (retreat
   keeps what you carry) with a confirm.
6. Falling: the lantern gutters, a short gentle beat, then `fall`.
7. `scenes/befriend/index.ts` → `createScene(ctx, { region, keeper })`: the freed keeper in a
   meadow; offer a berry, hold to approach while the trust ring fills, release on the startle
   tell (visible and audible, `trustHum`), repeat until friends; failure costs time, never the
   keeper. Teach by doing: one prompt at a time. Ends with `ctx.flow.finishBefriend()`.
8. e2e: `expedition.spec.ts` (High Draught stage 1 cleared by real input with a scripted
   keyboard player or by the rules bot driving the same input path in DEV; a fall; a retreat;
   screenshots `expedition-fight`, `expedition-telegraph`, `expedition-warden`,
   `expedition-clear`, `ringworks`), `befriend.spec.ts` (make a friend; screenshot `befriend`).
   A DEV-only `?bot=1` that feeds the rules bot's input into the scene is welcome: the PM will
   use it for full-run tests and balance. It must be inert in production.

## Done when
`pnpm check`, `pnpm build` and your two specs pass; all seven destinations load and are winnable
with `?bot=1`; screenshots read clearly cold; Log written (input map, event → feedback table,
rules gaps, requests).

## Log
