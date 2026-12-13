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

### What landed
One economy. The combat bot now plays all seven expeditions with the kit the hearth really made; what it really brings home is what the hearth is fed; the scripted traveller does the chores; the next kit is derived from that. `rules/campaign.test.ts` holds it together (52 tests, about 0.7 s).

- **Yield has one source.** `REGION_NODES` in `content/regions.ts` is the four nodes of every stage of a region; the stage builder scatters exactly that row; `regionLoot(destination)` sums the stage nodes. `EXPECTED_REGION_LOOT`, `EXPECTED_REGION_LIGHT` (hearth) and the old `REGION_LOOT` pair table are deleted. `REGION_LIGHT` is the nominal Light per expedition (used only where the road is not played); the campaign test holds real Light to within 25% of it.
- **Kit derivation.** `rules/kit.ts` `kitFromHearth(hearth, progress)`. `EXPECTED_KIT` is deleted; the combat suite gets its kits from `campaignKits()` (the ideal campaign on seed 1).
- **`GearId`/`GEAR`** live in `rules/types.ts`, re-exported from `content/gear.ts`.
- **Softness** retuned against the derived kit (table below).
- **Mending bench** has an effect (below).

### How to see it
- `pnpm exec vitest run games/hearthwild/rules/campaign.test.ts`
- `pnpm exec tsx games/hearthwild/rules/campaign-print.ts` prints every table in this Log (yield, pacing, kit, expeditions, per-stage damage) for both styles on seeds 1–8.

### Which pacing lever
**Neither.** With real Light and real loot fed in, `RANK_AT` and Light per break already give the design's pacing, so both were left alone. What made the pacing hold was the yields (a region now hands out what the next buildings and gear cost) and the scripted traveller's chores. One wrinkle: slot 2 opens at rank 2 at the hearth *before* Greenwake (Twigjack + sawmill + nest is enough warmth) and is carried empty into Greenwake; it is filled by Tumblemoss on the way home. The design says "after Greenwake"; the player-visible result is the same (two blessings into the Low Fens), so I did not slow rank 2 down to hide an empty slot.

### Final yield table (content; a region is 3 stages of 4 nodes, the Ringworks has none)
| Destination | Per stage | Per expedition | Light nominal | Light real (24 seeds) |
|---|---|---|---|---|
| High Draught | wood 3, 2, 2; stone 2 | 21 wood, 6 stone | 28 | 25–32 |
| Greenwake | fibre 2, 2, 2; wood 2 | 18 fibre, 6 wood | 36 | 31–42 |
| Low Fens | wood 2, 2; stone 2, 2 | 12 wood, 12 stone | 43 | 39–47 |
| Shalefall | stone 2, 2, 2; fibre 2 | 18 stone, 6 fibre | 39 | 34–43 |
| Cinder Steps | ore 2, 2, 2; ingots 2 | 18 ore, 6 ingots | 43 | 38–47 |
| Stormfield | ingots 2, 2, 2; ore 2 | 18 ingots, 6 ore | 56 | 51–62 |
| Ringworks | none | none | 43 | 38–48 |

### Pacing: ideal (the hearth as the traveller walks in; identical on seeds 1–8 except warmth)
| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built |
|---|---|---|---|---|---|---|---|---|
| High Draught | 3 | 1 | 27–32 | 0 | none | 0 | 0/0/0 | 1 |
| Greenwake | 5 | 2 | 109–114 | 2 | Twigjack I | 0 | 1/0/0 | 3 |
| Low Fens | 7 | 3 | 237–242 | 2 | Twigjack II, Tumblemoss I | 0 | 1/2/0 | 7 |
| Shalefall | 9 | 4 | 358–364 | 3 | Twigjack II, Tumblemoss II, Pailican I | 0 | 1/2/1 | 10 |
| Cinder Steps | 11 | 5 | 468–476 | 3 | Twigjack II, Tumblemoss II, Pailican II, Grubble I | 0 | 1/3/1 | 12 |
| Stormfield | 13 | 6 | 613–626 | 4 | Twigjack III, Tumblemoss III, Pailican II, Grubble II, Kilnback I | 0 | 2/3/1 | 14 |
| Ringworks | 15 | 7 | 741–755 | 4 | all III except Grubble II, Kilnback II, Glimmoth I | 0 | 3/3/1 | 17 |

(Slots read 0 at the first homecoming because Twigjack is added just after it; slot 1 opens then.)

### Pacing: neglectful (never builds, never pins, never makes gear; does pack berries)
| Home from | Rank | Slots | Dimmed keepers | Gear |
|---|---|---|---|---|
| High Draught | 1 | 0 | 0 | 0/0/0 |
| Greenwake | 2 | 2 | 1 | 0/0/0 |
| Low Fens | 2–3 | 2 | 2 | 0/0/0 |
| Shalefall | 3 | 2 | 3 | 0/0/0 |
| Cinder Steps | 3–4 | 2–3 | 4 | 0/0/0 |
| Stormfield | 4 | 3 | 5 | 0/0/0 |
| Ringworks | 5 | 3 | 6 | 0/0/0 |

Tiers stay at I (Tumblemoss reaches II late). It still wins every expedition and sees the ending on every seed tried (1–24).

### Kit per destination (ideal, seed 1; this is `campaignKits()`)
| To | Max flame | Staff | Blessings | Berries | Tonics |
|---|---|---|---|---|---|
| High Draught | 100 | 0 | none | 4 | 0 |
| Greenwake | 100 | 1 | Gale I, one empty slot | 4 | 0 |
| Low Fens | 120 | 1 | Root I, Gale I | 4 | 0 |
| Shalefall | 140 | 1 | Gale II, Tide I, Root I | 2 | 2 |
| Cinder Steps | 140 | 1 | Root II, Gale II, Stone I | 3 | 3 |
| Stormfield | 160 | 2 | Tide II, Root II, Gale II, Kiln I | 3 | 3 |
| Ringworks | 160 | 3 | Root III, Gale III, Stone II, Tide II | 3 | 3 |

Neglectful: 100 flame, staff 0, 4 berries throughout; newest blessing whole (its keeper arrives fed and rested), the others at Tier I and dimmed.

### Damage taken (standard bot, derived kit, seeds 1–8, first tries; flame lost to hits before eating and before Light returns)
| To | Ideal: mean (range) | % of lantern | Per stage mean | Falls | Neglectful: % of lantern | Falls |
|---|---|---|---|---|---|---|
| High Draught | 59 (34–72) | 59% | 9 / 8 / 42 | 0 | 59% | 0 |
| Greenwake | 66 (30–110) | 66% | 15 / 19 / 33 | 0 | 77% | 0 |
| Low Fens | 58 (33–83) | 48% | 10 / 11 / 37 | 0 | 58% | 0 |
| Shalefall | 59 (0–113) | 42% | 29 / 3 / 27 | 0 | 75% | 0 |
| Cinder Steps | 80 (34–142) | 57% | 21 / 28 / 32 | 0 | 90% | 0 |
| Stormfield | 100 (45–168) | 63% | 44 / 30 / 26 | 0 | 98% | 0 |
| Ringworks | 73 (17–141) | 45% | 39 / 34 | 0 | 147% | 1 (seed 8, won on the second try) |

On 24 seeds the ideal means are 59 / 60 / 44 / 45 / 55 / 59 / 42% with no fall. Ideal eats less than one berry per expedition on average; the lantern ends above half on every seed.

What changed to get there:
- `HOLLOW_SCALE` gained a per-destination `pause` factor (wait between one Hollow's attacks): 1.25 / 1.2 / 1 / 0.85 / 0.75 / 1 / 0.45 along the road. Damage/hp factors now 0.8·1, 1·1, 1.1·1.1, 1.15·1.2, 1.25·1.3, 1.35·1.45, 1.7·1.8 (damage·hp).
- `maxAttackers`: High Draught 1/2/2, Greenwake 3/3/3, Cinder Steps 4/4/3, Ringworks 5/3. High Draught's Warden has one fewer guard, Cinder Steps' one fewer; the Ringworks yard has a third wave.
- `TRAVELLER.flamePerBreak` 4 → 3.
- **Stone Skin's cooldown now starts only when the shell has cracked or faded** (`rules/combat/traveller.ts`). Before, cooldown 12 s against a 12 s shell meant the bot was under stone all the time from Cinder Steps on; that, not the Hollows, was why those glades were trivial. The number in `content/blessings.ts` is untouched (12). Scenes: the slot's cooldown ring stands still while the shield is up, then sweeps.
- Bot (test player) fixes: it walks round the way out while goods remain, and walks out of a thorn patch after the fight instead of standing by the exit until the stage ended without the loot.

### Decisions
1. **Staff top level removed from content** (the "pick one"). The forge only comes home after Cinder Steps, so there is one homecoming with a forge before the finale; Forge-lit III (12 ingots, forge level 2) could not be finished by any player. `GEAR_DEFS.staff` now has 3 steps: bound, Forge-lit I, Forge-lit II. The ideal traveller reaches staff 3 before the finale on every seed, and the test asserts `kit.staffLevel === GEAR_DEFS.staff.length` in the Ringworks kit. It only gets there because the scripted traveller waits at home for the smith (up to one day, `LAST_WAIT_SECONDS`) before the last road; a player who leaves at once fights the finale with staff 2.
2. **Mending bench: "a blessing dimmed by hunger or a night on the ground is whole again at dawn while a bench stands."** At each dawn a hungry or unrested keeper is marked `mended`; `blessingStatus` then reports `dimmed: false, mended: true` with the `reason` still set; the kit carries the full tier. Going hungry at the next dusk dims it again until the next dawn. Pace and learning stay halved, the ledger row still says hungry/tired: the bench saves the blessing, not the keeper. The homecoming report leaves out `home.hungry`/`home.tired` for a mended keeper, because both say "is a little dimmer" and that would be untrue.
3. The neglectful traveller now packs berries before leaving (my assumption: even a careless player takes food; with an empty pack the neglectful run fell too often to call it finishing). It still never builds, pins or makes gear. The tutorial picks all the meadow's berries.
4. Kit safety: `kitFromHearth` drops a blessing whose keeper is not befriended in `progress`, so two saves that disagree cannot arm the traveller early.

### Contracts (exact)
```ts
// rules/kit.ts
export function kitFromHearth(hearth: HearthState, progress: ProgressState): ExpeditionKit;

// rules/campaign.ts (test-side only; the game never imports it)
export interface Trip { to: DestinationId; attempt: number; kit: ExpeditionKit; stages: StageResult[];
  won: boolean; light: number; loot: Partial<Stock>; damageTaken: number;
  berriesEaten: number; tonicsEaten: number; seconds: number }
export interface Campaign { style: StoryStyle; seed: number; story: Story; trips: Trip[];
  progress: ProgressState; homecomings: Homecoming[] }
export interface CampaignOptions { bot?: BotOptions }
export function playCampaign(style: StoryStyle, seed: number, options?: CampaignOptions): Campaign;
export function campaignKits(seed?: number): Record<DestinationId, ExpeditionKit>;

// content/regions.ts
export type NodeYield = readonly [resource: ResourceId, amount: number];
export const REGION_NODES: Record<RegionId, readonly NodeYield[]>;
export function regionLoot(destination: DestinationId): Partial<Stock>;
export const REGION_LIGHT: Record<DestinationId, number>;

// content/enemies.ts
export const HOLLOW_SCALE: Record<DestinationId, { hp: number; damage: number; pause: number }>;

// rules/types.ts
export const GEAR = ['staff', 'cloak', 'pack'] as const;
export type GearId = (typeof GEAR)[number];

// rules/hearth/story.ts
export interface Haul { light: number; loot: Partial<Stock>; berries: number; tonics: number; fell?: boolean }
// StoryOptions gains: expedition?: (to: DestinationId, state: HearthState) => Haul
// Story gains: falls: number.  Homecoming.from is a DestinationId.

// rules/hearth/types.ts
// KeeperState gains: mended?: boolean      BlessingStatus gains: mended: boolean
```

### API changes (against the rules-combat and rules-hearth Logs)
- **Removed:** `EXPECTED_KIT`, `REGION_LOOT` (`content/regions.ts`); `EXPECTED_REGION_LOOT`, `EXPECTED_REGION_LIGHT` (`content/hearth.ts`). Nothing on `main` outside rules/content tests used them when I checked. Use `kitFromHearth`, `REGION_NODES`/`regionLoot`, `REGION_LIGHT`.
- **Scenes should call `kitFromHearth(hearth, progress)`**, not `expeditionKit(hearth)` (still exported, unchanged, used inside).
- `StageSpec.loot` is `readonly NodeYield[] | null` (was a count and a pair). `StageDef.nodes` is unchanged.
- `HOLLOW_SCALE` entries have a third field, `pause`.
- `GEAR_DEFS.staff.length` is 3 (was 4). `ExpeditionKit.staffLevel` is 0–3. `TRAVELLER.staffDamage` still has five entries; the fifth is unreachable.
- `BlessingStatus` has a new required field `mended`; `dimmed` is now false for a mended blessing while `reason` stays set. UI that shows "dimmed because hungry" should key on `dimmed`, and may show a mended mark when `mended`.
- `KeeperState.mended?` is optional, so old saves load unchanged.
- `Homecoming.from` typed `DestinationId`; `Story.falls` added; `playStory` without `expedition` behaves as before but pays `regionLoot`/`REGION_LIGHT`.
- Stone Skin cooldown behaviour (above). No signature changed.
- No function listed in the two Logs changed its signature.

### Requests (files I do not own)
1. `content/lines/hearth.ts`: the bench needs words. Suggested: `'home.hungryMended': '{keeper} went hungry for {nights}. The mending bench kept {blessing} whole.'`, `'home.tiredMended': '{keeper} slept on the ground. The mending bench kept {blessing} whole.'`, and the plan blurb for `mendingBench` should say what it does ("Each dawn it makes a dimmed blessing whole again."). `rules/hearth/report.ts` has the two places marked where the lines would be said. Until then a mended keeper's hunger is told only by its ledger row.
2. `content/lines/hearth.ts`: gear names still list "Forge-lit staff III", and `home.gear.staff4` is now never said. `docs/design/game-design.md` §5 (staff "Forge-lit I/II/III") and line 99 (bench) should be brought in line; a `docs/DECISIONS.md` entry for the staff and the bench is the PM's call.
3. `content/wardens.ts`: Warden Gale's moves are not scaled by `HOLLOW_SCALE`, and the dash alone is about 27 of High Draught's 59% lantern loss. The glades are gentle (9% and 8%) but the first Warden is the hardest-hitting thing in the first hour. If the tutorial should be softer, lower the Gale dash damage there.
4. `content/blessings.ts`: `staffDamage[4]` (1.8) is dead data now.
5. `STAGES_PER_DESTINATION = 3` (progress) while the Ringworks has two stages; the campaign uses `STAGES[to].length`. Worth a look by whoever owns progress.

### Open issues
- **Out-of-lane edit, please review:** `content/blessings.ts` is not in my Owns list, but the brief names `TRAVELLER.flamePerBreak` as a lever, so I changed that one number there (4 → 3) and nothing else in the file.
- Neglectful run: 1 fall in 8 seeds (Ringworks, seed 8), 1 in 24; it wins on the retry. It loses more than a whole lantern on the last three roads and lives on berries, as intended, but the finale is close to the edge for a careless player with slow hands (I did not run the slow bot on the neglectful kit).
- Shalefall's second glade is soft (mean 3 damage, 0 on most seeds): Tide Wall plus Root Snare shut it down. The expedition as a whole is in band (42%), so I left it.
- Berry glut: the ideal hearth ends with about 160 berries in the store. Nothing sinks berries late. Harmless to combat (the pack caps what is carried) but the store number will look silly.
- Pack level 2 is never made in the ideal run (the store shelf it needs comes too late to matter); the mending bench is built only at the very end, so the ideal run never exercises it (unit tests do).
- The softness band is tight for Greenwake (66%) and Stormfield (63%) on seeds 1–8; any later change to Hollow numbers, Warden moves or blessing numbers will move them and the campaign test will say so. That is the point of the test, but expect it to be the first thing to go red.
- The bot is one player. 35–70% for the bot is not a promise about people.
