# The road is not one shape

Round 8, item 3. The player: "I also think we need a bit more interesting level traversals they
are all the same."

This document measures the road as it is, designs seven things that change how a stage is
crossed, plans all twenty stages, and gives a build plan. It does not design the Warden fights
(`wardens.md` owns those); it designs the road to them.

Status: proposed. Nothing here is built. Numbers under "How it is now" are measured; numbers
under "The design" are targets until a bot has played them.

## 1. How it is now

Measured on `pm/merge-hearth` at `bf6f784`. Static facts are read from `content/regions.ts`.
Times are the standard bot over seeds 1 to 8 with the campaign's kit for each region. Pictures
are bot plays in a dev server (ten stages across six regions), read cold.

### 1.1 One stage, told plainly

The traveller appears at the left middle of a flat field. A Hollow is standing 210 px away, so
the first fight starts 0.6 s after arriving. Three packs stand in a row along the middle of the
field at about x 900, 1700 and 2450. Each pack wakes when the traveller comes within 470 px and
arrives in two or three waves from the far side. Between packs there is 1 to 3 s of walking in
total. When the last Hollow breaks the field turns gold, and the traveller walks back across the
now empty field to four gather spots that were scattered at random, then to a signpost at the
right middle. That last part is 12 to 23 s: a third to a half of the stage, and the longest
thing the player does that is not a fight.

### 1.2 What is the same in every glade (14 of 14)

| Thing | Value, every glade |
|---|---|
| Ground | 3000 by 1700 px, flat, no edges inside it, no path drawn |
| Start and exit | (220, 850) and (2820, 850): left middle to right middle |
| What stands on it | 7 round rocks, radius 46 to 88, placed by a seeded scatter |
| Packs | exactly 3, at x about 900, 1700, 2450, wake radius 470 |
| Where Hollows come from | the far side of the pack's centre from the traveller |
| Gathering | 4 spots at random places, taken after the fight, hold 0.5 s each |
| Goal | "Break the Hollows", then "The way is open" |
| First fight | 0.6 s after arriving |

Every Warden ground is also one shape: 2600 by 1600, 4 rocks, a guard pack at (820, 800), the
Warden at (1800, 800).

### 1.3 What differs between regions today

| Region | Authored ground features | Twist (in fights only) | Hollows per glade |
|---|---|---|---|
| High Draught | none | a gust every 9 s | 8, 17 |
| Greenwake | one bramble strip per glade | a broken Hollow leaves thorns | 16, 21 |
| Low Fens | 2 puddles per glade | attacks leave slowing puddles | 20, 23 |
| Shalefall | none | plated Hollows | 17, 18 |
| Cinder Steps | none | attacks leave burning ground | 21, 23 |
| Stormfield | none | a broken Hollow discharges | 25, 27 |
| Ringworks | none | all of the above by ring | 34 |

So the whole game has four authored ground features: two bramble strips and seven puddles in
all. Four of seven regions have none. Every difference the player meets is a different Hollow or
a different patch left on the ground by a Hollow. None of it changes where the player walks.

Read cold, the blighted field of every region is the same dark blue ground with the same dead
trees, logs and boulders. The region's own colour appears only after the fight is over. Ten
opening screenshots from six regions could be swapped and only the strip of words would give
them away.

### 1.4 Time, by stage (standard bot, seconds, mean of 8 seeds)

| Stage | Total | Walk in | Fighting | Between packs | After the last Hollow | Walked px |
|---|---|---|---|---|---|---|
| High Draught 1 | 33.7 | 0.6 | 12.7 | 2.0 | 18.4 | 8800 |
| High Draught 2 | 40.0 | 0.6 | 19.1 | 2.2 | 18.2 | 10414 |
| High Draught 3 (Warden) | 46.1 | 0.4 | 28.7 | 1.7 | 15.3 | 10645 |
| Greenwake 1 | 39.3 | 0.2 | 18.9 | 3.0 | 17.2 | 13153 |
| Greenwake 2 | 46.9 | 0.5 | 23.0 | 3.4 | 20.1 | 15322 |
| Greenwake 3 (Warden) | 49.1 | 0.4 | 35.0 | 1.4 | 12.3 | 11959 |
| Low Fens 1 | 37.3 | 0.6 | 17.3 | 2.1 | 17.3 | 10439 |
| Low Fens 2 | 40.3 | 0.6 | 23.7 | 2.9 | 13.2 | 11525 |
| Low Fens 3 (Warden) | 55.8 | 0.4 | 34.5 | 1.4 | 19.6 | 12798 |
| Shalefall 1 | 45.0 | 0.6 | 22.4 | 1.3 | 20.6 | 12655 |
| Shalefall 2 | 50.4 | 0.6 | 28.0 | 2.9 | 18.9 | 14666 |
| Shalefall 3 (Warden) | 51.8 | 0.4 | 36.7 | 1.1 | 13.7 | 9273 |
| Cinder Steps 1 | 52.1 | 0.6 | 36.3 | 1.6 | 13.5 | 15508 |
| Cinder Steps 2 | 63.5 | 0.6 | 41.9 | 1.7 | 19.2 | 19257 |
| Cinder Steps 3 (Warden) | 66.6 | 0.4 | 43.6 | 1.4 | 21.3 | 13749 |
| Stormfield 1 | 53.9 | 0.6 | 29.8 | 1.1 | 22.4 | 17081 |
| Stormfield 2 | 63.2 | 0.6 | 37.6 | 2.3 | 22.7 | 19822 |
| Stormfield 3 (Warden) | 61.6 | 0.4 | 44.7 | 2.3 | 14.2 | 13428 |
| Ringworks 1 | 44.3 | 0.6 | 39.9 | 1.9 | 1.8 | 11834 |
| Ringworks 2 (Ringwright) | 46.5 | 1.4 | 45.1 | 0 | 0 | 7088 |

Road totals: 120, 135, 134, 147, 182, 179 s for the six regions and 91 s for the Ringworks. The
campaign test holds each road to 80 to 210 s and each region to no less than the one before
minus 15 s. No bot fell. No pack ever "came hunting" (the 22 s restless rule never fired).

### 1.5 What this means

1. The road has one verb. Walking is 3 s of a 40 s stage; the rest is fighting, then tidying up.
2. The traveller never has to look at the ground to decide where to go.
3. The longest quiet stretch is a walk backwards over cleared ground. It is quiet but it is not
   a rest and it is not a choice; it is an errand.
4. Regions differ in what hits you, never in how you cross.

## 2. The design

### 2.1 Three plain fixes, on every stage, before any new rule

These are data changes in `content/regions.ts` and they remove most of the sameness by
themselves.

1. **Nothing waits at the door.** No pack wakes within 600 px of the start. The first ten
   seconds of a stage are for reading the ground.
2. **Goods lie along the way, not behind you.** Gather spots are authored, not scattered: on
   the road ahead, in side pockets, at the end of a side way. The errand backwards goes. A spot
   can be taken in a lull, as now.
3. **No two stages share an outline.** Start, exit, size and number of packs (2 to 4) are set
   per stage. Each region gets its own edge and its own two or three props (section 2.4).

### 2.2 The seven elements

Each one changes how the ground is crossed. All use today's controls: move, Strike, Sidestep,
blessings, Eat, hold Use. None adds a button.

| # | Element | In one line | Regions |
|---|---|---|---|
| 1 | **Edges** | The ground has a shape: ledges, forks, switchbacks, rooms | all |
| 2 | **Wind lanes** | A lane of wind blows on a beat and shoves, never hurts | High Draught, Ringworks |
| 3 | **Waystones and gates** | Hold to light a stone; lit stones open the way | Greenwake, Low Fens, Stormfield, Ringworks |
| 4 | **Murk** | A dark stretch where the cold bites away from warm light | Low Fens, Stormfield, Ringworks |
| 5 | **Pulsing ground** | Ground that turns against you on a beat: a rolling wave, falling stone, a vent, a turning kiln, a bolt | Low Fens, Shalefall, Cinder Steps, Stormfield, Ringworks |
| 6 | **The front** | Something comes down the road behind you: run, or step aside | Shalefall |
| 7 | **The stray** | A frightened small creature that follows only when it feels safe | Stormfield |

Two rules of use:

- **One new thing per stage.** A stage introduces one element alone and safe, then uses it with
  Hollows. Later stages combine things already met.
- **Each element can be turned.** The same thing that troubles the traveller troubles Hollows:
  wind blows Flits about, falling stone cracks plating, a wave puts out a cold wick, a vent
  burns what stands in it. That is the "turn it" answer of the Warden duel rule (D-049), learnt
  on the road.

### 2.3 Stage-by-stage plan

"Taught" is what the player sees in the first ten seconds, with no words. "Now to target" is
the standard bot's seconds today and the aim (an estimate until played).

#### High Draught: the ridge and the wind

| Stage | Shape | Introduces | Taught in ten seconds | Then | Now to target |
|---|---|---|---|---|---|
| 1 "The kite path" | 3000 by 1700. A pale worn path in an S between two dropping edges, 420 px wide, opening into 2 rooms. Exit top right | Edges | The path is the only light-coloured ground; the gold marker stands at the first bend; a line of kite posts follows the path. On the first straight one wind lane blows **along** the path: kite tails stream, the grass leans, the traveller is carried forward | 2 packs (`s`, then `ss / s`), then a third small one in the last room. 2 spots on the path, 2 in a pocket off the second bend | 34 to 40 |
| 2 "The ledges" | 3400 by 1500. A fork 500 px in. Upper way: a ledge 260 px wide, 1300 long, no Hollows, three wind lanes blowing against you. Lower way: longer, sheltered, one pack and 2 spots. They meet in a wide room with the last 2 packs | Wind lanes | The fork is in view from the start. The first lane on the ledge is blowing as you arrive: streaks fill it from its far end, then stop. The signpost at the fork has two boards (section 3.1) | In the last room two lanes cross the fight; Flits are blown through them | 40 to 50 |
| 3 Warden | as built by the Warden lane | none | | | |

**Sets up Gale.** A wind lane is a band that fills from its source end "like a breath", and the
answer is to leave it before it fills or sidestep across it. Gale's dash is the same band, the
same size (480 by 100 against a lane's 520 by 120), drawn in frost. The player has already
answered it three times when it could not hurt.

#### Greenwake: the garden that will not let go

| Stage | Shape | Introduces | Taught in ten seconds | Then | Now to target |
|---|---|---|---|---|---|
| 1 "The overgrown lane" | 3000 by 1700. Hedges make three beds in a row joined by gaps. Exit bottom right | Waystones and gates | 420 px from the start a hedge blocks the lane. Beside it stands a seed lamp, unlit, on a gold ring; the gold marker points at the lamp, and the hold prompt is the one gathering uses. Lit, the hedge flowers gold and parts | Bed 2: a fork. Straight on through a bramble strip (short, slow, Gale Step cuts it), or round by a pack with 2 spots. Bed 3: one gate whose lamp is inside the pack's room | 39 to 48 |
| 2 "The walled garden" | 2400 by 2400, square. A round room in the middle with three beds off it (north, east, south) and the way out to the west, hedged shut. Start in the middle | Three stones, any order | The start room shows three dark lamps down three short lanes and one big hedge with three unlit flower buds on it. Each lamp lit opens one bud | Each bed holds its lamp and one thing: a pack, a bramble maze with 2 spots, a pack among slow-growing bramble beds. The player picks the order. No pack in the middle room | 47 to 58 |
| 3 Warden | as built | none | | | |

**Sets up Briar.** Bed three of stage 2 has round bramble beds (radius 105) that grow from a
mother root along a vine, on a beat, and stay brown. That is the picture of Briar's root
patches without the frost. The hedges teach "find the gap" for Briar's hedge ring, and stage 1's
bramble strip between you and a pack is where Briar's lash will later snag.

#### Low Fens: mist and held water

| Stage | Shape | Introduces | Taught in ten seconds | Then | Now to target |
|---|---|---|---|---|---|
| 1 "The lamp walk" | 3200 by 1600. Islets joined by board causeways 240 px wide over deep water. Exit far right, low | Murk | The first islet is clear. A lit marsh lamp stands at its far edge in a warm circle; past it the mist begins and the lantern's own circle visibly shrinks as the traveller steps in. The next lamp, unlit, shows as a gold ring 600 px on | Lamps every 700 to 900 px. Packs wake on islets 2 and 4; fighting beside a lit lamp is plainly better than fighting in the dark. A dark side islet holds 2 spots and no lamp | 37 to 48 |
| 2 "The lock" | 3600 by 1300, long and narrow: a drained channel with raised banks. Exit far right | Pulsing ground: the wave | A wave rolls down the channel as the traveller arrives, 500 px ahead: pale water with chevrons, it pushes a floating log 260 px and passes. Nothing is hurt. Eight seconds later it comes again | Wave every 8 s the whole stage. Pack 1 has a cold wick standing **in** the channel: the wave puts it out for 6 s. Side banks (out of the wave) hold the spots. Mist over the last third, two lamps | 40 to 52 |
| 3 Warden | as built | none | | | |

**Sets up Sluice.** The road wave is Sluice's wave (760 by 320, pushes 260 px, soaks) with the
harm taken out and drawn pale. The player learns both answers: stand at an edge, or sidestep
through the crest. They also see a wave drown a cold wick, which is the answer to Sluice's
third phase.

#### Shalefall: the hill that moves

| Stage | Shape | Introduces | Taught in ten seconds | Then | Now to target |
|---|---|---|---|---|---|
| 1 "The switchback" | 2600 by 2200, tall. Three legs, each 520 px wide, climbing from bottom left to top right, joined at the ends, scree walls between. Exit top right | Pulsing ground: falling stone | On the first leg, ahead and off to one side, a frost ring fills from the rim inward and a stone lands in it: once, then again 6 s later, same place. Small stones hop before each fall | Three fall spots per leg, in a row with a 1 s stagger. Packs on legs 2 and 3 are plated: a stone landing on a plated Hollow cracks its plate. Spots at the two turns | 45 to 52 |
| 2 "The slide" | 4400 by 1100, a long gully running downhill left to right, four alcoves cut into its sides. Exit far right | The front | A quiet 500 px with 1 spot. Then the ground shakes, a frost line draws across the gully behind the traveller, and the gold marker jumps to the first alcove, 380 px ahead | The slide follows at 240 px/s (you walk 330). Step into an alcove and it passes: goods are in the alcoves. Three small packs on the way (`b`, `ss`, `bp`), 9 Hollows, not 18: any Hollow the slide reaches breaks. Goal reads "Reach the bottom" | 50 to 45 |
| 3 Warden | as built | none | | | |

**Sets up Cairn.** Falling stone is a ring that fills from the rim inward: step out, step back
in. That is Cairn's slam. The alcoves teach "out, then back": Cairn's rhythm. A stone cracking
a plate teaches that a heavy blow breaks stone, which is Cairn's shell. The slide is the name
of his third phase.

#### Cinder Steps: the ovens that never go out

| Stage | Shape | Introduces | Taught in ten seconds | Then | Now to target |
|---|---|---|---|---|---|
| 1 "The stair" | 3000 by 1800. Four terraces stepping up to the right, joined by stairs 300 px wide. Each stair has a vent across it. Exit top right | Pulsing ground: the vent | The first stair is 450 px ahead. Its vent draws a frost bar, burns for 2 s, rests for 3 s. A scorch mark shows exactly where | Terrace 2: fork. A short stair with two vents close together, or a long cool way round through a pack. Packs fight on terraces with a vent at each end: Hollows that follow through a lit vent burn | 52 to 55 |
| 2 "The turning kiln" | 2800 by 2000. Three round yards (radius 520) joined by short lanes, a kiln in the middle of each. Exit from the third yard | Pulsing ground: the kiln | Yard 1 has no Hollows. The kiln's breath, a 60 degree cone reaching 440 px, turns slowly clockwise. On the kiln's back, opposite the breath, a gold plate. The gold marker points at the plate | Walk round behind the breath, close in, and hold Use at the plate: the kiln is banked, the breath stops, the lane to the next yard opens. Yards 2 and 3 have a pack each (17 Hollows, not 23); the breath burns Hollows too | 64 to 62 |
| 3 Warden | as built | none | | | |

**Sets up Ashmother.** "Go round her, not away, and stay near" is the whole of her fight and
the hardest answer in the game to find. The kiln yard asks for exactly that with nothing
chasing the player the first time, and pays for it with a gold plate on the back.

#### Stormfield: the field with no lamplighter

| Stage | Shape | Introduces | Taught in ten seconds | Then | Now to target |
|---|---|---|---|---|---|
| 1 "The dark lamps" | 3200 by 1800, open plain, all of it murk, eight lamp posts in a loose line. Exit far right | The stray | By the first lamp (lit) a small moth sits with its wings shut. When the traveller walks on into the dark it stays. Light the second lamp and it flies to it at once and waits there | Lamps and murk as in the Low Fens, but open ground: no causeway, so the lamps are the path. 18 Hollows, not 25, in 3 packs. The moth hides while Hollows are near. Bring it to the last lamp: all eight flare and the field is lit | 54 to 58 |
| 2 "The rods" | 3000 by 1700. Pairs of iron rods stand across the plain; a bolt jumps between each pair on a beat. Four pairs cross the way | Pulsing ground: the bolt | The first pair is 500 px ahead: a thin frost line, it thickens for 0.7 s, it cracks. Each rod carries a dark lamp on a gold ring | Time the bolt, or light either lamp (hold 0.5 s) and that pair is earthed for good: warm where the frost was. 20 Hollows, not 27. In the last room two pairs make a V with safe ground between | 63 to 62 |
| 3 Warden | as built | none | | | |

**Sets up Glass.** The bolt is Glass's bolt, same size and timing. The V is Glass's fork, and
the safe place is between the lines. The moth is why the lamps are dark: "Glimmoth came to the
lamps by itself, every dusk." The player has walked a moth to the lamps before meeting the one
who would not wait for it.

#### The Ringworks: all six, in order

| Stage | Shape | Introduces | Taught in ten seconds | Then | Now to target |
|---|---|---|---|---|---|
| 1 "The six rooms" | 3600 by 1700. Six short rooms in a row, each 560 px, a ring over each door in its element's colour | The puzzle of three stones (ordered gate), and nothing else new | Room 1 is a wind ledge with no Hollows; the door ring is the wind ring. The player sees five more rings down the hall | Wind ledge; three stones marked one, two, three pips, lit in order; a dark room with two lamps; falling stone; a turning kiln; two rods. A small pack in rooms 2, 4 and 6 (22 Hollows, not 34) | 44 to 70 |
| 2 Ringwright | as built | none | | | |

**Sets up the Ringwright.** That fight is a recital: each ring is a Warden's move and the
answer the player owns. The hall is the same recital on foot, in the same order.

#### No region feels like the one before

| Region | Outline | What your feet do |
|---|---|---|
| High Draught | a bending ridge, then a fork and a ledge | lean into wind, wait for the lull |
| Greenwake | rooms behind hedges, then a hub with three spokes | stop, light, choose an order |
| Low Fens | islets and causeways, then a long channel | go lamp to lamp, then ride or cross a wave |
| Shalefall | a tall climb, then a long run downhill | step out and back, then run and duck aside |
| Cinder Steps | stairs, then round yards | time a gap, then circle in close |
| Stormfield | an open dark plain, then a field of rods | lead a moth, then earth or time the bolts |
| Ringworks | a hall of six rooms | all of it, one room each |

#### Run length

| Road | Today | With this plan (estimate) | Bound |
|---|---|---|---|
| High Draught | 120 | 136 | 80 to 210 |
| Greenwake | 135 | 155 | |
| Low Fens | 134 | 157 | |
| Shalefall | 147 | 149 | |
| Cinder Steps | 182 | 183 | |
| Stormfield | 179 | 182 | |
| Ringworks | 91 | 117 | |

The plan stays inside today's bounds. It does so by spending the 12 to 23 s errand (goods are
now on the way) and by taking 5 to 12 Hollows out of each late glade.

What will move, and not because of this plan: `wardens.md` lengthens each Warden stage by 20 to
45 s. Cinder Steps and Stormfield then reach about 205 to 230 s and break the 210 ceiling
whether or not the road changes. Recommended: the Warden lane raises the ceiling to 240 s when
it lands, and the comment in `campaign.test.ts` that calls these "fighting seconds" is corrected
(they are whole-stage seconds: walking and gathering are in them).

Light per region comes from Hollows broken, so fewer Hollows means less Light. `REGION_LIGHT`
is retuned with the new counts, or the per-Hollow light in the four late glades goes up in
step; the test's 0.75 to 1.25 band stays.

### 2.4 The look of each region's ground

Edges and props are what make a cold screenshot say where it is. All procedural, all drawn once
into the ground layer when the stage opens.

| Region | Edge | Props (in place of dead tree and boulder everywhere) |
|---|---|---|
| High Draught | a drop: pale lip, dark below, grass tufts hanging over | kite posts with streaming tails, wind-bent thorn |
| Greenwake | hedge: clipped dark leaf wall, gold flowers where a gate opened | cold frames, bean poles, a wheelbarrow |
| Low Fens | deep water: flat dark, reed fringe, board causeways | lamp posts, mooring stakes, a punt |
| Shalefall | scree wall: stacked slabs | cairns of three stones, a quarry cart |
| Cinder Steps | terrace wall: fitted stone, a dull glow in the cracks | kilns, bread peels, ash heaps |
| Stormfield | none (open); the dark is the edge | lamp posts, iron rods, glass shards in the grass |
| Ringworks | worked stone with ring grooves | ring moulds, anvils |

Colour law holds throughout. Edges are dark and neutral. Anything the player can use wears
gold. Anything that takes flame is frost while it warns and while it harms. Things that only
push or slow (wind, the road wave, brambles, mist) are pale or brown or grey, never frost
(D-023, D-043).

## 3. The elements, exactly

Common to all: every rule below lives in pure `rules/`, runs from stage data and stage time,
and uses the seeded RNG only where said (almost nowhere: beats are fixed so a player can learn
them). Nothing allocates per frame: every wall, lane, stone and pulse is made when the stage is
made and mutated in place. Every element shows itself to the bot through things it already
reads (`telegraphs`, `hazards`, `pathMarker`, `objective`).

### 3.1 Edges

**Rule.** A stage has `walls`: axis-aligned rectangles that nothing walks into. The traveller
and walking Hollows slide along them (same push-out as rocks, for a rectangle). A Sidestep, a
Gale Step and any shove stop at a wall. Flits and thrown things cross `drop` and `water` edges
and are stopped by the rest. Authoring limits, held by a test: a road is at least 240 px wide
(a Sidestep is 220); a room meant for a fight is at least 700 by 600; every pack's wake point
and every spawn point is on open ground; the start can reach the exit.

A stage has a `route`: a list of points down the main way. `pathMarker` is the next route point
the traveller has not come within 160 px of; no leg of the route crosses a wall. A walking
Hollow that has closed less than 40 px on the traveller in 2.0 s, and is not in reach, walks to
the nearest route point and on along the route. That is all the path-finding there is.

A pack may be `optional` (it stands on a side way). Optional packs do not count toward "the way
is open". If one was woken it must be finished.

**Forks.** A signpost stands at each fork with one board per way. A board shows a gold pip for
each gather spot down that way and a frost pip for each pack. Both mouths of a fork are in view
from the post.

**Drawn.** Section 2.4. The main way is paler, worn ground. The edge casts a soft shadow onto
the walkable side so the two never read as one surface.

**Sound.** Footsteps change by ground: grass, board, stone, ash. A soft scuff when a Sidestep
stops at an edge.

**Fails kindly.** Nobody can fall off anything: a drop is a wall that looks like a drop. No
dead ends longer than 400 px, and every dead end holds goods. The gold marker always shows the
main way. Hollows cannot be lost behind a wall for more than 2 s.

**Touch and pad.** Nothing new. The 240 px minimum is set for a thumb stick: the narrowest road
is five traveller widths.

**Tested.** Authoring test over every stage (widths, reachability, spawn points on open ground,
route legs clear). Unit: slide along a wall, Sidestep stops at a wall, a blocked Hollow reaches
the traveller within 6 s on every stage. Bot: clears every stage, never stands still more than
3 s outside a fight.

### 3.2 Wind lanes

**Rule.** A lane is a band with a direction. Beat: 4.5 s. Warn 0.8 s, blow 2.0 s, lull 1.7 s,
set by `offset` so neighbouring lanes are out of step. While it blows, anything in the band is
carried along it: the traveller at 260 px/s (walking speed is 330, so into the wind you make
70 px/s, with it 590), walking Hollows at 200, Flits at 320. No damage. A Sidestep or Gale Step
is not carried while it lasts, so one Sidestep (220 px) crosses a lane 120 px wide. The High
Draught's fight gusts stay as they are.

**Drawn.** The existing wind colour (`#efe9da`). In the warn, grass in the band leans and pale
streaks fill the band from its source end. While blowing, streaks run its length and kite tails
on the posts at its mouth stand straight out. In the lull the tails hang. Never frost.

**Sound.** A rising hush over the warn, a steady rush, a falling sigh. Pitch by lane so two
lanes are told apart by ear.

**Fails kindly.** Wind never hurts and a wall stops every shove. Walking into a headwind still
moves forward, slowly, so a player who never learns the beat still arrives. Every windy way has
a sheltered way round.

**Touch and pad.** A light rumble pulse on a pad when the blow starts, if the pad has it.

**Tested.** Unit: the beat is a pure function of stage time; carry speeds; Sidestep crosses.
Bot: the ledge in High Draught 2 is crossed in under 12 s by the standard bot and under 8 s by
the careful one (which waits for lulls); nobody loses flame to wind.

### 3.3 Waystones and gates

**Rule.** A waystone is lit by holding Use within 150 px for 0.5 s; the hold drains at 0.3 as
gathering does and follows every gathering rule (it is the same hold). Lit, it stays lit for
the stage and casts warm light of radius 240. A gate is a wall tied to one or more stones; it
opens over 0.6 s when all of them are lit and stays open. A gate marked `inOrder` wants its
stones lit one, two, three: a stone lit out of turn puts that gate's stones out, costs nothing,
and after two wrong tries the next right stone beats gold. Lighting a stone does not need the
fight to be over.

While a stone or a gate is the next thing to do, the objective strip reads "Light the way" with
pips for stones lit, and `pathMarker` points at the nearest unlit stone of the nearest shut gate
on the route.

**Drawn.** Unlit: a dark post on the gold ring that gather spots use, with the same hold ring.
Lit: a warm flame and the stage's warm light. Skins: seed lamp (Greenwake), marsh lamp (Low
Fens), field lamp (Stormfield), ring stone (Ringworks). A gate shows one unlit bud, plank or
ring per stone, so the player can count what it wants; each turns gold as its stone is lit. An
ordered stone carries one, two or three gold pips.

**Sound.** The gather hold's rising tone, ending on a struck-match catch and a warm chord note.
Three stones play three notes of one chord. A gate opens with a soft creak and bloom. A wrong
order: the notes fall away, gently.

**Fails kindly.** A stone can never be put out by anything but a wrong order. Every stone is
reachable before its gate. An interrupted hold keeps most of its progress (drain 0.3). The
marker always points at a stone that helps.

**Touch and pad.** The existing Use button and prompt. No new target sizes.

**Tested.** Unit: hold lights; gate opens on the last stone; wrong order resets and the hint
shows after two. Authoring: every gate's stones are on the near side of it. Bot: lights the
stone its marker points at; clears Greenwake 2 in any of the six orders (seeded).

### 3.4 Murk

**Rule.** Murk is a set of rectangles. A place in murk is **lit** if it is within 240 px of a
lit waystone. In unlit murk a chill builds on the traveller: full in 4.0 s, gone in 1.0 s back
in the light. At full chill the flame loses 2 a second, and never goes below a quarter of its
full size: the dark cannot end a run. Stones stand 700 to 900 px apart, so walking stone to
stone (1.4 to 2.0 s in the dark) never fills the chill; fighting in the dark does. Hollows are
not changed by murk.

**Drawn.** The stage's warm light is the picture: in murk the lantern's own circle draws at its
smallest (radius 150), and lit stones are islands. In unlit murk a Hollow's body is lost but its
frost eye and core always show, and every telegraph draws in full, so nothing unseen can hit.
Chill: a thin frost rim grows in from the screen edge and on the flame icon; it is harm, so it
is frost.

**Sound.** The music thins to its low part in unlit murk and comes back in the light. A faint
high ring as the chill passes half.

**Fails kindly.** The floor of a quarter flame. The first lamp of a murk stage is already lit
and the second is in view from it. The gold marker shows through murk at full strength.

**Touch and pad.** Nothing new.

**Tested.** Unit: chill fills and empties on time; the floor holds. Authoring: on the route, no
gap between stones longer than 900 px. Bot: standard and careful lose no flame to chill; a bot
that never lights a stone finishes Low Fens 1 above a quarter flame.

### 3.5 Pulsing ground

**Rule.** A pulse is a shape with a beat: `period`, `offset`, `warn`, `on`. Its phase is a pure
function of stage time. In the warn it stands in `telegraphs` like any attack; when it lands it
acts once or stands in `hazards` for `on` seconds. Hollows are touched by every pulse exactly as
the traveller is.

| Skin | Region | Shape | Period | Warn | What it does | Turned |
|---|---|---|---|---|---|---|
| Wave | Low Fens | band 760 by 320 | 8.0 s | 1.0 s | pushes 260 px, soaks 4 s (slowed to 0.65). No damage | puts out a cold wick for 6 s |
| Falling stone | Shalefall | circle, radius 115 | 6.0 s | 1.0 s | 10 flame; rubble lies 3 s (picture only) | cracks a plate; 20 to a Hollow |
| Vent | Cinder Steps | band 240 across the stair | 5.0 s | 0.9 s | burning ground for 2.0 s, 3 flame each 0.5 s | burns Hollows the same |
| Kiln | Cinder Steps | cone, 60 degrees, reach 440 | turns 45 degrees a second | always on | 3 flame each 0.5 s in the cone | burns Hollows; banked by a 0.5 s hold at its back plate, within 150 px |
| Bolt | Stormfield | band 620 by 72 between two rods | 4.0 s | 0.7 s | 12 flame, once | 12 to a Hollow and it stops for 0.5 s; earthed for good by lighting a lamp on either rod |

A banked kiln and an earthed rod count as lit waystones (they can open a gate and they light
murk).

**Drawn.** The wave is pale water with chevrons and is not frost, because it does not take
flame. The other four are frost in the warn and while they harm, using the telegraph pictures
the Wardens use: stone fills from the rim inward; the vent draws a bar that fills; the bolt is a
thin line that thickens; the kiln's cone has a frost edge on its leading side and leaves a
scorch behind. Where a pulse will land is always marked on the ground between beats (a wet
line, a ring of chips, a scorch, the two rods) so the place is known before the warn.

**Sound.** Each skin has one warn sound and one landing sound, the same every time, so the beat
can be kept by ear: a swelling wash; a rattle of pebbles then a thud; a hiss then a roar; a
steady low breath that pans with the cone; a rising whine then a crack.

**Fails kindly.** A pulse never covers the whole width of a room. No two pulses that hurt land
on the same ground within 1.5 s of each other. Flame lost to pulses in one stage is capped at 30
for the first visit to a region's stage (after that the player has been shown). The wave cannot
push anyone into harm: its lane holds nothing that hurts.

**Touch and pad.** The warn times are the Wardens' own or longer, which were set for touch.

**Tested.** Unit: phase from time; each skin's effect on traveller and on Hollow; wick out and
back; plate cracked by stone; kiln banked only from behind; rod earthed. Bot: the careful bot
takes at most one pulse hit a stage and the standard bot at most three; at least one Hollow a
run is broken or cracked by a pulse in Shalefall 1 and Cinder Steps 2 (the turn exists in
play, not only on paper).

### 3.6 The front

**Rule.** A stage with a front has the goal "reach", not "clear": the way opens when the
traveller is in the last room and every woken pack is finished. The front is a line across the
gully that starts when the traveller passes its trigger point: 2.5 s of warning, then it moves
down the gully at 240 px/s and stops at its end point, short of the last room. If it reaches
the traveller: 12 flame, carried 300 px forward, safe for 1.5 s, and the front waits 1.0 s.
After three catches it settles where it is for good. Alcoves are outside its path. Ground
behind it is walkable. A Hollow it reaches breaks and gives its Light.

**Drawn.** A rolling wall of slabs and dust with a frost leading edge (it takes flame), a frost
line on the ground one second ahead of it, small stones hopping two seconds ahead. Alcoves have
a gold lintel. Settled ground behind is rubble in the region's warm colours: plainly over.

**Sound.** A low rumble that grows with nearness (the one sound in the game tied to distance
behind you), cut to quiet inside an alcove.

**Fails kindly.** Being caught moves the player forward, never back, and never twice in 1.5 s.
Three catches and it stops. Goods are only in alcoves and the last room, never under the slide.
Outrunning it without using a single alcove also works (the gully is 3700 px, the slide gains
nothing on a walking traveller).

**Touch and pad.** A pad rumbles with the slide's nearness.

**Tested.** Unit: start, speed, catch, carry, wait, settle after three, Hollows broken. Bot:
standard and careful are never caught; a bot that stands still is caught three times and still
reaches the exit; all four alcoves' goods can be taken in one run by the careful bot.

### 3.7 The stray

**Rule.** The stray stands at a set place. It follows the traveller at 300 px/s when the
traveller is within 260 px, no Hollow is within 320 px of it and, in murk, the place it would
go is lit. Otherwise it stays and hides. In Stormfield it goes straight to the newest lit lamp
within 900 px rather than to the traveller. Nothing can hurt it and no Hollow looks at it. If
it is within 200 px of the last lamp when the stage is cleared, it gives 4 Light and lights
every lamp. If it is left behind, nothing is lost.

**Drawn.** A small pale-gold moth, wings shut when hiding, open and bright when following. Its
own warm glow, radius 60. When hiding, a small gold question curl over it, never frost.

**Sound.** A soft two-note chirp when it starts to follow, a single low note when it hides.

**Fails kindly.** It is a gift, not a condition: the exit never waits for it. It cannot be
lost, hurt or stuck (it flies over edges). The strip names it once, "A moth follows your
lamps", and never scolds.

**Touch and pad.** Nothing new: it is led by walking and by the hold already learnt.

**Tested.** Unit: follows, hides near Hollows, hides in the dark, gift given at the end, no
gift and no penalty if left. Bot: the standard bot brings it home on 8 of 8 seeds.

## 4. Build plan

Ordered by how much variety the player feels for the work. Build after `wardens-r7` and
`craft-r7` are merged, because slice A touches `rules/combat/sim.ts` and
`scenes/expedition/draw.ts`, which the Warden lane owns now.

### 4.1 Data added to `content/regions.ts`

```ts
export type EdgeKind = 'drop' | 'hedge' | 'water' | 'scree' | 'terrace' | 'open' | 'works';
export interface WallDef { x: number; y: number; w: number; h: number }
export interface ForkDef { x: number; y: number; ways: { spots: number; packs: number }[] }
export interface StoneDef {
  id: string; x: number; y: number;
  skin: 'seed' | 'marsh' | 'field' | 'ring' | 'kilnPlate' | 'rod';
  lit?: boolean;          // lit at the start
  order?: 1 | 2 | 3;      // for an ordered gate
  pulse?: string;         // lighting it stops this pulse for good
}
export interface GateDef { id: string; wall: WallDef; stones: string[]; inOrder?: boolean }
export type PulseKind = 'wind' | 'wave' | 'stone' | 'vent' | 'kiln' | 'bolt';
export interface PulseDef {
  id: string; kind: PulseKind; shape: Shape;
  period: number; offset: number; warn: number; on: number;
  dir?: { x: number; y: number };   // wind and wave
  turn?: number;                    // kiln, radians a second
}
export interface FrontDef {
  triggerX: number; fromX: number; toX: number;
  delay: number; speed: number; damage: number; carry: number; maxCatches: number;
}
export interface StrayDef { x: number; y: number; homeStone: string; light: number }

// StageDef gains (all optional; a stage with none of them plays as today):
//   edge: EdgeKind; props: PropKind[]; route: Point[]; walls: WallDef[]; forks: ForkDef[];
//   stones: StoneDef[]; gates: GateDef[]; murk: WallDef[]; pulses: PulseDef[];
//   front?: FrontDef; stray?: StrayDef; goal: 'clear' | 'reach';
// EncounterDef gains: optional?: boolean
// nodes become authored points (the scatter helper stays for rocks only).
```

Numbers that are rules, not layout (carry speeds, chill times, damage) live in one table in
`rules/combat/traversal.ts`, as `TWIST_RULES` does today, so `content/` stays data.

### 4.2 Slices and who owns which files

**Slice A, first, one agent alone: regions 1 to 3 feel different.** Edges, routes, authored
goods, forks, wind lanes, waystones and gates, murk, and the wave. Six glades re-authored.

| File | Change |
|---|---|
| `content/regions.ts` | the types above; `stage()` takes the new fields; High Draught 1 and 2, Greenwake 1 and 2, Low Fens 1 and 2 re-authored; nodes authored on every stage |
| `content/combat-content.test.ts` | the authoring test of 3.1, 3.3, 3.4 over every stage |
| `rules/combat/types.ts` | `CombatState` gains `walls`, `stones`, `gates`, `pulses`, `chill`; objective `lightWay`; events `stoneLit`, `gateOpened`, `pulseWarn`, `chill` |
| `rules/combat/traversal.ts` (new) | walls and slide, route marker, stones and gates, murk and chill, pulses (wind, wave). Pure, no RNG |
| `rules/combat/traversal.test.ts` (new) | the unit tests of 3.1 to 3.5 for these skins |
| `rules/combat/sim.ts` | three calls: `stepTraversal` before the traveller moves, wall push-out after bodies move, optional packs in the clear check |
| `rules/combat/traveller.ts` | Use hold accepts a stone as well as a node; movement adds lane carry |
| `rules/combat/hollows.ts` | the 2 s blocked rule; Flits cross drops and water |
| `rules/combat/bot.ts`, `bot.test.ts` | holds Use at a marked stone; goes to the nearest lit stone when chill passes half; takes side ways when asked |
| `rules/campaign.ts`, `campaign.test.ts` | the campaign bot takes side ways; a second assertion that the main way alone clears |
| `art/stage.ts`, `art/sprites.ts` | edges for drop, hedge and water; kite post, seed lamp, marsh lamp, hedge gate, fork signpost, causeway boards |
| `scenes/expedition/draw-traversal.ts` (new) | draws walls, lanes, stones, gates, murk, wave; called from one line in `draw.ts` |
| `scenes/expedition/draw.ts` | that one line; lantern circle shrinks in murk; nodes drawn where authored |
| `scenes/expedition/hud.ts`, `content/lines/expedition-scene.ts` | "Light the way" strip with pips; chill rim on the flame |
| `audio/bank.ts` | wind lane, stone lit, gate, wave, footsteps by ground |
| `tests/e2e/expedition.spec.ts`, `tests/e2e/play-steps.ts` | below |

**Then two agents side by side, no shared files.** Slice A leaves `traversal.ts` with a small
registry (`PULSE_KINDS`, one file per skin under `rules/combat/pulses/`) so the next two do not
meet.

| | Slice B: stone and fire | Slice C: storm and the hall |
|---|---|---|
| Stages | Shalefall 1 and 2, Cinder Steps 1 and 2 | Stormfield 1 and 2, Ringworks 1 |
| Content | `content/regions/shalefall.ts`, `content/regions/cinder-steps.ts` (slice A splits region stage data into one file per region as its last step, so B and C do not share `regions.ts`) | `content/regions/stormfield.ts`, `content/regions/ringworks.ts` |
| Rules | `rules/combat/pulses/stone.ts`, `vent.ts`, `kiln.ts`, `rules/combat/front.ts` and tests | `rules/combat/pulses/bolt.ts`, `rules/combat/stray.ts`, ordered gates in `rules/combat/gates.ts` and tests |
| Drawing | `scenes/expedition/draw-stone-fire.ts`; scree and terrace edges in `art/edges/scree.ts`, `terrace.ts` | `scenes/expedition/draw-storm.ts`; `art/edges/works.ts`; moth sprite in `art/painters/` |
| Audio | `audio/traversal-stone-fire.ts` | `audio/traversal-storm.ts` |
| E2E | `tests/e2e/traversal-b.spec.ts` | `tests/e2e/traversal-c.spec.ts` |

A third agent, if there is one, takes region looks only (section 2.4: props and blighted-ground
tint per region) in `art/painters/` and `art/stage.ts`, after slice A, touching no rules.

### 4.3 E2E and play-steps

- `play-steps.ts`: `watchStage` today waits for "cleared" then "left". Add `watchRoute(page,
  dest, stage)` that also reads three new attributes on the expedition root: `data-stones`
  ("2/3"), `data-chill` (0 to 100) and `data-goal` ("clear" or "reach"), and fails if the bot
  stands still for 5 s outside a fight.
- `expedition.spec.ts`, per re-authored stage: the bot clears it by the dev route; a screenshot
  at 3 s (the "first ten seconds" picture) and one mid-stage go to the local screens folder for
  the cold read.
- One spec per element that plays it by hand, not by bot: walk into a headwind and still arrive;
  hold Use at a seed lamp and see the gate open; stand in murk and see the flame stop at a
  quarter; stand still in the gully and still reach the exit.
- Touch: the lamp hold and the ledge crossing on the phone project.

### 4.4 What each slice is checked against

- Cold read: an opening screenshot of each re-authored stage, shown without its strip, is
  matched to its region by someone who has not seen it.
- The standard bot's seconds for each stage land within 10 s of the target in 2.3, and the
  "after the last Hollow" share falls from 30 to 50 percent to under 15 percent.
- `pnpm check`, `pnpm build`, `pnpm test:e2e`. No frame over budget on the six-room hall (the
  stage with the most live pulses: 6).

## 5. Proposed decisions

- **D-052 The road has a shape.** Stages are authored: walls, a route, a start and exit of
  their own, goods on the way. No pack wakes within 600 px of the start. The seeded scatter is
  for rocks only.
- **D-053 Seven traversal elements, one new one per stage.** Edges, wind lanes, waystones and
  gates, murk, pulsing ground, the front, the stray; each introduced alone and safe, each
  touching Hollows as it touches the traveller.
- **D-054 Frost is for what takes flame, on the road too.** Wind, the road wave, brambles and
  mist are pale, brown or grey. Falling stone, vents, kiln breath, bolts, the slide and the
  chill are frost. Extends D-023 and D-043.
- **D-055 The road cannot end a run by itself.** Chill stops at a quarter flame; the slide
  settles after three catches; pulse harm is capped at 30 flame a stage on a first visit;
  nothing can be fallen off.
- **D-056 Some stages are reached, not cleared.** A stage may have the goal "reach"; packs on a
  side way are optional. "Break the Hollows" is no longer the only objective.
- **D-057 Road length bounds.** The campaign ceiling moves from 210 to 240 s when the longer
  Warden fights land; the per-stage share after the last Hollow is held under 15 percent.

## 6. Open questions

1. **Should walls block Hollows, given they have no path-finding?** Recommended: yes, with the
   2 s "walk to the route" rule in 3.1 and rooms kept simple (a pack is always woken from inside
   its own room). If slice A finds Hollows still snag, widen roads before adding real
   path-finding.
2. **Should the Warden grounds get an approach of their own (a last lane of wind before Gale,
   a kiln by Ashmother's door)?** Recommended: not yet. The Warden lane is rebuilding those
   stages now. Offer it to that lane as a 300 px walk-in with one already-learnt element and no
   Hollows, once the duels are played.
3. **Is murk's chill too much harm for the third region?** Recommended: keep it, with the
   quarter floor and the 4 s grace. Without any cost the lamps are scenery. If the played check
   says it nags, lengthen the grace to 6 s before removing the cost.
4. **Does the stray earn its place for one stage?** Recommended: build it last, in slice C. It
   is the only element used once. If slice C runs long, Stormfield 1 works without it (murk and
   lamps on open ground), and the moth can come later.
5. **Fewer Hollows in the late glades (minus 5 to 12 each): is that wanted?** Recommended: yes.
   Cinder Steps and Stormfield glades are 36 to 42 s of unbroken fighting today, the longest in
   the game, and it is what pays for the new beats without lengthening the run.
6. **Do optional side packs make Light uneven between players?** Recommended: accept it, within
   the test's 0.75 to 1.25 band; a fork is only a choice if the ways differ. Side ways carry
   more goods than Light.
7. **Stage sizes now differ (2400 square to 4400 long). Does the camera cope?** Assumed yes,
   because the Ringwright's ground is already a different size, but nobody has checked a tall
   stage. Slice A checks Greenwake 2 (2400 by 2400) first.
8. **Should the High Draught's random fight gusts go, now that lanes exist?** Recommended: keep
   them for now; they are the region's fight twist and the lanes are its road. Look again after
   a played check: two kinds of wind may be one too many for region one.
