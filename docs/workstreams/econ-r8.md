# econ-r8: no carrying, in the rules

Round 8, D-055 (with D-053 and D-054). Rules and data only; the scene lane follows. Branch
`ws/econ-r8`, cut from `pm/merge-hearth` at `625a59a`.

## What was done

1. **Goods count in the store as they are made.** A building has no stock (`waiting` is gone).
   `haulByHand`, the hauling job, `siteCap`'s use, loose-goods fetching by keepers and "work
   stops to carry" are gone. Each unit made pushes one `hauled` event (`by` the keeper, `from`
   the building uid, one good; Tumblemoss's wild picking has `wild: true` and no `from`). It is
   a picture cue only: no rule reads it. What the traveller gathers goes to the store at once,
   berries too (`gatherByHand` returns `packed: 0`).
2. **A full store idles the building.** No room for anything a job makes: the keeper is blocked
   with `storeFull`. Part-made goods are held in `acc`, never dropped. A job with two outputs
   keeps making the one that fits.
3. **One job each.** Twigjack's only job is lumber. Every keeper's day is making, eating,
   resting.
4. **The traveller holds no goods at home.** `roadPack(state)` is the pure preview of what the
   sign packs, `packForRoad(state)` packs exactly that, `unpack` runs at every homecoming (story
   sim and `game/run.ts`), `kitAtHome` gives the practice kit, and `eatFromStore(state, food)`
   is the bite at home: one from the store, refused when the sign would pack none of that food
   (so a bite never eats a keeper's supper).
5. **Old saves.** `SAVE_VERSION` 2. `carryToStore` (in `rules/hearth/migrate.ts`) moves goods
   waiting at buildings, a load in a keeper's arms and, when the save is at home, the pack into
   the store; unpins hauling; drops the old blocked reasons. It also runs in `repairSave` and is
   safe to run twice. `HearthState.version` stays 1.
6. **`shown(state, thing)`** (`rules/hearth/shown.ts`), with `SHOWN_THINGS` and tests.

## What was redesigned, with numbers

| Was | Now |
|---|---|
| Twigjack saws until more than 6 wait, then hauls | Twigjack saws; rests at 40 wood (`HEARTH.woodTarget`) with the reason `plenty`. The still rests at 6 tonics (`tonicTarget`). Resting at plenty counts as work for the skill day, and the report says nothing about it |
| Lumber 16 a day | Lumber 11 a day. Planting 4, gathering 7, tonics 4, stone 7, ore 4, ingots 8 unchanged |
| The Hollow snuffs goods waiting at a building outside the light | The Hollow leaves that building **cold**: the next goods it makes are lost, `max(1, round(perDay × level multiplier × 0.25))` per output (`HEARTH.snuffShare`). Level 1: sawmill 3 wood, bed 1 berry, still 1 tonic, quarry 2 stone and 1 ore, forge 2 ingots. A cold unit takes no inputs. Set, not added: two nights do not stack. `isCold(b)`, `coldCost(b)`, `tally.snuffed` and the `snuffed` event as before |
| Site full (`siteFull`) and `nothingToHaul` | `storeFull` only |
| Guide step `haul` (4 or more goods waiting) | Removed. Nothing replaces it: there is no errand |
| Homecoming hint "carry the goods in" / "fill the pack" (`journey.next.haul`, `.pack`) | The pack hint is removed in `game/run.ts`; the haul hint's case labels remain there, unreachable (see hand-over) |
| Report's "waiting to be carried" lines | Gone; "made" is what reached the store |
| Story script: `haulByHand` each visit | Gone. The script betters the store shelf first and the saw last (stone reserve 16) |
| HEARTH `haulLegSeconds`, `haulLoad`, `handCarry`; `JOB_DEFS.hauling`; `FORAGE` | Deleted |

## Before and after: the ideal story

`playStory('ideal')`, seeds 1, 7, 42, 2024, 99991 (all five the same, before and after). Days
from the start. "Before" is `625a59a`.

| Milestone | before | after | | Milestone | before | after |
|---|---|---|---|---|---|---|
| nest | 2.22 | 2.22 | | Tumblemoss tier 2 | 8 | 8 |
| level 2, slot 2, sawmill | 2.29 | 2.29 | | quarry | 8.25 | 8.26 |
| staff 1 | 2.49 | 2.49 | | level 5, store shelf 3 | 8.3 | 8.32 |
| garden bed | 4.25 | 4.26 | | cloak 3 | 9.57 | 9.57 |
| level 3 | 4.3 | 4.3 | | Pailican tier 2 | 10 | 10 |
| trough | 4.36 | 4.37 | | level 6, slot 4, forge | 10.26 | 10.27 |
| cloak 1 | 4.45 | 4.46 | | pack 2 | 10.46 | 10.47 |
| cloak 2 | 5.47 | 5.47 | | staff 2 | 10.53 | 10.53 |
| Twigjack tier 2 | 6 | 6 | | Twigjack tier 3 | 11 | 11 |
| still | 6.26 | 6.26 | | Tumblemoss 3, Grubble 2 | 12 | 12 |
| level 4, slot 3, store shelf 2 | 6.36 | 6.36 | | level 7 | 12.2 | 12.2 |
| **first tonic** | 6.6 | **6.41** | | dynamo | 12.25 | 12.25 |
| pack 1 | 7.15 | 7.15 | | staff 3 | 12.83 | 12.83 |
| | | | | Pailican 3, Kilnback 2 | 14 | 14 |
| | | | | **mending bench** | 14.23 | **12.28** |

Of 37 milestones: 25 equal, 8 are 0.01 later, 2 are 0.02 later, 2 are outside the 0.1 day asked
for (below). New after: garden bed level 2 at 12.91, quarry level 2 at 14.29.

| | before | after |
|---|---|---|
| End day | 15 | 15 |
| Warmth at the end | 738 | 758 |
| Most in the store at once | 113 | 126 (design measured 431 with rates unchanged) |
| Peak by good | berries 31, wood 55, stone 31, fibre 30, tonics 5, ore 27, ingots 28 | berries 42, wood 44, stone 26, fibre 30, tonics 5, ore 27, ingots 28 |
| Goods made at buildings | 269 | 330 (berries 112, wood 112, stone 44, ore 25, ingots 17, tonics 20). The old count left out the loose wood Twigjack fetched |
| Lost to the Hollow | 0 | 0 |
| Suppers missed | none | none |
| Daylight idle, Twigjack | 0% | 9% (201 s of 2276 s, all resting at a full woodpile) |
| Daylight idle, Glimmoth | 31% | 31% |
| Daylight idle, the other four | 0% | 0% |

Neglectful player (seed 7): every milestone the same (level 2 and slot 2 at 2.5, level 3 at 6.2,
level 4 and slot 3 at 10.2, Tumblemoss tier 2 at 11, level 5 at 12.5), warmth 423 and 423, the
same missed suppers (Grubble 5, Pailican 4, Kilnback 4, Tumblemoss 3, Glimmoth 2), most in the
store 220 to 149, Twigjack idle 98% to 100%.

Campaign sim (`rules/campaign-print.ts`), before against after, ideal and neglectful: road
lengths, Warden numbers, days, ranks, tiers, slots and dimmed counts are the same on every line.
What differs: the store column of the homecoming rows, buildings at the Ringworks 16 to 17, and
warmth at the Ringworks 740 to 760 (range 723–746 to 743–766).

### Two milestones outside 0.1 day

- **First tonic, 6.6 to 6.41.** The still is built at the same time (6.26). The tonic used to
  wait at the still to be carried; now it counts when it is made. Holding it at 6.6 would mean
  slowing the still, which would move pack 1 and cloak 3. Left as it is.
- **Mending bench, 14.23 to 12.28.** It costs 8 ingots, 10 wood, 6 fibre and is the last thing
  the script buys. Before, wood was what the late hearth was short of; now it is not, so the
  script affords the bench as soon as level 7 opens it. Nothing gates on it (no rank, slot, tier
  or road reads it), and warmth at the end rises by 20 for it. Holding it would need a slower
  saw, which moves the early milestones. Left as it is; the PM may prefer a dearer bench.

## Adapter hunks outside this lane's files

Each is the smallest change that keeps the file compiling or its test true.

- `content/lines/hearth.ts`: deleted `hauling: 'Hauling'` from `JOB_NAMES` (the type requires
  it).
- `scenes/hearth/guide.ts`: removed the `waitingTotal` import, `HAUL_WORTH` and the loop that
  returned the `haul` step.
- `scenes/hearth/hud.ts`: `setStock` key and markup without the waiting count.
- `scenes/hearth/index.ts`: removed the `haulByHand`, `RESOURCES` and `GEAR_BENCHES` imports;
  `case 'haul': break;`; keeper pose no longer reads `k.haul`; the opening's `pickBerries` step
  reads `state.stock.berries` (2 places); `kitFromHearth` became `kitAtHome` (import and 2
  calls).
- `scenes/hearth/panels.ts`: removed the hauling note on a job row; one parameter renamed
  `_full`.
- `scenes/hearth/world.ts`: removed the `waitingTotal` import and the return of the `'haul'`
  spot; a working keeper's pose is `'work'`.
- `scenes/hearth/world.test.ts`: one test renamed and its first expectation `'haul'` to
  `'bench'`; `mill.waiting.wood = 5` removed (2 places).
- `scenes/hearth/guide.test.ts`: the new-keeper test expects `'state.waiting'` for both keepers;
  the `doing.foraging` assertions removed.
- `game/run.ts`: `unpack(state)` after `simulateAway` in `applyHomecoming`; the
  `journey.next.pack` hint removed.
- `game/save.ts`: `SAVE_VERSION = 2`, `MIGRATIONS[1]`, `repairSave` runs `carryToStore`.
- `game/save.test.ts`: one test added (a version 1 save loads with its goods in the store).
- `game/flow.test.ts`: four expectations: the pack is 0 and 0 at home and the store holds the
  berries.
- `rules/hearth/gear.test.ts` (another lane's): the staff cost test compares stock before and
  after; the pack tests are replaced by three for the new rules.
- `rules/hearth/room.test.ts` (another lane's): no `haulByHand`; one test renamed; the last row
  of the design table (free lit 101 to 97, spots 62 to 56, wholly lit 47 to 41; after the wider
  circle 148 to 144, 91 to 85, 80 to 74, second worst 82 to 76), because the mending bench now
  stands before the last homecoming.

## Hand-over to the scene lane

Rules kept only so the scene compiles, to delete once it is rewired: `packToSupper`, the `want`
argument of `fillPack`, `topUpPack`/`fillPack` as names for `packForRoad`.

**Verbs and spots**
- `'haul'` in `SpotKind` (`scenes/hearth/world.ts` 192 and the bench test at 294), its case in
  `scenes/hearth/index.ts` (1519), the `haul` step in `guide.ts` (72) and its chip (index.ts
  2622, `hearthScene.objective.haul`), `hearthScene.prompt.haul`, `ui/touch.ts` 948
  (`carry: 'gather'`).
- Feed from the pack: `guide.ts` 64 and 308 (`from: 'pack'`), index.ts 1364–1370 (`store-feed`
  prompt, `packToSupper`), chip at 2546. With an empty pack at home the step can only be
  `from: 'bush'`; a hungry keeper eats the moment the store holds its supper.
- Fill the pack: `guide.ts` 63 and 337 (`fillPack` step), index.ts 2537
  (`tutorial.objective.fillPack`), the store panel's buttons (`panels.ts` 941 pack one and put
  back, 1004 fill). The store panel becomes a list to read with one line from `roadPack`.
- The road sign: index.ts 1729–1731 calls `topUpPack`; use `packForRoad`, and `unpack` if the
  player backs out of the map.
- The pack chip at home (index.ts near 2826): show `roadPack(state)`, not `state.pack`.
- Eat at home (Y): call `eatFromStore`. `rules/hearth/practice.ts` still gives the practice bite
  back for free; one of the two must go (see Requests).

**Pictures**
- `hauled` now fires once per good made. `index.ts` 2301 plays `haulDrop` for each: throttle
  it, and draw the keeper walking a bundle from `e.from` to the store.
- Draw frost on a building while `isCold(b)`; the `snuffed` event still says what was lost.
- Keeper poses: no `k.haul`; `blocked === 'plenty'` wants a rest pose beside a full pile.

**`shown()` (D-054)**: the tonics row and counter (`goods:tonics`), each stock chip
(`goods:<res>`), Plans and Ledger buttons, blessing slots on the bar (`slot:<n>`), the pack chip
(`pack`), the bite hint (`bite`), gear rows (`gear:<gear>`), each arriving with a `showMoment`.

**Lines** (`content/lines/**`)
- New: a keeper state and report-free idle word for `plenty`; `state.storeFull` if missing; the
  Hollow's wording for a cold building; "For the road: n of m"; "{goods} to the store".
- To delete: `home.waiting`, `home.idle.siteFull`, `doing.hauling`, `doing.foraging`,
  `state.siteFull` (also index.ts 174), `state.foraging` (panels.ts 1057), `fix.haul`,
  `no.nothingToHaul`, `journey.next.haul` (and its dead case in `game/run.ts` 175–177),
  `journey.next.pack`, `hearthScene.hud.waiting`, `hearthScene.keeper.hauling`,
  `hearthScene.prompt.haul`, `hearthScene.prompt.feed`, `hearthScene.objective.haul`,
  `KEEPER_CRAFT.twigjack`'s hauling words, `tutorial.objective.fillPack`,
  `tutorial.note.haulage`.

**e2e**
- `tests/e2e/play-steps.ts`: the `feed` branch (581–594, `store-feed`), the `haul` prompt at a
  bench (611–624), the `haul` step (646–653), the `fillPack` step (675) and `fillPackAtStore`
  (also `full-run.spec.ts` 24 and 156).
- `tests/e2e/hearth.spec.ts`: see the run below.
- Not run here: the touch, gamepad, panels, space and full-run specs; grep them for the same
  prompts.

## The hearth e2e spec, run once

`E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/hearth.spec.ts --project=chromium-webgpu`
on this branch's build: 12 passed, 3 failed. All three fail because of carrying. None was
edited.

| Test | Fails at | Why | Its replacement should assert |
|---|---|---|---|
| the first visit: light the hearthstone, pick, strike, take the road (352) | line 400: step is `fillPack`, expected `takeRoad` | Picked berries are in the store, so the old guide asks the player to fill the pack before the road | After the Hollow breaks the step is `takeRoad` with no pack errand; the pack chip reads what the sign will pack (`roadPack`); the sign packs it and says so |
| gathering: a tap picks nothing, a hold picks one, holding on keeps picking (520) | line 549: `berries()` reads the pack, which stays 0 | A held pick goes to the store, not the pack | The berries chip (store) rises by one pick after one hold time, `state.pack.berries` stays 0, and the toast says the goods went to the store |
| a keeper: a hold greets it, a tap opens its card, and it is never idle (775) | line 782: row reads "Waiting by the hearthstone", expected Fetching or Foraging | With no sawmill Twigjack has nothing to do; it no longer fetches loose wood | With nothing built the row says it is waiting for a sawmill (and what to build), not "Idle"; once a sawmill stands it says it is sawing |

Passing today but written about carrying, to rewrite with the scene:

- "the store keeps the keepers' supper, and a hungry keeper eats from the pack" (854): it puts
  berries in the pack with the store's button and feeds from the pack (`store-feed`). Replace
  with: the store panel names the supper kept; a hungry keeper eats as soon as the store holds
  its supper; there is no feed prompt.
- "the road sign: a light pack is said once, the store tops it up" (599): keep, reworded; assert
  the pack is empty at home before the sign and `{ pack: 4, store: 3 }` after it.
- "while work is under way the chip always names a next thing to do" (639): it settles on
  `fillPack` at line 655; that step goes.

Until the scene lane lands, the first visit shows the old "fill your pack" errand once (the store
button still works), so the opening is one step longer than it will be.

## Proposed decisions (for the PM; `docs/DECISIONS.md` is not edited here)

- **Plenty.** The saw rests at 40 wood and the still at 6 tonics; resting at plenty counts as
  the day's work and the report does not mention it.
- **The Hollow leaves a building cold** (a quarter of a day's output, at least one, not
  stacking), in place of snuffing goods that wait.
- **Lumber is 11 a day** (was 16).
- **Save version 2**: goods waiting, loads in arms and the pack at home move to the store.
- **A bite at home is from the store** and never from a keeper's supper.
- **What `shown` answers**: a good's counter once the store has held it; Plans and Ledger once a
  keeper is home; a slot once it is open and a keeper is home; the pack once the store has held
  food for it; the bite hint with a tonic or berries beyond supper; a gear row once it is made,
  queued, or its next maker is home.
- **Accepted moves**: first tonic 0.19 day sooner, mending bench 1.95 days sooner.

## Requests

- `content/buildings.ts`: delete `siteCap` from each building (nothing reads it).
- `rules/hearth/practice.ts`: the free practice bite and `eatFromStore` disagree; pick one.
- `docs/design/hearth-space.md`: if it carries the room table, its last homecoming row is stale;
  the numbers are in `rules/hearth/room.test.ts`.
- `content/lines/ui.ts` `ui.region.highDraught.blurb` ("The hearth gains haulage. Goods move
  without you.") and `tutorial.note.haulage` no longer say what happens.
- `docs/design/game-design.md`, `docs/how-to-play.md`: hauling and the pack, for the docs lane.

## Verified, and how

- `pnpm check` green at each commit; last run 65 files, 1487 tests. Baseline on the untouched branch: 63
  files, 1474 tests.
- `pnpm build` green (check-dist ok).
- The tables above: an untracked script over `playStory`, five seeds, on `625a59a` and on this
  branch. The campaign sim printed on both and diffed.
- No supper missed over five seeds, a full store stops and restarts a building without loss, and
  every other keeper works with any one keeper missing: tests in `rules/hearth/story.test.ts`.
- The migration: `rules/hearth/migrate.test.ts` and one test in `game/save.test.ts`.
- No allocation in `isCold` and `shown`: `rules/hearth/hotpath.test.ts`.

## Assumed, not verified

- Nothing was looked at on a screen. Whether one `hauled` cue per good reads as a creature
  bringing its work in, and how the frost on a cold building reads, are for the scene lane.
- The scene still shows `state.pack` on the pack chip, which is 0 and 0 at home until it is
  rewired to `roadPack`.
- e2e specs other than `hearth.spec.ts` were not run.
- A real version 1 save from a browser was not loaded; the migration is tested on built
  fixtures.
