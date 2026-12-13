# Workstream: plates (wave 2, art follow-up)

Read `_common.md`, `_wave2.md`, art-direction.md, `art.md` Log, `story-audio.md` Log (plate ids),
`docs/design/pitch-demo.html` (the plates' own drawing code).

## Goal
The book's pictures, and a lighter atlas.

## Owns
`games/hearthwild/art/**` (+ tests), `scenes/_dev/gallery.ts`.

## Deliverables
1. Story plates: `ctx.art.storyPlate(id)` returns a canvas element for **every** id in
   `PLATE_IDS` of `content/lines/story.ts` (21 plates; the pitch's own compositions ported
   faithfully, the rest composed in the same hand from the existing painters and light code).
   Warm light for home, frost only for harm. Cached; cheap to make (lazy, one at a time).
   A coverage test: every story plate id has a painter.
2. `ctx.art.titleCover()` in the shape `scenes/title/title-scene.ts` looks for (read its seam
   comment): the hearth at dusk, alive (flicker, motes, boil), cheap, honouring reduced motion.
3. Atlas memory: three 4096² pages (~200 MB) is too much for an integrated GPU. Cut it to at most
   ~90 MB without visible loss at 1080p: per-sprite bake scale by on-screen size, fewer boil
   frames for large static props, bake big rare sprites (Kilnback's Hollow, the Ringwright) at the
   size they are drawn. Report before/after and bake time.
4. Known gaps from the art Log: the horizon strip should slide with the camera (parallax); idle
   loops that visibly pop; warm light on blight ground should read gold, not cream; the `zz`
   glyph uses the bundled display face (`ui/theme.ts` `FONT_DISPLAY`).
5. Gallery: a `plates` page showing all story plates with ids; two draggable lights (warm, cold)
   on the lights page.
6. Do not change the Stage's public API (scene agents are building on it now). Additive only;
   list additions in your Log.

## Done when
`pnpm check` and `pnpm build` pass; screenshots of every plate in
`docs/design/screens/local/plates-*.png` reviewed by you cold; Log written.

## Log

### Landed
- **Story plates.** `ctx.art.storyPlate(id)` returns a `<canvas>` for every id in `PLATE_IDS` of
  `content/lines/story.ts` (22 painters in `art/painters/plates.ts`; `art/plates.test.ts` checks
  the coverage, that each paints with finite numbers, and that home plates carry no cold light).
  Painted on first use at 2 px per unit, the last four kept. The canvas is styled
  `object-fit: cover` with a per-plate focus, so it fills the story page's plate box.
  Unknown ids return `null` (and warn in dev).
- **Title cover.** `ctx.art.titleCover()` → `{ update(dt), render(frame), dispose() }`
  (`art/cover.ts`): the hearth at dusk on the Stage, sky behind the title, the menu column
  (x 38–62 %) left to ground and glow, the traveller and hearthstone to the left, Kilnback and
  the forge to the right, one Hollow at the far edge. Flicker, breathing hearthstone, smoke,
  embers, motes, fireflies, boiling ink. Still under "Less motion" (reads `stage.reducedMotion`
  or the `data-reduced-motion` attribute the shell sets). No per-frame allocations.
- **Atlas memory.** Before: 3 pages (4096×3940, 4096×3976, 4096×4016), 186 MB of texture
  (and the same again in page canvases), bake 0.88–1.15 s. After: 2 pages (4096×3984,
  4096×840), **75 MB**, plus one on-demand "bank" page that is 3–16 MB in play (one region's
  Warden and Hollow), bake **0.44–0.85 s**. How:
  - most sprites bake at 2.5 px per unit (was 3); Kilnback and the Brute at 2;
  - buildings and trees keep two boil frames, fire and wheel cycles four, plan ghosts three;
  - the keepers' Hollows, the Wardens and the Ringwright are no longer baked at boot: they are
    painted into the bank page the first time they are drawn (they appear one frame later), or
    ahead of time with `stage.prepare(ids)`. The bank keeps what was drawn in the last 20 s,
    aims to stay under 4096×1024, and never evicts a figure that is on stage;
  - release builds free the page canvases after upload (the dev gallery still shows them).
- **Art gaps.** The horizon strip wraps and slides at 0.12 of the camera (identical at camera
  x 0). Slow boil loops play there-and-back, so breaths no longer jump at the loop. Under a cold
  ambient the light map leans harder to a light's own hue, so warm light on blight ground is
  gold. The sleeping `z` is set in IM Fell English (the bake waits for the face, 1.5 s at most).
- **Gallery.** `?scene=gallery&page=plates` (key 9; `&plate=<id>` for one) shows every story
  plate with its id. The lights page has a warm and a cold light to drag
  (`&warm=x,y&cold=x,y`).
- **Map without numerals** (PM note): plate id **`mapBare`**, for both `ctx.art.plate('mapBare')`
  and `stage.plate('mapBare')`.

### API additions (nothing removed or changed)
- `Art.storyPlate(id): HTMLCanvasElement | null`, `Art.storyPlateIds(): string[]`,
  `Art.titleCover(): TitleCover`; exports `storyPlateIds`, `StoryPlateSpec`, `TitleCover`.
- `Stage.prepare(ids: readonly string[]): void`.
- Plate id `mapBare` (`PLATE_IDS`, `PlateId`). Extra story plate ids beyond the story's own:
  `wardenAndHollow.lowFens`, `wardenAndHollow.shalefall`.
- `PaintOpts.warm` (a Hollow painted gold), `.cold` (the traveller's lantern gone frost; cold
  ending only), `.offer` (hand held out). `PlateSpec.W`, `renderSpec(spec, width, t)`,
  `skyBandWrap`, `parchmentMap(W, H, numerals = true)`.
- `SpriteDef.lazy`, `Atlas.bank`, `AtlasSprite.lazy/ready/used` (internal to art).

### Behaviour changes to know about
- A lazy sprite (`hollow.<keeper>`, `warden.<element>`, `ringwright`) drawn without
  `stage.prepare` is missing for its first frame. `stage.has(id)` is still true for them.
- Building poses have fewer frames (`idle`/`work` 2 or 4, `plan` 3); pose names are unchanged.

### Requests
- Shell: set `ctx.art.stage.reducedMotion = ctx.settings.reducedMotion` when settings apply
  (`game/ctx.ts`). Today only the gallery sets it; the cover works around it by reading the
  `data-reduced-motion` attribute.
- Expedition, befriend and ending scenes: call `ctx.art.stage.prepare([...])` with the region's
  Warden and Hollow (or `ringwright`) while the scene loads.
- Map scene: switch to `mapBare`.

### Open
- Sprites are 1.2 screen pixels per texel at full-screen 1080p (1:1 in a 1600-wide window). I
  compared crops at 1920×1080 and could not see the difference under the grain; a 1440p or 4K
  display will show softer ink than before.
- With several big figures on stage together the bank grows past its target (the Ringwright
  with a Hollow and a Warden is about 33 MB, 108 MB in all). The dev gallery's cast page loads
  all of them (63 MB).
- The cover and the parallax were checked by screenshot, not on an integrated GPU.
- `pnpm test:e2e` refuses to start while a `vite` dev server runs in the same checkout.
