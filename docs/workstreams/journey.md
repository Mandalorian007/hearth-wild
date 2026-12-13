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

### Built on `8a36410` (branch `ws/journey`), not on the economy merge

The PM asked for one extra `git merge main` after the economy branch landed. The permission
check denied that command, so it was not run and not worked around. The branch is still based on
`8a36410`. Main touches none of the files below, so the merge should be clean; what the PM has to
know is under "To reconcile at merge".

### Flow API (contract C9), `game/flow.ts`

Everything that existed keeps its signature. New or widened:

```ts
start(): void
toTitle(): void
newStory(): void
resetStory(): void
continueStory(): void            // prologue if unread; else home (a run still banked comes home first)
showStory(chapter: StoryChapter): void
storyDone(): void
toHearth(woke?: boolean): void
completeTutorial(): void
hearthState(): unknown           // the saved hearth, as stored (null = none yet)
saveHearth(hearth: unknown): void
hearth(): HearthState            // a copy; a new hearth when none is saved
openMap(): void
closeMap(): void
canEmbark(destination: DestinationId): boolean
embark(destination: DestinationId): boolean
expeditionRun(): { kit: ExpeditionKit; carry: Carry | null }
stageCleared(result?: StageResult): void
fall(result?: StageResult): void
retreat(result?: StageResult): void     // from a stage or from the keeper's meadow
finishBefriend(): void
homecoming(): HomecomingResult | null   // what the open homecoming page reports
closeHomecoming(): void
chooseEnding(choice: EndingChoice): void
leaveEnding(): void                     // "Not yet": home from the last page without choosing
turnBackPage(): void
jump(name, params): void                // dev routes
tick(dt: number): void;  commit(): void;  onChange(fn): () => void
get state(): SceneName | null;  get expeditionParams();  get canContinue(): boolean
```

Types (`game/run.ts`, re-exported from `game/flow.ts`):

```ts
interface StageResult { loot?: Partial<Stock>; light?: number; flame?: number; berries?: number; tonics?: number }
interface Carry { flame: number; berries: number; tonics: number }
type HomecomingKind = 'keeper' | 'home' | 'fell' | 'retreat'
interface HomecomingResult {
  kind; destination; days; brought: { loot: Partial<Stock>; light: number }; left: Partial<Stock>;
  lines: ReportLine[]; keeper: KeeperId | null; blessing: BlessingId | null;
  slotOpened: boolean; rank: number; next: { id: string /* journey.next.* */; params: LineParams }
}
SceneParams.homecoming = { region: RegionId | null; keeper: KeeperId | null }
```

Order of things: `embark` plays `chapter.<region>` (or `ringworks`) the first time only, then the
stage. Stages bank loot, Light and the carry (flame, food) in `save.run`; nothing reaches the
hearth until the traveller is home. Home = `applyHomecoming`: pack, Light and goods, `simulateAway`
(2 days; 1 after a fall or an early walk home), then the new keeper. After the homecoming page
closes, `turn.<region>` plays once if a keeper came. A cleared Ringworks goes to the last page;
`chooseEnding` plays `mend`/`keep`, then `credits` once, then home. A fall loses nothing gathered:
only the day and the food eaten.

### Save shape (`game/save.ts`, version still 1)

```ts
SaveData = { progress: ProgressState; hearth: HearthState | null; run: RunBank | null; settings }
RunBank  = { destination: DestinationId; loot: Partial<Stock>; light: number; carry: Carry | null }
```

`repairSave` drops a hearth that is not a hearth and repairs `run`. Old saves with three
Ringworks stages cleared are clamped to two (`stageCount(dest)` = `STAGES[dest].length`;
`STAGES_PER_DESTINATION` is gone).

### Scenes

- `scenes/map/index.ts`: buttons `place-<dest>` (pick a stop), `embark-<dest>` (Set out, for the
  picked stop; the next destination is picked on entry), `close-map`, `turn-back` (Ringworks after
  an ending). The detail note has `data-dest` and `data-state`
  (`next | keeperWaits | freed | locked | lastPage | ended`).
- `scenes/homecoming/index.ts`: panel `.hw-homecoming-panel`, `.hw-home[data-kind]`, roles
  `headline`, `brought`, `left`, `new-keeper`, `report`, `next`; button `close-homecoming`.
- `scenes/ending/index.ts`: `ending-mend`, `ending-keep`, `ending-back`.
- Title: `[data-role="where"]` under Continue; the art cover plate as the backdrop.
- Story pages: `scenes/story/plates.ts` borrows the art module's painted plates for the pages
  they fit (`ringwright`, `hearthDusk`, `hearthAtWork`, `homeAgain` → cover, `road` → map).
- Scene CSS is injected by `game/scene-css.ts` (`ensureSceneCss(id, css)`).

### Decisions

- Picking a stop on the map never sets out; only "Set out" does. Locked stops can be picked and
  say why they are closed.
- The map shows only what is truly carried: a blessing that is not set in a slot is not listed
  (the map says "An empty slot. Set a blessing at the hearthstone.").
- The last page has a third way out ("Not yet. Back to the hearth"), and no answer starts focused.
- Escape is the pause key everywhere, so the map goes back on Backspace / pad B and its button.
- `tests/e2e/story.spec.ts`: only the whole-story test changed. It now reads each chapter and
  turn page, uses the real map (`place-`/`embark-`), clears two Ringworks stages, expects the
  real ending scene, reads `mend` then `credits`, and closes the Ringworks homecoming. Shared
  steps are in `tests/e2e/journey-steps.ts` (new; `helpers.ts` untouched).

### To reconcile at merge

- `game/kit.ts` finds `rules/kit.ts` by glob and uses its `kitFromHearth(hearth, progress)` when
  present; until then it applies the same rule locally. After the merge the local fallback can
  be deleted. Not verified against main's module (the merge was blocked).
- `journey.next.*` has no mapping for main's new report lines `home.hungryMended` /
  `home.tiredMended`; they fall through to the general suggestion.
- The map prints `Staff Lv {level}` from the kit; fine for 0–3.
- `tests/e2e/journey-steps.ts` has its own `tap`; switch to `helpers.ts` `tap` after the merge.

### Requests

- Shell (`game/ctx.ts` input options): add `Backspace` to the engine `buttonKeys`, so `cancel`
  reaches the game while a button has focus. The map listens for Backspace itself meanwhile.
- Art: a `storyPlate(id)` seam (or plates) for `lastPage`, `hollow`, `region.<id>`, `endingWake`,
  `endingCold`; those pages still show the CSS plate. The cover plate has a Hollow with a frost
  ring at its left edge, which is correct (harm), but sits close to the title menu.
- Stubs: the expedition stub prints "stage N of 3" for the Ringworks, which has two stages.
- Hearth scene: offer `flow.turnBackPage()` after an ending (the stub does; the map also does).
