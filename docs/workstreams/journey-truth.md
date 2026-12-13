# Workstream log: journey-truth

Branch `ws/journey-truth`, cut from 613dd3b (which already contains af08fb7). Eleven findings from a
cold first-player review of the screens between the hearth and the road.

## What changed, by finding

1. **Homecoming contradicted itself.** The report line `home.nobody` ("No keeper lives here yet") is
   written before the new keeper is added. The homecoming scene now leaves it out when a keeper came
   home. Cause is outside this lane: Request (b).
2. **Next step disagreed with the hearth goal.** `suggest()` offers the empty slot before the nest.
   The homecoming scene now checks the hearth itself: a keeper without a nest gets "{keeper} needs a
   nest first. Then set {blessing} at the hearthstone." Cause is outside this lane: Request (a).
3. **Day counts.** Source of truth: `awayDays(kind)` in `game/run.ts` (`AWAY_DAYS`: road 2, fall 1)
   and `flow.hearth().day`. The map says "It is Day N. You come home on Day N+2, or Day N+1 if you
   fall." Homecoming says "You left on Day A. It is the morning of Day B." from the same numbers.
   The old "two days" strings are gone.
4. **After a fall.** The panel is titled "You fell on the road" and says "Stages you cleared stay
   cleared. Stage N of M starts again from its beginning." (or, in the meadow, that the Warden stays
   broken and the keeper still waits). `ui.fall.body` and the pause confirm say the same.
5. **Map confirm.** Enter or pad confirm on the selected, open place sets out at once. A mouse click
   on a stop still only selects it and moves focus to "Set out".
6. **Story page 3** is now "The old hearthstone … Today, before dark, you carry a flame back to it."
7. **Blessing icons.** Every blessing ring is lantern gold. Gale Step is warm straw and cream; Tide
   Wall is deep teal with a cream crest; the tonic bottle glass is cream. Nothing the player owns
   uses frost. All six were rendered and read on light and dark grounds.
8. **Befriend success** holds until the player presses interact/confirm or clicks "Walk home
   together", which appears after 1.6 s. The hearts and the plate stay up meanwhile.
9. **Title.** The build label is kept on the root as `data-release` for support. The visible mark
   is "Edition v0.1.0", small, centred, in the display face, and only when the label carries a
   version. The cut-off orange shape is the anvil ingot in `art/cover.ts`: Request (h).
10. **Words.** "Stage" and "Hearth level" in every line this lane owns. One-line glosses: keeper and
    blessing on the map until the first keeper is home, and again on the first keeper homecoming;
    light on the first homecoming that brings any.
11. **Meadow berries.** `flow.finishBefriend()` takes no argument and never charges. The meadow now
    shows no berry count and spends nothing unless the flow exposes `chargesMeadowBerries === true`.
    Request (c).

## Decisions

- The day line is computed in the scenes from `awayDays` and the hearth day, not from report text.
- The keeper gloss sits under "You carry" on the map, not in the detail panel, so the panel fits at
  150% text.
- Homecoming shows five report lines before "N more" (was six) to make room for the day line.
- Keyboard and pad confirm are told from a mouse click by `event.detail === 0`.
- No visible edition mark when the release label has no version; a bare hash reads as debug.
- Edits outside the listed files, both forced by the fixes: `tests/e2e/journey.spec.ts` (its
  keyboard test asserted the old two-press Enter) and `content/lines/story-tutorial-ui.test.ts`
  (asserted "Hearth Lv").

## Requests

- (a) `game/run.ts` `suggest()`: test "keeper without a nest" before the empty-slot branch.
- (b) `rules/hearth/report.ts` or `game/flow.ts`: do not emit `home.nobody` when a keeper arrives.
- (c) `game/flow.ts`: `finishBefriend(spent?: { berriesSpent: number })` takes the berries from the
  pack (also on a meadow retreat) and sets `readonly chargesMeadowBerries = true`. The meadow then
  shows the count and charges it with no further change.
- (d) `content/lines/hearth.ts`: "Hearth Lv" → "Hearth level" in `home.rank`, `no.rank`, `new.rank`,
  `chip.rank`.
- (e) `content/lines/expedition-scene.ts` `expedition.stage`: "Glade {stage} of {total}" → "Stage
  {stage} of {total}".
- (f) Optional: `fromDay`/`toDay` on `HomecomingResult`, so scenes need not derive them.
- (g) `ui/lines.ts:48`: "what you had cleared stays cleared" → "stages you cleared stay cleared".
- (h) `art/cover.ts`: Kilnback at (470U, 330U) covers the forge anvil and its orange ingot, and the
  anvil crosses the frame line. Move one so the anvil is whole and inside the frame.
- (i) `scenes/expedition/draw.ts` (~476, ~510): friendly hazards are drawn in `EL.wind` (`#a9c7b8`),
  which reads as frost. Use a warm tint.
- (j) `.github/workflows/pages.yml`: the label `main-<sha>` has no version, so Pages shows no
  edition mark. Use e.g. `v0.1.0 · <short sha>`.
- (k) Comments in `content/hearth.ts` and `rules/hearth/story.ts` still say "A hearth at dusk".
