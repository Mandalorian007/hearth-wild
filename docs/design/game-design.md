# Hearthwild — game design (v1)

Derived by the PM from [pitch.md](pitch.md). The pitch wins any conflict; record deliberate deviations in [../DECISIONS.md](../DECISIONS.md). Numbers here are **starting targets**: the owning workstream tunes them, keeps them in `content/` data, and proves them with tests.

## 0. Pillars (judge every choice against these)

1. **Warm light is home, cold light is harm.** This is a *rule of the screen*, not just lore. Everything that is yours, safe, or interactable glows lantern gold. Everything that hurts you glows frost. No exceptions: a player who has learned nothing else can still play by colour.
2. **You fight alone; the hearth makes you strong.** Keepers never fight. Power comes home-first: blessings, tiers, gear, food all come from a well-run hearth.
3. **A picture book.** Painted plates, wobbly ink, parchment UI, short warm sentences. Calm at home, tense in the blight. Nothing looks like a spreadsheet.
4. **Intuitive without a manual.** One new idea at a time, taught by doing, with the prompt on screen at the moment it is needed. Any confusion is a bug.
5. **The hearth does not wait.** Keepers work unprompted. The player's job is to *enable* (build, stock, choose), never to micromanage.

## 1. Shape of the game

- **Length:** one sitting or two; 75–100 minutes to the ending for a first-time player. Six regions (6–9 min each), hearth interludes (2–5 min each), prologue, finale.
- **Platform:** desktop browser with WebGPU, keyboard + mouse or gamepad (D-005). 1920×1080 design space, letterboxed.
- **View:** a painted ¾ stage. Characters stand on a ground plane, are drawn feet-anchored and sorted by y (lower on screen = nearer). Free 8-direction movement. The camera follows the traveller.
- **Save:** automatic, `localStorage`, at every hearth visit, stage clear and scene change. One slot. Continue from the title.

### The loop (pitch ch. 11)
1. **Break the blight** — an expedition into the next region; fight alone; break its Warden.
2. **Befriend** — coax the freed creature; it follows you home.
3. **Tend the hearth** — the new keeper unlocks a building and a chain; you place it, stock it, upgrade.
4. **Choose your blessings** — at the hearthstone, and only there; then go a little further.

## 2. Controls

| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move | WASD / arrows | left stick / d-pad |
| Lantern strike | J or left mouse (strikes toward the cursor when the mouse is used) | X |
| Sidestep (dodge) | Space | B |
| Blessings 1–4 | 1 2 3 4 | LB, RB, LT, RT |
| Interact / hold to offer | E | A |
| Eat from pack | Q | Y |
| Hearth ledger (at home) | Tab | Select/View |
| Build (at home) | B | d-pad up (when not moving with it) → use Y-hold if conflicting; owner decides, must be shown on screen |
| Pause / back | Esc | Start |

Rules: every action available on screen shows its key/button glyph in a parchment chip. The glyph set follows the last-used device. Menus are fully keyboard- and pad-navigable (engine `ui.stack` + `PadNav`).

## 3. The traveller in the blight (combat)

Solo, readable, fair. Short encounters. Closer to a brisk action-adventure than a bullet hell.

- **Flame (health):** the lantern's flame, 100 at start. Shown as the lantern meter top-left *and* as the size of the warm circle around the traveller. At 0 the lantern gutters (see Falling).
- **Lantern strike:** three-swing combo with the lantern staff (arc ≈ 120°, reach ≈ 130 px, 12/12/20 damage at untempered staff). Soft aim: the swing turns toward the nearest Hollow within 60° of facing (keyboard/pad), or toward the cursor (mouse). Each hit that lands shows gold sparks; each Hollow *broken* releases a mote of warm light that flies to the lantern (+flame, see Light returned).
- **Sidestep:** quick 220 px hop with 0.25 s of invulnerability, 0.7 s cooldown. Always available; Gale Step is the *long* damaging dash.
- **Blessings:** cast from carried slots; each has a cooldown shown as a ring that refills. Casting makes the blessing's ground ring flare under your feet and raises a translucent **echo of the lending keeper** behind you for a beat (pitch ch. 9). Carried blessings sit as faint concentric dashed rings around your feet at all times, so you can see what you carry without the HUD.
- **Pack:** berries (Q: +30 flame over 1.5 s; you can move, not strike) and, from the Low Fens on, tonics (+60 flame and +20% strike damage for 20 s). Pack capacity 4 at first; the store upgrades it.
- **Light returned:** each Hollow broken returns +4 flame and 1–3 **light** (a currency shown as gold motes; it feeds Hearth rank, §6).
- **Falling:** at 0 flame the page goes dim, "The lantern gutters…", and you wake at the hearthstone at dawn. Cleared stages of the region stay cleared. You keep everything except the berries/tonics you ate. No other penalty; the homecoming report still runs (time passed). Never a game over.

### Blessings (one per keeper)

| Blessing | Element | What it does (Tier I → II → III) | Cooldown |
|---|---|---|---|
| **Gale Step** | Wind | Dash 420 px in the move direction, passing through Hollows and cutting each for 18 → 26 → 36. Invulnerable while dashing. III leaves a short gale that slows. | 4 s |
| **Root Snare** | Leaf | Roots every Hollow within 260 px for 2.5 → 3.5 → 4.5 s. Rooted Hollows cannot move or lunge and take +25% strike damage. | 10 s |
| **Tide Wall** | Water | A wave rolls out in the facing direction (width 320, travels 520), pushing Hollows back 240 px, 10 → 16 → 24 damage, **soaks** them 5 s (slowed 30%; Chain Spark does double to soaked). | 8 s |
| **Stone Skin** | Stone | A shell that absorbs the next hit entirely (1 → 2 → 3 hits) for up to 12 s; when it cracks it staggers nearby Hollows at II+. | 12 s |
| **Kiln Breath** | Fire | A sweep of flame in a 90° cone, reach 300: 30 → 44 → 60 damage and burning (4/s for 3 s). | 9 s |
| **Chain Spark** | Spark | A bolt to the nearest Hollow within 420 px that jumps to up to 3 → 4 → 5 more: 16 → 22 → 30 each. | 7 s |

Tier comes from the lending keeper's care (§5). A hungry or unrested keeper's blessing is **dimmed** one tier (never below I) and the HUD ring shows it visibly dimmer, with the reason one glance away in the ledger.

**Slots:** you carry as many blessings as your open slots. Slot 1 opens when the first keeper comes home; slot 2 at Hearth rank 2; slot 3 at rank 4; slot 4 at rank 6 (pitch ch. 8 shows "Rank 4", "Rank 6" on unopened slots). Rank pacing target: slot 2 before region 2 ends, slot 3 by the end of Shalefall (pitch ch. 10), slot 4 by Stormfield.

### Hollows (cold light)

All Hollows are dark husks with a frost light where the heart was. Every attack has a **frost telegraph on the ground** (shape = the area that will be hit) that fills before it lands; ≥ 0.5 s for basic attacks, ≥ 0.9 s for heavy ones.

| Hollow | Role | Behaviour |
|---|---|---|
| **Stalker** | Basic melee | Circles, then lunges along a telegraphed line. 30 hp, 10 dmg. |
| **Flit** | Swarm | Fast, fragile (12 hp), comes in threes, pecks for 5. Teaches area blessings. |
| **Spitter** | Ranged | Keeps its distance, lobs a slow frost shard at a telegraphed circle. 24 hp, 12 dmg. |
| **Brute** | Heavy | Slow; big telegraphed slam (radius 200, 22 dmg); 90 hp; staggered by a full combo. |
| **Wick** | Objective | A cold lamp planted in the ground that shields nearby Hollows with frost until you break it. Stationary, 40 hp. Teaches "snuff the cold light". |

Each region re-skins these with its stolen element (tint + one twist: Draught Hollows get shoved by gusts, Fen Hollows leave slowing puddles, etc.). Twists are small and always telegraphed.

### Regions and Wardens

Each region is three **stages** on one painted backdrop family: two glades and the Warden's ground. A stage is a scrolling field (≈ 3000×1700) with 2–3 encounters; a gold-lit path marker shows the way on; cold wicks mark where the fight is. Stage clear = every Hollow broken; a warm wash crosses the ground (blight palette → dusk/gold palette) and the way opens. Checkpoint at each stage start.

The **Warden** is a keeper who took a ring: a person, drawn like the traveller but frost-lit, using the *cold mirror* of the region's blessing, fighting beside their own Hollow companion (a large Hollow of the species you will befriend's kin). Break the Warden's ring (deplete their guard) and the fight ends: the ring cracks, the Warden kneels, the Hollow stills. Nobody is killed, ever.

| # | Region | Element | Warden | Cold mirror they use | New Hollow | Keeper freed |
|---|---|---|---|---|---|---|
| 1 | The High Draught | Wind | Gale | telegraphed dashes across the field | Stalker, Flit | Twigjack |
| 2 | The Greenwake | Leaf | Briar | root patches that hold you if you stand in them | Spitter | Tumblemoss |
| 3 | The Low Fens | Water | Sluice | rolling waves that push you into puddles | Wick | Pailican |
| 4 | Shalefall | Stone | Cairn | a stone shell you must crack (combo or Kiln/Tide) | Brute | Grubble |
| 5 | The Cinder Steps | Fire | Ashmother | sweeping flame cones, burning ground | (mix) | Kilnback |
| 6 | Stormfield | Spark | Glass | chain bolts between her Hollows; break the chain | (mix) | Glimmoth |
| ✦ | The Ringworks | all six | The Ringwright | cycles all six rings, one phase each, then all | — | — |

Story beats per region are in the pitch (ch. 10) and must be delivered in-scene (a line from the Warden before/after, a detail in the fight): region 3 you learn Hollows were companions; region 4 the Warden's Hollow hesitates before it strikes (a visible half-second flinch on its first attack against you each phase); region 5 a broken ring returned to its Hollow wakes it (after the fight you hand the cracked ring to the Hollow: hold E; it warms); region 6 unlocks the mending bench.

Difficulty targets (first-time player, sensible loadout): regions 1–2 are completed without falling by most; the finale may take 2–3 attempts. A headless bot in `rules/combat` proves every stage is winnable with the expected loadout and is lost by standing still.

## 4. Making a friend (pitch ch. 3)

After a Warden breaks, the freed creature waits in a quiet meadow version of the region (warm palette). No fight, nothing thrown.

- Walk near; prompt: **"Hold E to offer a berry"**. Holding sets the lantern down and crouches.
- A **ring of trust** (gold dashed circle around the creature) closes while you hold *and the creature is calm*. The creature edges closer as it closes.
- Every few seconds the creature **startles** (ears up, hops back, a small "!" flick, the ring turns from gold to pale). Keep holding through a startle and the ring springs open by a third; **let go** and wait a breath until it settles (ring turns gold again), then hold again. "Twigjack comes close, backs off, and comes close again."
- Each keeper has a personality rhythm (Twigjack skittish and frequent; Kilnback slow and stubborn: long calm stretches but the ring closes slowly; Glimmoth is drawn in faster while your lantern is set down close…). Data-driven.
- Costs one berry per attempt-start (you always have at least one: the meadow has a berry bush). It cannot be failed permanently; a full spring-open just starts over. Target: 30–50 s, succeeds for nearly everyone on the first or second try.
- Success: hearts, the creature's ember glows its element colour, a naming plate ("Twigjack — will haul for the hearth. Lends Gale Step."), and it follows you home.

## 5. The hearth

Home is a walkable painted meadow (≈ 3800×2200) around the hearthstone, always in warm light. Day/night cycles while you are there (a full day ≈ 5 min real time at home; resting or travelling advances it faster).

### What the player does at home (all of it)
- **Hearthstone:** choose carried blessings (drag/select into open slots; bench shown beside, pitch ch. 8); rest until morning (advances the sim to dawn with a short montage); your flame refills here.
- **Build:** open the plan list, pick a plan, place its gold dashed ghost anywhere it fits (pitch ch. 7); free keepers come and raise it (the traveller can help: hold E at the site). Cost is taken from the store when placed. Shows exactly "Sawmill · 12 wood, 6 stone" with have/need.
- **Store:** fill the pack (berries, tonics) before leaving; see stockpiles.
- **Forge / workbench:** queue gear upgrades (lantern staff, cloak, pack); a keeper finishes them over time ("Kilnback finished tempering your staff").
- **Ledger (Tab):** the pitch's table, one row per keeper: what it is doing and its state in plain words (Content, Working, Needs ore, Hungry, Tired, Idle: nothing to do). Each row says what would fix it. Rows are also where you can **pin** a keeper to one of its two jobs (default: Auto).
- **Hand work:** berry bushes, deadwood and loose stone around the meadow can be gathered by hand (E), and goods waiting at a worksite can be carried to the store by hand, so nothing ever deadlocks before the right keeper arrives.
- **The road sign:** opens the map; choose where to go.

### Keepers
Each keeper has: element, two kinds of work, **hunger**, **rest**, **skill** and a nest.

- **Hunger:** eats at dusk from the store (1 food; big keepers 2). No food → Hungry: works at half pace next day, blessing dimmed.
- **Rest:** sleeps at night in its nest. No nest → Tired: half pace, blessing dimmed. (The first nest is given with the first keeper's tutorial.)
- **Skill:** grows for each day spent working at something useful; thresholds give mastery: Apprentice → Skilled → Master = blessing **Tier I → II → III**. Target pacing: a keeper brought home in region N reaches II about two regions later if cared for, III near the finale for the early keepers.
- **Mood** is the readable sum: Content when fed, rested and busy. The sprout on Tumblemoss blooms, etc. (per-keeper happy tell from the pitch).
- Keepers pick work themselves each morning: their element's work, whichever of the two is most needed (Auto), unless pinned.

| Keeper | Work A | Work B | Building it unlocks | Hearth gains |
|---|---|---|---|---|
| Twigjack (Wind) | **Hauling**: carries goods from worksites to the store | **Lumber**: cuts wood at the sawmill | Sawmill | haulage: goods move without you |
| Tumblemoss (Leaf) | **Planting** garden beds (berries) | **Gathering** wild berries/fibre | Garden bed | the first food chain |
| Pailican (Water) | **Watering**: watered beds grow twice as fast | **Brewing** tonics at the still | Still | fast crops, tonics |
| Grubble (Stone) | **Quarrying** stone and ore | **Building**: raises plans 3× faster | Quarry | stone, ore, stone buildings, (rank → slot 3) |
| Kilnback (Fire) | **Smelting** ore into ingots (works through the night) | **Kindling**: widens the hearth's warm circle | Forge | ingots, staff tempering |
| Glimmoth (Spark) | **Charging** the dynamo (lamps at dusk; lets one other keeper work a night shift) | **Night watch** | Dynamo + lamps, mending bench | power, safety, mending |

### Resources
`berries` (food), `wood`, `stone`, `fibre`, `ore`, `ingots`, `tonics`, and `light` (returned by broken Hollows; not stored in the store, feeds rank). Goods are produced **at worksites** and only count once hauled to the store (by Twigjack, or by hand). Regions also contain a few gatherable nodes of the material the *next* building needs, so costs are always reachable before the producing keeper exists.

### Buildings (plans)
Nest (per keeper), Store shelf (capacity + pack size), Garden bed (up to 3), Sawmill, Still, Quarry, Forge, Dynamo (+ lamps placed automatically around built things), Mending bench, Trough (keepers eat better: +skill rate). Each has a cost, a footprint, a build effort, and 1–2 upgrade levels. Plans unlock with the keeper that works them (table above) so each homecoming introduces exactly one new plan.

### Night, lamps and Hollows at the edge
The hearthstone holds a warm circle; Kilnback's kindling and Glimmoth's lamps widen it. After dark a Hollow may **test the light**. If everything built stands inside warm light, it turns back (always visible if you are home at night; a report line if away). If something stands outside it, the Hollow snuffs that worksite's waiting goods (a small, clearly-reported loss) — never keepers, never the store. With a charged dynamo and lamps the hearth is fully safe. There is no live base-defence combat in v1 (D-006).

### While you are away → "When you come home" (pitch ch. 6)
An expedition takes **two days** of hearth time (one if you fell). On return the sim is advanced deterministically and a parchment report lists, in plain sentences, exactly what happened: goods gained, things finished, tiers that rose, anyone who went hungry or tired and which blessing is dimmed because of it, and what the Hollow did at the lamps. The report is the main teaching tool for the hearth: every line names a cause the player can act on.

### Hearth rank
Rank rises with **warmth**: light returned from the blight, keepers at home, buildings raised and keeper mastery. Shown as "Hearth Lv N" (pitch ch. 4 chip). Rank opens blessing slots (2, 4, 6) and plan upgrades. "Running the hearth well is how you level up."

### Gear from the hearth
- **Lantern staff** (strike damage): Untempered → Bound → Forge-lit I/II (D-012). Before the forge exists the first step is "Bound staff" (wood + fibre) at the workbench; tempering needs ingots.
- **Cloak** (max flame): Travelling cloak → Mosswoven I/II (fibre) → adds +20/+40/+60 flame.
- **Pack** (carried food): 4 → 6 → 8, from Store shelf levels.

## 6. The book: chapter beat sheet (onboarding = the first three chapters)

Every beat introduces **one** idea, with one on-screen prompt, at the moment it is needed. The objective chip (top centre, parchment) always states the current goal in one short sentence.

| Beat | Where | Teaches | Objective chip |
|---|---|---|---|
| Cover | Title | — | New story / Continue |
| Prologue (3 short pages, skippable) | Story pages | the Ringwright, Hollows, your lantern, the one rule | — |
| A hearth at dusk | Hearth (dark) | Move; **gold = go here** | "Carry your flame to the hearthstone" |
| | | Hold E to interact | "Light the hearthstone (hold E)" |
| | | Gather by hand | "Pick berries for the road (E)" |
| | | Strike; **frost = harm**; light returned | "Something cold is at the edge. Strike it (J / click)" |
| | | The road sign and the map | "Take the road to the High Draught" |
| The High Draught 1 | Expedition | Telegraphs + sidestep | "Break the Hollows" |
| The High Draught 2 | | Eat from pack; Flits | |
| Warden Gale | | A Warden; breaking a ring | "Break Warden Gale's ring" |
| Making a friend | Meadow | Trust ring: hold, let go when it startles | "Hold E to offer a berry" |
| Home with Twigjack | Hearth | Build (the nest), then the hearthstone: carry Gale Step | "Twigjack needs a nest. Open plans (B)" → "Choose your blessing at the hearthstone" |
| The Greenwake | Expedition | Using a blessing (a gap only Gale Step crosses quickly; Flit swarms) | |
| Home with Tumblemoss | Hearth | Garden bed; the ledger; the first homecoming report | |
| The Low Fens → home | | Still, tonics; pinning a job | |
| Shalefall → home | | Quarry; third slot; stone buildings | |
| The Cinder Steps → home | | Forge; staff tempering; returning a ring | |
| Stormfield → home | | Dynamo, lamps, the mending bench | |
| The Ringworks | Finale | everything | "Six blessings against six stolen rings" |
| The last page | Ending | the choice | — |

**The ending.** With the Ringwright's rings broken you hold the ember of his oldest companion, and its Hollow is in front of you. Two choices, both valid, both shown as warm-vs-cold: **Mend it** (hold E to return the ember: the Hollow wakes, the Ringwright weeps; the warm ending: the valley's hearthstones light one by one) or **Keep it** (the ember becomes a seventh ring on *your* hand: your lantern turns frost; the cold ending, one quiet page, then the title offers "Turn back the page" to choose again). Then credits, and Continue returns you to your hearth to keep tending it.

## 7. Screens and UI

Parchment chips and notes with irregular corner radii and an offset ink shadow, IM Fell English italic for titles and Alegreya Sans for body (bundled as local font files or a close system fallback stack: no runtime network calls). Ink `#2a2130` on parchment `#e6d5ae`; gold `#f2b54a` for "yours"; frost `#bfeee6` only for harm.

- **HUD (blight):** lantern flame meter (top-left), light motes count, blessing rings with key glyphs and cooldown sweep (bottom-centre), pack count (bottom-left), objective chip (top-centre), Warden guard bar when present (top-centre under the chip, frost).
- **HUD (hearth):** Hearth Lv chip, day/dusk/night chip, stockpile chips (berries, wood, stone, …; only those that exist yet), contextual prompt chip near the thing you can use.
- **Panels:** hearthstone (blessings), plans (build), ledger, store/pack, forge, map, homecoming report, pause/settings (volumes, text scale, reduced motion, screen shake off, reset story with confirm), how-to-play page (controls + the one rule; reachable from title and pause).
- Plain words. No jargon the pitch does not use. Sentence case. Short.

## 8. Sound

All synthesised (engine audio recipes). Warm = soft plucks, low wooden knocks, hearth crackle, a slow lullaby-like theme at home (thins at night); cold = glassy, breathy, detuned. Each blessing has an element-coloured voice. The trust ring has a rising hum that drops when the creature startles (audio teaches the minigame too). Homecoming has a little "page turn" and chime per good line.

## 9. Out of scope for v1 (parked)

Touch/phone layout, live base defence, co-op, more than six keepers, procedural regions, localisation (keep all copy in `content/lines` so it can be done later), achievements.
