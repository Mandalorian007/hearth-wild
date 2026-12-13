# shell-r6

Lane: `scenes/homecoming/**`, `scenes/title/**`, `scenes/map/**`, `ui/panels.ts`, `ui/styles.ts`,
`ui/kit.ts` (not its gamepad glyphs), `ui/lines.ts` (not `shell.how.*`), `content/lines/journey.ts`,
`tests/e2e/panels.spec.ts`, `tests/e2e/screens.spec.ts`. Branch `ws/shell-r6`, based on `f3f1266`
(before the gamepad lane merged; see "For the merge").

## What changed

### 1. A press that began before a panel opened does not count

- New `ui/press-guard.ts` (pure, tested with a fixed clock in `press-guard.test.ts`): a key that
  was down when the panel opened is ignored until it is let go (its repeats and its release do
  nothing); a pointer that went down before the panel opened does not click.
- `ui/kit.ts` `openPanel` applies it to every panel (capture-phase listeners on the document,
  only while that panel is on top).
- New `PanelSpec.afterFight`. A page that opens under hands that were fighting:
  - takes no input for its first second (`SETTLE_MS = 1000`): keys, clicks and taps. Its buttons
    are disabled and dimmed for that second (`data-settling` on the panel), so the wait shows;
  - after that closes only by its own button: Enter, a click or a tap. Strike, Sidestep, Eat,
    Use, Esc, the gamepad's B and a click or tap beside the page do nothing;
  - Enter finds the button even when a click beside the page took the focus away.
- `scenes/homecoming` (the fall page and the homecoming page are the same panel) sets
  `afterFight: true`.

### 2. Days and Warmth, said where they show

- Map (`journey.map.away`): "It is Day 1. You come home on Day 3, or Day 2 if you fall. A fall
  starts its stage again." (A longer line pushed the buttons out of the note on a phone.)
- Fall page (`journey.home.days.fell`): "You left on Day 1 and woke on the morning of Day 2. A
  fall ends the road a day early. You keep what you gathered." (The page already said which
  stage starts again.)
- Homecoming and fall page: a new line under "What to do next" (`data-role="warmth"`), built
  from `warmthProgress` and `WARMTH`: "Warmth 20 of 60 for Hearth level 2." then what raised it
  on this trip ("The Light you carried in added 6." / "Twigjack living here added 20." / both),
  or, when nothing did, what does ("Light you carry home, keepers, buildings and gear raise it.").

### 3. Dead CSS

- The four `.hw-home > … { order }` rules in `ui/styles.ts` are gone (the page is built in
  reading order; nothing used them).

### 4. How to play scrolls

- Up and Down scroll a panel's body when the next stop that way is the pinned foot (or there is
  none) and there is more to read; a list still walks its rows first. A held d-pad or left stick
  does the same while the focus is on the foot. In the kit, so every panel has it.

### 5 and 10. How-to-play columns

- Touch, Use row: "The gold button. It names what it does here: Gather, Talk, Open."
  (`shell.touchUse`) in place of a glyph that read "Use", which the button never says.
- Gamepad column: each glyph is a `kbd.hw-key[data-pad-act="<action>"]`, so the kit on main
  (`followPad`) renames it for a PlayStation or Nintendo pad. An action with no button in this
  place shows "Not in this place" (`shell.notHere`) in any column: never an empty cap.

### 7. Title menu fits a phone

- `scenes/title`: under 520 px of height the menu is a grid: Continue on its own row, the
  where-you-are line, then New story, How to play and Settings side by side (without a save:
  New story on its own row, then two). Measured on touch at 100% and 150% text: last row ends at
  274 of 375 and 281 of 390. 1180×820 and 1280×720 are unchanged.

### 8. Map and wording

- `scenes/map/carry.ts` `emptySlotChip`: "An empty slot. Set Gale Step in it at the
  hearthstone." when a blessing is waiting; "An open slot. The next keeper you bring home lends
  a blessing for it." when none exists yet (`data-slot="unset" | "open"`). Unit tests in
  `carry.test.ts`.
- "keeper" for the player: none in my files. Two in `content/lines/story.ts` (see Requests).

### 9. Start closes the pause menu

- `ui/panels.ts`: the pause scene reads Start straight from the pad (the panel stack owns the
  pad under a panel and does not read Start). Start has to be let go after the press that opened
  the menu; the next press closes it, only when the pause menu itself is the top panel (over
  Settings or a question it does nothing). `game/ctx.ts` already ignores Pause until it is let
  go after a close, so the same press does not reopen it. `game/ctx.ts` is unchanged.

## Tests

- Unit: `ui/press-guard.test.ts` (9), `scenes/map/carry.test.ts` (new cases for the slot chip and
  the away line).
- E2E, all in `tests/e2e/panels.spec.ts`:
  - fall page under a stopped clock (Playwright `page.clock`, so "the first second" is exact):
    held Space and J, Enter/Esc/Q/E and a click in the first second, the release of the held
    keys, fresh Strike/Sidestep/Eat/Use/Esc and a click beside it do not close it; Enter does;
  - a mouse button held since the fight does not click; a new click does;
  - 844×390 touch: taps on the button in the first second and a tap beside the page do nothing;
    a tap after does;
  - any panel: Enter held from the button that opened it does not press Close;
  - how to play: Up/Down scroll and Close keeps the focus; d-pad and stick scroll (stand-in pad);
    no empty key cap or cell at the hearth or on the road; every pad glyph has `data-pad-act`;
    the touch Use cell reads as above;
  - pause on a stand-in pad: Start opens, Start closes, one press each; a held Start is one
    press; over Settings Start does nothing;
  - title: every menu button on the glass, uncovered, at 667×375, 844×390, 1180×820, 1280×720,
    text 100% and 150%, with and without a save;
  - the fall panel in the fit check is now a real fall (`flow.fall()`): the old `?scene=homecoming&woke`
    showed the ordinary homecoming.
- Checked that the fall tests fail without `afterFight` (2 of 4 fail; the other 2 cover the
  rule every panel has).

## Gates

- `pnpm check`: passed. 53 test files, 1270 tests; typecheck, lint, boundaries, public check ok.
- `pnpm build`: passed (`check-dist` ok).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test screens panels settings pause story --repeat-each=2`:
  140 of 140 passed on the last run (8.8 min). The run before it, on the same code, had 138
  passed and 2 failed: "every story page" in `screens.spec.ts` hit its 120 s timeout twice
  (once waiting for boot) while the machine's load average was about 23 from other work. That
  test and the story scene are untouched by this lane; run alone it passed 8 of 8.

## Verified and assumed

Verified in a browser (headless Chromium, dev server): everything under Tests; screenshots of
title, settings, pause, how to play (hearth and road), map, fall and homecoming at 667×375,
844×390 and 1280×720 read cold after the changes (`docs/design/screens/local/shell-r6/after/`).

Assumed, not verified:

- Real hands. The one-second wait and the stand-in pad are tested; no person has played a fall
  on a phone or a real pad with this.
- "Not in this place" in the gamepad column. On this branch's base every action has a pad
  button, so the words never show here. On main `padLabel` returns null for those actions; the
  cell then takes this path. To be looked at after the merge.
- PlayStation and Nintendo names reaching the how-to-play column: depends on main's
  `followPad` finding `[data-pad-act]`. Not on this base.
- The touch Use button's words (Gather, Talk, Open) are taken from `ui/touch.ts` comments and
  the brief, not read from a screenshot of each verb.

## For the merge

- `ui/kit.ts` and `ui/panels.ts` were both changed by the gamepad lane on main. Mine: in
  `kit.ts`, `PanelSpec.afterFight`, `guardPanel`, `settlePanel`, the scroll helpers and their
  wiring in `openPanel`; in `panels.ts`, the how-to-play cell builders and the pause scene's
  `update`. If main's how-to-play column already uses `keyGlyph`, keep "an empty label shows
  `shell.notHere`".
- The stand-in pad in `panels.spec.ts` (`plugPad`) is a copy of the one in
  `tests/e2e/gamepad.spec.ts` on main; the three pad tests can move there.

## Proposed decisions

1. Pages that follow a fight (`afterFight`) ignore all input for one second and close only by
   their own button; Esc and a tap outside do not close them. This is an exception to D-044's
   "every panel closes with Esc and a tap outside".
2. A press that began before a panel opened never counts, on any panel.
3. Up/Down (and the pad) scroll a panel before the focus goes to its pinned foot.
4. On a screen under 520 px tall the title menu is a grid, not a column.

## Requests

- Hearth lane (`shell.how.*` in `ui/lines.ts`): `shell.how.hearthBody`, `roadBody` and
  `meadowBody` draw a touch glyph that reads "Use" ("Hold (Use) to gather"). The button never
  says Use. Proposed on touch: "Hold the gold button to gather." Either separate touch lines or
  a `{use}` glyph that reads "the gold button" on touch.
- Touch lane (`ui/touch.ts`): `touch.how.menus` says "Tap outside a page to close it." That is
  not true of the fall and homecoming pages now. Proposed: "Tap what you want. Tap outside most
  pages to close them."
- Story lines (`content/lines/story.ts` lines 112 and 143): "Turn back, keeper." and "You carry
  six borrowed things, keeper." call the player "keeper". Proposed: "traveller".
- Expedition lane: any page it opens straight after a fight (a stage summary) should pass
  `afterFight: true` to `openPanel`.
- Hearth lane: the hearth's own Warmth readout could use the same words as the homecoming line
  ("Warmth 20 of 60 for Hearth level 2").

## Note on a shared scratch folder

Early in this lane my dev-server script kept its pid in a file in the scratch folder, which
other agents also use. Another agent wrote a file of the same name. On one restart my script
stopped the pid in that file, which may have been that agent's dev server and not mine; I cannot
confirm either way. From then on I used my own subfolder and port, and stopped a server only
when it listened on my port from my worktree.
