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
  `blessingMoment`, `buildingMoment`) other lanes call. (`hearthMoment` was removed after the
  merge: space-r7's `showHearthLevel` shows the hearth level.)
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
  the panel row while it is made, the reveal (6, was 4), the panel afterwards.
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
- Make the workbench solid if the hearth's collision should include it (it is walked through now).
- Look over the edits to `guide.test.ts` and `world.test.ts` listed above.

Expedition lane (`rules/combat/**`, `scenes/expedition/**`):

- The road HUD and the map's "You carry" should use the same words as the panel: `gearName` and
  `nowLine` in `scenes/hearth/gear/words.ts` ("Bound staff", "Strike hits for 14").

Homecoming lane: the keeper moment is a second beat after the homecoming page. If that is one beat
too many, the homecoming page could own the keeper's arrival and this lane's call can go.

Moment lane: on touch, hide or cover the hearth's bottom bar while a moment is up.

## After the merge of `pm/merge-hearth` (PM's two later messages)

### The merge

Local `pm/merge-hearth` was merged into `ws/craft-r7` (commit `693735c`). Resolutions:
`scenes/hearth/index.ts` keeps space-r7's `waitingTotal` and this lane's `HearthGear` wiring (the
workbench is one more spot: `this.spotN = this.gear.addSpot(...)`); `rules/hearth/room.test.ts`
has one old-circle baseline moved (`before.spots` 64 → 59); `hearthMoment` and its two lines were
removed here because space-r7's `showHearthLevel` owns the hearth level. `helpGear` still exists
in `guide.ts` and the hearth scene; it cannot be reached now (request above stands).

The story and campaign tables above were measured before the merge and were not measured again
after it.

### Moments in the whole-story run (`tests/e2e/play-steps.ts`, `tests/e2e/full-run.spec.ts`)

- `takeMoments(page)`: for each `.hw-moment` it waits for `data-armed` (the guard is down), presses
  the moment's own `[data-role="take"]` button, waits until it is gone, and counts it by kind in
  `momentsSeen`. Small moments are counted once each as `<kind> (small)`. Nothing is closed early.
- `settleWon(page)`: waits until no moment is up and none is owed. The hearth says what is owed:
  `data-level-up` (space-r7) and `data-won` (this lane: a keeper welcome or a made piece not yet
  shown), both on the hearth HUD root.
- `walk` and `holdWhile` let go of the keys, take the moment and go on. After a moment `holdWhile`
  asks again whether the hold is still wanted before pressing: a bench hold that had already
  started the piece would otherwise press again and open the gear page.
- `followChip` settles before reading the step, starts a piece at the bench by holding Use (the
  `makeGear` step, prompt `bench-start`), and throws if the chores leave a page open.
- `full-run.spec.ts` runs with `takeMoments: false` (so the fixture's auto-take is off and the
  walker does it as a player would) and prints `moments taken: ...`.
- `tests/e2e/fixtures.ts`: the auto-take script is skipped on `?scene=moment` (the moment lane's
  own room reads its moments).

### The reveal, and the traveller wears what was made

- The gear moment's picture is an animation (`art/painters/gear.ts` `paintReveal`, driven by
  `scenes/hearth/gear/picture.ts` `revealPicture`): the piece rises and turns upright (0–0.5 s), a
  burst of gold with sparks (to 0.85 s), the traveller steps in as they were and the piece goes
  onto them (to 1.35 s), then they stand wearing it with a small hop (to 1.8 s) and it rests. The
  canvas says the beat in `data-reveal`. With "less motion" it is the resting picture at once.
  The moment's own guard (0.7 s) and button are unchanged, so it can be taken before the reveal
  ends. It comes up by itself as before: after half a second of safe standing at home, and at
  homecoming after the keeper welcome.
- Every level of staff, cloak and pack is drawn on the traveller sprite (`art/painters/worn.ts`,
  called from the `hero` painter): staff 0 as before; 1 a pale cord grip and tassel; 2 taller,
  dark shaft, iron collar and foot, bigger lit lantern; 3 taller again, gold shaft, large bright
  lantern with sparks. Cloak 1 a rust capelet; 2 a moss half cloak; 3 a long deep green cloak with
  a gold hem. Pack 0 only the belt pouch; 1 a satchel on the back; 2 a tall pack with a bedroll.
  Level 0 of everything is the old drawing, call for call.
- How it reaches every scene with no edit to them: every scene draws the atlas sprite `hero`. The
  hero's frames are measured over every look (`SpriteDef.fit`) and live on their own atlas page;
  `Art.wear(staff, cloak, pack)` sets the look, repaints those frames and uploads that one page
  again. The hearth calls it when `gearShown` changes (`HearthGear.wear`, not per frame; the HUD
  root says `data-wearing="s,c,p"`). So the road, meadow, map and combat show the look with no
  call of their own. The gear page picture and the reveal pass levels to the painter directly.

Shared art files touched for this (not this lane's; please look over):
`art/ink.ts` (`PaintOpts.staff/cloak/pack`), `art/painters/characters.ts` (the hero calls
`wornCape`, `wornPack`, `wornStaff`, `wornMantle`), `art/sprites.ts` (`SpriteDef.fit`, set on the
hero), `art/atlas.ts` (`fit` when measuring; the live page; `Atlas.live`, `Atlas.repaint`),
`art/stage.ts` (`Stage.repaint`), `art/index.ts` (`Art.wear`; the live page's canvas is kept in
release builds).

Known gaps (patches for the PM, not applied: other lanes' files):

- A new story started in the same session as a geared one shows the old look until the hearth is
  reached. One line before each call: `ctx.art?.wear(0, 0, 0);` ahead of `ctx.flow.newStory()` in
  `scenes/title/title-scene.ts` (two places) and ahead of `ctx.flow.resetStory()` in
  `ui/panels.ts`.
- After a page load the title cover shows the bare traveller until the hearth is entered
  (Continue always arrives home, so the road never shows a stale look).
- Story plates that paint the hero directly use the look in force when they are painted.

### Checks on the final tree

- `pnpm check`: 65 files, 1517 tests passed (run last, on the committed tree).
- `pnpm build`: passed (before the last walker-only edit and the log).
- `gear.spec.ts` + `hearth.spec.ts --repeat-each=2`: 44 passed. Every other spec but the whole
  story: 239 passed (the four failures seen on the old base are gone after the merge). Both were
  run before the bench-hold fix below; not run again after it (PM's close-out).
- The whole story (`full-run.spec.ts`), five runs after the merge: failed, failed, failed, passed
  once (24.8 min; `moments taken: building (small) 10, gear 7, hearth 6, keeper 6`), and a last
  one stopped part-way at the PM's word. The old stall on the hearth-level moment is gone in all.
  Each failure was the walker's own guard, "the chores left a page open (the gear page)" after a
  `makeGear` step, at 19.1, 6.6, 14.5 and 18.7 minutes.

### The page left open: what was changed, and what is not proven

- Game: a hold at the bench that a page or a moment breaks off is no longer read as a tap (a tap
  opens the gear page). `scenes/hearth/index.ts` calls `this.gear.away()` where a page or the
  hearth-level moment stops the scene, and `HearthGear.tick` rests the bench before its own
  moments. Unit tests in `scenes/hearth/gear/gear.test.ts` ("the hold at the bench").
- Walker (`play-steps.ts`): before the bench hold it settles what is owed and reads the prompt
  again; in the `makeGear` step's `haul` branch, if the tap opened the gear page (a keeper carried
  the goods off first, so the spot had become a bench) it closes it; a page-open log
  (`watchPages`, `pageLog`) is added to the guard's message.
- Not proven: the run that passed came before the `haul` branch change, and no run has been made
  with it. The haul race is the likeliest cause by reading the code, not by a failing log. If the
  guard fires again its message now says which page opened, on what prompt and after which keys.
  ws/hearth-r8 owns the walker from here.
