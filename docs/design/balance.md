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
  `dash2` dealt 14 each. (Since retuned: see "Warden length" below.)
- **Shalefall glade 2**: mean damage 3 (0–18) in the sim, 5 in real play. It does not ask for the
  Tide wall.
- **Neglectful finale**: 147% of the lantern, Ringworks glade 2 costs a mean of 88. One fall in
  eight in the sim, one in one in chip-only real play. This is the right place for a careless
  player to fall; whether they understand why depends on the homecoming page, which does say what
  to do next.
- **Pace**: headless real play at 8× sim speed takes about 16 minutes; fight time in the sim is
  94–175 s a trip, so a real player spends about 2–3 minutes fighting per region.

## Warden length (round 2, warden-length)

A player said the first Warden "felt long and tiring", and a reflex script that dodged every
telegraph ate all four berries on Briar. Measured with the headless bot on the last stage of each
road, seeds 1–8, the kit the hearth really gives (`campaignKits()`), four berries, no tonics.
Time is from the Warden rising to its ring breaking. `rules/combat/wardens.test.ts` holds the
targets.

Bot profiles (`BOT_PROFILES` in `rules/combat/bot.ts`): **careful** sees every telegraph (0.25 s
reaction) and reads the ground; **reflex** is the same but never looks at the ground (the cold
reviewer's script); **standard** is the competent novice (0.32 s, misses a quarter); **careless**
never dodges a telegraph.

### What changed (`content/wardens.ts`)

| Warden | Guard | Rest after a move, by phase (s) | Power |
|---|---|---|---|
| Gale | 900 → 720 | 1.7 / 1.4 → 2.3 / 2.0 | 1.15 |
| Briar | 1050 → 980 | 1.8 / 1.5 / 1.2 → 2.2 / 1.9 / 1.6 | 1.15 |
| Sluice | 1400 → 1080 | 1.8 / 1.6 / 1.4 → 2.2 / 2.0 / 1.8 | 1.5 |
| Cairn | 1450 → 1250 | 1.8 / 1.5 → 2.1 / 1.8 | 1.2 |
| Ashmother | 1700 → 1500 | 1.7 / 1.5 / 1.3 → 2.0 / 1.8 / 1.6 | 1 |
| Glass | 2200 → 2000 | 1.6 / 1.4 / 1.2 → 1.9 / 1.7 / 1.5 | 1 |
| Ringwright | 3000 → 2400 | ring phases 1.5 / 1.4 → 1.8 / 1.7; the last phase stays 1.2 | 2 |

- **Rest** is the punish window after a telegraph lands. The careful bot was striking the Warden
  only about 55% of the fight; the rest was chasing and fleeing. A longer rest shortens the fight
  by letting the player hit, which reads better than a smaller bar alone.
- **Power** is new: a factor on the damage of that Warden's own moves (rounded). The fights are
  shorter, so each mistake has to cost a like share of a lantern that grows from 100 to 160. It
  keeps the road's cost inside the 35–70% band in `rules/campaign.test.ts` (no bound was moved)
  and keeps a careless player in danger. Gale's dash is now 16 (was 14); the Ringwright's is 28.
- **Dash** (`dash`, `dash2`) length 640 → 480: Gale ends nearer, so less of the fight is spent
  walking after it.
- **Root patches**: thorn patches per cast 3 / 4 / 5 → 2 / 3 / 3, they stay 3.5 → 2.5 s, and
  hold 1.5 → 1.0 s.
- Phase counts are unchanged (each phase has a line in `content/lines`).

### Why Briar drained the pack

Briar's last phase threw five thorn patches a cast, twice a round, each lying 3.5 s. A traveller who touched
one was held 1.5 s; a held traveller could not sidestep; Briar's lash has a 0.7 s windup. So one
touch meant one sure hit (14, or a spitter's shard). The strike's auto step-in also carried the
traveller onto patches they had not walked into. The reflex bot was rooted 5.5 times a fight
and lost up to 70 of 100. Three fixes, all in `rules/combat/traveller.ts` and the numbers above:

1. Fewer, shorter-lived patches with a shorter hold.
2. The step-in of a strike never carries the traveller onto thorns or burning ground.
3. A sidestep tears free of thorns. Being held costs the sidestep; it is never a sure hit.

### Before and after

Mean over seeds 1–8 (range in brackets). "Lost" is flame lost while the Warden stood; "eaten" is
berries of the four.

| Warden | Careful before | Careful after | Standard before | Standard after |
|---|---|---|---|---|
| Gale | 44.8 s [40–48], lost 0, eaten 0 | 30.5 s [28–33], lost 0, eaten 0 | 42.3 s, lost 35.3, eaten 0.1 | 26.7 s, lost 23.0, eaten 0 |
| Briar | 41.8 s [35–55], lost 1.8 (max 14), eaten 0 | 34.9 s [31–41], lost 0, eaten 0 | 37.5 s, lost 35.0, eaten 0.3 | 31.8 s, lost 23.0, eaten 0.3 |
| Sluice | 51.1 s [41–61], lost 0, eaten 0 | 36.1 s [30–47], lost 0, eaten 0 | 45.5 s, lost 46.5, eaten 0.1 | 33.8 s, lost 43.1, eaten 0.3 |
| Cairn | 46.3 s [45–49], lost 0, eaten 0 | 36.8 s [36–38], lost 0, eaten 0 | 42.6 s, lost 30.8, eaten 0.1 | 35.3 s, lost 43.4, eaten 0.4 |
| Ashmother | 47.4 s [44–54], lost 3.4, eaten 0 | 40.7 s [38–46], lost 4.9 (max 15), eaten 0 | 46.1 s, lost 53.1, eaten 0.4 | 39.7 s, lost 55.3, eaten 0.3 |
| Glass | 49.2 s [45–56], lost 0, eaten 0 | 44.7 s [39–52], lost 0, eaten 0 | 47.3 s, lost 53.9, eaten 0 | 42.2 s, lost 47.6, eaten 0 |
| Ringwright | 61.6 s [57–64], lost 0.8, eaten 0 | 45.7 s [43–49], lost 0, eaten 0 | 60.2 s, lost 27.9, eaten 0 | 45.6 s, lost 30.6, eaten 0 |

| Warden | Reflex before | Reflex after | Careless before | Careless after |
|---|---|---|---|---|
| Gale | as careful | 30.5 s, lost 0, eaten 0 | 36.8 s, lost 149, eaten 4.0 | 24.2 s, lost 110 (max 120), eaten 2.4 |
| Briar | 38.2 s, lost 20.3 (max 70), rooted 5.5 times | 32.8 s, lost 0, rooted 1.8 times | 32.0 s, lost 153, eaten 3.8 | 27.5 s, lost 138, eaten 3.4 |
| Sluice | as careful | 36.1 s, lost 0 | 36.3 s, lost 95.5, eaten 1.6 | 26.8 s, lost 94.9, eaten 1.8 |
| Cairn | as careful | 36.8 s, lost 0 | 39.6 s, lost 116, eaten 2.5 | 34.8 s, lost 112, eaten 2.4 |
| Ashmother | as careful | 43.1 s, lost 4.5 (max 9) | falls 8 of 8 | falls 8 of 8 |
| Glass | as careful | 44.7 s, lost 0 | 41.3 s, lost 189, eaten 3.4 | 38.2 s, lost 172, eaten 3.1 |
| Ringwright | as careful | 45.8 s, lost 0 | 49.8 s, lost 97.7, eaten 0.6 | 39.5 s, lost 87.8 (max 111), eaten 0.4 |

No profile but careless falls to any Warden on any seed, before or after.

### What the numbers do not say

- The careless bot falls only to the Ashmother. On every other later Warden it loses between 55%
  (Ringwright) and 138% (Briar) of its lantern and lives on berries. The test asks for a fall or
  over half the lantern lost. The Ringwright is the softest for a player who never dodges,
  because the careless bot still carries four tier-3 blessings.
- The careful bot still loses a little to the Ashmother (mean 4.9, at most 15 of 140): it flees
  an ember across ground that is already burning. A player can see that ground and step round
  it; the bot's flight does not look. Burning ground was not changed.
- Times are a bot's. A person reads slower, chases worse and stops to look. Expect a person's
  first Gale to run longer than 30 s; what moved is the ratio (about a third shorter).
