# touch-r5: round 5 touch fixes

Branch `ws/touch-r5b`, cut from `ws/touch-r5`. Brief: `_round5.md`, "touch-r5". Owns
`ui/touch.ts` and its tests, `tests/e2e/touch.spec.ts` and this log.

**I did not try any of this on a real phone or tablet.** I checked it in headless Chromium with
emulated touch (real CDP touch events), with happy-dom unit tests, and by reading screenshots
at 844×390, 667×375 and 1180×820 (`docs/design/screens/local/touch-r5/`).

## Log

### 1. Tap-to-walk hold leak

With a finger held on Use itself, the leak did not reproduce: the button keeps the finger.
The leak came from fingers that landed on the field, either where Use stands while it is
faded out (it hides 200 ms after it stops being live) or on the thing at hand. The pad took
those touches as a walk. Now:

- **Reserved places:** the pad never starts a walk or a stick from a touch on a control's
  place, plus 10 px. This counts Use's place even while Use is hidden, and Strike, Step, Eat
  and the blessings wherever the scene shows them.
- **At-hand hold:** in tap mode, while Use is live, a touch within `TAP_HAND` (110 world px)
  of the traveller presses Use, with the same ring and the same hold. It is not a walk order.
  When the prompt goes out (the bush is bare), the press lets go and the finger is dead until
  it lifts. It never walks.

### 2. One gather rule (D-033): option A

A tap walks to the thing, and then the player holds Use, with the same ring as with the
stick. A tap no longer holds Use on arrival. Things that act on a press (the store, the sign)
still act on arrival, and strike stays automatic.

I chose A over B (auto-gather with the ring showing) for three reasons:

- D-033 says a tap gathers nothing.
- It keeps one rule for the stick and for taps, so the how-to and the prompts ("Hold Use to
  gather wood") stay true in every way of moving.
- The automatic hold was the very path of the item-1 leak: a hold the player did not make,
  ending under a finger that was still down.

The at-hand hold (item 1) makes A cheap. After the walk, the finger that tapped can go down
again on the thing itself, so the player does not have to reach for the button.

I could not judge on a real phone which of the two feels better.

### 3. Fixed stick

- **Position:** the stick rests inside the picture (the canvas rectangle), not the view, so it
  stays clear of the dark side bars. `stickRest(frame, leftHanded, radius)` places it:
  - x: `EDGE + radius + 22` in from the picture's edge.
  - y: `EDGE + radius + 12` up from the picture's bottom.
- **Size:** `stickRadius(view)` follows the buttons' unit, `max(56, round(T × 1.04))`:
  - 56 px at 667×375
  - 57 px at 844×390
  - 79 px at 1180×820
- **Free stick:** it uses the same radius.

### 4. Clear of the controls: the exported contract

All of these are in `ui/touch.ts`:

- **`touchKeepOut(root)`** returns the live `TouchKeepOut`, or null:
  - `shown`
  - `buttons`, `stick` and `pause` boxes, in client px
  - The `stick` box is the stick's resting place, and empty in tap mode.
- **`touchCovers(root, x, y, margin?)`** says whether a client point lies under any control.
- **CSS variables on the overlay root:**
  - `--hw-touch-left-w` and `--hw-touch-left-h`: how far the controls reach into the picture
    from its bottom-left corner.
  - `--hw-touch-right-w` and `--hw-touch-right-h`: the same from the bottom-right corner.
  - Left-handed play swaps the two corners. All four are `0px` while the hands are hidden
    (keyboard, a panel open, or the title).
- **`TouchControls.keepOut()`** returns the same object.
- Also exported: `stickRadius`, `stickRest`, `BUTTON_GAP` (8), `TAP_HAND` and `onSpot`.

### 5. No carried input

On any change of scene, a held stick, walk or press is dropped, and the finger that was down
is dead until it lifts. A new touch moves at once.

### 6. Button spacing and key names

- **Spacing:** the inner ring sits 14 px out from Strike and the outer ring 12 px out from
  the inner one. The narrowest gap is now about 14 px at every size I tested; it was 7.9 px
  at 1180×820 once the blessings' rounded corners were counted.
- **Blessing 1:** it moved up a little (174°, was 178°), so at 667×375 it clears the road's
  bottom prompt.
- **Number badges:** the number badge on the blessing buttons is gone. The picture names the
  blessing, and the road's hint already says "tap its picture". `touchLabel('blessingN')` is
  unchanged, so it still returns the number for the how-to-play table.
- **Tests:** the e2e suite measures the gaps from the DOM, as rounded rectangles.

### 7. Panels

Every game panel is modal, so the hands hide while one is open. Two changes:

- The document-level `contextmenu`, `selectstart` and `gesturestart` guards now skip events
  that start inside the panels layer.
- Neither the pad nor the buttons take a `pointerdown` while a modal is open.

An e2e test drags a finger up the Settings page from where the stick would be: the page
scrolls and nothing walks.

### Engine tick clock (added by the coordinator)

The tap walk's time step in `source.update()` reads `ctx.clock.now()`. It used to read
`performance.now()`. Tap play now steps with the game's own time and stands still while the
game is paused. The unit test drives the source with `createFixedClock`: with the clock
stopped, a stalled walk never gives up; with it running, the walk gives up and says "No way
there". If the clock change is reverted, that test fails.

### Tests

- **`ui/touch.test.ts`:**
  - Spacing against `BUTTON_GAP`, counting the blessings' corners.
  - `onSpot`.
  - The fixed stick: size and rest position for both hands, on the phone and the tablet.
- **`ui/touch.install.test.ts`** (new; happy-dom with a stand-in ctx):
  - The tick clock.
  - A finger on Use's hidden place never walks.
  - The at-hand hold lets go without walking.
  - Tap-to-walk leaves the hold to the player.
  - A scene change drops the held stick.
  - Keep-out boxes and CSS variables, including when hidden.
  - Panels keep their touches.
- **`tests/e2e/touch.spec.ts`:**
  - The road's gather and the hearthstone are now held after a tap-walk (option A).
  - The fixed stick sits inside the canvas.
  - The free stick follows at the stick's own radius.
  - `startStoryByTouch` accepts "Begin" as well as "Close the chapter".
  - New `touch, round 5` block:
    - The leak: a finger on the thing, then on Use's empty place.
    - A change of place drops the thumb.
    - Spacing, no key names, the stick and the corner variables at 844×390, 667×375 and
      1180×820, both hands.
    - A swipe on an open panel.

Counts at the commit:

- `pnpm check`: 44 files, 974 unit tests passed.
- `pnpm build`: ok.
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/touch.spec.ts --repeat-each=2`:
  54 passed (27 tests × 2).

### Proposed decisions

- **D-033 addendum:** tap-to-walk walks to the thing; gathering is the same hold of Use (option
  A). A finger put down on the thing at hand is a hold of Use, never a walk order.
- **Touch keep-out contract:** scenes keep signs, exits and arrows out of
  `--hw-touch-left-*` and `--hw-touch-right-*` (or ask `touchCovers`). The touch layer owns
  those corners.
- **Stick size:** the stick scales with the buttons' unit, and the fixed stick rests in the
  picture, not the view.

## Requests

- **hearth-r5:**
  - Keep the road sign, its arrow and any marker the player must tap clear of the touch
    corners (`--hw-touch-left-*` and `--hw-touch-right-*`, or `touchCovers`).
  - A thing that comes into reach while the traveller stands in a corner should still be
    tappable: the at-hand hold covers the ground around the traveller, not the corners.
  - If reaches are widened, the at-hand distance (`TAP_HAND`, 110 world px) may want to follow.
    Publishing the in-reach thing's position (for example `data-reach="x,y"`) would let the
    touch layer use the real thing rather than a circle round the traveller.
- **road-r5:**
  - The stage arrow, the exit sign and the bottom prompt should stay clear of the touch
    corners, in both hands. Left-handed play put the stage arrow at the stick.
  - At 667×375 the bottom prompt ("Brambles slow you…") reaches to within about 2 px of Step.
    I raised blessing 1 to clear it, but the prompt could narrow or move up by
    `--hw-touch-right-h`.
  - The prompt "Hold Use to gather wood" names Use, while the touch button reads "Gather".
    Both are gold and side by side, but the wording could follow the button.
  - The Eat chip top left shows a keyboard-style "Eat" badge on touch.
- **meadow-r5:** the touch layer drops held input on a change of scene. The meadow needs no
  change, but its arrival should not depend on input carried in.
- **panels-r5:** the last page's button may be "Begin". The touch e2e accepts either it or
  "Close the chapter".
