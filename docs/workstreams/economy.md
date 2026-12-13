# Workstream: economy (wave 1.5)

Read `_common.md`, then the `## Log` of `rules-combat.md` and `rules-hearth.md`.

## Problem
The two rules workstreams were built in parallel against guesses about each other:
- `content/hearth.ts` assumes `EXPECTED_REGION_LOOT` (e.g. berries from Greenwake, ore from Shalefall, 4 ingots from Cinder Steps, 12 ingots from Stormfield) and 30 Light per region.
- `content/regions.ts` (`REGION_LOOT`, node counts) and the combat sim actually hand out different goods (no ingots or berries at all) and 26–64 Light per expedition.
- `EXPECTED_KIT` in combat content guesses the kit (flame, staff level, blessing tiers, slots) the hearth produces by each region; the hearth's ideal story produces something else (staff 3 at the finale, never 4).
- `GearId` lives in `content/gear.ts`; it belongs in `rules/types.ts`.

## Goal
One economy, proven end to end by a test: **what the bot really brings home from each expedition is what the hearth story is fed, and the kit the hearth really produces is what the bot fights the next expedition with.**

## Deliverables
1. A single source of truth for what each region yields (goods per node, node counts, Light). Delete or derive the duplicate table so they cannot drift. Decide the yields so the design's pacing holds (game-design.md §5 and D-009): slot 2 at rank 2 after Greenwake, slot 3 at rank 4 by Shalefall, slot 4 at rank 6 by Stormfield for an attentive player; a neglectful player still finishes. Tune Light per break / waves, or the rank thresholds, whichever is the smaller, cleaner change. Say which.
2. `games/hearthwild/rules/campaign.test.ts` (+ a pure helper `rules/campaign.ts` if useful, test-side only): for seeds 1–5, loop the seven destinations in order: bot plays the expedition with the kit derived from the current hearth state → real loot and Light go into `addLoot`/`addLight` → `simulateAway` → scripted traveller does the hearth chores (reuse the hearth `story.ts` script) → derive the next kit. Assert: every expedition won; slots/rank pacing above; no keeper dimmed in the ideal run; staff reaches its top level before the finale or the top level is removed from content (pick one, log it); the neglectful run still wins every expedition (slow bot not required).
3. A real kit-derivation function in rules (e.g. `rules/kit.ts`: `kitFromHearth(hearthState, progress) → ExpeditionKit`) that wave-2 scenes will call; `EXPECTED_KIT` becomes test data derived from the campaign or is removed.
4. Move `GearId` into `rules/types.ts` (you own that file for this task) and re-export from `content/gear.ts` so nothing breaks.
5. Combat softness: after the loop is real, check damage taken per expedition with the *derived* kit. Target for the standard bot: mean lantern lost 35–70% of max over an expedition before eating, never a fall on seeds 1–8; Cinder Steps glades must not be trivial. Levers: `TRAVELLER.flamePerBreak`, Hollow `pause`, `maxAttackers`. Keep High Draught gentle (it is the tutorial).
6. Give the mending bench an effect or remove it from content (game-design.md says what it is for; if it says nothing, make it "dimmed blessings recover at dawn when a bench stands" and log it in your Log for the PM).

## Owns
`games/hearthwild/content/{hearth,regions,gear,buildings,enemies}.ts` numbers, `rules/types.ts` (GearId only), new `rules/kit.ts`, `rules/campaign*.ts`, and number/behaviour tweaks in `rules/combat/**` and `rules/hearth/**` with their tests. Do not change public function signatures listed in the two Logs without recording it under "API changes" in your Log (wave-2 scene agents are reading those Logs now). No scenes, UI, art, audio.

## Done when
`pnpm check` and `pnpm build` pass, the campaign test passes on seeds 1–5 in under ~20 s, and your `## Log` here has: the final yield table, the pacing table (rank/slots/staff/tiers per homecoming, ideal and neglectful), the kit per destination, damage-taken table, API changes, open issues.

## Log
