# Shell truth (round 2)

Lane: the screens between play (title, map, story, homecoming, ending, pause, how to play,
settings) tell the truth on every device. Branch `ws/shell-truth`.

## What changed

1. **Fall line.** `ui.fall.body` now reads "You wake at your hearthstone at dawn. Stages you
   finished stay cleared. This one starts again." (`content/lines/ui.ts`).
2. **How to play.** The mouse line is gone. The notes now say: hold Use to gather, the strike
   finds the nearest Hollow by itself, a berry heals, hold Use to offer a berry in a meadow. Each
   control is drawn with `keyGlyph`, so the words show the key, the pad button or the touch button
   of the device in hand (`{use}`, `{strike}`, `{sidestep}`, `{eat}` marks in `ui/lines.ts`,
   turned into glyphs by `withGlyphs` in `ui/panels.ts`). `shell.how.build.pad` was unused and is
   deleted.
3. **Map.** The hint is "Tap a stop on the road" on touch and the arrow/confirm glyph line on
   keys and pad (two spans switched by `data-input`). On a small screen the detail card is laid
   out larger so its buttons stay on screen. A locked stop's reason comes from a pure
   `lockedReason()` (`scenes/map/road.ts`) that always names a real place; a save with the first
   day unfinished says "The road does not open yet. First finish your first day at the hearth."
4. **Prologue page 3.** The plate is the hearthstone lit at night, so the words changed:
   "…It stood dark for a generation. Tonight it burns again, with a flame you carried home."
5. **Homecoming.** After walking home (or falling) with a region's stages cleared and its keeper
   not yet home, "What to do next" says "Open the map and set out for {place} to bring {keeper}
   home." (`journey.next.keeperWaits`).
6. **Walk home question.** The pause panel owns it: `Panels.walkHome(question)` lets a scene
   supply the words and the result; the panel asks once ("Walk home" / "Stay", Stay focused),
   then calls `flow.retreat`. While a scene still wraps `flow.retreat` with its own confirm
   (`guardRetreat`), the panel steps aside and calls it, so there is never a second question.
7. **Edition mark.** Small, bottom-right of the title: "Edition v0.1.0 · 9e8653a", built by the
   pure `editionMark()` (`scenes/title/edition.ts`) from `VITE_APP_VERSION` and `VITE_APP_COMMIT`,
   read safely. Either part missing is filled from the release label if it holds one (today's
   Pages label `main-<sha>` gives "Edition 9e8653a"); with nothing to show no mark is drawn. A
   branch name or free text is never shown.
8. **Small screens.** How to play and settings are taller than an 844×390 screen and scroll;
   their button row now stays in view at the foot of the page. The homecoming report is wider
   there and its button also stays in view.

9. **A finger does not set out by accident.** With the map's buttons now on screen at 844×390,
   the finger that pressed Use at the road sign landed its tap on "Set out" as the map opened
   (found by `touch.spec.ts`). The map drops a touch tap in its first 400 ms; keys, pad and mouse
   are untouched.

## Decisions (numbers)

- Small-screen rule is `@media (max-height: 560px), (max-width: 1000px)` in all three places.
- Map: under that rule the detail card grows as if text scale were at least 160%
  (`--hw-map-grow: max(var(--hw-grow), 0.6)`), and the hint moves to
  `top: calc(826px - grow * 168px)` so it does not sit on the title.
- Homecoming: panel width 1460 design px under that rule (980 otherwise), gap 10 (16 otherwise).
- Sticky button row: `bottom: -37px` with 37px of padding, which covers the panel's 36px foot.
- Walk home: "Stay" is the primary button and holds the first focus; Esc, B and a tap outside
  mean Stay and return to play, not to the pause menu.
- Map opening tap: `OPENING_TAP_MS = 400`, touch pointer type only.
- Edition mark: 20 design px, `right: 64px; bottom: 44px`; commit is cut to 7 hex characters.
- Fall line says "at dawn"; the flow sets the clock to 0.2 of a day on arrival, which is drawn
  as early morning.
- Prologue: the words changed, not the plate (`art/` is not this lane's).
- Ending: no answer starts focused. This is on purpose (a held confirm cannot choose), and was
  left alone; the first arrow press shows the focus ring.

## Verified, and how

- `pnpm check`: typecheck, lint, boundaries, Vitest 35 files, 818 tests passed.
- `pnpm build`: passes.
- Playwright, the six named files: 52 passed, 0 failed, 0 skipped on the
  final run (journey, screens, pause, story, settings, touch).
- New unit tests: `lockedReason` (3: every stop in every road state gives a line with no
  "undefined" and no braces), `editionMark` (4).
- New e2e tests: map fits 844×390 on keys and on touch, with the right hint for each; `?scene=map`
  on an empty save names the first day on every stop; the pause panel asks once, Stay returns to
  play, Walk home reaches homecoming; a scene-supplied question is shown and its result used
  once; with the scene's own guard present exactly one confirm shows; a keeper left waiting gets
  the new homecoming line, then the map and the meadow.
- Sweep (`docs/design/screens/local/sweep.mjs`, git-ignored): title, how to play, settings, the
  three prologue pages, a chapter page, pause at the hearth and away, the walk-home question, map
  (first trip, locked stop, empty save), homecoming after a retreat and both ending pages, at
  1280×720 and 844×390, each with `data-input` keys, pad and touch (77 captures). Each capture is
  checked for text outside its panel, a key named in words on touch, the focused control and the
  count of primary buttons. Last run: no problems reported at 1280×720; at 844×390 the only
  findings are the two scrolling panels (below). The screenshots for the map, how to play,
  settings and homecoming at 844×390 were read by eye.

## Not verified

- The edition mark was not seen rendered: no build sets `VITE_APP_VERSION` or `VITE_APP_COMMIT`
  yet, so the dev server and the e2e build draw no mark (the e2e check only runs when a mark is
  present). Its text is covered by unit tests; its place in the corner is CSS that was not looked
  at on screen.
- How to play and settings at 844×390 still scroll (about 516 and 524 px of page in a 372 px
  panel). Close stays in view in the screenshots; scrolling the rest of the page by drag, wheel
  or pad was not tried by hand at that size.
- Text sizes above 100% at 844×390 were not swept. The existing settings test covers the largest
  text at the desktop size only.
- The sweep's pad pass sets `data-input="pad"` without a real controller; pad navigation itself
  is covered only by the existing specs.
- No real phone or tablet was used: everything is headless Chromium with a touch-emulated
  viewport.
- One run of the six files before the final one had `touch.spec.ts:204` fail once at its pause
  step (the Pause hand was tapped and no panel came up within 10 s). The machine's load average
  was about 20 at the time, the same test passed in the runs before and after, and the cause was
  not found. That file is not this lane's.
- Only the six named e2e files were run, not the whole suite.

## Requests

- **Expedition and befriend owners:** replace `guardRetreat(ctx, question)` with
  `ctx.panels.walkHome(question)` (same shape: `{ body?, result?() }`, returns a release function
  to call on scene exit) and delete `guardRetreat`. Until then the panel defers to the scene's
  confirm.
- **Build hygiene:** define `VITE_APP_VERSION` (from `package.json`) and `VITE_APP_COMMIT`
  (`git rev-parse --short HEAD`) at build time in `vite.config.ts` or `pages.yml`, so the title
  shows the edition mark.
- **PM, `docs/DECISIONS.md`:** record that the edition mark is version plus short commit, and
  that the pause panel owns the walk-home question.
- **Hearth/expedition owners:** `ui.fall.body` is not used by any scene (the expedition shows
  `expedition.fall.body`). Use it or delete one of the two so the fall line has one source.
- **Touch owner:** see the one unexplained failure of `touch.spec.ts:204` under load, above.
- **Touch owner:** `ui/touch.ts` scales panels on a phone; the sticky button rows above depend on
  the panel being the scroll container. Nothing to change, only to know.
