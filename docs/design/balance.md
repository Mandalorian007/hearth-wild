# Balance: what was measured, what changed

Two measures, kept apart:

- **Sim**: `pnpm exec tsx games/hearthwild/rules/campaign-print.ts`. The rules play the whole
  game headless (combat bot + scripted hearth chores), seeds 1–8, two styles: `ideal` (does every
  chore) and `neglectful` (brings keepers home and nothing else). `rules/campaign.test.ts` holds
  the bands.
- **Real play**: `tests/e2e/full-run.spec.ts`. The real scenes on the dev server: glades by the
  in-scene bot (`?bot=1`), meadows and the hearth by real keys and clicks. One seed (11).

## Target

An attentive first-timer rarely falls before the Ringworks. A careless one falls sometimes and
can see why. Each region asks for its new idea.

## What changed (playtest, wave 3)

Only hearth economy numbers. Combat, Warden and stage numbers were left alone on purpose: they
are being reworked after first player feedback, and tuning them here would collide.

| Number | File | Before | After | Why |
|---|---|---|---|---|
| Planting, berries per work day | `content/keepers.ts` | 5 | 4 | berry glut |
| Gathering, berries per work day | `content/keepers.ts` | 8 | 7 | berry glut |
| Store shelf level 3: cost, rank | `content/buildings.ts` | 16 wood, 12 stone, 4 ingots; rank 5 | 14 wood, 12 stone; rank 4 | pack level 2 was never reachable in time |
| Pack level 2 (8 slots): cost | `content/gear.ts` | 10 wood, 8 fibre, 4 ingots | 6 wood, 8 fibre, 20 berries | reachable before the forge; a use for spare berries |

New assertions in `rules/campaign.test.ts` (attentive player, every seed): the pack carried into
the Ringworks is the 8-slot one and full; the store never holds more than 110 berries at a
homecoming.

Berry output is touchy: the keepers choose work by need, so a small change in yield moves who
does what. Planting 3 / gathering 6 left Grubble and Kilnback hungry home from the Stormfield
(the existing "nobody dimmed" test caught it); 4 / 6 and 5 / 6 kept the glut. 4 / 7 is the
setting that passes every band.

## Sim, before and after (ideal, seeds 1–8)

| | Before | After |
|---|---|---|
| Berries in the store, home from the Stormfield | 100 | 42 |
| Berries in the store, home from the Ringworks | 159 (store cap 160) | 78 |
| Pack gear when setting out for the Ringworks | level 1 (6 slots), 3 berries + 3 tonics | level 2 (8 slots), 4 + 4 |
| Pack level 2 made | never before the last page | by the Stormfield homecoming, all 8 seeds |
| Staff / cloak at the Ringworks | 3 / 3 | 3 / 3 |
| Rank and slots by region | 1,2,3,4,5,6,7; slots 0,2,2,3,3,4,4 | same |
| Keepers dimmed | 0 | 0 |
| Falls | 0 in 8 | 0 in 8 |

Expeditions are untouched by these numbers (same table before and after):

| To | Lantern lost, ideal | Lantern lost, neglectful | Falls, neglectful |
|---|---|---|---|
| High Draught | 59% | 59% | 0 |
| Greenwake | 66% | 77% | 0 |
| Low Fens | 48% | 58% | 0 |
| Shalefall | 42% | 75% | 0 |
| Cinder Steps | 57% | 90% | 0 |
| Stormfield | 63% | 98% | 0 |
| Ringworks | 45% | 147% | 1 in 8 |

The neglectful hearth is the same before and after: it ends on 1 berry, no gear, 3 slots.

## Real play (full-run spec, seed 11)

Flame at the end of each glade (max in brackets where it grew):

| | Chip only (run 4, before) | Attentive chores (run 5, before) | Attentive chores (run 6, after) |
|---|---|---|---|
| At home the player does | only what the objective chip asks | chip, then a work building, upgrades, gear, pack, rest | the same; the work building is one the hearth lacks |
| High Draught | 100, 100, 71 | 100, 100, 71 | 100, 100, 71 |
| Greenwake | 100, 100, 72 | 100, 100, 72 | 100, 100, 72 |
| Low Fens | 100, 100, 77 | 100, 100, 77 | 100, 100, 77 |
| Shalefall (glades 2–3 after the reload beat) | 100, 100 | 115, 104 (of 120) | 120, 120 (of 120) |
| Cinder Steps | 96, 69, 76 | 120, 120, 95 (of 120) | 120, 120, 101 (of 120) |
| Stormfield | 95, 100, 98 | 97, 120, 107 (of 120) | 140, 140, 104 (of 140) |
| Ringworks | 88, then fell in glade 2; second try ended on 71 | 120, 74 (of 120) | 140, 124 (of 140) |
| Trips / falls | 8 / 1 | 7 / 0 | 7 / 0 |
| Gear made | none | staff 1, cloak 1, pack 1 | staff 1, cloak 2 |
| Berries in the store, last visit | (not recorded) | 152, with 63 more waiting | 4 (5–13 on the visits before) |

Runs 5 and 6 differ in two ways at once (the new numbers, and which work building the test sets
down: run 5 set down three garden beds, run 6 a trough and a still), so the berry row is not a
clean before/after of the numbers alone; the sim table above is. In run 6 the store is lean
(4–13 berries) but nobody went unfed enough to stop the run, and the pack left full or near it
(4 of 4, then 2 berries + 2 tonics). The quarry, forge and dynamo were never built in run 6 and
the pack gear was not made: the test's chores are a plausible player, not the ideal one.

What this says:

- **The chip-only player is the neglectful player.** The objective chip never asks for a work
  building, gear or a fuller pack, so a first-timer who trusts it reaches the Ringworks with a
  100 lantern and no gear, and fell there. That is a guidance gap, not a numbers gap (Requests in
  `docs/workstreams/playtest.md`).
- **The attentive player does not fall**, and is rarely under half a lantern. Target met for
  that player on this seed.
- **Glades 1 and 2 almost never hurt** in real play (100 → 100 in the first three regions). The
  Warden is where the lantern goes: about 25–30 a fight.
- **The berry glut in play came mostly from extra garden beds** (152 in the store with three
  beds; 4–13 with one or two after the change). Watch the lean end: a player with one bed and
  the still running may now see hungry keepers, and the homecoming page says so when it happens.

## Fetching loose goods (round 2, keeper-life)

No cost changed. One rule was added, with these numbers (`content/keepers.ts`, `FORAGE`):

| Number | Value | Why |
|---|---|---|
| `need` | 0.3 | Below hauling (0.5–1), lumber (0.35–0.6) and raising a plan, so it is only ever a stopgap. Chosen with no switch margin, so real work takes over on the next tick. |
| `legSeconds` | 10 | A round trip is 20 s (a worksite haul is 12 s). |
| `load` | 2 | One hand-pick's worth (`handGather`). The traveller picks 2 in 0.45 s, about 44 times faster. |
| `res` | wood, stone | Berries stay Tumblemoss's work and the traveller's pack food; fibre stays the traveller's. |

The meadow regrows 4 wood and 2 stone a day, so that is the most a forager can add once the
standing goods are in. A forage trip does not count as a day's work: it earns no skill and no
"worked today", and the homecoming page still says the keeper had little to do.

Sim, seeds 1–8: the ideal player's table is identical line for line (its Twigjack always has a
sawmill or goods to carry). The neglectful player, who never builds, comes home to a fuller store
(seed 1, Ringworks: 39 → 80 wood, 36 → 66 stone); rank, warmth, tiers, slots, gear and the kit
carried are unchanged on every seed, so no fight changes.

## Left as measured, not changed

These are combat-side and now belong to the combat rework. The numbers are here so that work
starts from a measurement:

- **Gale's dash**: about 27 of the 59% lantern lost in High Draught (sim), and all of the loss in
  real play (100 → 71 in the Warden glade, nothing before it). `content/wardens.ts` `dash` /
  `dash2` deal 14 each.
- **Shalefall glade 2**: mean damage 3 (0–18) in the sim, 5 in real play. It does not ask for the
  Tide wall.
- **Neglectful finale**: 147% of the lantern, Ringworks glade 2 costs a mean of 88. One fall in
  eight in the sim, one in one in chip-only real play. This is the right place for a careless
  player to fall; whether they understand why depends on the homecoming page, which does say what
  to do next.
- **Pace**: headless real play at 8× sim speed takes about 16 minutes; fight time in the sim is
  94–175 s a trip, so a real player spends about 2–3 minutes fighting per region.
