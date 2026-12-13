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
