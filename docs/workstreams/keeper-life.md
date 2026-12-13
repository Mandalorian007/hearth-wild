# ws/keeper-life

Round 2: the pure hearth simulation and its words. Brief: `_round2.md` plus the lane message
(loose goods, truthful advice, allocation-free helpers, what the chip needs, determinism).
Branch `ws/keeper-life`, cut from `main` at `9e8653a`.

## What changed

- **A hauler fetches loose goods** (`rules/hearth/keepers.ts`, `content/keepers.ts` `FORAGE`).
  A keeper on hauling with nothing to carry from a worksite walks to a meadow node and brings
  loose wood or stone to the store: 2 goods per 20 s round trip (10 s a leg). It takes the
  resource the store holds less of, from the fuller node, and never more than the store has
  room for. Berries and fibre are left alone. Only Twigjack hauls, so only Twigjack does this.
- **Advice** (`rules/hearth/advice.ts`, new): `shortfall`, `planShortfall`, `planWaiting`,
  `workAdvice`, `gearAdvice`, `suggest`. These are the facts a chip or a page needs: which work
  building each keeper lacks and whether the store can pay, which gear rank can be made now,
  and exactly what to gather otherwise. Exported from `rules/hearth/index.ts`.
- **Homecoming and ledger lines are now conditional on the store** (`report.ts`,
  `selectors.ts`). `home.idle.noBuilding` ("Set down a … plan") is said only when the store
  can pay; otherwise `home.idle.noBuilding.short` names the goods missing; nothing is said when
  the plan is already set down (the existing `home.unbuilt` covers it). The ledger's fix is
  `fix.plan`, `fix.planShort` or `fix.raise` on the same rule.
- **Hot-path helpers no longer allocate** (`core.ts`, `actions.ts`): `keeperOf`, `buildingOf`,
  `firstBuilt`, `countOf`, `nestOf`, `canPay`, `waitingTotal`, `firstUnderWork`, `warmth`,
  `craftAt` use indexed loops (no iterator objects, no closures). Results are the same.
- **Lines** (`content/lines/hearth.ts`, `ui.ts`): new `doing.foraging`,
  `home.idle.noBuilding.short`, `fix.planShort`, `fix.raise`. `doing.quarrying` said
  "east face" (there is no east face; now "Quarrying, quarry"). The six `ui.keeper.*.joins`
  lines each promised work that needs a building the keeper does not have on arrival; each now
  names what it does at once and what it does "once it has" its building.

## Decisions (with numbers)

- `FORAGE = { need: 0.3, legSeconds: 10, load: 2, res: ['wood', 'stone'] }`. The traveller picks
  2 goods in 0.45 s; the keeper brings 2 in 20 s. The meadow is never a chore, and hands are
  about 44 times faster.
- Foraging is the least wanted thing Twigjack can do (hauling 0.5–1, lumber 0.35–0.6, raising a
  plan are all higher) and is chosen with a switch margin of 0, so it never holds a keeper away
  from real work. With the usual 0.15 margin a foraging Twigjack stayed out of the sawmill and
  the ideal sim lost its pack rank; with 0 the ideal sim is unchanged.
- A load already on the keeper's back has need 1: it is always brought in, even at supper time.
- A forage trip is not a day's work: no skill, no "worked today". Otherwise a neglected
  Twigjack reached Tier II without a sawmill (sim, seed 1, from Cinder Steps). The homecoming
  page counts forage time as "little to do", so the player is still told to build.
- A `hauled` event from a forage trip carries `wild: true`, so "goods sat at a worksite" is
  still said when the only hauls that day were loose goods.
- No cost was changed. `docs/design/balance.md` has a new section with the forage numbers.
- Review, left as is: `ui.hud.hearthRank` ("Hearth level {rank}") is true. `ui.hearthstone.bench`
  ("On the bench") is true but unused: the scene shows `hearthScene.hearthstone.bench`.

## Sim, before and after (`campaign-print.ts`, seeds 1–8)

Ideal, seed 1: identical before and after, line for line (the whole ideal section differs only in
its timing line).

| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built | Store |
|---|---|---|---|---|---|---|---|---|---|
| highDraught | 3 | 1 | 29 | 0 | - | 0 | 0/0/0 | 1 | 11 berries, 21 wood, 6 stone |
| greenwake | 5 | 2 | 109 | 2 | twig I | 0 | 1/0/0 | 3 | 20 berries, 40 wood, 8 stone, 22 fibre |
| lowFens | 7 | 3 | 240 | 2 | twig II, tumb I | 0 | 1/2/0 | 7 | 25 berries, 51 wood, 16 stone, 8 fibre |
| shalefall | 9 | 4 | 360 | 3 | twig II, tumb II, pail I | 0 | 1/2/1 | 10 | 27 berries, 30 wood, 24 stone, 8 fibre, 5 tonics |
| cinderSteps | 11 | 5 | 473 | 3 | twig II, tumb II, pail II, grub I | 0 | 1/3/1 | 12 | 35 berries, 13 wood, 19 stone, 4 fibre, 24 ore, 6 ingots, 5 tonics |
| stormfield | 13 | 6 | 628 | 4 | twig III, tumb III, pail II, grub II, kiln I | 0 | 2/3/2 | 14 | 38 berries, 4 wood, 21 stone, 6 fibre, 14 ore, 28 ingots, 5 tonics |
| ringworks | 15 | 7 | 744 | 4 | twig III, tumb III, pail III, grub II, kiln II, glim I | 0 | 3/3/2 | 16 | 79 berries, 6 wood, 26 stone, 10 fibre, 8 ore, 17 ingots, 5 tonics |

Neglectful, seed 1, before:

| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built | Store |
|---|---|---|---|---|---|---|---|---|---|
| highDraught | 3 | 1 | 29 | 0 | - | 0 | 0/0/0 | 1 | 11 berries, 21 wood, 6 stone |
| greenwake | 5 | 2 | 84 | 2 | twig I | 1 | 0/0/0 | 1 | 8 berries, 27 wood, 6 stone, 18 fibre |
| lowFens | 7 | 2 | 149 | 2 | twig I, tumb I | 2 | 0/0/0 | 1 | 13 berries, 39 wood, 18 stone, 18 fibre |
| shalefall | 9 | 3 | 209 | 2 | twig I, tumb I, pail I | 3 | 0/0/0 | 1 | 13 berries, 39 wood, 36 stone, 24 fibre |
| cinderSteps | 11 | 3 | 275 | 2 | twig I, tumb I, pail I, grub I | 4 | 0/0/0 | 1 | 9 berries, 39 wood, 36 stone, 24 fibre, 18 ore, 6 ingots |
| stormfield | 13 | 4 | 372 | 3 | twig I, tumb II, pail I, grub I, kiln I | 5 | 0/0/0 | 1 | 1 berries, 39 wood, 36 stone, 24 fibre, 24 ore, 24 ingots |
| ringworks | 15 | 5 | 433 | 3 | twig I, tumb II, pail I, grub I, kiln I, glim I | 6 | 0/0/0 | 1 | 1 berries, 39 wood, 36 stone, 24 fibre, 24 ore, 24 ingots |

Neglectful, seed 1, after (only the store column differs; rank, warmth, tiers, gear and the
kit carried are the same on all eight seeds):

| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built | Store |
|---|---|---|---|---|---|---|---|---|---|
| highDraught | 3 | 1 | 29 | 0 | - | 0 | 0/0/0 | 1 | 11 berries, 21 wood, 6 stone |
| greenwake | 5 | 2 | 84 | 2 | twig I | 1 | 0/0/0 | 1 | 8 berries, 39 wood, 16 stone, 18 fibre |
| lowFens | 7 | 2 | 149 | 2 | twig I, tumb I | 2 | 0/0/0 | 1 | 13 berries, 61 wood, 32 stone, 18 fibre |
| shalefall | 9 | 3 | 209 | 2 | twig I, tumb I, pail I | 3 | 0/0/0 | 1 | 13 berries, 69 wood, 54 stone, 24 fibre |
| cinderSteps | 11 | 3 | 275 | 2 | twig I, tumb I, pail I, grub I | 4 | 0/0/0 | 1 | 9 berries, 77 wood, 58 stone, 24 fibre, 18 ore, 6 ingots |
| stormfield | 13 | 4 | 372 | 3 | twig I, tumb II, pail I, grub I, kiln I | 5 | 0/0/0 | 1 | 1 berries, 80 wood, 62 stone, 24 fibre, 24 ore, 24 ingots |
| ringworks | 15 | 5 | 433 | 3 | twig I, tumb II, pail I, grub I, kiln I, glim I | 6 | 0/0/0 | 1 | 1 berries, 80 wood, 66 stone, 24 fibre, 24 ore, 24 ingots |

## Verified, and how

- `pnpm check`: typecheck, Biome, boundaries, 838 unit tests in 36 files, all passing (811 in 34
  files before this branch; 27 new tests, 2 new test files).
- `pnpm build`: passes.
- `pnpm exec playwright test tests/e2e/hearth.spec.ts`, run once: 5 passed.
- Campaign tests (ideal and neglectful, seeds 1–8) pass unchanged; the sim was printed before and
  after and diffed.
- Foraging tests (`keepers.test.ts`, "fetching loose goods from the meadow"): trip length and
  load, stopgap priority, worksite goods first, store room, supper mid-trip, no skill, and that
  goods are conserved.
- `hotpath.test.ts`: the helpers are called with `Symbol.iterator` made to throw on the state
  arrays and the content tables, so any `for…of` or spread in them fails the test.
- `auditReport` (testkit) now checks every `home.idle.noBuilding` line against the store, so
  every existing homecoming test also checks the new advice.
- Determinism: `rules/` has no `Math.random`, and no `Date` outside `campaign-print.ts`, where
  it only times the printout.

## Not verified

- Nothing was looked at in a running game: no screenshots, no dev server. How a foraging
  Twigjack reads on screen (it walks to a node and back with `target.place === 'wild'`, which
  the scene already draws for Tumblemoss) is untested by eye.
- Allocation was tested structurally (no iterators), not measured with a profiler.
- Only `tests/e2e/hearth.spec.ts` was run; no other e2e spec.
- `ui.keeper.*.joins` has no reader in the code that I could find, so those lines were not seen
  in place.

## Requests

1. `content/lines/hearth-scene.ts`, `hearthScene.keeper.hauling`: "What lies in the meadow is
   yours to gather" is no longer the whole truth. Suggested: "Hauling carries goods from
   worksites to the store. With nothing to carry, it fetches loose wood and stone, slowly."
2. `content/lines/combat.ts`, `befriend.plate.*`: "will plant / water / quarry / smelt for the
   hearth" each need a building first. The `ui.keeper.*.joins` lines show a truthful wording.
3. `game/run.ts`, `fromCare`: add a case for `home.idle.noBuilding.short` (a "gather" next
   step); today it only maps `home.idle.noBuilding` to `journey.next.plan`.
4. `scenes/hearth/panels.ts` (near line 951): the special case that adds
   `hearthScene.morning.gather` to an unaffordable `home.idle.noBuilding` can go; the rules no
   longer emit that id when the store cannot pay.
5. `scenes/hearth/guide.ts`: `workPlanLacking`, `gearToMake` and `shortFor` duplicate
   `workAdvice`, `gearAdvice` and `shortfall`. Using `suggest(state)` would keep the chip and
   the homecoming page on one rule. For the playtest finding (gear neglected): `suggest` puts an
   affordable gear rank directly after affordable work plans and before any gathering.
6. `scenes/hearth/index.ts`, `refreshHud` (every 0.2 s, not every frame): `ledgerRows`,
   `stockChips` and `warmthProgress` still build arrays and objects. Not a frame cost; noted.
7. The ledger can show `doing.foraging` with a "little to do" state and a fix line; no scene
   change is needed for that, but the keeper card could say it in the same words.
