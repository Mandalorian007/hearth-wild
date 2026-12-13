# Room at the hearth

Measurements of the meadow as it stands, then the cure for round 7 (`space-r7`) with numbers,
cheapest first, and the words and pictures that tell a player how the light grows.

Sources: `content/hearth.ts`, `content/buildings.ts`, `rules/hearth/core.ts` (`canPlace`,
`warmRadius`, `inHearthLight`, `suggestSpot`), `rules/hearth/story.ts`. Measured on `main` at
"Round 7 briefs" with throwaway scripts; story numbers are the ideal player, seed 7.

## 1. The ground rules today

- The meadow is 25 by 15 cells of 150 px: 375 cells. The hearthstone is at the middle.
- The light is a circle: **640 px at level 1, plus 60 px a level**, plus up to 280 px while
  Kilnback kindles.
- A building may be planned anywhere free. It counts as **lit when its middle is inside the
  circle**. Unlit, a Hollow can snuff the goods waiting there at night.
- Never free: the hearthstone clearing (4 by 4, 16 cells), the road (2 cells wide, from one row
  below the middle to the bottom edge), nine wild patches (1 cell each), and the store (2 by 2).
- Footprints: nest 1×1; trough 2×1; store shelf, garden bed, still, dynamo, mending bench 2×2;
  sawmill, quarry, forge 3×2.
- A building cannot be moved once raised.

## 2. The bare meadow, level by level

A cell is lit when its middle is in the circle. No kindling.

| Level | Warmth needed | Radius (px) | Radius (cells) | Lit cells | Hearthstone | Road | Store | Wild patches | Free lit cells |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 640 | 4.3 | 52 | 16 | 4 | 4 | 0 | 28 |
| 2 | 60 | 700 | 4.7 | 68 | 16 | 6 | 4 | 0 | 42 |
| 3 | 150 | 760 | 5.1 | 80 | 16 | 6 | 4 | 0 | 54 |
| 4 | 280 | 820 | 5.5 | 88 | 16 | 6 | 4 | 1 | 61 |
| 5 | 400 | 880 | 5.9 | 112 | 16 | 8 | 4 | 1 | 83 |
| 6 | 500 | 940 | 6.3 | 120 | 16 | 8 | 4 | 2 | 90 |
| 7 | 640 | 1000 | 6.7 | 140 | 16 | 10 | 4 | 3 | 107 |
| 8 | 800 | 1060 | 7.1 | 156 | 16 | 10 | 4 | 3 | 123 |

- At level 1 **under half of the light is free**: 24 of 52 lit cells are the hearthstone, the
  road and the store.
- A level adds 8 to 24 lit cells, unevenly, because of how a circle crosses a grid: level 3 to
  4 adds 8, level 4 to 5 adds 24.
- The meadow is 7.5 cells from the hearthstone to its top and bottom edges. The light never
  reaches them (7.1 cells at level 8), and the outer five columns on each side are never lit.

## 3. What a player owns, and what is left, at each homecoming

The state the player walks into at each homecoming: last visit's buildings stand, and this
homecoming's new keeper needs a nest and its worksite. The ideal player places every building as
close to the hearthstone as it will go, so these are **best-case** numbers; a real player who
spreads out has fewer.

"Spots" counts distinct legal places for the next worksite: **lit** (middle in the light, the
rule's own test) / **wholly lit** (every cell of it in the light, which is what the eye judges)
/ **at once** (how many could stand side by side) / **left for a second** (lit spots left for
another of the same size after the first is placed: worst case to middle case).

| Home from | Level | Radius | Lit cells | Hearthstone, road, wild | Owns (cells) | Free lit cells | Next worksite | Lit | Wholly lit | At once | Left for a second |
|---|---|---|---|---|---|---|---|---|---|---|---|
| High Draught | 1 | 640 | 52 | 20 | Store (4) | 28 | Sawmill 3×2 | 16 | 2 | 6 | 9 to 13 |
| Greenwake | 2 | 700 | 68 | 22 | Store, nest, sawmill (11) | 35 | Garden bed 2×2 | 22 | 10 | 8 | 16 to 17 |
| Low Fens | 3 | 760 | 80 | 22 | Store, 2 nests, sawmill, 2 garden beds, trough (22) | 36 | Still 2×2 | 16 | 4 | 8 | 9 to 14 |
| Shalefall | 4 | 820 | 88 | 23 | Store, 3 nests, sawmill, 3 garden beds, trough, still (31) | 34 | Quarry 3×2 | 11 | **0** | 5 | 7 to 8 |
| Cinder Steps | 5 | 880 | 112 | 25 | Store, 4 nests, sawmill, 3 garden beds, trough, still, quarry (38) | 49 | Forge 3×2 | 18 | 3 | 7 | 13 to 15 |
| Stormfield | 6, kindled | 1099 | 164 | 30 | The above, a fifth nest, forge (45) | 89 | Dynamo 2×2 | 64 | 40 | 21 | 55 to 58 |
| Ringworks | 7, kindled | 1159 | 184 | 33 | The above, a sixth nest, dynamo (50) | 101 | Mending bench 2×2 | | | | |

A nest (1×1) always has as many spots as there are free lit cells.

What the table says:

1. **The room does not grow for three homecomings.** Free lit cells are 35, 36, 34 at levels 2,
   3 and 4 while the buildings go from 11 cells to 22 to 31. Each new ring of light is eaten by
   that homecoming's buildings. This is "cramped after the second keeper", measured: after
   Tumblemoss comes home the count stops moving.
2. **The quarry is the pinch.** At level 4 there are 11 places for it, and in **none** of them
   is the whole quarry in the light: every one hangs over the edge. The rule calls them lit; the
   picture does not.
3. **The first worksite is nearly as tight.** The sawmill at level 1 has two places that sit
   wholly in the light.
4. **Kilnback fixes it by accident.** From the forge on, kindling adds 150 px or more and the
   count jumps to 89. The squeeze is the first five homecomings.
5. Nothing ever stands outside the light for the ideal player, so the Hollow's snuffing never
   bites for a tidy player and bites hard for one who was not told where the edge is.

## 4. The cure, cheapest first

### 4.1 A larger circle (two numbers)

**Proposed: 700 px at level 1, plus 80 px a level** (`warmBase` 640 to 700, `warmPerRank` 60 to
80). Kindling unchanged.

Bare meadow:

| Level | Radius today | Free lit today | Radius proposed | Lit cells | Free lit proposed |
|---|---|---|---|---|---|
| 1 | 640 | 28 | 700 | 68 | 42 |
| 2 | 700 | 42 | 780 | 88 | 61 |
| 3 | 760 | 54 | 860 | 112 | 83 |
| 4 | 820 | 61 | 940 | 120 | 90 |
| 5 | 880 | 83 | 1020 | 148 | 115 |
| 6 | 940 | 90 | 1100 | 164 | 130 |
| 7 | 1000 | 107 | 1180 | 188 | 151 |
| 8 | 1060 | 123 | 1260 | 208 | 168 |

The story, same buildings in the same places:

| Home from | Level | Free lit: today | Proposed | Next worksite | Lit spots: today | Proposed | Wholly lit: today | Proposed | At once: today | Proposed | Left for a second, proposed |
|---|---|---|---|---|---|---|---|---|---|---|---|
| High Draught | 1 | 28 | 42 | Sawmill | 16 | 24 | 2 | 5 | 6 | 7 | 15 to 19 |
| Greenwake | 2 | 35 | 54 | Garden bed | 22 | 37 | 10 | 22 | 8 | 14 | 28 to 32 |
| Low Fens | 3 | 36 | 65 | Still | 16 | 32 | 4 | 22 | 8 | 15 | 24 to 28 |
| Shalefall | 4 | 34 | 63 | Quarry | 11 | 32 | 0 | 7 | 5 | 11 | 23 to 27 |
| Cinder Steps | 5 | 49 | 81 | Forge | 18 | 39 | 3 | 17 | 7 | 12 | 29 to 33 |
| Stormfield | 6 | 89 | 127 | Dynamo | 64 | 85 | 40 | 67 | 21 | 27 | 76 to 79 |

- Free lit cells now climb at every homecoming but one (65 to 63 at Shalefall), and the pinch
  goes from 11 places with none wholly lit to 32 places with 7.
- "Real choices for the next two buildings": after any first placement at least 15 lit places
  are left for a second of the same size, at every point.
- The circle reaches the meadow's top and bottom edge between levels 6 and 7 (1125 px). From
  there the light grows only east and west. That is honest and reads fine, but it is why the
  numbers should not go higher: 760 plus 90 a level was measured too (free lit 54, 60, 72, 88,
  103; quarry 49 places) and reaches the edge at level 5.
- One optional nudge: level 4 adds only 7 free cells because of the grid. A radius of 960 at
  level 4 (not 940) makes it 11. That needs a radius per level in place of two numbers; not
  worth it alone.
- **Touches:** `building.test.ts` "widens with rank and with kindling" reads the constants and
  holds. "Suggests a free, lit spot" holds. The night tests place their dark worksite at the far
  corner (11.5 cells out), still dark. The story and campaign floors do not read the radius. The
  scene draws from `warmRadius` and follows. To re-measure: nights with a worksite just outside
  the old edge are now safe, so the neglectful story may lose fewer goods.

### 4.2 Buildings can be moved (one action)

Moving frees no cells. It takes the cost out of an early bad choice, which is what turns "11
places" into a trap: a sawmill dropped in the wrong place at level 1 blocks the quarry at
level 4 for good. The brief asks for it in any case.

- **Rule:** `moveBuilding(uid, x, y)`: the same test as `canPlace`, not counting the building
  itself. No cost, no time, any number of times. Goods waiting in it go with it. A keeper
  working there stops, walks to the new place and carries on. The store and nests move too. The
  hearthstone does not.
- **Act:** stand at a building, open its panel, `Move it`. The building lifts onto a gold
  outline and is carried exactly like a new plan (the same ghost, the same confirm). Where it
  stood shows a dotted outline until it is set down. Cancel puts it back.
- **Lines:** button `Move it`; while carrying `Walk to carry the sawmill. Set it down anywhere
  free`; on setting down `The sawmill stands here now`; first time a second worksite is blocked
  `No room? Any building can be moved`.

### 4.3 Earlier levels (not recommended)

Lowering the warmth needed for each level is worth exactly one row of the bare table (7 to 22
free cells), less than 4.1 gives, and blessing slots open at levels 2, 4 and 6: the campaign
floors hold slot 2 after the Greenwake, slot 3 by Shalefall and slot 4 by Stormfield. Moving
levels moves those. Leave `RANK_AT` alone.

### 4.4 A lantern post that lights its own circle (a new building; next, if wanted)

One post, placed by the search at the best free cell on the edge of the light:

| Home from | Free lit: today | With a post of 300 px | With a post of 450 px | Next worksite, lit spots: today | 300 px | 450 px | Wholly lit: today | 450 px |
|---|---|---|---|---|---|---|---|---|
| High Draught | 28 | 37 | 47 | 16 | 17 | 24 | 2 | 7 |
| Greenwake | 35 | 42 | 52 | 22 | 24 | 33 | 10 | 17 |
| Low Fens | 36 | 44 | 53 | 16 | 21 | 31 | 4 | 13 |
| Shalefall | 34 | 43 | 53 | 11 | 13 | 21 | 0 | 4 |
| Cinder Steps | 49 | 56 | 66 | 18 | 20 | 26 | 3 | 7 |

- A 300 px post (2 cells) adds about 8 free cells and almost no places: a 3×2 building does not
  fit inside it. **A post must be 450 px (3 cells)** to be worth having; then one post is worth
  a little less than the larger circle of 4.1.
- Both together (4.1 and one 450 px post): free lit 59, 72, 82, 80, 95; quarry 41 places, 14
  wholly lit.
- What it adds that the circle cannot: **the player chooses which way the hearth grows.** That
  is a real building choice, and it suits the east and west of the meadow that the circle never
  reaches.
- Proposed if built: `lanternPost`, 1×1, 4 wood and 2 stone, effort 20, lights 450 px around
  itself. It must itself stand in the hearthstone's own light (no chains of posts). One at
  level 2, two at level 4, three at level 6. A spot is lit if its middle is in the hearthstone's
  circle or any post's. It does not count for the Hollow turning back; it only makes its ground
  lit. Called a lantern post, not a lamp: the lamps are the dynamo's.
- Cost: a new building kind, its art, `canPlace` and `inHearthLight` reading posts, the light
  drawn as a union of circles, and one more thing to explain. Do it after 4.1 and 4.2 have been
  played.

### 4.5 Smaller footprints (not recommended)

Making the sawmill, quarry and forge 2×2 was measured: sawmill 16 places to 24, quarry 11 to
20, forge 18 to 25, and nothing at the still (16). It costs three redrawn buildings and their
keepers' standing places, helps half the pinch points, and makes the worksites read the same
size as a garden bed.

### Recommendation

**4.1 and 4.2 this round.** Two constants and one action take the worst point from 11 places
(none wholly lit) to 32 (7 wholly lit), and nothing placed is ever final. Hold 4.4 as the next
step if a played check still finds it tight, or if the PM wants the "which way do I grow"
choice for its own sake.

## 5. The words and pictures that say how the light grows

### The edge is an edge

- **The line.** A warm gold line, 5 px, runs round the light at exactly `warmRadius`. It
  breathes slowly (width 4 to 6 px over 3 s). Inside it the ground has its full colour. Outside
  it the ground is 35% darker and greyer. Not blue, not frost: the dark is not harm, it is only
  not yet home.
- **The same line everywhere.** Today the scene draws its warm ground at the radius plus 120 to
  130 px (`scenes/hearth/world.ts`), wider than the rule's circle. The line is the rule; the soft glow may spill past it but the line is where
  "lit" ends.
- **Kindling** pushes the line out and a second, thinner line stays at the unkindled radius, so
  the player sees what is lent and what is theirs.

### While placing or moving a building

- Lit cells show a faint gold dot at each corner. Cells outside the light show none. The grid
  is the picture of the rule.
- A thin dotted ring shows **where the edge will be at the next level**, with a small tag at
  its top: `Level 3`. Only in build mode and during a level-up.
- The ghost is gold when its place is free and lit. It is grey, with the part outside the light
  drawn darker, when its middle is outside. It is outlined in dark brown with a small "no"
  mark when the place is not free. Never frost.
- A gold arrow on the ground points from a grey ghost to the nearest free lit place for that
  building (`suggestSpot`), and that place shows a gold outline. "Or put it there" has a there.

### Lines

| When | Line |
|---|---|
| Ghost on a free, lit place | `In the light. Set it down` |
| Ghost outside the light, a later level reaches it | `Not enough light here. Raise the hearth to level {n}, or put it there` |
| Ghost outside the light, no level reaches it | `The light never reaches this far. Put it there` |
| Set down outside the light anyway (confirm) | `Outside the light. A Hollow can snuff what waits here at night` |
| Ghost on the road | `The road runs here` |
| Ghost on the hearthstone clearing | `The hearthstone needs this ground` |
| Ghost on a building | `The {building} stands here. It can be moved` |
| Ghost on a wild patch | `{Goods} grow here` (`Reeds grow here`) |
| Ghost off the meadow | `The meadow ends here` |
| Warmth bar | `Warmth {have} of {need} for level {next}` (kept) |
| Warmth bar, second line in build mode | `Level {next} lights {n} more cells` |
| Level up, plate line 1 | `Hearth level {rank}` |
| Level up, plate line 2 | `The light reaches further: room for {n} more buildings` |
| Level up, when {n} is under 2 | `The light reaches further` |
| A building raised outside the light, first dusk | `The {building} stands in the dark. Move it into the light, or raise the hearth` |

`{n}` in "room for {n} more buildings" is the gain in free lit cells divided by 4 (a 2×2
building), rounded down. With 4.1 on a bare meadow that is 4, 5, 1, 6, 3, 5, 4 for levels 2 to
8; with buildings standing it is counted from the real state. `{n}` in "raise the hearth to
level {n}" is the first level whose circle holds the ghost's middle. Both need one small
selector each in `rules/hearth/selectors.ts` (`roomGained`, `levelThatLights`), pure and
tested.

`Something is in the way.` is retired: every blocked place says what is in the way.

### The level-up is a moment

Size L of the shared moment (`gear-and-craft.md`, section 3), 3400 ms, the hearth clock held,
skippable after 800 ms.

| At (ms) | Drawn | Sound |
|---|---|---|
| 0 | The hearthstone's flame stands up tall. The screen dims 45% outside the light | `rankUp` (class `event`) |
| 300 | The camera pulls back until the whole new circle is on screen | |
| 500 | The gold edge line rolls outward from the old radius to the new over 900 ms. Each cell it passes lights its corner dots, ring by ring, and the ground behind it takes its colour | A soft rising tick for each ring of cells (`chip`, pitched up each time) |
| 1400 | The plate: `Hearth level 3` / `The light reaches further: room for 5 more buildings`. The newly lit cells pulse gold twice | |
| 2600 | If this level opens a blessing slot or a building, a third line: `A second blessing slot is open` or `You can build a still` | |
| 3100 | The camera returns to the traveller. The next level's dotted ring shows for 2 s with its tag, then fades | |
| 3400 | Clock runs again | |

If the level comes while the traveller is away, the moment is owed and plays at the homecoming
after the report page, like any other.

## 6. Open questions

1. 700 plus 80 a level, or the more generous 760 plus 90 that fills the meadow's height by
   level 5?
2. The lantern post: build it now for the "which way do I grow" choice, or hold it until the
   larger circle and moving have been played?
3. Should "lit" stay "the middle is in the light", or become "every cell is in the light"? The
   picture and the rule disagree today at the edge. The stricter rule is truer to the eye but
   cuts the places (quarry at level 4 under 4.1: 32 to 7). This page keeps the middle rule and
   draws the ghost's dark part honestly.
4. Moving a building is free and instant here. A cost (even a few seconds) would bring back the
   fear of placing.
