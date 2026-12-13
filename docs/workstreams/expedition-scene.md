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

### What landed
- `scenes/expedition/index.ts` (`createScene(ctx, { destination, stage })`): the scene. `draw.ts` (the world from sim state), `fx.ts` (pooled marks for events), `hud.ts` (DOM HUD, `keyText`), `styles.ts` (CSS for both scenes), `run-seam.ts` (contract C9).
- `scenes/befriend/index.ts` (`createScene(ctx, { region, keeper })`).
- `content/lines/expedition-scene.ts`: new copy only (`expedition.*`, `meadow.walk`).
- `tests/e2e/expedition.spec.ts` (8 tests), `tests/e2e/befriend.spec.ts` (3 tests).

### How to see it
`NODE_ENV=development pnpm dev`, then `/?scene=expedition&dest=<id>&stage=<n>` and `/?scene=befriend&region=<id>`. Dev only: `&bot=1` (the rules bot holds the controls; in the meadow, a steady hand), `&seed=<n>`. Both are inert in a production build (tested). The scene root publishes `data-status|scene|objective|stage|of|destination|flame|hollows|telegraphs|tx|ty|face|prompt|bot`; the meadow root `data-trust|mood|near|holding|prompt|keeper|region`.

### Input map (expedition)
| Hand | Action | Sim input |
|---|---|---|
| WASD / left stick | `moveLeft/Right/Up/Down` via `input.stick` | `moveX`, `moveY` |
| J / mouse left / pad X | `strike` (held) | `strike` |
| Space | `sidestep` (pressed) | `sidestep` |
| 1–4 | `blessing1..4` (pressed) | `blessing` 0–3 |
| Q | `eat` (pressed) | `eat` (the rules pick berry or tonic) |
| E | `interact` (held) | `interact` (gather, return the ring; the Ringwright's choice is a hold in the scene) |
| Mouse | moved or down → aim is the direction from the traveller to the pointer; striking by key without the mouse, or any gamepad input, returns to the rules' soft aim | `aim` |
| Esc | pause (shell). "Walk home" asks first (`data-confirm="retreat"`) | n/a |

Meadow: walk with move, hold `interact` to offer, let go on the startle.

### Event → feedback
| Event | Seen | Heard |
|---|---|---|
| strike | swing pose (from sim) | `strike1..3` |
| sidestep / evaded | dash pose, fade; warm ring on a dodge | `sidestep` |
| hit | flash, sparks, hit-stop 45 ms (80 heavy, plus shake) | `hit` (panned) |
| shielded | deflect ring | `deny` |
| broken | the sprite shatters, hit-stop, shake | `broken` |
| lightReturned | motes fly to the lantern, carry chip pulses | `lightReturned` |
| spawn | rise mark, sprite reveals | low `telegraph` |
| telegraphStart / Land / Cancel | frost shape fills over the wind-up (exactly the hit area); flash on landing; fizzle | `telegraph`, `telegraphLand`, soft `chip` |
| blessingCast, effects | element flare, the effect's own shape, keeper echo | the blessing's sound |
| hurt | cold burst, frost wash, shake, hit-stop 60 ms; lantern circle shrinks with flame | `hurt` |
| shieldAbsorb / Cracked / Faded | stone flare; shell rings drop; slot shows "Shield up" while it holds | `stoneSkin`, `broken`, `deny` |
| status | status chip (frost if harm), mark on the target | soft cue |
| ate | warm ring, pack count | `eat` / `tonic` |
| stagger, plateCracked, shellUp/Crack/Broken | sparks, rings, hit-stop | `hit`, `broken`, `stoneSkin` |
| hesitate, companionStilled/Rises | warm ring, greyed sprite, prompt `beat.hesitate` | `trustUp`, `telegraph` |
| encounterStart, waveStart, encounterCleared, hazard | objective count; warm ring on clear | low cues, `chip` |
| gathered | gold motes, carry chip | `gather` |
| wardenPhase | ring burst, shake, pips, hit-stop 120 ms | low `broken` |
| ringBroken | warm ring and motes, pip turns gold | `lightReturned` |
| wardenBroken | wash, shake, hit-stop 250 ms, ground turns gold, banner, Warden kneels | `wardenFreed`, music `meadow` |
| ringReturned | wash and warm ring | `befriended` |
| say | caption with the speaker's name (`wardenLines(region)` for before/after); `before` also holds the fight ~2 s and leans the camera to the Warden | music `warden` |
| hint | one prompt chip (key names filled in) | `chip` |
| stageCleared | banner, ambient warms, exit turns gold, gold arrow if it is off the page | `stageClear` |
| exitReached | fade, then `stageCleared(result)` | `pageTurn` |
| fell | lantern gutters, banner, fade, then `fall(result)` | `fall`, music off |
| choice | caption, then "hold to continue" | `confirm` |

Hit-stop is off under reduced motion; shake follows `settings.screenShake`. There is no hit-stop setting.

### Contracts and decisions
- C9: `run-seam.ts` reads `flow.expeditionRun()` if the flow has it, else a default kit (`campaignKits()` when `rules/campaign.ts` exists, else `EXPECTED_KIT`); passes a `StageResult` to `stageCleared/fall/retreat` (ignored by today's flow).
- Blessing slots are shown only for the loadout the kit has (none on a first trip).
- The meadow draws the keeper 56 px further off than the rules' `distance` so the two bodies never overlap; trust, timing and the ring are the rules' own.
- `stage.prepare(ids)` is called on enter when the art has it (Warden, companion Hollow, Ringwright).

### Verified
- `pnpm check` (651 unit tests), `pnpm build`, both specs (11 tests) pass.
- A temporary spec (not committed) played every destination from stage 1 to its end with `?bot=1`, two seeds each: all 14 runs won (the six regions through the meadow to the hearth, the Ringworks to the ending).
- Mouse aim is tested in design px. Not verified: a real gamepad, frame rate on an integrated GPU (no measurement taken), and how the fight feels in the hand.

### Rules gaps / notes
- The meadow does not charge berries from the pack (`berriesSpent` is counted by the rules but the flow takes no result).
- Between stages nothing is carried (flame, loot) until the journey flow implements `expeditionRun()`.
- The stage label says "Glade 3 of 3" on a Warden stage.

### Requests
- **Merge of main was not done.** The one extra `git merge main` the PM allowed was refused by the permission check, so this branch is still on `8a36410` and was built and tested against the pre-economy rules. After the merge: re-run both specs; swap the local `tap` in `expedition.spec.ts` for the shared helper.
- Shell specs that expect stubs will fail once these scenes are in: `pause.spec.ts` ("on an expedition the pause menu offers the walk home": there is now a confirm) and any `stub(page, 'expedition'|'befriend')` assertion. Not edited.
- `flow.retreat()` from the meadow goes home without freeing the region; the meadow should probably not offer the walk home, or it should keep the befriending pending.
- The pause panel's walk-home has no confirm of its own; the scene wraps `flow.retreat` for its lifetime to supply one. Better owned by the shell.
- `actions.ts` has no right-stick aim; a gamepad gets the rules' soft aim.
