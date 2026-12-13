# space-r7 log

Branch `ws/space-r7`, cut from `pm/merge-hearth` at `67ca6f2`. Lane: room at the hearth (D-049):
a wider light, its edge drawn at the rule's radius, moving a building, the hearth level as a
moment, and the chip's late-game lines (H-5 for buildings, H-7). The lantern post is not built.

## 1. Room: the measure, before and after

The rule is `radiusAt(rank, kindle) = warmBase + warmPerRank * (rank - 1) + 280 * kindle`
(`content/hearth.ts`, `rules/hearth/core.ts`). Before: 640 + 60 a level. After: 700 + 80 a level.
A building is lit when its middle is inside the circle. The table is made by
`rules/hearth/room.ts` (`storyRoom`, the story sim, ideal player, seed 7) and printed by
`pnpm exec tsx games/hearthwild/rules/hearth/print-room.ts`; `room.test.ts` holds the floor.

Columns: lit cells; free lit cells; legal lit spots for the next building; of those, spots where
its whole footprint is lit; how many copies fit at once; lit spots left for a second building
after the first is set down (worst to best first spot).

### Before (640 + 60)

| Home from | Level | Radius | Lit | Free lit | Next | Lit spots | Wholly lit | At once | Left for a second |
|---|---|---|---|---|---|---|---|---|---|
| High Draught | 1 | 640 | 52 | 28 | sawmill | 16 | 2 | 6 | 9 to 13 |
| Greenwake | 2 | 700 | 68 | 35 | garden bed | 22 | 10 | 8 | 16 to 17 |
| Low Fens | 3 | 760 | 80 | 36 | still | 16 | 4 | 8 | 9 to 14 |
| Shalefall | 4 | 820 | 88 | 34 | quarry | 11 | 0 | 5 | 7 to 8 |
| Cinder Steps | 5 | 880 | 112 | 49 | forge | 18 | 3 | 7 | 13 to 15 |
| Stormfield | 6 | 1099 | 164 | 89 | dynamo | 64 | 40 | 21 | 55 to 58 |
| Ringworks | 7 | 1159 | 184 | 101 | mending bench | 62 | 47 | 21 | 53 to 56 |

### After (700 + 80)

| Home from | Level | Radius | Lit | Free lit | Next | Lit spots | Wholly lit | At once | Left for a second |
|---|---|---|---|---|---|---|---|---|---|
| High Draught | 1 | 700 | 68 | 42 | sawmill | 24 | 5 | 7 | 15 to 19 |
| Greenwake | 2 | 780 | 88 | 54 | garden bed | 37 | 22 | 14 | 28 to 32 |
| Low Fens | 3 | 860 | 112 | 65 | still | 32 | 22 | 15 | 24 to 28 |
| Shalefall | 4 | 940 | 120 | 63 | quarry | 32 | 7 | 11 | 23 to 27 |
| Cinder Steps | 5 | 1020 | 148 | 81 | forge | 39 | 17 | 12 | 29 to 33 |
| Stormfield | 6 | 1259 | 208 | 127 | dynamo | 85 | 67 | 27 | 76 to 79 |
| Ringworks | 7 | 1339 | 234 | 148 | mending bench | 91 | 80 | 29 | 82 to 85 |

The worst point is the first homecoming: 15 spots left for a second building after the worst
first choice. That is exactly the floor asked for, with no margin; the test asserts `>= 15`.
(Stormfield and Ringworks radii include the kindled hearth.)

### Bare meadow, by level (after)

| Level | Radius | Lit cells | Free lit | Cells gained | Room gained (2x2 buildings) |
|---|---|---|---|---|---|
| 1 | 700 | 68 | 42 | | |
| 2 | 780 | 88 | 61 | 20 | 4 |
| 3 | 860 | 112 | 83 | 24 | 5 |
| 4 | 940 | 120 | 90 | 8 | 1 |
| 5 | 1020 | 148 | 115 | 28 | 6 |
| 6 | 1100 | 164 | 130 | 16 | 3 |
| 7 | 1180 | 188 | 151 | 24 | 5 |
| 8 | 1260 | 208 | 168 | 20 | 4 |

Level 4 gives only 8 cells (room for one building): the grid's rows end before the circle does.
The moment and the hearthstone then say "The light reaches further" without a number.

## 2. What was built

- **The edge is the rule** (`scenes/hearth/space.ts`): one gold line at `radiusAt`, darker ground
  outside it; the scene's light uses the same radius. While a level-up rolls out the picture
  shows the rolling radius and the rule is already the new one (about a second).
- **With a building in hand**: lit cells get corner dots, the next level's ring is dotted and
  tagged "Level N", the rank box says "Level N lights n more cells", the ghost is gold where it
  fits and lit, grey where free but dark (its dark part drawn as dark), brown where it does not
  fit, and a gold outline with an arrow marks the nearest lit spot. Every reason has a line with
  the way out. Dark is never refused: the first press asks, the second sets it down. No frost.
- **Moving** (`moveBuilding` in `rules/hearth/actions.ts`): Plans, "Move a building", walk to it
  (or click it), Use/confirm lifts, the same verb sets it down, cancel or Plans puts it back.
  Free and at once. Owner, level, progress, paid goods, goods waiting and work under way go with
  it, and a keeper working there walks to the new place and carries on (jobs are keyed by uid);
  tests for each in `room.test.ts`.
- **A hearth level is a moment**: `Space.tick` sees `rankShown < rank` when the meadow is free,
  the camera looks at the hearthstone, the line rolls out, then `showHearthLevel` (the one
  `showMoment({ kind: 'hearth' })` call). The old toast and the `rankUp` sound are gone. The slot
  note and the "New plan" toast keep quiet when that moment is about to say the same thing
  (`momentWillSay`). `clearMoments` on scene exit.
- **Hearthstone page**: how much more warmth the next level needs, what it gives, and what warms
  a hearth with the rule's own numbers (`levelLines`).
- **H-5 (buildings)**: when nothing at home is left to do and an open plan cannot be paid for,
  the road chip reads "Fetch 6 wood for the sawmill on the road to the Greenwake" when the road
  ahead grows that good; after the ending, "…: walk the road to the High Draught again".
- **H-7**: with keepers home, no plan or upgrade left, nothing going up and no gear being made,
  the chip reads "Every plan stands. The hearth is whole, and yours" and points nowhere. The
  step is still `rest` (the e2e chip-follower stops on it); only the words and the marker change.

## 3. Shared files touched, and where

- `scenes/hearth/index.ts`: imports; `LIFT_REACH`, `CARRY_SECONDS`; fields for moving and the
  hint; `enter` (makes `Space`, host `startMoving`), `exit` (`clearMoments`); `update` (level-up
  branch, pick mode, carry timer); `togglePlans`; new `whyNot`, `startMoving`, `liftable`,
  `updatePicking`, `roadLine`; `blockerAt`; `updatePlacing`; the `rankRose`, `slotOpened` and
  `planUnlocked` cases; `markPlacing`; `refreshHud` (`setRankNote`); the `takeRoad` and `rest`
  cases of the goal switch; `follow`; the light's radius in render; `drawGround`; `drawWorld`
  (the lifted building). The unused `FROST` constant and `warmRadius` import were removed.
- `scenes/hearth/hud.ts`: `rankNote` element and `setRankNote` (it replaces the warmth sub-line
  while a building is in hand so the box keeps its size).
- `scenes/hearth/panels.ts` (not mine): `PanelHost.startMoving`, the "Move a building" row at the
  foot of the Plans panel, and the hearthstone's "hearth level" section now lists `levelLines`.
- `content/lines/hearth-scene.ts`: the `place.*` block, new `move.*` and `level.*`, three
  `objective.*` lines (`roadFor`, `roadAgain`, `whole`), four key entries for `move.*`.
- `rules/hearth/types.ts`: optional `rankShown` on `HearthState`.
- `tests/e2e/hearth.spec.ts`: the cold-spot and blocked-spot placement tests expect the new lines.
- Not touched: `ui/moment.ts`, `ui/touch.ts`, `art/**`, `tests/e2e/helpers.ts`,
  `tests/e2e/play-steps.ts`, `tests/e2e/touch.spec.ts`, `rules/combat/**`, `scenes/expedition/**`,
  `scenes/hearth/moments.ts`, `docs/DECISIONS.md`, `docs/design/hearth-space.md`.

## 4. Read cold

Screens in `docs/design/screens/local/space-r7/` (git-ignored): `story-keys-1280-level{1,2,4}-*`
and `story-touch-667-level{1,2,4}-*` (meadow, plans, plan near, at the edge, in the dark, and the
hearthstone page by keys), with the story's keepers and buildings for each level, plus the
earlier `keys-1280-*` and `touch-667-*` shots of placing, lifting, carrying and the moment.

Found and fixed: the level tag sat off screen (now placed on the ring inside the screen); the
rank note made the rank box grow into the touch pause button (now replaces the sub-line); the
slot note and plan toast repeated the level moment and drew over it (now quiet when the moment
says it).

Seen and left:
- On 667x375 the "Level N" tag can sit over a keeper or a toast for a moment.
- On the hearthstone page at 720p the three level lines are below the fold ("More below").
- At 667x375 a note beside four keeper chips wraps a word a line (the HUD's note column, not
  this lane's).
- The corner dots on lit cells are faint by design; the line and the ghost carry the meaning.

## 5. Proposed decisions (for the PM; `docs/DECISIONS.md` not edited)

1. `HearthState.rankShown` (optional, saved): the level whose moment has been seen. An older save
   takes its present level as seen.
2. Moving starts from the Plans panel ("Move a building"), then pick, lift, set: no new button
   and no new key.
3. No `rankUp` sound; the growth has soft ticks and the moment has its own.
4. During the level-up the camera looks at the hearthstone; it does not zoom out.
5. The level-up waits for a free meadow (no page open, the first visit's steps done).
6. Before the ending, the "fetch" chip names only the road ahead, never an older road; after the
   ending it names a freed road to walk again.
7. A plan set down in the dark asks once ("Not enough light here…"), then is allowed.

## 6. Requests

- `ui/moment.ts` / toast layer: a toast still on screen when a moment opens draws over the
  moment's picture. The moment should sit above toasts, or clear them.
- craft-r7: `showHearthLevel` (`scenes/hearth/space.ts`) is the only hearth-level call; route it
  through `moments.ts` if that file is to own all hearth moments.
- Lines now unused and safe to drop: `hearthScene.toast.level`, `hearthScene.hearthstone.warmth`;
  the rules reason `no.blocked` is no longer shown as its own line by the scene (it names what
  stands there instead).
- `docs/design/hearth-space.md`: its table is the "before" one; replace with the "after" above.
- The level-1 floor has no margin (15). One more lit cell of clearing, or 710 px, would give some.

## 7. Verified, and assumed

Verified by test: every table number (`room.test.ts` asserts the floor and the gains); moving
keeps owner, paid and waiting goods, level, progress and work under way; the growth, the single
moment and "never twice" (`space.test.ts`, `space.spec.ts`, including a reload); placing hints at
level 1, moving by keys, by click and by touch at 667x375 (`space.spec.ts`).

Verified by eye only: the look of the edge, ring, ghost and arrow at levels 1, 2 and 4.

Assumed: a gamepad moves a building as keys do (same actions; `gamepad.spec.ts` has no moving
test); the H-5 and H-7 chip wording in the scene (the goal is unit-tested, the sentence was not
seen in a running game); a level won by the real rule mid-play looks as it does in the e2e, which
raises the level through the dev hook.

## 8. Gates

- `pnpm check`: passed, 62 test files, 1434 tests (was 61 and 1420 at the branch point; no floor
  moved down).
- `pnpm build`: passed (check-dist ok, 16 files, 4 scripts).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/space.spec.ts tests/e2e/hearth.spec.ts
  tests/e2e/touch.spec.ts --repeat-each=2` (118 tests): **not clean**. Three runs, with other
  lanes' Playwright runs on the same machine (load 6 to 10): 115 passed and 3 failed; 117 and 1;
  116 and 2. A single pass earlier (59 tests) was clean. The tests that failed, none of them
  this lane's:
  - `touch.spec.ts:940` "a tap on a Hollow strikes it (stick)" (the road; runs 2 and 3). Fails
    1 in 10 on its own too. No road or touch-layer file differs from the branch point.
  - `hearth.spec.ts:937` "the whole fighting kit at home, by keys" (runs 1 and 3; the cast with
    key 1 pressed straight after a sidestep is not taken). 12 of 12 on its own.
  - `touch.spec.ts:1637` "every fighting verb at the hearth by touch (667x375)" (run 1). 4 of 4
    on its own.
  - `touch.spec.ts:1033` "tap to walk: round the hearthstone…" (run 1, and 1 of 2 in a rerun;
    a walk down the road stub did not settle in 15 s). 26 of 26 on its own after that.
  `space.spec.ts` passed every time. Whether the three hearth tests are as loose at the branch
  point was not measured; this lane changed the hearth scene's `update`, so it cannot be ruled
  out that it made them looser.
- `perf.spec.ts`, the hearth: passed (9769 B a frame grown, median script time under 0.01 ms).
- Not run: `gamepad.spec.ts`, `story.spec.ts`, `full-run.spec.ts`, `panels.spec.ts`, `moment.spec.ts`.
