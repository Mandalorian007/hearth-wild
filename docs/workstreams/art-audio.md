# art-audio (round 2)

Lane: `games/hearthwild/art/**`, `games/hearthwild/audio/**` and their tests. Branch
`ws/art-audio`. No scene, rule, content or UI file was edited: what a scene must call is under
Requests.

## What changed

1. **Title cover (`art/cover.ts`).** The Kilnback stood on the forge's anvil (the anvil belongs
   to the forge sprite), so the anvil read as cut off. The forge, Kilnback and stalker now sit at
   named places and their lights, smoke and embers follow them: forge (562, 280) U, Kilnback
   (434, 322) U, stalker (592, 166) U; the two trees behind moved to (452, 170) and (536, 176).
   Measured sprite bounds: forge x -70..56, y -109..+57; Kilnback x -75..65, y -102..16; stalker
   x -39..46, y -121..8. Nothing overlaps another figure, and all are clear of the menu.
2. **A Warden's companion, lit and broken (`art/painters/hollows.ts`, `art/sprites.ts`,
   `art/shaders.ts`, `art/stage.ts`).**
   - The frost was painted correctly but then multiplied by the light map, so at night it came
     out grey. Sprites flagged `frostLit` (the six `hollow.<keeper>` sprites, nothing else) are
     now drawn a second time on the unlit fx layer in a frost-only shader mode (`SPRITE_FROST`):
     the same quad, keyed to the frost colours, emissive 0.6. No extra bake, no allocation: the
     twelve floats are copied into the fx sprite list.
   - The `broken` pose of all six companions has no frost left: a dark socket, the ring snapped
     into two arcs in a dead blue-grey (`#565c78`), a crack, shut eyes; the Grub's horn seam and
     tusks, the Kilnback's cold flame and the Glimmoth's abdomen go dark too.
3. **Wardens behind the hero (`FxLayer.rim`).** `stage.fx.rim(id, x, y, opts, hex = frost)` draws
   only the outline of a sprite (`SPRITE_RIM`: 8 directions at 1.5 and 3 texels), over
   everything. Called with the same arguments as the Warden's `stage.sprite`, the Warden's edge
   reads through the hero. Frost by default (a Warden is harm). `opts.alpha` scales it.
4. **Audio (`audio/bank.ts`, `audio/index.ts`).** Three new cues in `GAME_SFX`:
   - `flameLow`: two low-passed plucks falling F4 to D4 over a low sine hum, level 0.22, warm
     room. `minGap: 6` s and one voice: `sfx('flameLow')` may be called every frame, it sounds at
     most once in six seconds (the gap is kept per `GameAudio`, on the audio clock).
   - `berryTimed`: two small bells rising A5 to D6 over a pluck, level 0.3.
   - `gatherDone`: a short rising pop (260 to 720 Hz) with a wood tick and a pluck, level 0.3.
   `Recipe.minGap` is new and only `flameLow` uses it.
5. **Gallery read.** Every page at 1280x720 (cast, poses, props, backdrops, lights, effects,
   icons, plates) and cast and plates at 844x390; all 22 story plates on one contact sheet. No
   colour-law break found: frost appears on Hollows, Wardens, telegraphs and the cold ending's
   lantern only. Nothing else needed changing in `art/`. One fault that is not mine to fix is in
   Requests (the plates page cannot scroll).
6. **Bake cost.** Dev build, headless Chromium, 1280x720, 11 boots each:
   before median 726 ms (min 582); after median 590 ms (min 561). The atlas is unchanged (835
   frames, 2 pages: 4096x3984 and 4096x840). My change adds no bake work; the difference is
   machine load (up to ten agents share the machine), so read it as "not slower", not "faster".

## Decisions

- **AA-1** The lit frost is a second draw on the fx layer, not a change to the light map or the
  painters' colours. Cost: one more quad per companion on screen. Trade-off: it draws over
  everything, so a companion's lit ring shows through a figure standing in front of it. For a
  harm mark that is acceptable, and arguably wanted.
- **AA-2** The frost key is on the sRGB colour: `smoothstep(0.015, 0.06, g - max(r, 0.9 b)) *
  smoothstep(0.25, 0.45, g)`. A unit test runs the same arithmetic on the painters' colours:
  the three frosts key above 0.95, the body, edge, vein, socket, dead ring and ink key 0, and
  every colour of every broken pose keys below 0.05.
- **AA-3** The rim is offered, not switched on: the scene decides when. Always on at full alpha
  it is strong (see `aa-after-fight-fire-up-2.png`); the Request suggests alpha 0.6.
- **AA-4** The low-flame cue is rate-limited in the audio layer (6 s), so a scene cannot make it
  an alarm by accident.

## Verified, and how

- `pnpm check`: typecheck, Biome, boundaries clean; **34 test files, 826 tests passed**.
  (Art: 3 files, 42 tests; audio: 4 files, 143 tests.)
- `pnpm build`: passes.
- `pnpm exec playwright test tests/e2e/boot.spec.ts tests/e2e/screens.spec.ts
  tests/e2e/ui-kit.spec.ts`: **24 passed**.
- Screenshots in `docs/design/screens/local/` (`aa-before-*`, `aa-mid-*`, `aa-after-*`), read
  cold: the title at 1280x720 and 844x390 (anvil, Kilnback, forge, stalker whole); the gallery
  pages above; a Warden fight on the High Draught (Twigjack companion) and the Cinder Steps
  (Kilnback companion): up = bright frost ring and eyes, down = a dark figure with a snapped
  ring.
- A pixel count over every pose of all six companions: frost-keyed pixels in every standing
  pose, none in `broken`.
- Audio by measurement only (unit tests): peak, length, pitch content, determinism, the 6 s gap.

## Not verified

- **Audio was not heard.** The three cues are checked by numbers only; someone must listen.
- The rim in the real scene: the scene does not call it yet. It was seen only through a wrapper
  injected into the headless test browser at run time (no repo file changed).
- No real phone and no integrated GPU: 60 fps with the extra draws is not measured there.
- The gallery `perf` page was not read; most pages were read at 1280 only; the poses page was
  read for the Twigjack and Kilnback companions (the other four on the cast page and by the
  pixel count and unit tests).
- Bake time in a production build was not measured (dev build only).

## Requests

1. **`scenes/expedition/draw.ts`, in `hollow()`, right after `stage.sprite(sprite, x, y, so);`**
   `if (h.boss) stage.fx.rim(sprite, x, y, so);`
   Better: set `so.alpha` to about 0.6 for the rim, or call it only while the hero's feet are
   within the Warden's width and in front of it, so the outline appears exactly when it is
   needed.
2. **`scenes/expedition/draw.ts`, `SHAPES`:** the Glimmoth's heart is at `(0, 43)`; the painted
   heart is about 206 px above its feet, so its cold light sits at its feet.
3. **`scenes/expedition/index.ts`, `lowFlame()`:** replace the two stand-in sounds
   (`trustDown` on entry and the `telegraphLand` beat every 1.8 s) with
   `this.ctx.sfx('flameLow');` called while `low` is true. It is safe every frame.
4. **`scenes/expedition/index.ts`, case `'ate'`:** when the berry was eaten well-timed (the
   rules do not yet say so in the event: a flag on `ate` is needed from the combat lane),
   `ctx.sfx('berryTimed');` in place of `'eat'`.
5. **`scenes/befriend/index.ts`, case `'settled'`** (the offer landed without a startle):
   `ctx.sfx('berryTimed', { gain: 0.8 });` beside or in place of `trustUp`.
6. **Gathering:** `ctx.sfx('gatherDone');` when the hold ring completes: in
   `scenes/expedition/index.ts` case `'gathered'` and in `scenes/hearth/index.ts` where a pick
   finishes (both play `'gather'` today; keep `'gather'` for the start of the hold or for
   topping up the pack).
7. **`scenes/_dev/gallery.ts`:** the plates page cannot scroll, so the bottom rows are clipped
   at both sizes (dev only).
