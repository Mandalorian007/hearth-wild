# Art direction

**The reference is the pitch artifact**: open [pitch-demo.html](pitch-demo.html) in a browser and read its `<script>`. Its Canvas2D drawing code *is* the style guide: the game ports it, it does not reinterpret it. All art is procedural (drawn by code at boot); no image files.

## The look
- **A picture book.** Painted flat shapes with a slightly darker underside dab, a few lighter dabs, and a **hand-inked wobbly outline** (ink `#2a2130`, round caps/joins). Lines "boil": the jitter seed changes about 3 times a second (three baked variants per sprite), so the whole page breathes like hand-drawn animation. Honour reduced motion: hold one variant.
- **Characters** are drawn feet-at-origin, chunky, readable at a glance by silhouette and element colour. Ports of `hero, kiln, moss, grub, twig, pail, moth, hollow, wright` are canonical. New characters (Wardens, Hollow variants, the Ringwright's companion) are drawn in the same hand: same helpers, same proportions, same line weight.
- **Props:** `tree, deadTree, hut, hearth, flame, forge, garden, quarry, dynamo, lamp, mill, chestP, nest, trough`, plus what the design adds (still, mending bench, berry bush, road sign, wicks, store shelf).
- **Ground:** `ground()` painted backdrops in three palettes: DUSK (home), GOLD (freed/meadow), BLIGHT (regions before they are freed). Each region tints BLIGHT toward its element; a freed stage washes to GOLD.

## Light (the rule of the book)
The scene is painted, then **multiplied by a light map**: an ambient gradient (AMB_DAY / AMB_DUSK / AMB_GOLD / AMB_NIGHT presets) plus additive radial lights, then grain and a vignette.

- **Warm lights** (lantern gold `#f2b54a`, glow `#ffd983`): the lantern, hearthstone, forge, lamps, blessings, anything interactable or safe.
- **Cold lights** (frost `#bfeee6`): Hollows' hearts, the Ringwright, Wardens' rings, wicks, every enemy telegraph. **Frost is used for nothing else, anywhere, including UI.**
- Element glows (RGB): leaf 170,214,120 · water 120,190,215 · stone 200,190,170 · fire 255,150,90 · spark 255,226,130 · wind 185,228,208. These are warm-family accents for blessings and keepers' embers.
- Blessings on the ground: `bands`: four concentric dashed elliptical rings under the traveller, one per carried blessing, in its element colour.

## Palette
Dusk `#3b3350` · Sage `#6f8256` · Ochre `#b99766` · Parchment `#e6d5ae` · Lantern `#f2b54a` (glow `#ffd983`) · Frost `#bfeee6` · page background `#2a2433` · text on dark `#eadcbd` · ink `#2a2130`.
Keeper colours: Tumblemoss `#7d9a4e`, Pailican `#4f8fa3`, Grubble `#9a8f80`, Kilnback `#d9623a`, Glimmoth `#e8c14a`, Twigjack `#a9c7b8`.

## UI
Parchment chips and notes: irregular border radii (e.g. `255px 15px 225px 15px / 15px 225px 15px 255px`), 2px ink border, small offset ink shadow, never pure rectangles. Display type *IM Fell English* italic; body *Alegreya Sans*. Fonts must not be fetched from a third party at runtime: bundle open-licensed font files in the repo if licensing allows (both are SIL OFL), else use the fallback stacks `'IM Fell English', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif` and `'Alegreya Sans', 'Gill Sans', 'Trebuchet MS', sans-serif`.

## Motion
Gentle: idle bobs, fireflies, hearth smoke, hearts when a keeper is happy, "zz" when asleep, a flare when a blessing is called, a warm wash when a stage is freed. Screen shake is small and optional (settings). Reduced motion: no boil, no shake, no parallax drift.

## Truth
A visual must never lie about a rule (CLAUDE.md). The lantern circle shrinks exactly with flame. Telegraph shapes are exactly the hit area. A dimmed blessing looks dimmed everywhere it appears. The trust ring's radius is the trust value.
