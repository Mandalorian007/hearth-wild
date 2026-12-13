# Workstream: rules-hearth (wave 1)

**Branch:** `ws/rules-hearth` · **Owns:** `games/hearthwild/rules/hearth/**`, `games/hearthwild/content/{keepers,buildings,gear,hearth}.ts` (and other hearth data files you need under `content/`), `games/hearthwild/content/lines/hearth.ts`.
**Contract:** C2 (and it produces C1's `ExpeditionKit`). Design: game-design §5, pitch ch. 4–8.

## Goal
The hearth as a pure, deterministic, serialisable simulation: keepers who work unprompted, needs, production chains through worksites and hauling, buildings and plans, day/night, lamps and the Hollow at the edge, rank and blessing slots, gear upgrades, hand work, and "while you are away" with a truthful homecoming report. No engine, no DOM: it runs in Node and is proven by tests.

## Deliver
1. `HearthState` + `createHearth(seed)` + `stepHearth(state, dtSeconds)` (events drained per step) + `restUntilMorning` + `simulateAway(state, days)` → `HomecomingReport` (structured lines with ids/params/tone; copy in `content/lines/hearth.ts`, written in the pitch's voice: see "When you come home").
2. Keepers: hunger, rest, skill → mastery → blessing tier; dimming with a reason; Auto job choice between the keeper's two jobs by need, pin override; daily rhythm (work by day, supper at dusk, sleep; Kilnback smelts at night; Glimmoth's charge allows one night shift). Keeper positions as simple targets (worksite, store, nest, hearth) so a scene can animate them walking: the sim says *where each keeper is headed and what it is doing*, the scene interpolates.
3. Worksites and goods: production accrues **at the site**; counts in the store only when hauled (Twigjack or the traveller by hand). Wild nodes for hand gathering that regrow.
4. Plans and buildings: unlock rules (each keeper unlocks its building; D-009 ranks unlock upgrades), costs, footprints and placement validity on a simple grid around the hearthstone, build effort contributed by free keepers and by the traveller, levels.
5. Light and night: warm radius from hearthstone + kindling + lamps; nightly "test the light" outcome per game-design §5; never harms keepers or the store.
6. Rank/warmth, `openSlots`, loadout validation (only keepers at home; no duplicates; only at the hearthstone is the scene's job), gear queue (staff, cloak, pack) finished by the right keeper/building over time, `fillPack`, `expeditionKit(state)`.
7. Selectors for UI: `ledgerRows` (doing + state + what would fix it, as line ids), `availablePlans` (with have/need), stock chips, what is new since last visit.
8. Data in `content/`: all numbers. Tuned to the pacing targets in the design (tier II about two regions after arrival if cared for; slot 3 by the end of Shalefall; costs reachable before the producing keeper exists given the loot regions hand out — coordinate by assumption: each region stage yields ≈ 6–10 of the material the *next* building needs plus ≈ 10 light; expose `addLoot`/`addLight`).
9. **Tests (thorough):** unit tests per system; sim tests that play a scripted "ideal" and a "neglectful" story across all six homecomings (add keeper → place its plan → away 2 days …) asserting pacing targets, no negative stock, no deadlock without a hauler, report lines truthful (every line's params match the state delta), determinism (same seed → same state), JSON round-trip mid-run.

## Done when
A Node script/test can play the whole hearth side of the story and print a believable sequence of homecoming reports matching the pitch's example in spirit; `pnpm check` passes; the log lists the public API with signatures and the pacing table from your sim tests.

## Log

### What landed
The whole hearth as a pure simulation, in `games/hearthwild/rules/hearth/` (no engine, no DOM, state is plain JSON):

- `core.ts` state, clock, store, light, placement, warmth/rank · `keepers.ts` job choice and work · `sim.ts` ticks, dusk/night/dawn, the Hollow · `actions.ts` everything the traveller can do · `selectors.ts` views for HUD and panels · `report.ts` `simulateAway` / `restUntilMorning` · `index.ts` the public entry point (import from `@game/rules/hearth`).
- Data: `content/hearth.ts` (time, light, grid, wild nodes, warmth, ranks, expected loot), `content/keepers.ts` (jobs, rates, skill), `content/buildings.ts` (costs, footprints, levels), `content/gear.ts` (staff, cloak, pack).
- Copy: `content/lines/hearth.ts` exports plain typed maps (`KEEPER_NAMES`, `BLESSING_NAMES`, `BUILDING_NAMES`, `PLAN_BLURBS`, `JOB_NAMES`, `RESOURCE_NAMES`, `RESOURCE_LABELS`, `KEEPER_CRAFT`, `GEAR_NAMES`, `HEARTH_LINES`) plus `hearthLine(id, params)` which renders a line (names, plurals, goods lists).
- Not game code, kept beside the tests: `story.ts` (a scripted traveller that plays the hearth side of the whole story), `testkit.ts` (helpers and the two auditors), `print-story.ts`.

### How to see it
- `pnpm exec tsx games/hearthwild/rules/hearth/print-story.ts` prints the pacing table and every homecoming report, in words, for the ideal and the neglectful story.
- `pnpm exec vitest run games/hearthwild/rules/hearth/` : 8 files, 170 tests. `story.test.ts` is the whole-story suite (five seeds); the others are per system (`clock`, `keepers`, `building`, `night`, `gear`, `report`, `content`).

### Public API (contract C2), exact signatures
Time is in sim seconds; one day is 300 s (`HEARTH.daySeconds`): day 0–0.6, dusk 0.6–0.7, night 0.7–1. Grid positions are cells (`GRID.cell` = 150 world px, hearthstone at the origin). Actions return `Result<T> = ({ ok: true } & T) | { ok: false; reason: HearthLineId; params: LineParams }`; the reason is a line in `HEARTH_LINES` ready to show.

```ts
// life cycle
createHearth(seed: number): HearthState
stepHearth(state: HearthState, dtSeconds: number, out?: HearthEvent[]): HearthEvent[]   // fixed 1 s ticks; events appended to `out`
drainEvents(state: HearthState, out?: HearthEvent[]): HearthEvent[]                     // events raised by actions between steps
simulateAway(state: HearthState, days: number): HomecomingReport                        // ends `days` dawns later, mid-morning (0.2)
restUntilMorning(state: HearthState): HomecomingReport                                  // ends at the next dawn

// actions
addKeeper(state: HearthState, id: KeeperId): Result
placePlan(state: HearthState, kind: BuildingId, x: number, y: number): Result<{ uid: number }>
cancelPlan(state: HearthState, uid: number): Result                                     // unraised plans only; refunds what was paid
upgradeBuilding(state: HearthState, uid: number): Result
helpBuild(state: HearthState, uid: number, seconds: number): Result<{ done: boolean }>
gatherByHand(state: HearthState, nodeId: number): Result<{ res: ResourceId; n: number }>
haulByHand(state: HearthState, uid: number): Result<{ goods: Partial<Stock> }>
setPin(state: HearthState, keeper: KeeperId, job: JobId | null): Result                 // null = Auto
setLoadout(state: HearthState, slots: readonly (BlessingId | null)[]): Result
queueUpgrade(state: HearthState, gear: GearId): Result<{ level: number }>               // 'staff' | 'cloak' | 'pack'
fillPack(state: HearthState, want?: { berries?: number; tonics?: number }): Result<{ berries: number; tonics: number }>
unpack(state: HearthState): void
setPack(state: HearthState, berries: number, tonics: number): void                      // what is left after an expedition
addLight(state: HearthState, n: number): void
addLoot(state: HearthState, loot: Partial<Stock>): void
markSeen(state: HearthState): void

// questions an action would ask (for greying out buttons)
canPlace(state: HearthState, kind: BuildingId, x: number, y: number): { ok: true; lit: boolean } | No
planCost(state: HearthState, kind: BuildingId): Partial<Stock>                          // the first nest is free
planLock(state: HearthState, kind: BuildingId): LineRef | null
upgradeLock(state: HearthState, uid: number): LineRef | null
gearLock(state: HearthState, gear: GearId): LineRef | null
packCapacity(state: HearthState): number
hasNest(state: HearthState, keeper: KeeperId): boolean

// selectors
hearthRank(state: HearthState): number
warmthProgress(state: HearthState): { warmth: number; next: number | null }
openSlots(state: HearthState): number
blessingStatus(state: HearthState, keeper: KeeperId): BlessingStatus | null             // { blessing, tier, effectiveTier, dimmed, reason: 'hungry' | 'tired' | null }
expeditionKit(state: HearthState): ExpeditionKit                                        // C1
ledgerRows(state: HearthState): LedgerRow[]                                             // doing / state / fix as line refs, jobs, pin, blessing, skillProgress
availablePlans(state: HearthState): PlanRow[]                                           // new plans, then upgrades; cost, have, affordable, locked
gearRows(state: HearthState): GearRow[]
stockChips(state: HearthState): StockChip[]                                             // { res, n, cap, waiting }
whatsNew(state: HearthState): readonly NewsItem[]
warmRadius(state: HearthState): number                                                  // world px
keeperTargetPos(state: HearthState, keeper: KeeperId): { x: number; y: number }         // world px; also KeeperState.target / .activity / .job
buildingsOutsideLight(state: HearthState): BuildingState[]
suggestSpot(state: HearthState, kind: BuildingId): { x: number; y: number } | null      // nearest free cell, for the ghost outline
isLit(state: HearthState, b: BuildingState): boolean
inHearthLight(state: HearthState, b: { kind: BuildingId; x: number; y: number }): boolean
buildingCentre(b: { kind: BuildingId; x: number; y: number }): { x: number; y: number }
dayFraction(state: HearthState): number
phaseOf(state: HearthState): Phase                                                      // 'day' | 'dusk' | 'night'
keeperOf / buildingOf / nestOf / storeCapacity / siteCap / waitingTotal / effortOf / underWork / tierOfSkill / warmth
```

All types (`HearthState`, `KeeperState`, `BuildingState`, `HearthEvent`, `HomecomingReport`, `ReportLine`, `LedgerRow`, `PlanRow`, `GearRow`, `StockChip`, `BlessingStatus`, `Result`, …) are in `rules/hearth/types.ts` and re-exported from the index. `state.hollow` (`{ outcome, target }` or null) is there for the scene to draw the Hollow at the edge between 0.82 and 0.92 of a night.

**Shell order when the traveller comes home:** `setPack(state, berriesLeft, tonicsLeft)` → `addLight` / `addLoot` → `simulateAway(state, AWAY_DAYS.expedition | AWAY_DAYS.fell)` → show the report → `addKeeper` (if one was freed). When leaving: `setLoadout`, `fillPack`, `expeditionKit`.

### Pacing table (from `story.test.ts` / `print-story.ts`, seed 7)
Each stop: loot and 30 Light come home, two days pass, the freed keeper moves in. "Ideal" sets down nests and each keeper's building, hauls and gathers a little, queues gear, fills the pack. "Neglectful" does nothing at all.

Ideal:

| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built |
|---|---|---|---|---|---|---|---|---|
| highDraught | 3 | 1 | 30 | 0 | - | 0 | 0/0/0 | 1 |
| greenwake | 5 | 2 | 105 | 2 | twig I | 0 | 1/0/0 | 3 |
| lowFens | 7 | 3 | 215 | 2 | twig II, tumb I | 0 | 1/1/0 | 7 |
| shalefall | 9 | 4 | 320 | 3 | twig II, tumb II, pail I | 0 | 1/2/1 | 9 |
| cinderSteps | 11 | 5 | 410 | 3 | twig II, tumb II, pail II, grub I | 0 | 1/3/1 | 11 |
| stormfield | 13 | 6 | 540 | 4 | twig III, tumb III, pail II, grub II, kiln I | 0 | 2/3/1 | 13 |
| ringworks | 15 | 7 | 645 | 4 | twig III, tumb III, pail III, grub II, kiln II, glim I | 0 | 3/3/1 | 15 |

Neglectful:

| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built |
|---|---|---|---|---|---|---|---|---|
| highDraught | 3 | 1 | 30 | 0 | - | 0 | 0/0/0 | 1 |
| greenwake | 5 | 2 | 80 | 2 | twig I | 1 | 0/0/0 | 1 |
| lowFens | 7 | 2 | 130 | 2 | twig I, tumb I | 2 | 0/0/0 | 1 |
| shalefall | 9 | 3 | 180 | 2 | twig I, tumb I, pail I | 3 | 0/0/0 | 1 |
| cinderSteps | 11 | 3 | 230 | 2 | twig I, tumb I, pail I, grub I | 4 | 0/0/0 | 1 |
| stormfield | 13 | 4 | 295 | 3 | twig I, tumb II, pail I, grub I, kiln I | 5 | 0/0/0 | 1 |
| ringworks | 15 | 4 | 345 | 3 | twig I, tumb II, pail I, grub I, kiln I, glim I | 6 | 0/0/0 | 1 |

(The row is the hearth as the traveller walks in, before the newly freed keeper moves in. "Built" counts the store.) Targets met in the ideal story on all five seeds tested: slot 2 on the way home from Greenwake, slot 3 at Shalefall, slot 4 at Stormfield, Tier II two homecomings after a keeper arrives, Tier III only for the early keepers and only late, nobody dimmed, every keeper building and first gear step affordable when its keeper arrives. The neglectful hearth still opens slots 2 and 3 from Light alone, with every blessing dimmed and no gear.

### Decisions
- **Warmth** = Light + 20 per keeper + 10 per building level raised + 15 per mastery step + 5 per gear step. Rank thresholds `RANK_AT = [0, 60, 150, 280, 400, 500, 640, 800]`. Rank never falls. Slots: 1 with the first keeper, then ranks 2, 4, 6 (D-009).
- **Skill** is counted in good work days (at least 60 s of useful work that day): Tier II at 4, Tier III at 10; a hungry or unrested keeper learns at half rate, the trough gives ×1.25. Dimmed = carried one tier lower (never below I), with reason `hungry` or `tired`.
- **Care is simple and legible:** supper is at dusk from the store, in arrival order (Grubble and Kilnback eat 2). "Rested" means the keeper owns a raised nest, checked at dawn. The first nest costs nothing so the first lesson is free.
- **Goods wait at the site** up to a site cap; a full site stops the work (nothing is lost). Keeper hauling stops at the store cap (80 a resource, more with the shelf's levels). Loot and hand-gathering ignore the store cap, so the traveller's own effort is never refused.
- **Tumblemoss picks berries first** whenever tonight's supper is not in the store, then reeds while fibre is short. (Found by a test: it used to pick reeds while everyone starved.)
- **The Hollow** tests the light on 65% of nights once a keeper lives at the hearth. Outcomes: `watch` (Glimmoth on night watch), `lamps` (lit), `light` (everything built is inside the hearthstone's circle), else it `snuffed` the goods waiting at one worksite outside the circle, or just `prowled` if nothing was waiting. Never the store, never keepers, never buildings.
- **Lamps** light everything built, for one night per charge. A hungry Glimmoth lights no lamps and keeps no watch. With lamps lit, the keeper with the most pressing work takes one night shift (0.7–0.85) at no cost to its next morning.
- **Pack is gear**: 4 food to start, 6 and 8 with the store shelf at levels 2 and 3. `fillPack()` with no argument takes tonics for up to half and berries for the rest.
- **`simulateAway` brings the traveller home mid-morning** so the keepers are seen at work. It reports events not yet drained too, so `addLight` before it puts "The hearth grew warmer" in the report.
- **Reports cannot lie by construction:** every line is built from events and from the store's before/after difference. `auditReport` in `testkit.ts` checks each line against the state independently, and `report.test.ts` proves the auditor catches falsified reports.
- A report never tells the traveller to set down a plan they do not have; between two missing buildings it names the keeper's own.
- **Assumed income, for rules-combat:** `EXPECTED_REGION_LOOT` in `content/hearth.ts` (per region in total: High Draught 12 wood 9 stone; Greenwake 12 fibre 9 berries; Low Fens 12 stone 9 fibre; Shalefall 18 stone 6 ore; Cinder Steps 16 ore 6 stone 4 ingots; Stormfield 12 ingots 9 ore) and `EXPECTED_REGION_LIGHT = 30` per region. Costs are tuned to this. If regions hand out much less, slot 3 slips past Shalefall.

### Requests
- **PM / `rules/types.ts`:** `GearId` (`'staff' | 'cloak' | 'pack'`) lives in `content/gear.ts` because I may not edit `rules/types.ts`. If other workstreams need it, consider moving it to the shared vocabulary.
- **Owner of `content/lines/index.ts`:** fold in the maps from `content/lines/hearth.ts`. `hearthLine` handles `{goods}`, `{Days}`, `{nights}` and name lookups; if `line(id, params)` replaces it, keep `goodsList`.
- **rules-combat:** stage loot per region should add up to at least `EXPECTED_REGION_LOOT`, and Light to about 30 a region.
- **scene-hearth / shell:** call `drainEvents` (or let the next `stepHearth` do it) after actions; keep to the shell order above.

### Open issues (honest list)
- **Staff level 4 is not reached before the finale** in the ideal story (it arrives at 3). Ingots only start at Cinder Steps and the dynamo competes for them. If the finale is tuned for staff 4, lower `GEAR_DEFS.staff[3].cost` or the dynamo's ingots.
- **A keeper whose site (or the store) is full goes idle, and an idle day earns no skill.** This is intended pressure to haul or build up the store, and the ledger and the report both say why, but it can surprise: Twigjack pinned to lumber with nobody hauling stops learning after a day and a half.
- **"Rested" updates at dawn**, so a nest raised at noon still shows "Tired" until the next morning. A UI line may want to say "it will sleep there tonight".
- **The first night with a dynamo is usually dark** ("The dynamo ran flat"): Glimmoth watches that night, naps, and needs a second day to fill the first charge. After that the lamps are lit every night it is fed. Truthfully reported, but the scene may want to make the charging visible.
- **Stock can exceed the store cap** through loot and hand work (by design, above); the chip shows `n` over `cap`.
- **Balance is proven only against the scripted traveller** and my loot assumptions, not against real play. The numbers are all in `content/`; the story tests will say at once which target a change breaks.
- The mending bench is a building with a cost and a footprint but no effect in the sim; what it mends is the expedition's business (no contract asked for it).
- `story.ts`, `testkit.ts` and `print-story.ts` sit in `rules/hearth/` but are not imported by the index, so they do not ship in the game bundle.
