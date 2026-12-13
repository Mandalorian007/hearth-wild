# Workstream: rules-combat (wave 1)

**Branch:** `ws/rules-combat` · **Owns:** `games/hearthwild/rules/combat/**`, `games/hearthwild/rules/befriend.ts` (+ its test), `games/hearthwild/content/{blessings,enemies,wardens,regions,befriend}.ts`, `games/hearthwild/content/lines/combat.ts`.
**Contract:** C3 (consumes C1's `ExpeditionKit`). Design: game-design §3–4, pitch ch. 3, 9, 10.

## Goal
The blight as a pure, deterministic simulation a scene can draw truthfully: the traveller (strike combo, sidestep, flame, pack), six blessings at three tiers, five Hollow kinds with telegraphed attacks and regional twists, six Wardens with their companion Hollows, the Ringwright finale, stage definitions for all six regions + Ringworks, and the trust-ring befriending minigame. No engine, no DOM. Proven fair and winnable by a headless bot.

## Deliver
1. `createCombat(stageDef, kit, seed)`, `stepCombat(state, input, dt)` (fixed 60 Hz friendly; events drained per step), with the state shape from C3: everything needed to draw exactly what is true (telegraph shapes = hit areas; cooldowns; shield hits left; statuses rooted/soaked/burning/slowed; objective; path marker to the next encounter).
2. The traveller: movement with collision against arena bounds/obstacles, 3-swing combo with soft aim (or explicit aim vector), sidestep with i-frames, eating (berries/tonics), light returned on breaks, falling at 0 flame.
3. Blessings per the design table (tiers, cooldowns, dimmed handled by the kit), including combos (soaked ×2 for Chain Spark, rooted +25%).
4. Hollows: Stalker, Flit, Spitter, Brute, Wick; simple readable AI (approach/circle/wind-up/attack/recover), every attack telegraphed (≥ 0.5 s basic, ≥ 0.9 s heavy); regional twists small and telegraphed.
5. Wardens (Gale, Briar, Sluice, Cairn, Ashmother, Glass): 2–3 phases each, the cold mirror of their region's blessing, fighting beside their companion Hollow; guard bar; ends with the ring breaking (nobody dies, D-007). Story hooks as events (`say` line ids before/after; region 4's Hollow hesitation; region 5's "return the ring" interaction state after the fight). The Ringwright: cycles six rings then all; ends in the choice state (the ending itself is the journey workstream's scene).
6. Stage data (`content/regions.ts`): three stages per region (two glades + Warden ground) with arena size, obstacles, encounters/waves, gatherable nodes (the material the next hearth building needs, ≈ 6–10 per stage) and light rewards (≈ 10 per stage), difficulty ramp per the design. The second region must include a moment that teaches using a blessing.
7. Befriending (`rules/befriend.ts`, `content/befriend.ts`): the trust ring per game-design §4 with a personality rhythm per keeper; cannot be failed permanently; 30–50 s typical.
8. Copy (`content/lines/combat.ts`): names and one-line descriptions of Hollows, Wardens' before/after lines (short, in the pitch's voice; they are people who took a ring, not monsters), objective strings, befriend prompts and naming plates.
9. **Bot + tests (thorough):** `rules/combat/bot.ts`: a competent-novice bot (reacts to telegraphs with a human delay, uses blessings sensibly). Tests: every stage of every region won by the bot with the expected kit for that point in the story (state the assumed kit per region in a table), flame remaining within a target band (not trivial, not brutal); a passive bot (stands still) loses every stage; determinism; unit tests per mechanic (each blessing at each tier, statuses, telegraph timing, i-frames, shield); befriending succeeds for a patient policy within the time band and never for "hold forever".

## Done when
`pnpm check` passes with the bot suite; the log lists the public API with signatures, the kit-per-region table and the bot's results table (win, time, flame left) for every stage.

## Log

Gate: `pnpm check` passes (typecheck, lint, boundaries, 272 tests in 6 files, about 1 s); `pnpm build` passes.

### Public API (exact signatures)

`games/hearthwild/rules/combat/index.ts` (also re-exports every type in `rules/combat/types.ts`):

```ts
createCombat(stage: StageDef, kit: ExpeditionKit, seed: number, opts: CombatOptions = {}): CombatState
stepCombat(s: CombatState, input: CombatInput, dt: number): CombatEvent[]
pointInShape(s: Shape, px: number, py: number, pad = 0): boolean
const NO_INPUT: CombatInput
const MAX_STEP = 1 / 30
interface CombatOptions { flame?: number; berries?: number; tonics?: number } // carry-over between stages
interface CombatInput {
  moveX: number; moveY: number;              // any length, clamped to 1
  aim: { x: number; y: number } | null;       // null = soft aim
  strike: boolean;                            // level-triggered: hold to keep the combo going
  sidestep: boolean; blessing: number;        // slot 0–3 pressed this step, or -1
  eat: boolean; interact: boolean;            // interact is held: gather, give the ring back
}
type CombatStatus = 'active' | 'cleared' | 'ringReturn' | 'choice' | 'fell' | 'left'
type Shape = CircleShape | BandShape | ConeShape

// bot (same index)
createBot(seed: number, opts: BotOptions = {}): Bot
botInput(bot: Bot, s: CombatState): CombatInput
runStage(stage: StageDef, kit: ExpeditionKit, seed: number, opts: RunOptions = {}): StageResult
runExpedition(destination: DestinationId, kit: ExpeditionKit, seed: number, opts: RunOptions = {}): StageResult[]
interface BotOptions { passive?: boolean; reaction?: number; miss?: number; gather?: boolean } // 0.32 s, 0.25, true
interface RunOptions extends BotOptions, CombatOptions { limit?: number; dt?: number }        // 420 s, 1/30
interface StageResult { stage: string; won: boolean; status: CombatStatus; time: number; flame: number;
  maxFlame: number; damageTaken: number; light: number; loot: Partial<Record<ResourceId, number>>;
  berries: number; tonics: number; final: string }
```

`games/hearthwild/rules/befriend.ts`:

```ts
createBefriend(keeper: KeeperId, seed: number): BefriendState
stepBefriend(s: BefriendState, holding: boolean, dt: number): BefriendEvent[]
runBefriend(keeper: KeeperId, seed: number, policy: BefriendPolicy | null, limit = 300): BefriendRun
type BefriendEvent = { type: 'attemptStart'; attempt: number } | { type: 'startle' }
  | { type: 'sprung'; trust: number } | { type: 'settled' } | { type: 'restart' } | { type: 'done' }
interface BefriendPolicy { reaction: number; breath: number }
interface BefriendRun { done: boolean; seconds: number; attempts: number; berriesSpent: number; sprung: number }
```

Content: `content/regions.ts` (`STAGES: Record<DestinationId, readonly StageDef[]>`, `ALL_STAGES`, `stageById(id): StageDef | undefined`, `EXPECTED_KIT: Record<DestinationId, ExpeditionKit>`, `REGION_LOOT`, `StageDef`), `content/enemies.ts` (`HOLLOW_DEFS`, `HOLLOW_KINDS`, `HOLLOW_RULES`, `TWISTS`, `TWIST_OF`, `TWIST_RULES`), `content/wardens.ts` (`WARDEN_DEFS`, `WARDEN_RULES`, `MOVE_RULES`), `content/blessings.ts` (`TRAVELLER`, `BLESSING_META`, per-blessing tables, `STATUS`, `ECHO_SECONDS`), `content/befriend.ts` (`BEFRIEND`, `BEFRIEND_RULES`), `content/lines/combat.ts` (`COMBAT_LINES`, `CombatLineId`, `isCombatLine(id)`, `combatLine(id, params?)`: a plain typed map for `lines/index.ts` to merge).

What a scene reads from `CombatState` (all plain JSON; survives a round trip mid-fight):
- `traveller`: position, facing, flame/maxFlame, `slots[]` (cooldown, cooldownMax, dimmed, tier), `shieldHits`, statuses in seconds (`rooted`, `slowed`, `burning`), `swing`/combo step, `invulnerable`, `eating`, `nextEat` (which food the eat key will use), `berries`, `tonics`, `light`, `loot`, `echo` (keeper whose echo to draw), `inBramble`, `hold` (gather/return progress).
- `hollows[]`: kind, `state` (`rising | approach | windup | attack | recover | stagger | still | kneel | warmed`), hp/maxHp, `shielded` (by a Wick: draw the frost link), `plated`, statuses, `companion`, `boss` (warden id, phase, shell layers, rings spent).
- `telegraphs[]`: `shape` is exactly the hit area; `t / duration` is the fill; `heavy`; `owners`.
- `hazards[]` (bramble, puddle, thorns, burning, friendly gale; `armIn` before they bite), `projectiles[]`, `effects[]` (tide wave, spark chain points, kiln cone).
- `objective { id, left, warden }` (line `objective.<id>`), `pathMarker` (next encounter, the exit once cleared, the companion during `ringReturn`), `encounters[]`, `nodes[]`, `exitArmed`.
- `events` is one reused array, cleared at the start of each `stepCombat`; read it right after the call. `say` and `hint` events carry line ids only.

### Assumed kit per region (`EXPECTED_KIT`, used by the bot suite)

| Destination | Max flame | Staff | Blessings | Berries | Tonics |
|---|---|---|---|---|---|
| highDraught | 100 | 0 | none | 4 | 0 |
| greenwake | 100 | 0 | Gale Step I | 4 | 0 |
| lowFens | 100 | 1 | Gale Step I, Root Snare I | 4 | 0 |
| shalefall | 120 | 1 | Gale Step II, Tide Wall I | 4 | 2 |
| cinderSteps | 120 | 1 | Gale Step II, Tide Wall I, Stone Skin I | 4 | 2 |
| stormfield | 140 | 2 | Gale Step II, Tide Wall II, Kiln Breath I | 4 | 2 |
| ringworks | 160 | 3 | Gale Step III, Tide Wall II, Kiln Breath II, Chain Spark I | 5 | 3 |

This is deliberately the low end of what a player could own on first arrival. It is my reading of the story order, not a number taken from the hearth rules: rules-hearth should confirm it is reachable (see Requests).

### Bot results

Default bot (reacts after 0.32 s, misreads 25% of telegraphs, gathers every node), seeds 1–8, each stage started fresh with the expected kit. Passive = stands still, seed 1.

| Stage | Won | Time (s) | Flame left / max | Mean damage taken | Light | Passive |
|---|---|---|---|---|---|---|
| highDraught-1 | 8/8 | 35–40 | 94–100 / 100 | 15 | 8 | fell at 51 s |
| highDraught-2 | 8/8 | 39–43 | 100 / 100 | 9 | 10–17 | fell at 56 s |
| highDraught-3 (Gale) | 8/8 | 56–67 | 72–98 / 100 | 44 | 7–10 | fell at 39 s |
| greenwake-1 | 8/8 | 41–48 | 100 / 100 | 5 | 10–15 | fell at 49 s |
| greenwake-2 | 8/8 | 47–56 | 99–100 / 100 | 18 | 13–17 | fell at 37 s |
| greenwake-3 (Briar) | 8/8 | 42–60 | 70–100 / 100 | 41 | 8–9 | fell at 38 s |
| lowFens-1 | 8/8 | 38–42 | 98–100 / 100 | 11 | 14–17 | fell at 39 s |
| lowFens-2 | 8/8 | 40–43 | 100 / 100 | 8 | 16–20 | fell at 38 s |
| lowFens-3 (Sluice) | 8/8 | 51–62 | 79–100 / 100 | 39 | 10–11 | fell at 35 s |
| shalefall-1 | 8/8 | 46–52 | 115–120 / 120 | 18 | 13–16 | fell at 44 s |
| shalefall-2 | 8/8 | 45–54 | 101–120 / 120 | 18 | 14–19 | fell at 39 s |
| shalefall-3 (Cairn) | 8/8 | 41–45 | 97–120 / 120 | 44 | 8–9 | fell at 44 s |
| cinderSteps-1 | 8/8 | 43–55 | 120 / 120 | 2 | 16–21 | fell at 29 s |
| cinderSteps-2 | 8/8 | 56–68 | 106–120 / 120 | 8 | 16–20 | fell at 29 s |
| cinderSteps-3 (Ashmother) | 8/8 | 53–72 | 83–120 / 120 | 31 | 7–10 | fell at 32 s |
| stormfield-1 | 8/8 | 51–60 | 114–140 / 140 | 36 | 19–24 | fell at 37 s |
| stormfield-2 | 8/8 | 57–65 | 90–140 / 140 | 41 | 21–26 | fell at 42 s |
| stormfield-3 (Glass) | 8/8 | 48–58 | 131–140 / 140 | 41 | 10–15 | fell at 32 s |
| ringworks-1 | 8/8 | 32–40 | 149–160 / 160 | 22 | 22–29 | fell at 33 s |
| ringworks-2 (Ringwright) | 8/8 | 49–57 | 108–144 / 160 | 41 | 12–14 | fell at 44 s |

Whole expeditions (`runExpedition`: flame, berries and tonics carried from stage to stage), seeds 1–8:

| Destination | Won | Fight time (s) | Flame at the end / max | Damage taken, mean (range) | Light | Food eaten | Loot |
|---|---|---|---|---|---|---|---|
| highDraught | 8/8 | 133–146 | 78–100 / 100 | 61 (24–127) | 26–32 | 0–1 berries | 18 wood, 6 stone |
| greenwake | 8/8 | 140–152 | 70–100 / 100 | 57 (29–85) | 32–38 | 0–1 berries | 18 fibre, 6 wood |
| lowFens | 8/8 | 133–143 | 71–100 / 100 | 48 (10–68) | 40–45 | none | 18 wood, 6 stone |
| shalefall | 8/8 | 140–147 | 83–120 / 120 | 72 (0–121) | 37–43 | 0–1 tonics | 18 stone, 6 fibre |
| cinderSteps | 8/8 | 155–166 | 99–120 / 120 | 28 (6–53) | 41–49 | none | 18 ore, 6 stone |
| stormfield | 8/8 | 167–183 | 124–140 / 140 | 102 (53–194) | 56–64 | 0–1 tonics | 18 ore, 6 wood |
| ringworks | 8/8 | 85–97 | 105–154 / 160 | 54 (13–137) | 34–42 | none | none |

A slower bot (0.45 s reaction, misreads 35%) also wins every stage on seeds 1–3 (asserted).

Bands asserted in `bot.test.ts`: every seed wins; a stage takes 25–100 s; worst seed keeps at least 40% of the lantern and the mean at least 60%; at most one berry eaten per stage on average; mean damage taken above 0 with at least two seeds hit; per expedition, mean damage taken is 15–120% of max flame; light 5–30 per stage; all nodes gathered.

**Read this honestly:** flame left is high everywhere. The design's "+4 flame per Hollow broken" refunds most hits, so "flame left" on its own says the game is easy; the damage-taken column is the better measure of pressure (roughly a third to three quarters of a lantern per expedition, two full lanterns on a bad Stormfield seed). Cinder Steps glades are the softest point (2 and 8 mean damage). The bot dodges more reliably than a new player will, so real players will sit lower than these numbers; whether that lands in the right place needs a human playtest once the scene exists. The levers are `TRAVELLER.flamePerBreak`, Hollow `pause` ranges and `maxAttackers` per stage.

Befriending, 40 seeds, seconds to make a friend, median (range), always on the first berry:

| Keeper | Patient (lets go in 0.25 s) | Relaxed (0.4 s, waits 0.6 s) | Slow hands (0.7 s) | Hold forever |
|---|---|---|---|---|
| twigjack | 32 (32–33) | 36 (36–40) | 35 (35–37) | never |
| tumblemoss | 36 (33–36) | 39 (35–39) | 38 (35–38) | never |
| pailican | 33 (33–35) | 40 (37–40) | 36 (36–39) | never |
| grubble | 37 (30–41) | 43 (33–50) | 42 (32–46) | never |
| kilnback | 42 (42–45) | 45 (45–48) | 44 (44–48) | never |
| glimmoth | 34 (31–38) | 38 (34–44) | 37 (34–42) | never |

### Decisions

- **Telegraph = truth.** An attack resolves at the instant its telegraph fills; it hits if the traveller's centre is inside the shape (circle, band or cone). Lunges and dashes carry their owner along the band afterwards. Minimum wind-ups are asserted from content and from live play (0.5 s basic, 0.9 s heavy).
- **Sub-stepping.** `stepCombat` cuts `dt` into steps of at most 1/30 s and clamps a frame to 0.25 s; presses (sidestep, blessing, eat) count in the first slice only.
- **Encounters** wake by proximity, or come hunting after `stage.restless` seconds of quiet (22 s). That is what makes standing still lose, and it stops a player stalling. Hunted packs rise on the far side from the traveller. `stage.maxAttackers` caps simultaneous wind-ups (1 in the first stage, up to 4).
- **Nobody dies.** Plain Hollows are `broken` (removed at the end of the step, with light and flame returned). Companion Hollows are stilled for 7 s and rise again. A Warden's guard clamps at each phase threshold (one blow cannot skip a phase); at zero they kneel, every Hollow goes still and all frost clears. Endings: `cleared`, `ringReturn` (Ashmother: hold interact 1.2 s beside her Hollow, then `cleared`), `choice` (Ringwright; the scene takes over).
- **Shell** (Cairn, Ringwright's stone ring): two layers; a full three-swing combo cracks one, Tide Wall or Kiln Breath breaks it outright and staggers.
- **Twists:** gusts shove without hurting; thorns hold; puddles slow; plating dulls strikes until a heavy blow; cinders burn where attacks land; a broken Stormfield Hollow discharges after 0.8 s.
- **Blessing details not in the design table:** Gale Step frees the traveller from roots and crosses brambles (walking in brambles is 30% speed, which is region 2's lesson); Tide Wall pushes Wardens, companions and Brutes only 35% as far, douses burning ground and burning Hollows; Kiln Breath burns thorns away; Chain Spark is not spent if nothing is in range; rooted Hollows cannot lunge and a wind-up in progress is cancelled; Wardens are rooted for 40% of the time.
- **Eating:** the eat key takes a tonic if at least 60 flame is missing (or no berries are left), else a berry; `traveller.nextEat` says which, so the HUD can show it.
- **Leaving:** the exit takes the traveller only when the field is quiet (no telegraph live). If the stage clears with the traveller already on the exit and nodes ungathered, it waits until they step off or 4 s pass (`exitArmed`), so a fight that ends on the doorstep does not cost the loot. Found by the bot suite.
- **Befriend grace** is 0.9 s (a 0.7 s reaction still succeeds); a sprung ring loses a third; at zero the attempt restarts with another berry.

### Deviations from the design or contract (please review)

1. `CombatInput.interact` (held) is an addition to C3: gathering and the ring return need it.
2. `createCombat` has a fourth, optional argument for carry-over between stages.
3. **Light per break is lower than game-design §3's "1–3"**: stalker 1, flit 0–1, spitter 0–1, brute 1–2, wick 1, to move toward the brief's "≈ 10 per stage". It still comes out at 7–29 per stage and 26–64 per expedition, because I added waves to make fights last. If the hearth economy wants 30 per expedition flat, cut the values further or pay light per encounter instead.
4. **More Hollows than "2–3 encounters" implies:** each encounter has 1–3 waves. Without them a stage lasted 15 s and the bot took no damage.
5. Warden guard values are mine (Gale 650 up to Glass 1100, Ringwright 3000); the design gives none.
6. Ringworks has two stages (yard, then the Ringwright), not three.
7. Nodes: 4 per region stage, 6 of the main material and 2 of a second (8 per stage, 24 per expedition).

### Requests

- **rules-hearth / PM:** `REGION_LOOT` is my guess at what the next building costs (highDraught wood+stone, greenwake fibre+wood, lowFens wood+stone, shalefall stone+fibre, cinderSteps ore+stone, stormfield ore+wood). Please align it with the real building costs, and confirm `EXPECTED_KIT` (flame 100 to 160, staff 0 to 3, tonics from Shalefall) is reachable at each point.
- **Owner of `content/lines/index.ts`:** merge `COMBAT_LINES`. It includes `blessing.<id>.name/about`, `hollow.*`, `warden.*`, `companion.*`, `twist.*`, `objective.*`, `hint.*`, `prompt.*`, `befriend.*`; drop any that duplicate another module's ids.
- **Scenes:** several hint and prompt lines take `{key}`; `objective.breakWarden` takes `{warden}` (pass `warden.<id>.name`).
- `rules/types.ts` and `rules/rng.ts` were not edited; nothing needed adding.

### Known gaps

- No human has played it: all balance evidence is the bot. See the note under the results tables.
- `rules/combat/testkit.ts` is a test helper that sits beside the rules (it is pure and imports no test framework); move it if helpers should live elsewhere.
- Warden moves are tested through full bot playthroughs (phases, endings, telegraph minimums, lines) plus unit tests for phase clamps, shell, companions, ring return and the Ringwright's ring order; there is no isolated unit test per individual Warden move.
- The unit suite does not cover projectiles in flight separately from the Spitter's telegraphed shard.
