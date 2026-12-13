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

## Log

### What landed
- `art/ink.ts`: the artifact's seeded-jitter helpers and palette, ported verbatim.
- `art/painters/`: `characters.ts` (hero, six keepers, stalker, ringwright), `hollows.ts` (flit, spitter, brute, wick, one companion Hollow per keeper species), `wardens.ts` (six), `props.ts` (the artifact's props plus still, mending bench, store shelf, berry bush, deadwood, loose stone, ore, reeds, road sign, lantern, element rings, plan ghosts), `backdrops.ts` (the artifact's `ground()`, a wrapping ground tile, the horizon strip, the parchment map, the full Canvas2D plates), `icons.ts` (resources, blessings, mote).
- `art/sprites.ts` (ids and poses), `art/atlas.ts` (bake + shelf packing), `art/shaders.ts`, `art/stage.ts`, `art/effects.ts`, `art/index.ts` (`createArt`).
- `scenes/_dev/gallery.ts`: `createGalleryScene(ctx)`.
- Tests: `art/atlas.test.ts`, `art/sprites.test.ts` (10 tests: seeded RNG, packing never overlaps or leaves a page, every keeper/enemy/warden/ring/building id has a sprite with the poses scenes ask for, every frame of every pose paints with finite numbers and identically twice, every id has an icon).

Measured (headless Chromium, Metal): 876 frames in 3 atlas pages (4096 wide), baked in 0.6 to 1.2 s. Stage CPU cost for 200 sprites + 16 lights: about 0.3 ms a frame, no allocations in `begin`..`end`.

### How to view the gallery
`main.ts` is the shell's and is not changed on this branch. Until shell routes it, replace `ctx.stack.push(boot)` in `main.ts` locally (do not commit) with:

```ts
if (import.meta.env.DEV && new URLSearchParams(location.search).get('scene') === 'gallery') {
  const { createGalleryScene } = await import('./scenes/_dev/gallery');
  await ctx.stack.push(createGalleryScene(ctx) as never);
} else ctx.stack.push(boot);
```

Then `NODE_ENV=development pnpm dev` and open `/?scene=gallery`. Keys: `1`-`8` pages (cast, poses, props, backdrops, lights, effects, icons, perf), `a` ambient, `b` palette, `c` warm/cold pointer light, `[` `]` sprite on the poses page, `r` Canvas2D reference of plate II on the lights page, `m` reduced motion, arrows pan the backdrops page. URL: `&page=lights&amb=dusk&pal=blight&sprite=kilnback&t=1` (`t` freezes the clock for screenshots), `&ref=1`, `&drag=0`.

Note: if the shell's environment has `NODE_ENV=production` exported, Vite's dev server reports `import.meta.env.DEV === false` and every dev route is inert. Start it with `NODE_ENV=development`.

### Stage API (exact)
World units are design pixels (the engine's 1920×1080 ortho camera, y down). The artifact's 640×360 pictures map at `UNIT = 3` px per artifact unit. Sprites are anchored at their feet and y-sorted.

```ts
import { createArt, AMBIENT, effects, PICTURE_BOOK_POST, UNIT, type Art } from '@game/art';

createArt(ctx: { renderer: Renderer }, onProgress?: (u: number) => void): Promise<Art>
interface Art {
  stage: Stage;
  icon(id: string, size?: number): HTMLCanvasElement;   // 'keeper:kilnback' 'enemy:brute' 'building:forge'
  iconUrl(id: string, size?: number): string;           // 'resource:wood' 'blessing:galeStep' 'lantern' 'mote' 'sprite:hero/walk'
  iconIds(): string[];
  plate(id: 'cover' | 'ringwright' | 'meadow' | 'map', width?: number, t?: number): HTMLCanvasElement; // full Canvas2D pictures for DOM pages
  info: { pages: number; frames: number; bakeMs: number; pageSizes: string[] };
  atlas: Atlas;
}

class Stage {
  time: number; reducedMotion: boolean; grain: number;        // grain 0.24; 0 turns it off
  viewX; viewY; viewW; viewH;                                  // the visible world rect, set by begin
  readonly ground: GroundLayer; readonly fx: FxLayer;
  readonly stats: { sprites; decals; lights; fx };
  tick(dt: number): void;                                      // advance the clock (boil, poses, spins)
  begin(camera: Camera, ambient: Ambient, to?: Ambient, u = 0): void;   // `to`,`u` blend two ambients
  plate(id: string, x = 0, y = 0): void;                       // 'hearth' | 'dusk' | 'gold' | 'blight' | 'map', one 1920×1080 picture
  field(palette: string, horizonY = 0): void;                  // endless scrolling ground: 'dusk' 'gold' 'blight' 'ringworks' '<region>:gold' '<region>:blight'
  has(id: string, pose?: string): boolean;
  sprite(id: string, x: number, y: number, opts?: SpriteOpts): void;
  light(x, y, radius, kind: 'warm' | 'cold' | ElementId = 'warm', intensity = 1, squash = 1): void;  // max 32
  lightRgb(x, y, radius, r, g, b, intensity = 1, squash = 1): void;
  end(frame: Frame): void;                                     // clears and draws everything
}
interface SpriteOpts {
  pose?: string; flip?: boolean; scale?: number; alpha?: number; tint?: readonly [number, number, number];
  hop?: number;        // lift off the ground, px
  frame?: number;      // exact frame; else the pose plays on the stage clock
  progress?: number;   // 0..1 through a one-shot pose (strike1, windup, attack, hurt, ...)
  phase?: number;      // clock offset so a crowd does not move in step
  flash?: number;      // 0..1 hit flash
  grey?: number;       // 0..1 desaturate
  reveal?: number;     // 0..1 show from the ground up (building in progress)
  emissive?: number; sortY?: number;
}
class GroundLayer {   // under the sprites, lit
  shadow(x, y, rx, ry = rx * 0.3, alpha = 0.3); dab(x, y, rx, ry, hex, alpha = 1, soft = 0);
  ring(x, y, rx, ry, hex, width, dash = 0, gap = 0, offset = 0, alpha = 1, arc = 1);
  bands(x, y, k0, k1, k2, k3, scale = 1);                      // the four blessing bands, each 0..1
  trustRing(x, y, trust, radius = 40 * UNIT);
  telegraphLine(x0, y0, x1, y1, width, u); telegraphCircle(x, y, radius, u, squash = 0.5);
  telegraphCone(x, y, radius, angle, halfAngle, u, squash = 0.5);   // u = wind-up progress 0..1; always frost
  pathMarker(x, y, radius = 14 * UNIT);
}
class FxLayer {       // over the light map, unlit
  dab(x, y, rx, ry, hex, alpha = 1, soft = 0, emissive = 0); ring(x, y, rx, ry, hex, width, alpha = 1);
  streak(x0, y0, x1, y1, width, hex, alpha = 1); wash(hex, alpha); sprite(id, x, y, opts?);
}
// effects (stateless, call every frame between begin and end; t = stage.time, u = 0..1 progress):
fireflies(stage, t, n, x?, y?, w?, h?)  smoke(stage, x, y, t)  embers(stage, x, y, t, n?)  lanternMotes(stage, x, y, t, n?)
hearts(stage, x, y, t, n?)  zz(stage, x, y, t)  pollen(stage, t)  blightAir(stage, t)  strikeSparks(stage, x, y, u, cold?)
motesTo(...)  blessingFlare(...)  keeperEcho(...)  lightReturned(stage, x, y, u)
```

Sprite ids: `hero` (idle, blink, walk, strike1, strike2, strike3, sidestep, hurt, kneel, offer); each `KeeperId` (idle, blink, walk, carry, work, happy, eat, sleep, startled); `stalker`, `flit`, `spitter`, `brute` (idle, walk, windup, attack, hurt, broken); `wick` (idle, hurt, broken); `hollow.<keeper>`, `warden.<element>`, `ringwright` (the same six poses as the enemies); each `BuildingId` (idle, work, plan); `tree.sage|amber|olive|deep|dark`, `deadTree`, `hut`, `chest`, `deadwood`, `looseStone`, `ore`, `reeds`, `roadSign`, `lantern`; `hearth` (idle, cold); `lamp` (idle, unlit); `berryBush` (idle, picked); `ring.<element>`; `fx.heart`, `fx.spark`, `fx.spark.cold`, `fx.zee`, `fx.berry`. `ENEMIES` and `spriteIds()` are exported.

Usage:

```ts
const art = await createArt(ctx);            // once, in a boot scene's preload (about 1 s)
ctx.post.set(PICTURE_BOOK_POST);             // no tonemap, no engine mist/rays/vignette, gentle bloom
const s = art.stage;
const scene = {
  update(dt: number) { s.tick(dt); },
  render(frame: Frame, camera: Camera) {
    camera.x = hero.x - 960;                 // camera first: begin reads it
    camera.y = hero.y - 620;
    s.begin(camera, AMBIENT.dusk, AMBIENT.night, nightness);
    s.field('gold', 0);                      // or s.plate('hearth') for a one-screen picture
    s.ground.bands(hero.x, hero.y, 1, 1, 0.6, 0);
    s.ground.telegraphCircle(brute.x, brute.y, 130, windup);
    s.sprite('hero', hero.x, hero.y, { pose: 'walk', flip: hero.left });
    s.sprite('kilnback', 1400, 800, { pose: 'work' });
    s.sprite('brute', brute.x, brute.y, { pose: 'windup', progress: windup, flash: hit });
    s.sprite('forge', 1700, 700, { reveal: built });
    s.light(hero.x, hero.y - 60, 240, 'warm', 0.8);          // round: lights and glows
    s.light(1700, 700, 300, 'warm', 0.6, 0.45);              // squashed: a pool on the ground
    s.light(brute.x, brute.y - 60, 150, 'cold', 0.6);
    effects.fireflies(s, s.time, 9, s.viewX, s.viewY);
    s.end(frame);
  },
};
```

### Decisions
- Lights add to the ambient in sRGB and multiply the picture, as in the artifact, with one departure: where lights are strong the result leans to the lights' own hue (0.6 at full strength), so a warm light does not clip to white over a cold ambient.
- The artifact's `lighter` glow is a gain in the light map plus an additive quad for round lights (`GLOW_GAIN`, `GLOW_ADD` in `stage.ts`).
- Fonts: the only text the art draws is the `zz` glyph and gallery captions, in a system serif (no font loading).

### Known gaps
- 60 fps is not verified. Headless Chromium here shows 80 to 115 ms between frames even on the placeholder boot scene with nothing drawn, so the number says nothing about the Stage. Check on a real display.
- Atlas memory: three 4096² RGBA pages (about 200 MB of GPU memory). Kilnback and its Hollow take most of a page. Lower `res` per sprite in `sprites.ts` if integrated GPUs struggle.
- On the blight ground a warm light reads cream more than gold (the ground under it is blue-grey). `AMBIENT.blight` or the hue lean in `LIGHTMAP_WGSL` are the knobs.
- Idle loops are 6 frames at 3.125 fps and are not seamless for every painter.
- The horizon strip of `field()` is fixed to the screen in x (far hills do not slide).
- The gallery has one pointer light switched warm/cold with `c`, not two draggable ones. Its props and poses pages are crowded for the largest sprites.
- No Playwright spec (`tests/e2e` is shell's); verified by hand with headless screenshots against the Canvas2D reference (`r` on the lights page).
- Compared against the artifact through `art.plate('cover')`, which runs the ported artifact code in Canvas2D, not against `pitch-demo.html` open in a second browser.

### Requests
- shell: route `?scene=gallery` to `createGalleryScene(ctx)` under `import.meta.env.DEV`, call `createArt(ctx)` once at boot and pass it as `ctx.art`, and apply `PICTURE_BOOK_POST`.
