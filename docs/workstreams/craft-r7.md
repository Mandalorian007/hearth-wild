# craft-r7 log

Branch `ws/craft-r7`, from `pm/merge-hearth`. Brief: `docs/workstreams/_round7.md`, lane craft-r7.
Design: `docs/design/gear-and-craft.md`, with D-046, D-049 (wins over the design doc) and D-050.

The player's words: "crafting feels awkward. It takes a while where all you can do is wait in
base. There is no animation or hell yeah effect when you get something. Can't easily see and
understand your gear."

## What changed for the player

1. **Start and leave.** A one-second hold on Use at a bench starts a piece. The bench then works
   on its own, day and night, at home or away (`BENCH.rate`); its keeper adds speed when it is
   posted there. There is no labour hold. A chip on the hearth screen names what is being made and
   when it will be ready ("Bound staff: ready tomorrow"), in words and never in seconds, and the
   objective chip points at something worth doing meanwhile.
2. **The first staff is a step of the opening.** Wood only, no maker, made at a workbench that
   stands beside the store. The opening walks the traveller to the wood, then to the bench.
3. **The moment.** A finished piece counts at once (the road uses it even if the reveal has not
   played). The reveal plays at the next safe moment at home: the piece drawn large, its name, and
   the number before and after. Several queue. The same shared moment plays for a keeper come
   home with its blessing, a building finished (small) and a blessing tier risen (small).
4. **Gear at a glance.** One panel, three rows: the picture, the name, the number it gives now,
   what the next level gives, what it costs, and one line that says why it cannot be started yet
   and where to find what is missing. It fits 667×375 with no scrolling.
5. **H-5 for gear.** When gear is the goal and goods are short, the chip names the good and where
   it comes from ("Your bound staff waits on ingots. Kilnback smelts them", "Set out: roads bring
   home fibre for your cloak"). The world marker and the prompt come from the same goal object, so
   they agree. When every piece is at its best the chip says so (H-7).

## Files

New (this lane):

- `games/hearthwild/content/lines/gear.ts`: every gear, bench and moment line.
- `games/hearthwild/art/painters/gear.ts`: staff, cloak, pack at each level, and the workbench.
- `games/hearthwild/scenes/hearth/gear/`: `words.ts`, `bench.ts`, `goal.ts`, `chip.ts`,
  `picture.ts`, `panel.ts`, `styles.ts`, `hearth-gear.ts`, `gear.test.ts`.
- `games/hearthwild/scenes/hearth/moments.ts`: the shared helpers (`gearMoment`, `keeperMoment`,
  `blessingMoment`, `buildingMoment`, `hearthMoment`) other lanes call.
- `tests/e2e/gear.spec.ts`.

Changed, in lane: `content/gear.ts`, `rules/hearth/{actions,types,keepers,sim,selectors,advice,
index,report,story}.ts`, tests `rules/hearth/{gear,advice,content,report,hotpath,story}.test.ts`,
the gear part of `scenes/hearth/panels.ts`, `tests/e2e/play-steps.ts` (`bindFirstStaff`).

Changed, shared or outside the lane (each small and local; nothing reformatted or moved):

| File | What and where |
| --- | --- |
| `scenes/hearth/index.ts` (shared) | Imports. Constructor and `adopt`: build `HearthGear`. `enter`: attach; `exit`: `clearMoments`; `pause`: note who came home; `resume`: adopt. `addSpot`: the workbench spot. `update`: one `gear.tick(dt, safe)` call. `interact`: the `craft`/bench cases (the old labour hold is gone, about 40 lines out). `onEvents`: moments for built, upgraded, tier rose. Tutorial: the `gatherForGear` and `makeGear` steps. `currentGoal`/`applyGoal`/`refreshHud`: one gear call each. Render: the workbench sprite. |
| `scenes/hearth/panels.ts` | `gear()` now calls `renderGear` from `gear/panel.ts`; the old gear body is removed. |
| `scenes/hearth/guide.test.ts` (space-r7) | Three cases set `gear.staff = 1` (the staff is behind any hearth that is left); the "make gear" case uses the cloak at the garden bed, because the first staff is no longer made at the sawmill. |
| `scenes/hearth/world.test.ts` (space-r7) | The craft-spot case uses the cloak at the garden bed, same reason. |
| `content/lines/hearth.ts` | One line: `home.gear.staff1` is "Your bound staff is ready." (no keeper makes it now). |
| `art/sprites.ts` | One `def('workbench', …)` and its import. |
| `rules/campaign.test.ts` | The neglectful floor: staff 0 → 1 (see below). |
| `tests/e2e/fixtures.ts` | A `takeMoments` option (default true): a page helper takes any moment that shows, so specs that do not read moments are not blocked by one. `gear.spec.ts` sets it false. |
| `tests/e2e/hearth.spec.ts` | The first-visit test calls `bindFirstStaff`. |
| `tests/e2e/touch.spec.ts` | A local `bindFirstStaff` for the touch opening. |

`scenes/hearth/hud.ts` and `content/lines/hearth-scene.ts` are not touched.

## Re-measure: story sim (ideal, seed 7)

Before:

| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built |
|---|---|---|---|---|---|---|---|---|
| highDraught | 3 | 1 | 28 | 0 | - | 0 | 0/0/0 | 1 |
| greenwake | 5 | 2 | 109 | 2 | twig I | 0 | 1/0/0 | 3 |
| lowFens | 7 | 3 | 237 | 2 | twig II, tumb I | 0 | 1/2/0 | 7 |
| shalefall | 9 | 4 | 356 | 3 | twig II, tumb II, pail I | 0 | 1/2/1 | 10 |
| cinderSteps | 11 | 5 | 469 | 3 | twig II, tumb II, pail II, grub I | 0 | 1/3/1 | 12 |
| stormfield | 13 | 6 | 620 | 4 | twig III, tumb III, pail II, grub II, kiln I | 0 | 2/3/2 | 14 |
| ringworks | 15 | 7 | 738 | 4 | twig III, tumb III, pail III, grub II, kiln II, glim I | 0 | 3/3/2 | 16 |

After:

| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built |
|---|---|---|---|---|---|---|---|---|
| highDraught | 3 | 1 | 33 | 0 | - | 0 | 1/0/0 | 1 |
| greenwake | 5 | 2 | 109 | 2 | twig I | 0 | 1/0/0 | 3 |
| lowFens | 7 | 3 | 237 | 2 | twig II, tumb I | 0 | 1/2/0 | 7 |
| shalefall | 9 | 4 | 356 | 3 | twig II, tumb II, pail I | 0 | 1/2/1 | 10 |
| cinderSteps | 11 | 5 | 469 | 3 | twig II, tumb II, pail II, grub I | 0 | 1/3/1 | 12 |
| stormfield | 13 | 6 | 620 | 4 | twig III, tumb III, pail II, grub II, kiln I | 0 | 2/3/2 | 14 |
| ringworks | 15 | 7 | 738 | 4 | twig III, tumb III, pail III, grub II, kiln II, glim I | 0 | 3/3/2 | 16 |

When each piece is finished: staff 1 on day 1 (was day 3); cloak 3 on day 9 (was 10); pack 2 on
day 11 (was 12). Everything else lands on the same homecoming as before.

## Re-measure: campaign (seeds 1 to 8)

| Measure | Before | After |
| --- | --- | --- |
| ideal, home from highDraught, warmth | 25–31 | 30–36 |
| ideal, first trip to cinderSteps, max flame | 140 | 160 |
| ideal, berries in the store at the end (seed 1) | 80 | 107 |
| neglectful, staff level for the whole run | 0 | 1 |
| neglectful, the Ringworks fight | 119–129 s | 102–118 s |

**Floor moved (one):** the neglectful traveller's "no gear" floor. The bound staff is a step of
the opening, so every traveller carries it: `staffLevel` 0 → 1 in `rules/campaign.test.ts`. The
neglectful run is still the slowest and still wins; nothing else in the campaign assertions moved.

## Checks

See the hand-back for the final counts of each gate. During the work:

- The first full `gear.spec.ts + hearth.spec.ts --repeat-each=2` run: 36 passed, 2 failed.
  1. The first visit stayed on `gatherForGear`: the test helper stopped at berry bushes on the way
     to the wood and used up its tries. Cause was the helper; it now asks for the node prompt and
     the hero at the goal marker. Fixed in `play-steps.ts` and `touch.spec.ts`.
  2. "the whole fighting kit at home, by keys" failed once (the cast count did not rise after `1`
     pressed straight after a sidestep). That test and code are not this lane's and this lane did
     not change the casting path, but whether it also fails on the base branch was not measured.
     Re-run of those two tests with `--repeat-each=8`: 16 passed.

## Verified, and assumed

Verified in a browser (e2e and screenshots read cold, `docs/design/screens/local/craft-r7/`):

- The opening's staff step by keys at 1280×720 and by touch at 667×375: chip, marker, the hold,
  the chip while it is made, the road, the homecoming, the keeper moment then the gear moment.
- The second piece (the roomy pack, Twigjack's): prompt, the hint that names the cost, the chip,
  the panel row while it is made, a reveal that waits for an open panel, the panel afterwards.
- The gear panel with a piece in every state at both sizes: every row above the pinned foot, no
  scrolling.

Verified by unit tests only: the bench rate and the keeper's added speed, pieces finishing while
away, `gearOwed`/`markGearShown`, `gearWaits` and the chip's words for every lock, time words.

Assumed, not seen on screen: the cloak and the forge-made staff levels (same code path as the
pack, different bench); the building and tier moments beyond their unit of wiring (they are
called from `onEvents`; no e2e reads them); gamepad for the bench hold (same Use input as keys).

Seen and not fixed (not this lane's files):

- On touch the Plans and Ledger bar shows dimly behind the moment's "Take it" button.
- On touch a note can overlap the gear chip for the seconds it is up.
- The cost chips' "Needs" label comes from the shared `costs()` helper.

## Proposed decisions (for the PM)

1. Time is said in words, never seconds: "in about 1 minute", "in about 2 minutes", "by
   nightfall", "by morning", "tomorrow", "when you come home".
2. `HearthState.gearShown` is optional (old saves read as "all shown"), so no save migration.
3. The first staff's bench is a `workbench` sprite beside the store, not a building of its own.
4. In the gear panel the button is one press ("Start it"); the one-second hold is the world
   bench's. A panel button is already a deliberate act.
5. Building and blessing-tier moments are the small kind (they happen mid-work and take no
   press); gear and a keeper come home are full.
6. No note on starting a piece: the chip and the bench's line say it, and a note covered the chip.
7. The e2e fixture takes moments by default (`takeMoments`), so only specs that read them wait.

## Requests

space-r7:

- Remove `HEARTH.travellerCraftRate`, and `sawmill`/`storeShelf` from `world.ts` `BENCHES` and the
  craft-over-haul rule: the labour hold is gone, so they are dead.
- Remove the dead `helpGear` and `gearBeingMade` from `guide.ts` (the gear goal is
  `scenes/hearth/gear/goal.ts` now).
- Set `gearShown` in `createHearth` so a new save has the field from the start.
- Call `hearthMoment` (in `scenes/hearth/moments.ts`) from `rankRose` for the hearth level.
- Make the workbench solid if the hearth's collision should include it (it is walked through now).
- Look over the edits to `guide.test.ts` and `world.test.ts` listed above.

Expedition lane (`rules/combat/**`, `scenes/expedition/**`):

- The road HUD and the map's "You carry" should use the same words as the panel: `gearName` and
  `nowLine` in `scenes/hearth/gear/words.ts` ("Bound staff", "Strike hits for 14").

Homecoming lane: the keeper moment is a second beat after the homecoming page. If that is one beat
too many, the homecoming page could own the keeper's arrival and this lane's call can go.

Moment lane: on touch, hide or cover the hearth's bottom bar while a moment is up.
