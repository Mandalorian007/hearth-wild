# one-garden: one garden bed that is built up

Owner's decision: a hearth keeps one garden bed and builds it up, instead of up to three beds.
Branch `ws/one-garden`, cut from `pm/merge-hearth` at `4c05777`.

**Needs a decision entry.** This changes the design and the save contract (save version 3).
`docs/DECISIONS.md` is not this lane's to edit: the PM should add the entry.

## What several beds did before

Each built bed made berries on its own whenever Tumblemoss was planting: 4 a work day, times
its level (1 or 1.5), times 2 when Pailican watered. So two beds made twice as much and three
made three times as much, with one keeper. Watering and the choice of worksite only ever
pointed at the first bed; the others bore fruit all the same. `siteCap` is read by no code
(since D-055 goods go straight to the store).

Old data: beds at Hearth level 1, 2 and 4 (6 wood, 4 fibre each), each with one level at
Hearth level 3 (8 wood, 6 stone, 4 fibre, x1.5). The most a hearth could reach was 4.5 times
one bed (18 berries a day) for 36 wood, 18 stone and 20 fibre past the first bed.

## What it is now

| Bed level | Hearth level | Cost | Effort | Berries a work day (watered) |
|---|---|---|---|---|
| 1 | 1 | 6 wood, 4 fibre | 40 | 4 (8) |
| 2 | 2 | 6 wood, 4 fibre | 40 | 8 (16) |
| 3 | 4 | 8 wood, 8 stone, 10 fibre | 90 | 14 (28) |

`rankFor: [1]`, `levelMult: [1, 2, 3.5]`. Level 2 costs what the second bed did. Level 3 costs
26 goods; the third bed and its one old level cost 28 (14 wood, 6 stone, 8 fibre). It asks for
less wood and more stone and fibre for a reason, below.

### Supply across the story (`playStory('ideal')`, seeds 7, 1 and 42 agree)

Berries made at the bed, counted at each homecoming:

| | High Draught | Greenwake | Low Fens | Shalefall | Cinder Steps | Stormfield | Ringworks | End |
|---|---|---|---|---|---|---|---|---|
| Before (beds) | 0 | 0 | 12 | 24 | 40 | 62 | 80 | **101** |
| After (one bed) | 0 | 0 | 12 | 25 | 41 | 61 | 86 | **103** |

Before: two beds from day 5, the third and one old level on day 13, a second old level on day
15. After: the bed and its level 2 on day 5, level 3 on day 13. Tonics made 18, keepers hungry
0, gear staff 3, cloak 3, pack 2, the same before and after. The neglectful player builds no
bed either way (0 made, 18 hungry).

What was tried and dropped: `[1, 2, 3]` with level 3 at 14 wood, 6 stone, 8 fibre made 91
(a drop). `[1, 2, 4]` at that cost made 98; effort from 50 to 90 changed nothing, because the
traveller raises it by hand. The cause was wood: the scripted traveller keeps wood back for
gear, so a 14 wood step is bought later than the old 6 wood third bed was. Moving 6 wood to
stone and fibre and setting the last level to 3.5 gave 103. No test bound was loosened.

Two things that are different and are not hidden:

- The ceiling is 3.5 times (14 a day), where three beds all built up reached 4.5 (18 a day).
  The story sim never reached more than 3.5 by the end, so story supply holds; a long
  free-play hearth tops out lower than it could before.
- A Hollow's cold costs a share of a day's work at the worksite it touches. One richer bed
  loses more to one cold touch than one of three small beds did (about 4 berries at level 3
  against 1).

## Rules, words and pictures

- `rules/hearth/keepers.ts`: planting works the one bed. `rules/hearth/upgrades.ts`: the
  "another {building}" entry of a level's "Opens" list had no user left, so the entry kind, its
  code path and the line `menu.opens.another` are gone. The bed's next level shows there as
  "a better garden bed" like every other building's.
- `no.limit` ("You have as many of those as the hearth can keep.") stays: it is still the
  answer to a second copy of any workshop.
- The plans page needs no new words: the bed has one row, "Garden bed, level 2 / Makes 8
  berries a day (now 4)", locked with "Needs hearth level 2. Warmth 50 of 60" or open with
  "Start it". `tutorial.note.watering` now says "A watered bed grows twice as fast."
- Art (procedural): the bed is drawn at three levels. Level 2 has more and taller plants with
  a berry on each; level 3 has four rows, bean poles and twine behind, and two berries a plant.
  New sprite poses `idle2/work2/idle3/work3` (`BED_POSE` in `art/sprites.ts`); the scene picks
  the pose by constant lookup, so nothing is allocated per frame. No frost colours.
- `rules/hearth/room.test.ts`: the expected room tables changed because two bed footprints are
  free at the later levels. The old and new numbers and the reason are written in the test.

## Old saves

Save version 3. `oneGardenBed` in `rules/hearth/migrate.ts` (pure, tolerant, runs on raw JSON,
changes nothing on a hearth with one bed or none) runs as migration 2 → 3 and again in
`repairSave` on every load.

- The bed kept is the first one raised (lowest uid among standing beds), where it stands. If
  none is raised yet, the first plan is kept as a plan.
- Its level is the lowest that bears as much as the beds did together (1 each, 1.5 at the old
  level 2). Two beds make level 2, or level 3 if either was built up; three beds make level 3.
  Never lower than the level it had.
- A level being built counts as built (it was paid for); the kept bed is not left building.
- Three beds with two or three built up bore more than level 3 does. The cost of those one or
  two old levels (8 wood, 6 stone, 4 fibre each) goes back to the store.
- A removed bed that was still a plan: what was paid for it goes back to the store.
- Part-grown berries are summed onto the kept bed (whole ones go to the store). A Hollow's
  cold on a removed bed stays owed at the kept one. Goods still waiting at a removed bed (a
  save older than D-055) and a load being carried from it go to the store.
- A keeper working at or walking to a removed bed is set idle at the hearth and chooses again
  on the next tick. A Hollow's target and pending events follow to the kept bed. The removed
  beds leave `buildings`, so their cells are free.

The store is not capped by the migration: a refund may put a good over the shelf's limit
rather than lose it.

## Verified

- `pnpm check` and `pnpm build`: see the hand-back report for the counts.
- Unit tests: migration with 1, 2 and 3 beds, a bed mid-upgrade (kept and removed), a plan,
  waiting goods, part-grown berries, cold, keepers and a Hollow at a removed bed, idempotence,
  and a hearth that plays on; a save-level test loads a version 2 save with three beds.
- Looked at, cold (`docs/design/screens/local/one-garden-*.png`, dev build): the plans page
  with the bed's level 2 locked at Hearth level 1 and open at level 2, and the bed in the
  world at levels 1, 2 and 3. Level 3 reads as a fuller, taller bed at a glance.

## Not verified, and left open

- The whole e2e suite and the full-run walker were not run (the PM runs them on the merged
  branch). No e2e file was changed: none builds a second bed or counts beds.
- The migration was tested on built saves, not on a save from a real player's browser.
- The plans row and the "Built" card use the level 1 picture of the bed at every level
  (`building:gardenBed` is not level-aware; true of every building).
- A level 3 bed has no row on the plans page (nothing left to build), the same as any building
  at its top level.
- `docs/design/hearth-space.md` holds room tables from before this change; they are a little
  pessimistic now (two bed footprints fewer). Not this lane's file.
- `siteCap` is dead data on every building. Left alone.

## Requests

- PM: a `docs/DECISIONS.md` entry for one bed with three levels and save version 3.
- Whoever owns `docs/design/hearth-space.md`: refresh the room tables.
