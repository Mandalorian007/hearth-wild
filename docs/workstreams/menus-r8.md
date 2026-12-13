# menus-r8: the frame, the menu, its pages (lane A of D-059)

Round 8. Spec: `docs/design/menus.md`. Branch `ws/menus-r8`, from `pm/merge-hearth` at `625a59a`.

**Commit 0 (the contract; lane B branches from it): `61d73ff`**

## The contract (commit 0)

Lane B reads these and never needs to edit them. Ask here ("Requests") for a change.

### `rules/hearth/upgrades.ts` (pure)

- `upgradesOf(state): UpgradeView[]`: one view per thing that has a next step and may be shown
  (D-054 is decided here: a piece of gear has no row until its maker is home and its bench
  stands). Order: ready, being made, short (least short first), locked, earned.
- `readyNow(state)`: the `ready` rows. `nearestUpgrade(state)`: the first `short` row, or null.
- `pageOf(view)`: `'gear' | 'plans' | 'hearth' | 'keepers'`.
- `gearValue(gear, level)`, `buildingValue(kind, level)`, `whenOf(state, seconds)`,
  `rankOpens(state, rank)`.
- `UpgradeView`: `kind` (`gear | building | hearth | slot | mastery`), `id` (`gear:staff`,
  `plan:still`, `building:<uid>`, `hearth`, `slot`, `mastery:<keeper>`), `gear?`, `building?`,
  `keeper?`, `placeUid?` (the standing building or site; absent on a plan not set down),
  `level` (the level the step reaches), `gives` + `res?` + `now` + `next` (the numbers shown),
  `cost`, `have`, `state` (`ready | short | locked | making | earned`), `act?` (`start` or
  `setDown`, only when ready), `missing?` (the good most short), `needsRank?`, `needsPlace?`,
  `maker?`, `at?`, `when?`, `progress?`, `bar?`, `opens?`.
- A place card shows the rows about its place with
  `upgradesOf(state).filter((v) => v.placeUid === uid)`: the building's next level, and any gear
  made at it. Reads the store only (no waiting stock, no carry).
- It allocates: call it when a card or page is drawn, or about once a second, never per frame.

### `ui/upgrade-row.ts`

- `upgradeRow(view, onStart, { picture?, resIcon?, blurb? }): HTMLElement`. One button, only on
  a `ready` row ("Start it", or "Set it down" for a new building); "Not yet" on `short` and
  `locked`; neither on `making` and `earned`. The button carries `data-key=<view.id>` and
  `data-act`. Root: `.hw-up[data-up=<id>][data-state][data-kind]`.
- `onStart(view)` is the caller's: `queueUpgrade(state, view.gear)` for gear,
  `upgradeBuilding(state, view.placeUid)` for a level, the placing flow for `setDown`.
- Words only: `upgradeName(view)`, `upgradeGives(view, blurb?)`, `upgradeLine(view)`,
  `opensList(opens)`.
- Styles are in `ui/styles.ts` (`.hw-up*`), usable inside any `.tc-overlay` element, panel or
  not.

### `ui/frame.ts`

- `openFrame(ctx, { title? | tabs?, selected?, page(id) => { body, foot?, strip? }, focus?,
  onPage?, onClose?, className? }): FrameHandle` with `select(id, focusKey?)`, `step(dir)`,
  `refresh()` (draw the page again; the focus stays on the control with the same `data-key`),
  `setTabs(tabs)`, `close()`, `selected`, `panel`, `element`.
- A card is a frame without tabs: `openFrame(ctx, { title, page: () => ({ body, foot: [..] }) })`.
  Close is in the top row (`[data-close]`); the foot is only the buttons passed as `foot`, main
  one last.
- Selectors for tests: panel `.hw-frame` (`[data-tabs]` with pages), tabs
  `[role="tab"][data-tab=<id>]` (`aria-selected`), count dot `.hw-frame-dot`, strip
  `.hw-frame-strip`, foot `.hw-frame-foot` (`[data-buttons]` when it has any).
- `openPanel` (ui/kit.ts) gained `head` and `foot` slots, which the frame uses. Nothing else
  about `openPanel` changed in commit 0.

### `content/lines/menu.ts`

Every word of the menu, ids `menu.*`. Lane B's card may use the row words through
`ui/upgrade-row.ts`; its own words stay in its own line files.

### `data-hud` names (agreed; lane B sets them, tests read them)

`objective`, `stock`, `keepers`, `news`, `hearth`, `menu`, `prompt`, `bar`.

`menu` is mine: the Menu button at the top right (commit 2). It keeps `data-touch="pause"` as
well, so `hud-fit.spec.ts` finds it either way; count it once.

## Log

- Commit 0: `upgrades.ts` (39 tests), `frame.ts` (17 tests), `upgrade-row.ts` (7 tests),
  `menu.ts`, the styles, `head`/`foot` slots on `openPanel`.

- Commit 1 (`cefa8ea`): the frame under every existing panel. Close at the top right, the foot
  only for buttons, no behaviour change.
- Commit 2: the menu (`ui/menu.ts`), with How to play and Settings as its pages
  (`ui/pages/*`). Pause is the menu; one Menu button at the top right on every device (Esc,
  pad Start, a tap); the title and the road open the same book. The map has no menu: Esc and
  Start walk back to the hearth.

### What commit 2 publishes (lane B and the other lanes read this)

- `ctx.panels.pause(page?)`: opens the book (on `page` when given). No-op on the map or when
  it is open. `ctx.panels.book`: the open `MenuHandle` or null (`select(id)`, `refresh()`,
  `retab()`, `close()`).
- `ctx.panels.pages(provider)`: a place gives the book its own pages (returns the release).
  Commits 3 and 4 use it for Gear, Hearth, Keepers and Plans; nothing in `scenes/hearth/**`
  has to call it.
- `ctx.panels.settings()` and `howToPlay()` still exist: they turn the open book to that page,
  or open the title's two-page book.
- The book's panel keeps the old class names so the specs of other lanes still find it:
  `hw-pause-panel` in play, plus `hw-settings-panel` or `hw-how-panel` while that page is
  selected. New: `hw-menu-panel`, `data-place="home|road|title"`, `data-page=<id>`.
- The road's "Walk home to the hearth" is a foot button of the book on every page
  (`[data-action="walk-home"]`, the same words), still through `ctx.panels.walkHome(question)`.
- The Menu button: `[data-hud="menu"]`. By keys and pad it is `button.hw-menu-btn` on the
  overlay root; by touch it is the old `.hw-tb[data-touch="pause"]` with a new face (book
  icon, "Menu"), in the same place, so `hand(page, 'pause')` still finds it. Both carry a
  hidden `.hw-menu-dot` for commit 5.
- Settings ends with groups: `.hw-set-group[data-group="sound|comfort|story"]`; the Stormwatch
  section is its own group before "The story". To add a group, append to the list in
  `ui/pages/settings.ts`.

## Decisions made here (for the PM to record or overrule)

- A new plan is a `kind: 'building'` row with `id: 'plan:<kind>'`, `gives: 'new'`, `act:
  'setDown'` and no `placeUid`. A site being raised is a `making` row with `level: 1`.
- A row locked by a hearth level carries `bar` (warmth of the warmth that level needs), so the
  line can say "Needs hearth level 3. Warmth 60 of 150".
- Time words are `minute1 | minute2 | nightfall | morning | tomorrow`, the same names and
  thresholds as craft-r7's `gearWhen`; after that merge `whenOf` can delegate to it.
- Only the selected tab takes the focus. Up and Down walk tab, strip, page, foot; Left and
  Right on the tab turn the page; Tab, Shift+Tab, LB and RB turn it from anywhere.
- After a page turns, the focus is on its tab (never inside a page not yet read).

- (2) "Close the book" (to the title) is in Settings' last group, "The story", behind a
  question ("Close the book" / "Keep reading"), beside "Reset story". The title's Settings has
  no story group: there is no story open to close or reset from the cover.
- (2) There is no "Resume" button: Close at the top right, Esc, B, Start, or a tap outside.
- (2) How to play keeps its words (the doc sync owns them) but is one column, and its controls
  table shows only the column of the device in hand at every size, not only on a small phone.
- (2) On a page with nothing to press (How to play), Up and Down, the d-pad and the stick
  scroll the page and the focus stays on the tab. The scroll rule moved into `ui/kit.ts`
  (`pageStop`): an arrow scrolls when there is no stop left in the page that way.
- (2) The engine's pad navigation walks a panel in DOM order, so d-pad down from a tab went to
  Close. The frame mends it on `focusin`: down from a tab goes into the page, up from the
  first control comes back to the tab, left and right on a tab turn the page (this replaces
  the commit 0 note that they move along the top row).
- (2) With keys the arrows do not stop on Close (Esc closes; a mouse or a thumb presses it).
  The pad reaches it with B. On the road the book opens with the focus on Close, so a press
  of A or Enter in the heat of a fight goes back to the fight.
- (2) Until lane B and the road place their own top-right boxes, `ui/styles.ts` makes room for
  the Menu button by keys and pad: `--hw-menu-room` on the overlay (236px, 0 by touch),
  `.hw-hearth-home { right: calc(28px + var(--hw-menu-room)) }` and `.hwx-tr { top: 120px }`.
  These two rules style other lanes' boxes from my file and should move to their owners.

## Requests

- Lane B, `tests/e2e/touch.spec.ts:410` and `:471`: `getByRole('button', { name: 'Resume' })`
  no longer exists. Use `pause.locator('[data-close]')` (or `action(page, 'close')`).
- Lane B, `tests/e2e/touch.spec.ts:1525`: Settings in the book is a tab:
  `pause.getByRole('tab', { name: 'Settings' })`.
- Lane B, `tests/e2e/touch.spec.ts:1196-1207` ("Settings has the touch rows"): on the title
  there is no `reset-story` and Close is above the page, so `order.reset` and `order.close`
  are no longer after Touch. Drop those two lines (Comfort after Touch still holds).
- Lane B: place `.hw-hearth-home` (the Day box) with `--hw-menu-room` in
  `scenes/hearth/styles.ts`, then tell me to drop my rule. The road lane: the same for
  `.hwx-tr` in the expedition styles.
- Lane B, for commit 4: `build` and `ledger` leave `Action`. Every `input.pressed('build')`,
  `pressed('ledger')` and their HUD buttons in `scenes/hearth/**`, and their rows in
  `tests/e2e/helpers.ts` and the hearth specs, go at the same time, or `pnpm check` goes red
  on the merge. PM: say which of us goes first.
- Docs sync: How to play still has the rows "Build" and "Ledger" until commit 4, and
  `menu.howto.*` in `content/lines/menu.ts` is not used yet.

## Commits 3 to 5 (done)

- (3) `34e548f` Gear page. (4) `d3a7da6` Hearth, Keepers, Plans pages; `build` and `ledger` unbound
  (the `Action` entries stay until lane B's reads are gone). (5) `6e17937` (+ `9ecc6ef`) the
  "Ready now" line, the tab dots, the Menu button's dot, the five-second e2e. Specs the book changed:
  `0665fa3`, `53568b7`, and the touch scroll test after them.
- PM answers taken: all proposed decisions accepted; `build`/`ledger` unbound, not deleted; the
  touch spec fixes are this lane's; the ending is a request (below).
- The line: with something ready it says "Ready now: <name>" (or "<n> things") and goes to the first
  row; with nothing ready it says "Nearest: <name>, <n> more <good>", from the first hour on. It
  never names a row the pages do not show.
- A plan in hand: Esc, Start or the Menu button puts it away first (`MenuHost.putAway`), then opens
  the book on the next press.
- Outside the lane A table: `scenes/dev/ui-kit-scene.ts` (one `keyGlyph(ctx, 'ledger')` removed);
  `tests/e2e/touch.spec.ts` (PM item c: Resume is the frame's Close, Settings is a tab, the story
  group is not in the road's Settings order check, the scroll test drags inside the page body);
  `tests/e2e/settings.spec.ts` (How to play has 8 rows, not 10); `tests/e2e/gamepad.spec.ts` (the
  R3 and Select rows are gone from the three pad lists; the keys/pad check looks for Start);
  `tests/e2e/play-steps.ts` and `tests/e2e/hearth.spec.ts` (the Tab-for-ledger step opens the
  book's Keepers page).

## Requests (after commit 5)

- `game/flow.ts`: a `readEnding()` that plays the chapter of `progress.ending` and returns to where
  it was called, without reopening the choice. "Read the ending again" in Settings' story group
  waits for it; `playChapter` is private and `chooseEnding` would undo the choice.
- Lane B (hearth-r8):
  - call `ctx.panels.pages(() => homePages(ctx, host), () => host.state())` with a real `MenuHost`
    whose `changed()` saves at once (the scene reloads the saved hearth on `resume()`) and which has
    `putAway`; then delete `sceneHost` in `scenes/hearth/menu/index.ts`;
  - remove the scene's own `build` binding (`scenes/hearth/index.ts`, the `pushContext('hearth', …)`
    with KeyB and R3): until then B and R3 still open the old Plans at home; remove the `build` and
    `ledger` reads, the HUD Plans and Ledger buttons, and `HomePanels.gear/plans/ledger/hearthstone`;
    then the two `Action` entries can go;
  - give placing a touch "Put it away" (Esc and the Menu button do it now);
  - `openGear` becomes `ctx.panels.pause('gear')`; then `gear/panel.ts` and `gear/styles.ts` go;
  - the tutorial's `openLedger` step and the guide chips open `pause(page)`;
  - "A new page in your book" moments (`menu.newPage`) when a page first appears;
  - a "Going up" row should open the site's card.
- Tests that still use the old panels and are the home train's to move: `gamepad.spec.ts` 'a hearth
  task: gather by hold, open the plans, set one down, the ledger' (R3 works only through the
  scene's own binding; Select no longer opens the ledger) and `panels.spec.ts` (the `plans` and
  `ledger` panels by dev hook). Not run here.
- Not this lane's: `rules/campaign.test.ts:132` ("keeps the first glades gentle…", 0.0766 against
  0.08) has been red since the merges of `pm/merge-hearth` and `ws/craft-r7`.
- econ-r8: the pages read only `state.stock` through `upgradesOf`; nothing here reads `carried`.
