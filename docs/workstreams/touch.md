# Workstream: touch (round 1)

**Branch:** `ws/touch` · **Owns:** `games/hearthwild/ui/touch.ts` (+ test, its styles),
`game/actions.ts`, `main.ts`, `index.html`, `ui/kit.ts`, `ui/styles.ts`, `ui/panels.ts`,
`docs/how-to-play.md`, `tests/e2e/touch.spec.ts`.

## Goal
The whole game playable on a phone or tablet in landscape with touch only, and flexible input:
keyboard, pad and touch all work, and prompts show the glyph of the device last used.

## How touch reaches the game
- The engine's own seam: `input.addActionSource(source)`. `TouchState` (in `ui/touch.ts`) is an
  `ActionSource`: `value(action)` answers for the move stick and the buttons, `fresh(action)` marks
  a new tap, and `update()` (called by the engine every input tick) latches taps so a tap shorter
  than a frame still counts once. Scenes read `input.pressed/held/value` as before and were not
  edited.
- The controls are DOM. A full-viewport pad (`.hw-touch-pad`) sits under the HUD layer, so a
  finger on the field never reaches the canvas (the engine binds the canvas pointer to `strike`).
  A finger down on the left half starts the floating stick there. The buttons live in `.hw-touch`
  above the captions layer; each takes pointer capture, so several fingers work at once.
- Mode: `input.lastDevice` decides. A capture `pointerdown` on the document sets it to touch or
  mouse; the engine sets keyboard and gamepad. The overlay root carries
  `data-input="touch|pad|keys"`; every touch restyle and every glyph swap is keyed on it. A device
  with only a coarse pointer starts in touch mode.
- The hands show only in touch mode, in the hearth, expedition and befriend scenes, with no modal
  open. Hiding them releases everything held.
- Scene state is read from the DOM the scenes already publish (`.hw-screen[data-screen]`, prompt
  chips, `.hwx-slot[data-blessing][data-state]`), through one MutationObserver dirty flag and a
  rescan on the next input tick. Nothing is allocated per frame.
- Glyphs: `keyGlyph` (kit) now renders three `kbd`s (keys, pad, touch) and the stylesheet shows
  the one for the current mode. On touch the chip word "Press" becomes "Tap", and the Use button
  itself carries the prompt's verb ("open", "light", "set") and "hold" when the work needs holding.

## Decisions
- **No aim stick.** Strike goes the way the hero faces, as on a pad.
- **Use is also confirm.** One button sets a plan down and answers every prompt; the Plans button
  puts a plan away (it is the scene's own `build` toggle).
- **Blessing buttons mirror the scene's slots** (icon, state, cooldown) and exist only for the
  blessings carried. The scene's own key-hint bar is hidden on touch.
- **Pause sits in the letterbox bar** when the screen has one (a phone), else top right under the
  HUD (`pausePlace`), so it never covers the stage chip or the flame meter.
- **Phone panels scale with the screen.** The engine lays panels out in CSS px on a phone; our
  pages are drawn in design px, so at 844×390 the pause page was taller than the phone. On a
  phone/tablet form factor the panel layer's unit is `clamp(0.55px, 100vh / 700, 1px)` and a panel
  is at most the viewport wide; long pages (how to play, plans, settings) scroll under a finger.
  Buttons keep the engine's 44 px tap minimum.
- **Map stops get a finger-sized landing place** on touch (an invisible ring around each stop).
- **Portrait** on a phone shows one page, "Turn your device", and pauses a game in play.
- **Pad Y is `build`** in the base map (it was `eat` only). The hearth's scene-local context
  still binds it and unbinds `eat` at home, so nothing changes there; on the road Y stays Eat,
  where `build` is not read.
- `index.html`: `user-scalable=no, maximum-scale=1`, `-webkit-touch-callout: none`; the pad and
  buttons use `touch-action: none`; the page itself is `manipulation` (no double-tap zoom), so
  a long panel still scrolls under a finger.

## Requests (files I do not own)
1. `ui/lines.ts`: `shell.how.build.pad` ("Keyboard only") is no longer used: the how-to table
   shows the pad's Y glyph. Remove it. `shell.how.roadBody` says "The mouse aims a strike", which
   is not true on touch; suggest "You strike the way you face; a mouse aims it."
2. Hearth scene: its walk hint builds its own "W A S D" glyph and its prompts start with the word
   "Press". I swap both from my side by reading the DOM (a touch `kbd` is appended to a keys-only
   `.hw-keys`; "Press" → "Tap"). Using `keyGlyph`/a kit helper for both would make that robust.
3. Expedition lines that name a key in words read oddly on touch: "Gale Step clears them (1)",
   "Eat (Eat)". They should use the glyph helpers or leave the key out.
4. Map scene: the hint "Move along the road" is a keyboard instruction; on touch it should say
   "Tap a stop". Stops are 27 CSS px on a phone (I enlarge the hit area from my sheet; the drawn
   size is the map's). At 844×390 the "Back to the hearth" button hangs a few px below its card.
   The dev route `?scene=map` with an empty save prints "First free undefined."
5. Hearth at 844×390: the news toast can sit on top of the keeper note card (seen with "New plan:
   nest." over "Your hearth has risen").
6. Expedition dev route ignores the saved kit unless `&kit=save`; fine, noted for test writers.
7. `tests/e2e/helpers.ts`: a shared `tapHand`/`Fingers` (CDP multi-touch) would help other specs;
   they live in `touch.spec.ts` for now.

## Not checked on a real phone
Everything here was run in headless Chromium with touch emulation (`hasTouch`, `isMobile`) at
844×390, 667×375 and 1180×820. Not checked on hardware:
- iOS Safari and Android Chrome themselves: the address bar and its resize, the home indicator,
  notch/safe-area insets (the CSS uses `env(safe-area-inset-*)`, emulation reports 0), the iOS
  edge-swipe back gesture next to the stick, and whether WebGPU is on at all on a given phone.
- How it feels: stick dead zone and radius under a real thumb, button reach, whether Strike and
  Step can be rolled between comfortably, palm rejection on a tablet.
- Real multi-touch hardware beyond two emulated fingers; pointer capture quirks on Safari.
- Frame rate and heat on a phone GPU.
- Audio unlock from a first touch on iOS (the engine's, not exercised by emulation).
- Portrait-to-landscape rotation with a game in progress on a device (emulated by resizing).

## Log
- Read the engine input docs: `addActionSource`, `lastDevice`, `glyphFor`, contexts. Used the
  action source; wrote no pointer-to-key shim.
- Built `ui/touch.ts`, unit tests (`ui/touch.test.ts`, 18), glyph column in kit/styles/panels,
  pad Y on `build`, viewport/callout in `index.html`, `tests/e2e/touch.spec.ts` (8 tests).
- Screenshots (git-ignored): `docs/design/screens/local/touch-844-*.png`, `touch-1180-*.png`,
  `touch-portrait.png`.
- Note: this worktree was created at ef43a50 and is behind af08fb7 (the round-1 brief was read
  with `git show af08fb7:docs/workstreams/_round1.md`). Not merged, by the rules.
