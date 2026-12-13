# Gear and crafting

Measurements of crafting as it stands, then the design for round 7 (`craft-r7`, items 1 to 3):
the bench you start and leave, the "you got something" moment, and the gear panel.

Sources: `content/gear.ts`, `content/hearth.ts`, `rules/hearth/actions.ts`, `keepers.ts`,
`selectors.ts`, `sim.ts`, `story.ts`, `print-story.ts`. Measured on `main` at "Round 7 briefs"
with throwaway scripts over the story sim (ideal player; seeds 1, 2, 3 and 7 gave the same
times) and over a settled hearth of six fed, rested keepers.

## 1. Crafting today, measured

### How it works today

- The traveller asks for a piece at its bench. The cost is paid at once. One job per piece.
- A piece needs its maker living at the hearth and its bench built: Twigjack at the sawmill
  (staff 1) or the store shelf (packs), Tumblemoss at a garden bed (cloaks), Kilnback at the
  forge (staff 2 and 3).
- The maker works it at 1 effort a second (half when hungry or tired), **by day only** except
  Kilnback, and only when crafting wins the keeper's choice of work.
- The traveller can stand at the bench and hold: +2 effort a second for as long as the hold
  lasts.
- When the effort is done the level changes at once. A report line says so. Nothing else
  happens on screen.

### Cost and time for each piece

Seconds from asking to done. A day is 300 s; dusk is at 180 s, night at 210 s.

| Piece | What it gives | Cost | Effort | Keeper alone, asked at dawn | Asked at midday | Asked at dusk | Traveller holds, keeper joins | Traveller holds alone (night) |
|---|---|---|---|---|---|---|---|---|
| Staff 1, bound | Strike ×1.15 | 6 wood, 4 fibre | 60 | 65 | 207 | 179 | 23 | 30 |
| Staff 2, forge-lit I | Strike ×1.35 | 4 ingots, 4 wood | 80 | 163 | 110 | 109 | 40 | 40 |
| Staff 3, forge-lit II | Strike ×1.55 | 8 ingots | 130 | 243 | 160 | 249 | 65 | 63 |
| Cloak 1, travelling | Flame 120 | 6 fibre | 60 | 353 | 239 | 179 | 30 | 30 |
| Cloak 2, mosswoven I | Flame 140 | 10 fibre, 6 berries | 90 | 383 | 269 | 209 | 45 | 45 |
| Cloak 3, mosswoven II | Flame 160 | 14 fibre, 2 tonics | 120 | 413 | 299 | 239 | 60 | 60 |
| Pack 1, roomy | Pack holds 6 | 8 wood, 6 fibre | 45 | 50 | 48 | 164 | 18 | 23 |
| Pack 2, deep | Pack holds 8 | 6 wood, 8 fibre, 20 berries | 60 | 65 | 207 | 179 | 23 | 30 |

What the table says:

1. **Standing and waiting is the fast way, by far.** Holding at the bench is 30 to 65 s of
   standing still and beats the keeper by three to twelve times. This is the complaint.
2. **A keeper already at work does not turn to the bench.** Tumblemoss, once planting, keeps
   planting (the 0.15 switch margin), so a cloak asked for at dawn waits a whole day: 353 s for
   60 effort.
3. **Asking late in the day loses the day.** Keepers do not craft at dusk or at night; a staff
   asked for at midday takes 207 s for 60 effort.
4. Kilnback naps after a night shift, so the forge is slow at dawn (163 s for 80 effort).
5. Away on the road the pieces do get made: every job the ideal player leaves running is done
   at the next homecoming.

### When a player can first afford each piece

Ideal player, story sim. "t" is seconds into the day; a homecoming lands at t 60. The story has
seven homecomings, on days 3, 5, 7, 9, 11, 13 and 15.

| Piece | Bench first open | First affordable | Asked | Done | Wait at home |
|---|---|---|---|---|---|
| Staff 1 | Home from the High Draught, day 3, t 87 (sawmill raised) | Same moment, after picking 8 fibre by hand (the store holds 0 fibre on arrival) | t 88 | t 147 | 59 s |
| Cloak 1 | Home from the Greenwake, day 5, t 75 | Same | t 75 | t 135 | 60 s |
| Cloak 2 | Day 5, t 135 | Day 5, t 135 | t 135 | While away, before day 7 | 0 |
| Pack 1 | Home from the Low Fens, day 7, t 109 (shelf level 2 needs hearth level 3) | Same | t 109 | While away, before day 9 | 0 |
| Cloak 3 | Day 7 | Home from Shalefall, day 9, t 61 | t 61 | While away, before day 11 | 0 |
| Pack 2 | Day 9, t 91 | Home from the Cinder Steps, day 11, t 61 | t 61 | t 138 | 77 s |
| Staff 2 | Home from the Cinder Steps, day 11, t 78 (forge raised) | Same | t 78 | t 158 | 80 s |
| Staff 3 | Day 11, t 158 | Home from Stormfield, day 13, t 60 | t 77 | t 249 | 172 s |

Gear at each homecoming (staff / cloak / pack): 0/0/0, 1/0/0, 1/2/0, 1/2/1, 1/3/1, 2/3/2, 3/3/2.
A player who neglects the hearth ends with 0/0/0.

What this says:

1. **No piece exists before the first Warden**, and none can: the first bench needs Twigjack,
   who is met after Warden Gale.
2. **The staff sits at level 1 for four roads** (Greenwake to the Cinder Steps): eight days with
   no change to the thing the player uses most.
3. The first staff needs fibre, the store has none, and nothing says where fibre comes from
   (both cold reviews).
4. The waits at home are 59 to 172 s when the piece is wanted before leaving. With the hold
   gone, they must not turn into waiting for a keeper.

## 2. The bench you start and leave

### The rule

1. **Start it in one short act.** At the bench, pick the piece, **hold for 1.0 s**. The goods
   leave the store, the piece appears on the bench as a pale outline, and the traveller is free.
   The hold is a confirm, not labour: it does not get faster or slower with anything.
2. **The bench works on its own, always.** Every started piece gains effort all day and all
   night, whether the traveller is home or on the road.
3. **A keeper on it makes it faster.** The piece's maker adds its own pace while it is at the
   bench.
4. **Holding at the bench does nothing more.** The "lend a hand" hold is removed. There is no
   way to make a piece faster by standing still.
5. **A fresh job calls its maker.** When a piece is started, its maker turns to the bench at
   once if it is awake and fed (crafting skips the switch margin). No more lost day.
6. **A finished piece counts at once** (as today) and the reveal in section 3 is owed. If the
   traveller is home it plays there and then; if away, it plays at the homecoming.

### Numbers

| Constant | Today | Proposed |
|---|---|---|
| Bench alone | 0 | **0.5 effort a second**, day and night, home or away |
| Maker at the bench | 1 a second (0.5 hungry or tired), day only (Kilnback any hour) | unchanged, added to the bench's own |
| Traveller's hold | +2 a second, as long as held | **removed**; a 1.0 s hold to start |
| Maker turns to a fresh job | only if crafting beats its work by 0.15 | at once |
| Efforts | 60, 80, 130 / 60, 90, 120 / 45, 60 | unchanged |

| Piece | Effort | Bench alone | With its maker | Today, keeper alone (best to worst) |
|---|---|---|---|---|
| Staff 1 | 60 | 120 s | 40 s | 65 to 207 s |
| Staff 2 | 80 | 160 s | 53 s | 109 to 163 s |
| Staff 3 | 130 | 260 s | 87 s | 160 to 249 s |
| Cloak 1 | 60 | 120 s | 40 s | 179 to 353 s |
| Cloak 2 | 90 | 180 s | 60 s | 209 to 383 s |
| Cloak 3 | 120 | 240 s | 80 s | 239 to 413 s |
| Pack 1 | 45 | 90 s | 30 s | 48 to 164 s |
| Pack 2 | 60 | 120 s | 40 s | 65 to 207 s |

Two promises the player can be told, and that these numbers keep:

- **"Start it before you leave and it is ready when you come home."** The slowest piece alone
  is 260 s; the shortest time away is 600 s.
- **"With its keeper it is ready before you leave."** The slowest piece with its maker is 87 s;
  a visit home is one day, 240 s after the homecoming.

A keeper still matters: it is the difference between "this visit" and "next visit", and it is
still what opens levels 2 and 3.

### The first staff, ready by the first homecoming

Today that cannot happen: the bench needs Twigjack and a sawmill. Proposed:

| | Today | Proposed |
|---|---|---|
| Staff 1 cost | 6 wood, 4 fibre | **6 wood** |
| Staff 1 maker | Twigjack | **nobody** (Twigjack still speeds it if home) |
| Staff 1 bench | Sawmill | **The workbench at the store**, there from the first day |
| When | First visit home, 59 s wait | Started on the first evening, before the first road; done 120 s later, while away |

- The opening gains one step after "Pick berries for the road": **`Bind your staff at the
  workbench (hold E)`**. The six wood are the loose branches by the hearthstone that the
  opening already has the player pick up, or six more of them: the build lane counts.
- The player meets Warden Gale with the plain staff, as today.
- **The first homecoming opens with the staff reveal**: `Bound staff. Strike hits for 14, was
  12.` The first thing the hearth ever hands the player is a thing it made while they were
  away. That is the game's loop, shown once, early.
- Fibre is first needed for the travelling cloak, one homecoming later, and the panel says
  where it grows (section 4).

If the opening must not grow by a step, the fallback is: staff 1 keeps its cost of wood only
and the store workbench, and is started on arrival at the first homecoming; with Twigjack on it
it is done in 40 s, before the nest is up. That is "by the end of the first visit", not "by the
first homecoming".

### Test floors this touches

Reported before changing any, as the brief asks. None of the story floors moves; the unit tests
of the hold do.

| Test | Floor today | Effect |
|---|---|---|
| `story.test.ts` | Staff is 1 at the Greenwake homecoming | Holds (staff 2 still needs the forge) |
| `story.test.ts` | Staff at least 2 by Stormfield, 3 at the end; cloak 3; pack at least 1; final flame 160 | Hold; pieces finish earlier or the same |
| `story.test.ts`, `campaign.test.ts` | Slot 2 at level 2 after the Greenwake, slot 3 by Shalefall, slot 4 by Stormfield; tier pacing; no dimming | Hold. A finished piece is 5 warmth; the first staff moves that 5 from day 3 t 147 to day 3 t 60 (28 becomes 33 of 60). To be re-measured, expected no change of level at any homecoming |
| `wardens.test.ts` | Fights use `campaignKits()` | Kits unchanged: staff 0 on the High Draught, 1 from the Greenwake |
| `gear.test.ts` | "Hand help" adds `travellerCraftRate`; "seconds left" with and without the hold | **Rewritten**: the hold is gone; seconds left is effort left over 0.5 or 1.5 |
| `gear.test.ts` | "Finished by its maker over time"; "Kilnback tempers even when pinned" | Times change (bench adds 0.5); the tests read `GEAR_DEFS`, so they need the new rate, not new numbers |
| `gear.test.ts`, `content.test.ts` | Every piece names a maker and a bench that exist | Staff 1 has no maker: the type allows `null` |
| `story.ts` (the sim itself) | Starts at the first homecoming with no job running | Starts with staff 1 running since the first evening |

## 3. The "you got something" moment

One shared moment for: a thing picked up, a gear piece finished, a building finished or built
up, a keeper's trust step, a blessing won or grown, a keeper come home, a hearth level, a ring
returned, a Warden freed. One picture language, four sizes.

**The language.** The thing itself, drawn large, lifted off the ground, turning once, in a
circle of gold rays, with one plate under it that says what it is and the one number that
changed. Then it flies to where it lives. Gold only: nothing in the moment is frost.

### Sizes

| Size | For | Length | The world | Skip |
|---|---|---|---|---|
| S | Goods picked or carried, pack filled, a berry eaten from a full pack | 700 ms | Runs. Input never held | Nothing to skip |
| M | Gear piece finished, building finished or built up, trust step | 2100 ms | Runs. Walking is never held; the plate sits clear of the traveller | Any press after 600 ms |
| L | Blessing won or grown a tier, keeper come home, hearth level, ring returned | 3400 ms | Held (hearth clock stopped). Never during a fight | Any press after 800 ms |
| XL | Warden freed | 5400 ms | The fight is over first: all frost is cleared in the first beat | Any press after 1200 ms |

"Skip" always jumps to the last beat (the fly-home and the number ticking), which takes 300 ms
and cannot be skipped: the player always sees where the thing went.

### Storyboard: size M (a staff finished)

| At (ms) | Drawn | Sound |
|---|---|---|
| 0 | The bench's outline piece fills with colour from the handle up. A gold circle 180 px wide blooms on the bench; the rest of the screen dims by 20% | `buildDone` (class `event`) until a `gearDone` of the same class exists: a struck bell with a rising fourth |
| 150 | The piece lifts 40 px and grows to twice its size. Eight gold rays turn slowly behind it | |
| 450 | It turns once, end over end, and settles upright | A soft `chip` at the settle |
| 600 | The plate fades in under it, two lines: **`Bound staff`** / `Strike hits for 14, was 12`. The "14" is drawn large and gold. From here any press skips | |
| 1800 | The plate fades. The piece shrinks and flies in an arc to the traveller's hand (or shoulders for a cloak, or the pack counter in the HUD) | `haulDrop`, pitched up, as it lands |
| 1950 | Where it landed, the matching HUD number ticks from the old value to the new and pulses gold twice | `confirm` |
| 2100 | Dim lifts. Done | |

### How the sizes differ from M

| Beat | S | M | L | XL |
|---|---|---|---|---|
| Bloom | None. The thing hops 16 px where it is | Gold circle 180 px, dim 20% | Gold circle 320 px, dim 45% | Gold floods out from the broken ring to the screen edge over 600 ms; every frost thing on screen turns to grey ash as the edge passes it |
| The thing | Its icon, at HUD size | Drawn at 2× | Drawn at 3×, centre screen | The Warden, kneeling, at 2×, the ring in two halves above; then the ring halves fall and turn warm |
| Rays | None | 8, slow | 12, slow, with drifting motes | 16, and the region's sky clears behind them |
| Plate | A chip beside the HUD counter: `3 berries` | Name, and one number line | Name, one number line, one "what now" line | Three lines, one at a time, 1100 ms each |
| Sound | `gatherDone` (not an event) | `buildDone` / `gearDone` (`event`) | `rankUp` for a hearth level, `befriended` for a keeper, the blessing's own cast sound after the bell for a blessing (`event`) | `wardenFreed` (`event`), music drops to the home theme |
| Fly-home | Icon arcs to the HUD counter, counter ticks | To the traveller or the HUD | To its slot, its nest, or out along the edge of the light | The light rolls down the road on the map as the page turns |

Plate lines for each kind (the number line is always "new, was old"):

| Kind | Line 1 | Line 2 | Line 3 (L and XL) |
|---|---|---|---|
| Gear | Bound staff | Strike hits for 14, was 12 | |
| Building | Sawmill | Twigjack can cut wood here | |
| Building built up | Garden bed, level 2 | Grows 3 berries a day, was 2 (the real numbers) | |
| Blessing | Gale Step | A fast dash that cuts every Hollow you pass through | Set it at the hearthstone |
| Blessing tier | Gale Step II | Cuts for 26, was 18 | |
| Keeper home | Twigjack | Hauls for the hearth. Lends Gale Step | Twigjack needs a nest |
| Hearth level | Hearth level 3 | The light reaches further: room for 3 more buildings | (see `hearth-space.md`) |
| Warden freed | Warden Gale is free | The High Draught is warm again | Someone is waiting in the meadow |

### More than one at once

At a homecoming several can be owed. They play after the report page is closed, largest first,
at most three; the second and third play at 60% length; any others share one last plate
(`And also: Roomy pack, Sawmill level 2`). A press skips one, a held press (500 ms) skips all.

### Never in a fight

S plays anywhere. M, L and XL play only at the hearth, in the meadow, or after a stage's last
Hollow is broken. Anything earned during a fight is owed until then.

## 4. The gear panel

One panel, opened at any bench or from the hearthstone, always showing all three pieces. The
same words appear in the road HUD's gear chip and under "You carry" on the map: the name of the
level and the "now" line, nothing else.

### The exact lines

Numbers are what the player sees elsewhere: flame is the number on the lantern bar, the pack
is the number on the pack counter, and strike is the number that pops off a Hollow when a
swing lands (see the open question: today no number pops).

| Piece and level | Name | "Now" line | "Next" line, shown on the level before |
|---|---|---|---|
| Staff 0 | Untempered staff | Strike hits for 12 | |
| Staff 1 | Bound staff | Strike hits for 14 | Strike hits for 14, was 12 |
| Staff 2 | Forge-lit staff I | Strike hits for 16 | Strike hits for 16, was 14 |
| Staff 3 | Forge-lit staff II | Strike hits for 19 | Strike hits for 19, was 16 |
| Cloak 0 | No cloak | Flame 100 | |
| Cloak 1 | Travelling cloak | Flame 120 | Flame 120, was 100 |
| Cloak 2 | Mosswoven cloak I | Flame 140 | Flame 140, was 120 |
| Cloak 3 | Mosswoven cloak II | Flame 160 | Flame 160, was 140 |
| Pack 0 | Small pack | Pack holds 4 | |
| Pack 1 | Roomy pack | Pack holds 6 | Pack holds 6, was 4 |
| Pack 2 | Deep pack | Pack holds 8 | Pack holds 8, was 6 |

Strike numbers are the first swing, rounded (12 × 1.15, 1.35, 1.55 = 13.8, 16.2, 18.6). The
third swing is 20, 23, 27, 31 and is not shown: one number per piece.

State lines, one per row, in place of the button when it cannot be pressed:

| State | Line |
|---|---|
| Can start | Button: `Hold to start` (with the key or a touch target) |
| Short of goods | `Needs 4 more fibre` and, the first time fibre is short: `Fibre grows as reeds at the meadow's edge` |
| Bench not built | `Needs a forge. Kilnback can raise one` |
| Maker not home | `Needs Tumblemoss at the hearth` |
| Bench not built up | `Needs the store shelf at level 2` |
| Being made, maker on it | `Kilnback is on it. Ready in about 1 minute` |
| Being made, bench alone | `The bench is working. Ready by nightfall` or `Ready when you come home` |
| Done, top level | `As good as it gets` |

Time words, never seconds: under 90 s `about 1 minute`; under 150 s `about 2 minutes`; done
before today's dusk `by nightfall`; else `by morning`; if the traveller would be away by then,
`when you come home`.

Panel lead, under the title: `Start a piece and leave it. The bench works while you are away.`

### Wireframe at 1280 × 720

```
+--------------------------------------------------------------------------------+
| The workbench                                                          [X] Esc |
| Start a piece and leave it. The bench works while you are away.                |
+--------------------------------------------------------------------------------+
| [staff ]  Bound staff                ->   Forge-lit staff I                    |
| [ 96px ]  Strike hits for 14              Strike hits for 16, was 14           |
| [ art  ]                                  [ingots 2/4] [wood 9/4]              |
|                                           Needs 2 more ingots                  |
+--------------------------------------------------------------------------------+
| [cloak ]  Travelling cloak           ->   Mosswoven cloak I                    |
| [ art  ]  Flame 120                       Flame 140, was 120                   |
|                                           [fibre 12/10] [berries 16/6]         |
|                                           [  Hold to start  E  ]               |
+--------------------------------------------------------------------------------+
| [pack  ]  Small pack                 ->   Roomy pack                           |
| [ art  ]  Pack holds 4                    Pack holds 6, was 4                  |
|                                           [=====>      ] The bench is working. |
|                                           Ready when you come home             |
+--------------------------------------------------------------------------------+
```

- Panel 880 × 520 px, centred. Three rows of 136 px; title band 72 px.
- Left third: the piece as it is now, drawn at 96 px, its name (20 px), its "now" line (16 px).
- An arrow, then the right two thirds: the next level's name, its "next" line with the new
  number in gold, cost chips (have / need; a chip short of goods is outlined, not red, and never
  frost), then either the button, the state line, or the progress bar with its time words.
- The row whose bench the traveller is standing at has a gold left edge and holds focus.
- At the top level the right side is one line: `As good as it gets`.

### Wireframe at 667 × 375

```
+---------------------------------------------------------------+
| The workbench                                             [X] |
+---------------------------------------------------------------+
| [staff] Bound staff -> Forge-lit staff I                      |
| [56px ] Strike hits for 16, was 14     [ingots 2/4][wood 9/4] |
|         Needs 2 more ingots                                   |
+---------------------------------------------------------------+
| [cloak] Travelling cloak -> Mosswoven cloak I                 |
| [56px ] Flame 140, was 120         [fibre 12/10][berries 16/6]|
|         [        Hold to start        ]                       |
+---------------------------------------------------------------+
| [pack ] Small pack -> Roomy pack                              |
| [56px ] Pack holds 6, was 4            [=====>    ]           |
|         The bench is working. Ready when you come home        |
+---------------------------------------------------------------+
```

- Panel 635 × 343 px (16 px margins), title band 40 px, no lead line (it shows once as a
  toast the first time the panel opens). Three rows of 101 px.
- One line carries both names. The "now" line is dropped: the "next" line already says "was".
  At the top level the row reads `Forge-lit staff II` / `Strike hits for 19. As good as it gets`.
- Text 14 px, names 16 px. The button is 44 px high and 300 px wide: a touch target.
- Cost chips sit right-aligned on the number line; if they do not fit (three goods) they wrap
  to the third line and the state line moves under them, the row growing by 20 px and the
  panel scrolling. Only the deep pack has three goods.

### The same words elsewhere

| Place | Shows |
|---|---|
| Road HUD gear chip | `Bound staff · 14` beside the strike button; `Flame 120` on the lantern bar; `Pack 3 of 6` |
| Map, "You carry" | `Bound staff: Strike hits for 14` / `Travelling cloak: Flame 120` / `Roomy pack: Pack holds 6` |
| Homecoming report | `Your bound staff is ready.` (the maker's name is added when one worked on it: `Kilnback finished your forge-lit staff.`) |

## 5. Open questions

1. Does the opening gain the "bind your staff" step, or is the first staff started on arrival
   at the first homecoming (the fallback)?
2. "Strike hits for 14" is only felt if a number pops when a swing lands. Today none does. Add
   a small gold number on each landed swing (a road-lane change), or word the staff another way?
3. A finished piece counts at once even if the reveal has not played. The other choice is that
   it waits on the bench to be taken; that adds a state and a way to leave without it.
4. Should the bench work at night at the same 0.5? It keeps the two promises simple. A slower
   night rate would need the time words to know about it.
