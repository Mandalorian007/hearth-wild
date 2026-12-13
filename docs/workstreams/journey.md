# Workstream: journey (wave 2)

Read `_common.md`, `_wave2.md`, game-design.md §1, §5 (away report), §6, §7, pitch.md ch. 6, 10, 11.

## Goal
Everything between the hearth and the blight, so the whole book runs start to finish with real
data: the map, the run plumbing, chapter and story-turn pages, the homecoming report, the ending
choice, credits, and the title cover.

## Owns
`games/hearthwild/game/flow.ts` (+ test), `rules/progress.ts` (+ test), `game/save.ts` (typing
the hearth state, migration if the shape changes), new `game/*.ts` helpers,
`scenes/map/**`, `scenes/homecoming/**`, `scenes/ending/**`, `scenes/title/**`,
`scenes/story/**`, `content/lines/journey.ts` (new copy only; reuse `story.ts`, `ui.ts`,
`hearth.ts` report lines first), `tests/e2e/journey.spec.ts`. Not `main.ts`, not the stubs.

## Deliverables
1. Contract C9 in `game/flow.ts` exactly as `_wave2.md` gives it: `expeditionRun()`, results on
   `stageCleared`/`fall`/`retreat`, carry-over between stages, loot and Light banked for the
   homecoming (fall and retreat keep what was gathered; game-design says what a fall costs: follow
   it, and if it is silent, a fall costs nothing but the days away, D-007). Kit: use
   `kitFromHearth` from `rules/kit.ts` if it exists when you start (economy workstream), else
   write `game/kit.ts` with the same intent (flame, staff level, pack berries/tonics, loadout from
   the hearth state) and say so in your Log.
2. Stage counts per destination from combat content (Ringworks has 2; regions 3). Remove the
   single `STAGES_PER_DESTINATION` assumption; keep saves valid.
3. Story in the flow: `chapter.<region>` before a region's first stage (once), `turn.<region>`
   after that homecoming, `ringworks` before the finale, `endingChoice`/`mend`/`keep`, `credits`
   after an ending. All skippable; seen-flags in progress.
4. Map scene (`scenes/map/index.ts`): the parchment map plate with the road and seven
   destinations; each shows name, element, Warden, state (freed, next, locked and why), the
   keeper waiting there and their blessing, what the stage teaches; what you carry (loadout, pack)
   and a clear "Set out" / "Back to the hearth". Mouse, keys and pad.
5. Homecoming (`scenes/homecoming/index.ts`, transparent over the hearth): "When you come home":
   applies the banked run to the hearth state in the Log's order and shows the report in words
   (what the store gained, what was built, who went hungry and why, rank earned, slot opened, the
   new keeper and their blessing, one suggested next step). Also used after a fall or retreat
   (without a new keeper). Never lies: every line comes from the report data.
6. Ending scene (`scenes/ending/index.ts`): the last page; two choices with plain consequences;
   `chooseEnding`; "turn back the page" afterwards per D-008.
7. Title: use the art cover when `ctx.art` offers one (plates workstream adds `titleCover` /
   `storyPlate`; keep the CSS fallback), Continue shows where you are (chapter, keepers home).
8. `tests/e2e/journey.spec.ts`: map states, homecoming report after a (stub or real) expedition,
   both endings, chapter pages shown once; screenshots `map`, `homecoming`, `ending-choice`.
   Unit tests for the flow: run banking, carry-over, story ordering, stage counts, old saves.

## Done when
`pnpm check`, `pnpm build`, your spec pass; Log written with the final `flow` API (exact
signatures) and save shape; requests.

## Log
