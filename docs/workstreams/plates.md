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
