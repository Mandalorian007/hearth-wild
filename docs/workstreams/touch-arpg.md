# touch-arpg: touch controls rebuilt as a mobile action RPG

Branch `ws/touch-arpg`, cut from local `main` at `b0ab747`. Round-2 shared rules apply.

**Nothing here was tried on a real phone or tablet.** Everything below was checked in headless
Chromium with emulated touch (CDP touch events) and by reading screenshots.

## What was wrong with the old controls (short review, 844×390, first evening + one road stage)

- One way to move only: a stick that started under the thumb on the left half, did not follow
  the thumb, and left a dashed ring on screen for good.
- The buttons were a column, not an arc under the thumb. Measured: Strike 76 px, Use 63,
  Step/Eat/blessings about 51, Pause 48.
- Use was always on screen, dim, with three words of about 11 px text in it.
- Eat did not show how many berries were left.
- A finger that slid off a held button kept holding it for ever (no limit), or on some
  buttons let go at once.
- No settings for the way of moving, handedness, opacity or haptics.
- The hearth pack chip sat in the stick's zone. A road hint names a key ("Gale Step clears
  them (1)"): see Requests.
- 932×430 was not captured separately before the rebuild.

## What changed

Files: `games/hearthwild/ui/touch.ts` (rebuilt) and `touch.test.ts`, `game/actions.ts`
(touch settings type, defaults, repair), `game/settings.ts` (comment only) and
`settings.test.ts`, `tests/e2e/touch.spec.ts`, `docs/how-to-play.md` (touch rows and the
phone section). Out of lane, minimal, see Requests: `game/save.ts`, `game/save.test.ts`.
`ui/styles.ts` and `index.html` were not changed (the touch CSS lives in `touch.ts`; the
viewport meta and safe-area inset were already right).

### Moving: three ways, chosen in Settings, kept in the save's settings

- **Free stick** (default). Appears where the thumb lands on the thumb's 45% of the screen,
  follows a thumb dragged past its rim, analog. A faint dashed ring shows where a thumb may
  rest until the first drag, then it is gone.
- **Fixed stick.** The same stick pinned in the bottom corner; always shown, quieter at rest.
- **Tap to walk.** A tap walks to the place, marked by a gold ring on the ground, and stops.
  Hold (or hold and drag) steers for as long as the finger is down. On arriving, a tap uses
  what is in reach (hold-prompts are held for the player); with a Hollow in a strike's reach,
  a tap near it stops a strike's step short and swings. A plan in the hand is never set down
  by a tap. A "Tap the ground to walk" hint shows until the first touch. It feeds the
  existing move axes, so no scene changed. Befriend publishes no hero position, so tap mode
  falls back to the free stick there (Request).

### Action cluster

- Strike is the big corner button (hold keeps swinging). Step, Eat and the Use button sit on
  an arc round it; blessings on a second arc, with picture, state and cooldown sweep copied
  from the HUD slots.
- Use appears only when something is in reach, with an icon and the verb from the prompt
  ("Light", "Gather", "Open"), and "hold" plus a gold ring that fills when the work needs a
  hold. The prompt chip names the same word. In befriend, Use is the big corner button.
- Eat shows the berry count and goes quiet at 0.
- Multi-touch: each button and the pad keep their own pointer, with pointer capture.
- A held finger may slide off a button and the hold goes on; past the limit it lets go, and
  sliding back on presses again.
- Settings (section "Touch", shown only on a device with a touch screen): Move with (Free
  stick / Fixed stick / Tap to walk), Button opacity, Left-handed buttons, Buzz on press.
  Left-handed mirrors cluster, stick, pad zone and the hearth pack chip.
- Haptics through `navigator.vibrate` where it exists; nothing happens elsewhere.
- No selection, context menu or gesture zoom on the controls; `touch-action: none`.

## Decisions, with numbers

| What | Value |
|---|---|
| Stick radius | 56 px; dead zone 14% of it; full speed from 90% |
| Pad zone | the thumb side's 45% of the width |
| Fixed stick | centre 92 px from the side, 82 px from the bottom at 844×390; takes a thumb within 2.2 radii |
| Tap vs hold | under 320 ms and under 14 px of travel is a tap |
| Tap arrive | 34 world px; slows inside 170 (never under 0.42 of full, so the scenes still read a walk) |
| Tap strike | stops 190 world px off when the road's `data-target` says a Hollow is in reach (D-016: strike steps in) |
| Tap gives up | 0.7 s with no progress (a wall, a fence, an edge); it then acts as if arrived |
| Auto-hold after a tap | up to 6 s for a hold prompt, 0.12 s for a press, 0.4 s for a strike; any new touch takes it back |
| Button unit T | 14% of the short side, clamped 52 to 76 px (54.6 at 844×390, 60.2 at 932×430) |
| Sizes | Strike 1.5 T (82 px at 844×390), Use 1.15 T (63), Step/Eat/blessings T (55), Pause 48 |
| Arcs | inner radius 0.75T + 10 + 0.575T: Use 132°, Step 180°, Eat 84°; outer adds 0.575T + 8 + 0.5T: blessings 174°, 144°, 114°, 84° |
| Edge margin | 14 px inside the safe area |
| Slide forgiveness | 44 px past the button's rim |
| Opacity choices | 50, 70, 90 (default), 100% |
| Haptics | 12 ms on Strike, 8 ms on the others |
| HUD copy | at most every 50 ms |

- Safe areas: `index.html` already insets `#app` by `env(safe-area-inset-*)` with
  `viewport-fit=cover`; the controls are laid out inside that box, so they inherit it.
- The tap strike rule first used "any Hollow alive on the stage"; that stopped every walk
  190 px short while any Hollow lived and made gathering by tap impossible. It now keys on
  the road's own auto-target fact.
- The touch rows are not put in the Settings page on a device without a touch screen: hidden
  rows were still stops for the Tab key and broke the keyboard walk of the panel
  (`settings.spec.ts`).
- Colour: every control is gold or ink. No frost anywhere in the controls.
- No per-frame allocations: spots, vectors and scratch points are reused; styles are written
  only when a value changes.

## Verified, and how

- `pnpm check`: typecheck, lint, boundaries clean; 34 files, 837 unit tests passed. New unit
  tests: stick (dead zone, analog, follow, fixed), tap steering/arrival/blocked/intent, held
  button with slide forgiveness, cluster layout at 844×390, 932×430, 667×375, 1180×820 for
  both hands (sizes at least 48 px, on screen, no overlaps), touch settings defaults, repair,
  persistence, and an old save without the fields.
- `pnpm build`: passes.
- `pnpm exec playwright test tests/e2e/touch.spec.ts tests/e2e/settings.spec.ts`: 23 passed
  (16 touch, 7 settings), headless Chromium with WebGPU, real touch events through CDP.
  Covered at 844×390: first visit start to pause with a two-finger held Use that slides off
  the button and still fills; Strike released by a far slide and re-pressed by sliding back;
  free stick (lands under thumb, walk vs run speed, follow, right side inert); fixed stick
  (pinned, does not follow, walk + strike with two fingers, far thumb inert); tap to walk
  (tap, mark, stop, hold-steer + strike, tap a gatherable, tap with a Hollow in reach
  strikes, tap the hearthstone lights it); left-handed; Settings rows and persistence across
  a reload; 932×430 and 1180×820 sizes and HUD clearance; portrait; mouse players see none
  of it.
- Screenshots in `docs/design/screens/local/touch-arpg/` (and `touch-844-*`, `touch-1180-*`
  beside it), read cold: the stick, the cluster, the verb button with its ring, the gold
  ground mark, the tap hint, left-handed and the Settings rows all read as intended.

## NOT verified

- Any real device: no iPhone, iPad or Android phone, no real thumbs. Reach, comfort, the
  arc's angles and the 48 px floor are judged from screenshots only.
- iOS Safari and Android Chrome behaviour: pointer capture, long-press callouts, edge-swipe
  gestures, the address bar, pinch zoom lock.
- Notches and home indicators: the safe-area inset is inherited from `#app` and was not seen
  on a device with insets (headless reports zero).
- Haptics: `navigator.vibrate` was never felt (and iOS Safari has none).
- Frame rate on a phone GPU, and audio unlock by touch.
- Tap to walk on the full run: only the first evening, one hearth and road stages 1 were
  driven. Walls are handled by giving up after 0.7 s, not by path-finding.
- Headless touch starts can take a few hundred ms to acknowledge; the spec stamps taps with
  their own clock for that reason. The 320 ms tap limit is untested on real glass.
- The Settings panel with the extra rows at the largest text size on a phone.

## Requests

1. **PM / save owner: out-of-lane edits, please accept or redo.** `game/save.ts` (4 small
   hunks: `Settings extends TouchSettings`, defaults and repair spread in from
   `game/actions.ts`) and `game/save.test.ts` (one line: `toEqual` to `toMatchObject` on the
   settings object). The brief asked for the choices to live in the save's settings and
   there was no other way to add fields.
2. **shell-truth (`ui/panels.ts`):** place `touchSettingsSection(ctx)` (exported from
   `ui/touch.ts`) in `settingsContent` after Comfort, only when the device has a touch screen
   (`ctx.ui.root.dataset.touchable !== undefined` or input mode touch). Until then
   `installTouch` adds it itself before the panel's last row, and skips if a
   `[data-touch-settings]` section is already there. Rows: "Move with" (Free stick, Fixed
   stick, Tap to walk), "Button opacity" (50%, 70%, 90%, 100%), "Left-handed buttons",
   "Buzz on press".
3. **scenes/expedition:** publish live Hollow positions (or a pick hook) so a tap on a Hollow
   is exact; today a tap strikes when the auto-target fact says one is in reach. Publish the
   gather prompt's hold progress as `--hold` on the chip, as the hearth does, so the ring
   mirrors the real progress (it steps a local timer otherwise).
4. **scenes/befriend:** publish the hero position (`data-tx`, `data-ty`) so tap to walk works
   there; it falls back to the free stick now.
5. **scenes/hearth:** refresh `data-hero` more often than every 0.2 s (tap arrival is judged
   from it).
6. **content/lines:** "Brambles slow you to a crawl. Gale Step clears them (1)." names a key
   on touch; use the slot glyph.
7. **ui/styles.ts:** nothing needed. The old touch section there, if any remains, is unused
   by the new layer and can go.

## Keys, mouse and pad: recommendations (not code)

- **Mouse click-to-move on desktop.** The tap-to-walk source in `ui/touch.ts` (`TapWalk`,
  `tapSteer`, `tapIntent`) is device-free; a right-click or held left-click on the ground
  could feed it, with left click on a Hollow still striking. Offer it as a setting, off by
  default, since the mouse already aims the strike.
- **Pad stick dead zone.** `game/actions.ts` binds the stick per axis at a 0.5 threshold,
  which makes a square dead zone and coarse diagonals for anything read as digital. Scenes
  read `input.stick` for walking; give that a radial dead zone of about 0.15 to 0.2 with the
  same rescale as `stickVector`, and keep 0.5 only for menu steps.
- **Hold to strike everywhere.** D-017 keeps picking targets while held; make sure J, left
  mouse and pad X all repeat on hold exactly as the touch button does, and say so once in the
  first road hint.
- **Use is a verb on every device.** The prompt chip on touch now names the job; keys and
  pad could show the same verb next to the glyph for parity.
- **Pad:** right stick could aim the strike as the mouse does; today it is unused.
- **Rebinding** is not offered; if it comes, the touch layout constants (arc angles) are the
  natural thing to expose alongside.
