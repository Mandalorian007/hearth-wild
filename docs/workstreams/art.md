# Workstream: art (wave 1)

**Branch:** `ws/art` · **Owns:** `games/hearthwild/art/**`, `games/hearthwild/scenes/_dev/gallery*`.
**Contract:** C5 in `docs/architecture.md`. Decision D-003.

## Goal
The picture-book renderer: every character, prop and backdrop from the pitch artifact, ported faithfully and drawn through one `Stage` API with the warm/cold light map. When this lands, scene builders can put any creature on any painted ground under any light with a few calls, at 60 fps, and it looks like the artifact.

## Deliver
1. **Ink helpers** (`art/ink.ts`): port the artifact's seeded-jitter `path/blob/poly/line/dab` helpers and palette constants.
2. **Painters** (`art/painters/…`): faithful ports of `hero, kiln, moss, grub, twig, pail, moth, hollow, wright` and the props (`tree, deadTree, hut, hearth, flame, forge, garden, quarry, dynamo, lamp, mill, chestP, nest, trough`), plus new ones in the same hand:
   - Poses each character needs: idle, walk (2–4 frames), and per role: hero strike ×3 swings, sidestep, crouch/offer, hurt, kneel/fallen; keepers work, carry, eat, sleep, happy, startled (for befriending); Hollows idle, move, wind-up, attack, hurt, broken (Stalker = the artifact's `hollow`; design Flit, Spitter, Brute, Wick and one large "companion Hollow" silhouette per keeper species, recognisably the hollowed version of that keeper); six Wardens (people, like the hero, each with an element motif and a cold ring); the Ringwright (`wright`) with six rings.
   - Props added by the design: still, mending bench, store shelf, berry bush (full/picked), deadwood, loose stone, ore, road sign, cold wick (lit/broken), plan ghost (gold dashed outline for each building), building-in-progress stages.
   - Ground decals: blessing `bands`, trust ring, telegraph shapes (line, circle, cone) in frost, gold path marker, soft contact shadows.
   - Backdrops: `ground()` for DUSK, GOLD, BLIGHT and a per-region tint of BLIGHT/GOLD for the six regions + Ringworks + the parchment map (pitch ch. 10) + cover/plate art for title and story pages (the eight plates of the pitch are the model).
   - UI icons (as canvases/data URLs for DOM use): six keepers' faces, six blessings, resources, buildings, lantern, light mote, key art for the cover.
3. **Baking** (`art/atlas.ts`): paint to offscreen canvases at boot, 3 boil variants each, pack into as few atlases as sensible, upload with `renderer.textureFromSource`; sprites addressed by typed ids. Budget: bake ≤ 1.5 s on a laptop; show nothing ugly meanwhile. Honour reduced motion (one variant).
4. **Stage** (`art/stage.ts`): the C5 API. y-sorted feet-anchored sprites, ground decal layer under sprites, backdrops larger than the screen with camera scroll, then the **light map**: ambient presets (DAY, DUSK, GOLD, NIGHT, BLIGHT, with smooth blending between two for the day cycle) + up to 32 radial lights (`warm`, `cold`, element kinds), multiplied over the scene; emissive glow for light sources through bloom; grain + vignette. No per-frame allocations.
5. **Effects** helpers on the Stage: fireflies, hearth smoke, hearts, "zz", light motes flying to a target, strike sparks, blessing flare + keeper echo (translucent keeper sprite rising behind the hero), warm wash when a stage is freed.
6. **Gallery** (`?scene=gallery`, DEV only): pages for characters (all poses, animated), props, backdrops, lights (toggle presets; drag a warm and a cold light), effects, icons. This is how the PM reviews your work: make it complete.
7. **Tests:** unit tests for the pure parts (ink helpers determinism, atlas packing layout, sprite id coverage: every keeper/enemy/building id in `rules/types.ts` has sprites and an icon). A Playwright spec is welcome but `tests/e2e` belongs to shell: if the harness is not there yet, verify by hand with screenshots and say so.

## Done when
The gallery shows everything above, boiling gently, under the light map, matching the artifact side by side (open `docs/design/pitch-demo.html` to compare); 200 sprites + 16 lights hold 60 fps; `pnpm check` + `pnpm build` pass; the log documents the Stage API with a 20-line usage example.

## Notes
- `main.ts` is the shell's. To run your gallery before shell lands, add your own tiny entry under `scenes/_dev/` and a note in the log on how you launched it (e.g. a temporary local-only html, not committed), or temporarily route in `main.ts` **without committing that change**. Export `createGalleryScene(ctx)` so shell can route `?scene=gallery`.
- Take screenshots headless with Playwright + WebGPU flags (see engineering.md) to check your own output.
