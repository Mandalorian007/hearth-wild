# Hearthwild — game design (v1)

Derived by the PM from [pitch.md](pitch.md). The pitch wins any conflict; record deliberate deviations in [../DECISIONS.md](../DECISIONS.md). The numbers here were checked against `games/hearthwild/content/` and `rules/` on 2026-12-12 and say what the code does; the data is the source of truth, and a number that changes there changes here. Where this page and the code disagree on intent, not on a number, it is listed under [Mismatches for the PM](#10-mismatches-for-the-pm) at the end.

Gathering is one hold everywhere (D-033) and befriending is a read-the-creature timing game (D-036); both are described here as built.

## 0. Pillars (judge every choice against these)

1. **Warm light is home, cold light is harm.** This is a *rule of the screen*, not just lore. Everything that is yours, safe, or interactable glows lantern gold. Everything that hurts you glows frost. No exceptions: a player who has learned nothing else can still play by colour.
2. **You fight alone; the hearth makes you strong.** Keepers never fight. Power comes home-first: blessings, tiers, gear, food all come from a well-run hearth.
3. **A picture book.** Painted plates, wobbly ink, parchment UI, short warm sentences. Calm at home, tense in the blight. Nothing looks like a spreadsheet.
4. **Intuitive without a manual.** One new idea at a time, taught by doing, with the prompt on screen at the moment it is needed. Any confusion is a bug.
5. **The hearth does not wait.** Keepers work unprompted. The player's job is to *enable* (build, stock, choose), never to micromanage.

## 1. Shape of the game

- **Length:** one sitting or two; 75–100 minutes to the ending for a first-time player. Six regions (6–9 min each), hearth interludes (2–5 min each), prologue, finale.
- **Platform:** a browser with WebGPU, played with keyboard + mouse, a gamepad, or touch on a phone or tablet held sideways (D-018, which supersedes D-005's desktop-only target). 1920×1080 design space, letterboxed.
- **View:** a painted ¾ stage. Characters stand on a ground plane, are drawn feet-anchored and sorted by y (lower on screen = nearer). Free 8-direction movement. The camera follows the traveller.
- **Save:** automatic, `localStorage`, at every scene change and stage clear, and every 10 s while a scene runs. One slot. Continue from the title.

### The loop (pitch ch. 11)
1. **Break the blight** — an expedition into the next region; fight alone; break its Warden.
2. **Befriend** — coax the freed creature; it follows you home.
3. **Tend the hearth** — the new keeper unlocks a building and a chain; you place it, stock it, upgrade.
4. **Choose your blessings** — at the hearthstone, and only there; then go a little further.

## 2. Controls

| Action | Keyboard / mouse | Gamepad | Touch |
|---|---|---|---|
| Move | WASD / arrows | left stick / d-pad | drag anywhere on the left half (a stick appears under the thumb) |
| Lantern strike | J or left mouse | X | Strike |
| Sidestep (dodge) | Space | B | Step |
| Blessings 1–4 | 1 2 3 4 | LB, RB, LT, RT | one button per carried blessing |
| Use / hold to work; tap to offer in the meadow | E | A | Use |
| Eat from pack (on the road) | Q | Y | Eat |
| Plans (at home) | B | Y (D-015) | Plans |
| Keeper ledger (at home) | Tab | Select/View | Ledger |
| Pause | Esc | Start | the pause button |
| Confirm in menus | Enter, Space or E | A | tap |
| Back in menus, put a plan away | Esc or Backspace (Backspace only where Esc is pause: the map, a plan in hand) | B | tap |

The bindings are `game/actions.ts`; the touch buttons are `ui/touch.ts`.

Rules: every action available on screen shows its key/button glyph in a parchment chip. The glyph set follows the last-used device (keys, pad or touch). Menus are fully keyboard- and pad-navigable (engine `ui.stack` + `PadNav`). On touch the controls show only at the hearth, on the road and in the meadow while no panel is open; a phone held upright is asked to turn.

## 3. The traveller in the blight (combat)

Solo, readable, fair. Short encounters. Closer to a brisk action-adventure than a bullet hell.

- **Flame (health):** the lantern's flame, 100 at start. Shown as the lantern meter top-left *and* as the size of the warm circle around the traveller. At 0 the lantern gutters (see Falling).
- **Lantern strike:** three-swing combo with the lantern staff (arc 150°, reach 140 px, 12/12/20 damage at untempered staff; the third swing knocks back 40 px). **The strike finds its target (D-016, D-022):** a press picks the best live Hollow or Warden within 250 px in any direction, turns to it, steps in up to 130 px and swings. A Warden is preferred to its companion, and anything that cannot be hurt right now is chosen last. The mouse or stick only leans the choice; with nothing in range the swing goes the way the traveller faces. A tap is remembered for 0.32 s and holding keeps swinging. The target wears a gold ground ring. Each hit that lands shows gold sparks; a swing that touches nothing shows a thin pale ring, and one on a shielded target a cold spark and a hint. each Hollow *broken* releases a mote of warm light that flies to the lantern (+flame, see Light returned). Staff steps multiply damage by 1.15, 1.35 and 1.55.
- **Sidestep:** quick 220 px hop with 0.25 s of invulnerability, 0.7 s cooldown. Always available; Gale Step is the *long* damaging dash.
- **Blessings:** cast from carried slots; each has a cooldown shown as a ring that refills. Casting makes the blessing's ground ring flare under your feet and raises a translucent **echo of the lending keeper** behind you for a beat (pitch ch. 9). Carried blessings sit as faint concentric dashed rings around your feet at all times, so you can see what you carry without the HUD.
- **Pack:** berries (Q: +30 flame over 1.5 s; you can move, not strike) and, from the Low Fens on, tonics (+60 flame and +20% strike damage for 20 s; eating picks a tonic when 60 or more flame is missing). Pack capacity 4 at first; a better pack is made at the store shelf (Gear, §5).
- **Light returned:** each Hollow broken returns +3 flame and 0–2 **light** (Stalker 1, Flit 0–1, Spitter 0–1, Brute 1–2, Wick 1; D-028) (a currency shown as gold motes; it feeds Hearth rank, §6).
- **Falling:** at 0 flame the page goes dim, "The lantern gutters…", and you wake at the hearthstone at dawn. Cleared stages of the region stay cleared. You keep everything except the berries/tonics you ate. No other penalty; the homecoming report still runs (time passed). Never a game over.

### Blessings (one per keeper)

| Blessing | Element | What it does (Tier I → II → III) | Cooldown |
|---|---|---|---|
| **Gale Step** | Wind | Dash 420 px in the move direction, passing through Hollows and cutting each for 18 → 26 → 36. Invulnerable while dashing. III leaves a short gale that slows. | 4 s |
| **Root Snare** | Leaf | Roots every Hollow within 260 px for 2.5 → 3.5 → 4.5 s. Rooted Hollows cannot move or lunge and take +25% strike damage. | 10 s |
| **Tide Wall** | Water | A wave rolls out in the facing direction (width 320, travels 520), pushing Hollows back 240 px, 10 → 16 → 24 damage, **soaks** them 5 s (slowed 30%; Chain Spark does double to soaked). | 8 s |
| **Stone Skin** | Stone | A shell that absorbs the next hit entirely (1 → 2 → 3 hits) for up to 12 s; when it cracks it staggers nearby Hollows at II+. | 12 s, starting when the shell cracks or fades (D-013) |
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

Each region re-skins these with its stolen element (tint + one twist: gusts in the High Draught, thorns in the Greenwake, slowing puddles in the Low Fens, plated Hollows in Shalefall, cinders on the Cinder Steps, discharge in Stormfield). Twists are small and always telegraphed. Gusts shove and never hurt, so they are drawn as pale streaks and not as frost (D-023). Each region also scales its Hollows (`HOLLOW_SCALE` in `content/enemies.ts`): after the traveller is hurt, Hollows hold their next attack for a moment, longest in the High Draught, and the first glade of all opens with one Hollow and a slowed first telegraph.

### Regions and Wardens

Each region is three **stages** on one painted backdrop family: two glades and the Warden's ground. The Ringworks has two stages (D-028). A stage is a scrolling field (3000×1700; a Warden's ground 2600×1600; the finale 2200×1500) with encounters that arrive in waves, and four gatherable nodes of the material the next building needs; an encounter not met after 22 s comes hunting; a gold-lit path marker shows the way on; cold wicks mark where the fight is. Stage clear = every Hollow broken; a warm wash crosses the ground (blight palette → dusk/gold palette) and the way opens. Checkpoint at each stage start.

The **Warden** is a keeper who took a ring: a person, drawn like the traveller but frost-lit, using the *cold mirror* of the region's blessing, fighting beside their own Hollow companion (a large Hollow of the species you will befriend's kin). Break the Warden's ring (deplete their guard) and the fight ends: the ring cracks, the Warden kneels, the Hollow stills. Nobody is killed, ever.

A Warden can always be hurt, except through Cairn's stone shell (two layers) or while a Wick lights it. A broken companion stays down for the rest of the fight and staggers its Warden for 3 s. Summons are finite: Wicks 2 a fight, Flits 3 calls of 2 with at most 4 standing (D-022). Guards: Gale 720, Briar 980, Sluice 1080, Cairn 1250, Ashmother 1500, Glass 2000, the Ringwright 2400; a careful headless bot breaks Gale in about 30 s and the Ringwright in about 46 s (D-032).

| # | Region | Element | Warden | Cold mirror they use | New Hollow | Keeper freed |
|---|---|---|---|---|---|---|
| 1 | The High Draught | Wind | Gale | telegraphed dashes across the field | Stalker, Flit | Twigjack |
| 2 | The Greenwake | Leaf | Briar | root patches that hold you if you stand in them | Spitter | Tumblemoss |
| 3 | The Low Fens | Water | Sluice | rolling waves that push you into puddles | Wick | Pailican |
| 4 | Shalefall | Stone | Cairn | a stone shell you must crack (combo or Kiln/Tide) | Brute | Grubble |
| 5 | The Cinder Steps | Fire | Ashmother | sweeping flame cones, burning ground | (mix) | Kilnback |
| 6 | Stormfield | Spark | Glass | chain bolts between her Hollows; break the chain | (mix) | Glimmoth |
| ✦ | The Ringworks | all six | The Ringwright | cycles all six rings, one phase each, then all | — | — |

Story beats per region are in the pitch (ch. 10) and must be delivered in-scene (a line from the Warden before/after, a detail in the fight): region 3 you learn Hollows were companions; region 4 the Warden's Hollow hesitates before it strikes (a visible half-second flinch on its first attack against you each phase); region 5 a broken ring returned to its Hollow wakes it (after the fight you hand the cracked ring to the Hollow: hold Use for 1.2 s; it warms); region 6 unlocks the mending bench.

Difficulty targets (first-time player, sensible loadout): regions 1–2 are completed without falling by most; the finale may take 2–3 attempts. A headless bot in `rules/combat` proves every stage is winnable with the expected loadout and is lost by standing still; `rules/campaign.test.ts` plays the whole book and holds lantern loss per expedition to 35–70% with no falls for a cared-for hearth (D-012).

From the pause menu the traveller can walk home at any time and keeps what they carry (it asks first).

## 4. Making a friend (pitch ch. 3)

The befriending is played where the Warden fell (D-064). There is no meadow scene and no page between: the fight ends, the ground mends under the traveller's feet, a ring of light brings the creature, and the same befriending game begins on that ground. No fight, nothing thrown.

- **The Warden falls and the glade mends where you stand** (about 2.6 s). The fight's rules stop for good: hazards, pulses and marks are cleared, any Hollow left is stilled, and what was left to gather goes in the pack. A front of warm light runs out from where the Warden fell; behind it the ground takes the region's mended colour and grass and flowers come up. Each region mends in its own colours, from its element and two flowers of its own (the High Draught pale sage with cream windflowers, the Cinder Steps ochre with poppies; `scenes/expedition/mend.ts`). Nothing cold is left on the page. The prompt says **"The fight is over. The glade is mending."**; the fight's buttons and its goal chip are put away.
- **A ring brings the creature** (about 2.2 s). Near where the Warden fell, and never on top of the traveller, a ring of gold light draws itself round, closes with a flash and a short proud sound, and the keeper steps out of it. The prompt says **"The glade is safe now. Watch the ring of light."** The trust bar and mood chip appear only once the creature has stepped out, since until then there is nothing to read.
- **The controls are the road's.** Move walks, as on the road, and the camera frames the traveller and the creature together. Use (the gold button, "Offer" on touch) offers. Strike, Sidestep, the blessings and Eat do nothing here and say nothing; on touch they are not shown. Pause opens the pause menu, where "Walk home" asks the befriending's own question. Once it trusts you, Use (or the button on the page) walks home together.
- **A reload in the middle** follows D-020: the Warden stays fallen, the stage is already banked, and the next trip to the region opens on the mended glade with the creature in its ring.
- A freed region walked again has no creature waiting: its Warden's ground mends the same way and the traveller walks out by the gold marker as before.

- It opens with the creature looking away and one prompt: **"It has not seen you yet. Stand still and watch it."** Nothing is offered by holding: the only press is a tap of Use, and only one prompt shows at a time. When it looks, walk into the gold ring; there the prompt is **"It is curious. E to offer a berry"** (or "an open hand" with an empty pack). On touch the Use button is dim paper until that prompt shows, then gold.
- **Arriving with no berries is said at once**: "No berries in your pack. An open hand works too. It takes longer." The pack chip says "No berries", the creature thinks of an open hand and not a berry, and the traveller's held-out hand is drawn empty. A berry is never drawn that the pack does not hold.
- **Read it.** The creature turns between two looks on a seeded clock: *looking away* (wary) and *curious*. Each turn has a visible tell first. The look shows in a thought bubble (dots, or a berry), a mood chip beside the trust bar, an arc that times the look, and, for creatures drawn side-on, which way it faces.
- **Offer on the curious look.** Tap Use within the reach ring while it is curious: it is glad, trust jumps and a streak builds (three labelled pips, "In a row": berries it took one after another; each is worth more than the last). The look and the offer window are one truth (pose, bubble, chip and ring read the same state each frame), with 150 ms of grace at each edge in the player's favour. A press before its first look, or while it is turning back, is a free "not yet"; input held into the meadow is ignored until released. An offer while it looks away is not taken: the traveller keeps the berry, trust does not move, and the line says "Once more and it startles"; a second one in the same look startles it and trust slips (in a first meadow the first one of all only says why). A berry leaves the pack only when the creature takes it. A line under the bar says why trust moved, every time, and it is kept true: any number in it is what the bar just moved by, and the line goes as soon as what it is about is over (nothing says "it was not looking" under a curious creature).
- **Mind your feet.** Walking toward it while it looks away startles it; standing still is safe and trust grows slowly on its own, shown as the bar creeping and a line with no number in it. A press that is not taken stops that growth until the look ends, so no press at its back is ever followed by a gain.
- **Berries are the pack's, and worth it.** Each berry it takes is one carried from the road. A first well-timed berry is worth about three open hands (twigjack 16 trust points against 5), and only berries grow with the streak; a berry gets the big response (hearts, glow, chime), a hand a small nod. With none left you offer an open hand, which works, slowly. Nothing at the hearth depends on how the meadow went.
- **It cannot be failed.** A floor under trust rises from 20 s and reaches full at 100 s, so patience alone makes a friend. Attentive play takes 30 to 39 s with 4 berries, 75 to 79 s with 1 and 84 to 90 s with none; careless play (walking at its back, or pressing without looking) rides the floor to about 100 s and gives away at most a berry or so (rules sim, 60 seeds; no person has been timed). The end card tells the truth: startles, berries given, offers at the wrong moment, seconds.
- **Each keeper has a temperament** (`content/befriend.ts`): how long it looks away, how easily it startles, how close you must stand. Grubble wants the berry set down, not held out: set it down and step back; stay underfoot and it snatches the berry as it turns away, for little or nothing.
- Success: hearts, the creature's ember glows its element colour, a naming plate ("Twigjack — will haul for the hearth. Lends Gale Step."), and it follows you home.
- Walking home before the creature trusts you leaves it waiting: the region stays unfreed, the Warden stays broken, and the next trip there opens on the mended glade with no fight (D-020).

The rules are `rules/befriend.ts`; the temperaments are `content/befriend.ts` (D-036). Rules and numbers are unchanged by D-064; "the meadow" below and in the code's names means this mended glade. The phase clock is `scenes/expedition/glade-phase.ts` (`fight → mending → ring → befriend → done`), the settled ground is `rules/combat/glade.ts`, and the befriending itself is `scenes/befriend/befriending.ts`, hosted by the expedition scene.

## 5. The hearth

Home is a walkable painted meadow (a 25×15 grid of 150 px cells, 3750×2250) around the hearthstone, always in warm light. Day/night cycles while you are there (a full day is 300 s at home: dusk at 60%, night at 70%; resting or travelling advances it faster).

### What the player does at home (all of it)
- **Hearthstone:** choose carried blessings (drag/select into open slots; bench shown beside, pitch ch. 8); rest until morning (advances the sim to dawn with a short montage); your flame refills here.
- **Build:** open the plan list, pick a plan, place its gold dashed ghost anywhere it fits (pitch ch. 7); free keepers come and raise it (the traveller can help: hold E at the site, which also speeds a craft at a bench). Cost is taken from the store when placed, and returns if the plan is taken back before it is raised. Shows exactly "Sawmill · 12 wood, 6 stone" with have/need.
- **Store:** one press fills the pack (berries, tonics) before leaving; setting out at the sign tops it up too; see stockpiles. Each shelf level holds 80 of each good.
- **Benches:** ask for gear at the building whose keeper makes it (staff at the sawmill then the forge, cloak at the garden bed, pack at the store shelf); the keeper finishes it over time ("Kilnback finished tempering your staff").
- **Ledger (Tab):** the pitch's table, one row per keeper: what it is doing and its state in plain words (Content, Working, Needs ore, Hungry, Tired, Idle: nothing to do). Each row says what would fix it. Rows are also where you can **pin** a keeper to one of its two jobs (default: Auto).
- **Hand work:** three berry bushes (5 berries each, 2 grow back a day), two deadwood, two loose stone and two fibre patches around the meadow can be gathered by hand: one press picks 2, holding keeps picking every 0.45 s, from within 150 px (D-017). Berries go to the pack first, then the store. Goods waiting at a worksite can be carried to the store by hand, so nothing ever deadlocks before the right keeper arrives.
- **The road sign:** opens the map; choose where to go. A pack with fewer than 3 berries is said once, with "Set out anyway" / "Pick more", and never blocks leaving.
- **The objective chip** always names a next thing: a nest for a new keeper first, then its blessing (D-025), and when nothing else is left, "Set out" or "Rest until morning".

### Keepers
Each keeper has: element, two kinds of work, **hunger**, **rest**, **skill** and a nest.

- **Hunger:** eats at dusk from the store (1 berry; Grubble and Kilnback 2). No food → Hungry: works at half pace next day, blessing dimmed.
- **Rest:** sleeps at night in its nest. No nest → Tired: half pace, blessing dimmed. (The first nest costs nothing; later ones cost 4 wood.) While a mending bench stands, a dimmed blessing is whole again at dawn (D-013).
- **Skill:** grows for each day spent working at something useful; mastery steps at 4 and 10 good work days (a trough makes each day count 1.25): Apprentice → Skilled → Master = blessing **Tier I → II → III**. Target pacing: a keeper brought home in region N reaches II about two regions later if cared for, III near the finale for the early keepers.
- **Mood** is the readable sum: Content when fed, rested and busy. The sprout on Tumblemoss blooms, etc. (per-keeper happy tell from the pitch).
- Keepers pick work themselves each morning: their element's work, whichever of the two is most needed (Auto), unless pinned.

| Keeper | Work A | Work B | Building it unlocks | Hearth gains |
|---|---|---|---|---|
| Twigjack (Wind) | **Hauling**: carries goods from worksites to the store | **Lumber**: cuts wood at the sawmill | Sawmill | haulage: goods move without you |
| Tumblemoss (Leaf) | **Planting** the garden bed (berries) | **Gathering** wild berries/fibre | Garden bed | the first food chain |
| Pailican (Water) | **Watering**: a watered bed grows twice as fast | **Brewing** tonics at the still | Still | fast crops, tonics |
| Grubble (Stone) | **Quarrying** stone and ore | **Building**: raises plans 3× faster | Quarry | stone, ore, stone buildings, (rank → slot 3) |
| Kilnback (Fire) | **Smelting** ore into ingots (works through the night) | **Kindling**: widens the hearth's warm circle | Forge | ingots, staff tempering |
| Glimmoth (Spark) | **Charging** the dynamo (lamps at dusk; lets one other keeper work a night shift) | **Night watch** | Dynamo + lamps, mending bench | power, safety, mending |

### Resources
`berries` (food), `wood`, `stone`, `fibre`, `ore`, `ingots`, `tonics`, and `light` (returned by broken Hollows; not stored in the store, feeds rank). Goods are produced **at worksites** and only count once hauled to the store (by Twigjack, or by hand). Regions also contain a few gatherable nodes of the material the *next* building needs, so costs are always reachable before the producing keeper exists.

### Buildings (plans)
Nest (per keeper), Store shelf (capacity; the pack is made here), Garden bed (one, built up twice), Sawmill, Still, Quarry, Forge, Dynamo (+ lamps placed automatically around built things), Mending bench, Trough (keepers learn faster: skill ×1.25). Each has a cost, a footprint, a build effort, and up to two upgrade levels. Plans unlock with the keeper that works them (table above) so each homecoming introduces exactly one new plan.

| Plan | Cost | Upgrade (Hearth level needed) |
|---|---|---|
| Nest | 4 wood (the first is free) | — |
| Store shelf | stands from the start | 10 wood, 8 stone (3); 14 wood, 12 stone (4) |
| Garden bed | 6 wood, 4 fibre (one bed stands) | 6 wood, 4 fibre (2); 8 wood, 8 stone, 10 fibre (4) |
| Sawmill | 12 wood, 6 stone | 10 wood, 8 stone (3) |
| Still | 10 wood, 6 stone, 4 fibre | 10 wood, 10 stone, 6 fibre (4) |
| Quarry | 14 wood, 8 stone | 16 wood, 14 stone (5) |
| Forge | 16 stone, 6 ore, 8 wood | 20 stone, 8 ingots (6) |
| Dynamo | 10 ingots, 12 stone, 6 wood | 12 ingots, 12 stone (7) |
| Mending bench | 8 ingots, 10 wood, 6 fibre | — |
| Trough | 8 wood, 8 stone (from Hearth level 3) | — |

A day's work at level 1: lumber 16 wood; planting 4 berries (8 at bed level 2, 14 at level 3; watered ×2); gathering 7 berries; brewing 4 tonics (3 berries each); quarrying 7 stone and 4 ore; smelting 8 ingots (2 ore each). Twigjack hauls 12 a load. The full tables are `content/buildings.ts` and `content/hearth.ts`.

### Night, lamps and Hollows at the edge
The hearthstone holds a warm circle; Kilnback's kindling and Glimmoth's lamps widen it. After dark a Hollow may **test the light** (on 65% of nights). If everything built stands inside warm light, it turns back (always visible if you are home at night; a report line if away). If something stands outside it, the Hollow snuffs that worksite's waiting goods (a small, clearly-reported loss) — never keepers, never the store. With a charged dynamo and lamps the hearth is fully safe. There is no live base-defence combat in v1 (D-006).

### While you are away → "When you come home" (pitch ch. 6)
An expedition takes **two days** of hearth time, however it ends, except a fall, which takes one (D-024). On return the sim is advanced deterministically and a parchment report lists, in plain sentences, exactly what happened: goods gained, things finished, tiers that rose, anyone who went hungry or tired and which blessing is dimmed because of it, and what the Hollow did at the lamps. The report is the main teaching tool for the hearth: every line names a cause the player can act on. The page shows up to five lines (three at large text) and counts the rest, so the way back to the hearth never scrolls away (D-027).

### Hearth rank
Rank rises with **warmth**: light returned from the blight (1 each), keepers at home (20 each), building levels (10 each), keeper mastery steps (15 each) and gear steps (5 each). Levels 2 to 8 come at 60, 150, 280, 400, 500, 640 and 800 warmth (D-029). Shown as "Hearth level N" (the pitch's ch. 4 chip reads "Hearth Lv"). Rank opens blessing slots (2, 4, 6) and plan upgrades. "Running the hearth well is how you level up."

### Gear from the hearth
- **Lantern staff** (strike damage ×1.15 / ×1.35 / ×1.55): Untempered → Bound → Forge-lit I/II (D-012). Bound staff: 6 wood, 4 fibre, made by Twigjack at the sawmill. Forge-lit I: 4 ingots, 4 wood; Forge-lit II: 8 ingots, made by Kilnback at the forge.
- **Cloak** (max flame +20/+40/+60), made by Tumblemoss at a garden bed: 6 fibre; 10 fibre, 6 berries; 14 fibre, 2 tonics.
- **Pack** (carried food): 4 → 6 → 8, made by Twigjack at the store shelf once the shelf is level 2, then 3: 8 wood, 6 fibre; then 6 wood, 8 fibre, 20 berries (D-017).

## 6. The book: chapter beat sheet (onboarding = the first three chapters)

Every beat introduces **one** idea, with one on-screen prompt, at the moment it is needed. The objective chip (top centre, parchment) always states the current goal in one short sentence.

| Beat | Where | Teaches | Objective chip |
|---|---|---|---|
| Cover | Title | — | New story / Continue |
| Prologue (3 short pages, skippable) | Story pages | the Ringwright, Hollows, your lantern, the one rule | — |
| A hearth at dusk | Hearth (dark) | Move; **gold = go here** | "Carry your flame to the hearthstone" |
| | | Hold E to interact | "Light the hearthstone (hold E)" |
| | | Gather by hand (press, or hold to keep picking) | "Pick berries for the road (E)" |
| | | Strike; **frost = harm**; light returned | "Something cold is at the edge. Strike it (J / click)" |
| | | The road sign and the map | "Take the road to the High Draught" |
| The High Draught 1 | Expedition | Telegraphs + sidestep | "Break the Hollows" |
| The High Draught 2 | | Eat from pack; Flits | |
| Warden Gale | | A Warden; breaking a ring | "Break Warden Gale's ring" |
| Making a friend | Meadow | Read it: stand still while it looks away, tap Use when it is curious | "It is curious. E to offer a berry" |
| Home with Twigjack | Hearth | Build (the nest), then the hearthstone: carry Gale Step | "Twigjack needs a nest. Open plans (B)" → "Choose your blessing at the hearthstone" |
| The Greenwake | Expedition | Using a blessing (a gap only Gale Step crosses quickly; Flit swarms) | |
| Home with Tumblemoss | Hearth | Garden bed; the ledger; the first homecoming report | |
| The Low Fens → home | | Still, tonics; pinning a job | |
| Shalefall → home | | Quarry; third slot; stone buildings | |
| The Cinder Steps → home | | Forge; staff tempering; returning a ring | |
| Stormfield → home | | Dynamo, lamps, the mending bench | |
| The Ringworks | Finale | everything | "Six blessings against six stolen rings" |
| The last page | Ending | the choice | — |

**The ending.** With the Ringwright's rings broken you hold the ember of his oldest companion, and its Hollow is in front of you. Two choices, both valid, both shown as warm-vs-cold: **Mend it** (hold E to return the ember: the Hollow wakes, the Ringwright weeps; the warm ending: the valley's hearthstones light one by one) or **Keep it** (the ember becomes a seventh ring on *your* hand: your lantern turns frost; the cold ending, one quiet page, then the title offers "Turn back the page" to choose again). A third answer, "Not yet. Back to the hearth", leaves the question for later (D-027). Then credits, and Continue returns you to your hearth to keep tending it.

## 7. Screens and UI

Parchment chips and notes with irregular corner radii and an offset ink shadow, IM Fell English italic for titles and Alegreya Sans for body (bundled as local font files or a close system fallback stack: no runtime network calls). Ink `#2a2130` on parchment `#e6d5ae`; gold `#f2b54a` for "yours"; frost `#bfeee6` only for harm.

- **HUD (blight):** lantern flame meter (top-left), light carried, all four blessing slots with key glyphs and cooldown sweep (bottom-centre; a slot not yet open says so), pack count (bottom-left), objective chip with "Stage N of M" (top-centre), Warden guard bar when present (top-centre under the chip, frost) and a gold name over the Warden.
- **Touch:** a floating stick on the left, Use / Strike / Step / Eat and the carried blessings on the right, pause in the letterbox (D-018, D-031).
- **HUD (hearth):** Hearth level chip, day/dusk/night chip, stockpile chips (berries, wood, stone, …; only those that exist yet), contextual prompt chip near the thing you can use.
- **Panels:** hearthstone (blessings), plans (build), ledger, store/pack, forge, map, homecoming report, pause/settings (volumes, text scale, reduced motion, screen shake off, reset story with confirm), how-to-play page (controls + the one rule; reachable from title and pause).
- Plain words. No jargon the pitch does not use. Sentence case. Short.

## 8. Sound

All synthesised (engine audio recipes). Warm = soft plucks, low wooden knocks, hearth crackle, a slow lullaby-like theme at home (thins at night); cold = glassy, breathy, detuned. Each blessing has an element-coloured voice. The trust ring has a rising hum that drops when the creature startles (audio teaches the minigame too). Homecoming has a little "page turn" and chime per good line.

## 9. Out of scope for v1 (parked)

Live base defence, co-op, more than six keepers, procedural regions, localisation (keep all copy in `content/lines` so it can be done later), achievements.

## 10. Mismatches for the PM

Places where this page (or another doc) and the code disagree on intent. They are listed, not resolved: each needs a decision.

1. **Nest first, or the empty slot first, on the homecoming page.** D-025 (hearth-loop) says nest before blessing, and the hearth's objective chip follows it. The homecoming page's "what to do next" (`suggest()` in `game/run.ts`) still offers the open blessing slot before the nest. `STATUS.md` lists it as open.
2. **Light and flame per Hollow.** This page first said +4 flame and 1–3 light per break; the code gives +3 flame and 0–2 light (recorded as D-028). The page now states the code. Rank pacing ("slot 2 before region 2 ends, slot 3 by the end of Shalefall, slot 4 by Stormfield") was written against the older numbers and has not been re-checked by play.
3. **The Ringworks has two stages.** §3 first said every region is three stages; `content/regions.ts` gives the Ringworks two. Its own file header still says "three stages per region".
4. **How to play says the mouse aims the strike.** `docs/how-to-play.md` reads "On the road the mouse aims your strike. With a gamepad, the keyboard alone or touch you strike the way you face." Since D-016 the strike finds its target and the mouse or stick only leans the choice. `docs/workstreams/touch.md` words it the same older way. The file is not in this lane; it needs a line changed, and the in-game How to play copy should be read against it.
5. **Three gather reaches.** `HEARTH.pickReach` 150 and `pickSeconds` 0.45 (the hearth scene), `TRAVELLER.stageGather.reach` 125 (the road), and `TRAVELLER.gather { hold 0.5, reach 90 }`, whose comment says "the hearth scene reads it" but which only the combat bot reads now. The hold-to-gather work in flight should leave one rule and remove the dead constant.
6. **A walk home costs two days.** This page said "two days (one if you fell)". The code agrees, and a walk home from the pause menu after ten seconds on the road also costs the full two days. `docs/workstreams/journey.md` once said one day for an early walk home; `playtest.md` calls that a slip. Stated here as the code has it (D-024); confirm it is intended.
7. **Six lines or five on the homecoming page.** D-014 says six; the code shows five at normal text since journey-truth (D-027). When a report is longer than the room, the page shows one line fewer than the room and then the count (four lines and "And n more"; two at large text).
8. **The pack and the store shelf.** This page first said the pack grows "from Store shelf levels". In the code it is a gear step that Twigjack makes at the shelf, with its own cost, once the shelf has the level. The page now says so; the pitch does not speak to it.
9. **Pacing and difficulty targets are unproven by people.** "75–100 minutes to the ending", "regions 1–2 completed without falling by most", "the finale may take 2–3 attempts" and the befriend target of 30–50 s are design targets. The bot and the campaign test bound lantern loss; no person's play time has been measured.
10. **Build on a gamepad.** The control table first left it to the owner ("d-pad up … or Y-hold"). The code and D-015 use Y at the hearth, which is also Eat on the road; the two never meet because eating has no use at home. Stated here as built.
11. **"Hearth Lv" or "Hearth level".** The pitch's chip reads "Hearth Lv"; the copy now reads "Hearth level N" everywhere (`content/lines/hearth.ts`), changed for plain words. Not recorded as a decision against the pitch.
12. **Save timing.** This page said the game saves "at every hearth visit, stage clear and scene change". The flow also commits every 10 s while a scene runs. Stated here as built.
