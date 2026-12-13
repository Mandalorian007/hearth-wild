# Panels (round 5)

Branch `ws/panels-r5b`, cut from `ws/panels-r5` (an earlier agent's scratch probe, now deleted).
Brief: `docs/workstreams/_round5.md`, "panels-r5". Owns `ui/**` except `ui/touch.ts`, the UI line
files, the settings, pause, screens and panels e2e specs, and this log.

## Log

### 1. Every panel fits a phone

- `openPanel` (`ui/kit.ts`) gives every panel one shape. The engine's title stays on top. The
  content goes in `.hw-panel-body`, which is the only scroller (`overscroll-behavior: contain`).
  The panel's last button row (`.hw-row[data-end]` or `[data-split]`) is tagged `data-hw-foot`
  and pinned to the bottom of the body (sticky, on a paper fade), so Close and the main action are
  always on the glass. A status line the hearth puts under its panels (`[role=status]`) is moved
  below the body, so what just happened is always in view too.
- While there is more below, the panel carries `data-more` and a cue shows above the foot: a
  fade and "More below" with a chevron (`shell.panel.more`). Tapping the words scrolls on. The
  fade itself lets presses through. The measuring is driven by events (scroll, a
  `MutationObserver`, a `ResizeObserver`), coalesced to one rAF, and does nothing per frame.
- The body pads its scroll by the foot's height, so a focused control (keys, pad) is never
  scrolled under the foot.
- The old one-off sticky rules (How to play's foot on small screens, the settings row,
  `scroll-padding-bottom: 120px`) are gone; the hearth's own `.hw-live` scroller is turned off
  inside a panel so there is one scroller, not two.
- `tests/e2e/panels.spec.ts` opens every panel at 667×375, 844×390 (touch, mobile), 1180×820
  (touch) and 1280×720 (mouse), at text 100% and 150%. Panels: Settings, the reset question,
  How to play, Plans, Ledger, a keeper, the hearthstone, Gear, the store, pause at the hearth and
  on the road, the walk-home question, homecoming and the fall. For each it checks that the panel
  is on the glass; that the foot's buttons are fully in view and on top (by `elementFromPoint`)
  with the body at its top, middle and bottom; that every other button and input can be scrolled
  into full view and is not covered; that on touch each is at least 44 px; and that "More below"
  shows exactly while there is more. Screens at 667, 844 and 1180 go to
  `docs/design/screens/local/panels-r5/`. The pause panel is a menu (Resume first, all main
  actions), so it has no foot; the test allows that for `.hw-menu` only.
- The spec found one real fault on the way: a stale cue sat over the hearthstone's foot at the
  bottom of the scroll. The fade is now `pointer-events: none`.

### 2. Fall and homecoming: what to do next above the fold

The homecoming scene builds "What to do next" last. Without editing the scene, `ui/styles.ts`
orders `.hw-home`: the headline and the days, then `[data-role="next"]`, then the news and the
report, then the button. At 667×375 and 150% text the next step is fully in view at scroll top
(tested for both pages). Request below to reorder the DOM itself, so screen readers meet it in
the same order.

### 3. Tablet: a 44 px floor

`TOUCH_FLOOR` in `ui/styles.ts` (real px, added after the frame-unit conversion): under
`.tc-overlay[data-input="touch"]` and under `@media (pointer: coarse)`, panel buttons, fields and
range inputs are at least 44 px tall, buttons at least 44 px wide, and checkboxes 28 px inside a
label row that is at least 44 px. The panels spec checks every control on every touch size.
Not mine: the hearth's keeper chip (32 px on phones, 37 px at 1180) is a request. Map stops are
26–31 px boxes, but `ui/touch.ts` already widens their hit area with a `::before` inset of −10 px
(about 46 px), so no request.

### 4. Settings: Touch first on a touch device

`settingsContent` puts the Touch section first when the player is playing by touch (the last
input was touch), and after Comfort on a touch-capable device played with keys or a pad.
`settings.spec.ts` (phone test) now expects Touch, Sound, Comfort; the panels spec checks it too.
The order check in `touch.spec.ts` ("Settings has the touch rows") said "after Comfort"; it now
says first. That is the touch lane's file, changed for this item only.

### 5. Keys

- Two-button questions get `arrowNav: 'both'`: `confirmPanel`, the walk-home question, and any
  `openPanel` whose content is exactly two buttons and no field. Left and Right move between the
  answers. Tested on walk home and on the reset question.
- Escape in Gear opened from the hearthstone closes Gear only; a second Escape closes the
  hearthstone. Tested (`panels.spec.ts`); it already worked through the hearth's `back`.
- The Up/Down listener on the overlay root in `ui/panels.ts` now says why it stays: the engine's
  PanelStack hands Up/Down to a focused slider, and this listener runs first and moves between
  Settings rows instead.

### 6. Words match the device

- On touch, `keyGlyph` shows no touch glyph for a blessing, so there is no "1" badge on the
  road. The story's page turn hides its touch glyph in CSS, so there is no stray "Use" chip by
  the button. (A first try dropped the `confirm` glyph everywhere; the touch layer reads that
  glyph to light the Use button while a plan is in hand, and `touch.spec.ts` caught it.)
- `shell.story.last` is "Begin" (was "Close the chapter"). The same text was updated in the specs
  and shared e2e helpers that wait for it: `helpers.ts`, `journey-steps.ts`, `play-steps.ts`,
  `screens.spec.ts`, `story.spec.ts`, `touch.spec.ts`. Text only; nothing else in files outside
  this lane.
- The `ui.pause.*` and `ui.settings.*` lines in `content/lines/ui.ts` had no uses (`shell.*` are
  live) and are removed.
- Not done: "Hold Use" when the button says "Gather". `keyLabel` must keep returning "Use" on
  touch, because the touch layer finds the Use prompts by that word (`asksUse`, `promptVerb` in
  `ui/touch.ts`). Request below.

### 7. Leftovers

- Toasts at 844×390 sit clear of every chip at the hearth and on the road (tested).
- The Warmth bar is drawn in `scenes/hearth/hud.ts` (`rankMeter.set((warmth - from) / (next -
  from))`): it shows progress within the level while the words say "60 of 150", so it is empty
  right after a level up. Not in `ui/`; request below.

### Pause and sound

Main now pauses game sounds while the pause scene is on the stack. The pause actions that lead to
a world sound, Walk home (yes) and Close the book, both call `finish()` (which closes the menu and
leaves the pause scene) before `ctx.flow.retreat` or `ctx.flow.toTitle`. Nothing to change.

### Decisions

- One panel shape for every panel, in `openPanel`, not per panel: pinned title, one scrolling
  body, pinned foot (the last button row), "More below" cue.
- Homecoming order is done with CSS `order` until the scene reorders its DOM.
- The hearth's status line is pinned under the body.
- A panel of exactly two buttons is a question: Left and Right move between them.
- Touch settings come first only while the player is using touch.

### Verified, and what is assumed

Verified in headless Chromium with WebGPU, with phone and tablet emulation (touch events, mobile
viewport) and real taps; screens read at 667, 844 and 1180. Not tried on a real phone or tablet:
real `pointer: coarse`, safe areas, and momentum scrolling are assumed to behave as emulated.

### Requests

- **hearth-r5:** the keeper chip to 44 px on touch. The Warmth bar should fill to the number the
  words say (or the words should say the in-level numbers). Plans cards are a two-column grid
  with `minmax(560px, 1fr)`: at 667 the second card is cut off on the right; let it wrap to one
  column on narrow panels. `.hw-live` keeps its own `max-height: 790px` scroller; it is turned off
  inside panels here, and could be dropped at the source.
- **homecoming owner:** build `[data-role="next"]` right after the headline and the days, so the
  DOM order matches what is shown.
- **touch-r5:** when a prompt says "Hold Use" and the Use button reads "Gather", say the
  button's word in the sentence (the touch layer owns that rewrite).

### Tests

- `pnpm check`: 43 files, 964 unit tests pass (typecheck, lint, boundaries, public). One lint
  warning remains, in `tests/e2e/play-steps.ts:767` (optional chain); it was already there.
- `pnpm build` passes (check-dist ok).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test settings pause screens touch panels story
  --repeat-each=2`: 146 passed, 0 failed, 0 flaky (73 tests: panels 13, pause 5, screens 19,
  settings 11, story 4, touch 21). The panels spec alone also passed with `--repeat-each=3` (39).
