# menus-r8: the frame, the menu, its pages (lane A of D-059)

Round 8. Spec: `docs/design/menus.md`. Branch `ws/menus-r8`, from `pm/merge-hearth` at `625a59a`.

**Commit 0 (the contract; lane B branches from it): `COMMIT0`**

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

## Decisions made here (for the PM to record or overrule)

- A new plan is a `kind: 'building'` row with `id: 'plan:<kind>'`, `gives: 'new'`, `act:
  'setDown'` and no `placeUid`. A site being raised is a `making` row with `level: 1`.
- A row locked by a hearth level carries `bar` (warmth of the warmth that level needs), so the
  line can say "Needs hearth level 3. Warmth 60 of 150".
- Time words are `minute1 | minute2 | nightfall | morning | tomorrow`, the same names and
  thresholds as craft-r7's `gearWhen`; after that merge `whenOf` can delegate to it.
- Only the selected tab takes the focus. Up and Down walk tab, strip, page, foot; Left and
  Right on the tab turn the page; Tab, Shift+Tab, LB and RB turn it from anywhere. On the pad,
  d-pad left and right on the tab row move along the top row (tab, Close): pages turn with LB
  and RB, as the hint says.
- After a page turns, the focus is on its tab (never inside a page not yet read).

## Requests

- (none yet)
