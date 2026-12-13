# Home try (round 8)

Branch `ws/home-try-r8`, from `pm/merge-hearth`.

## What changed

- **The straw Hollow is pointed out.** A gold target on cream stands over the practice figure
  whenever it stands (`drawTryMark` in `scenes/hearth/index.ts`), so it reads from the hearthstone
  as a thing to hit and as yours. Never frost.
- **Said once in a story.** The first quiet moment of a later day at home (news box empty, no
  night Hollow, no plan in hand) says "Try your kit on the straw Hollow by the south road. It never
  hits back." It is kept as the progress beat `hearth.practice`. Never in the opening, nor in the
  sitting the opening ends in.
- **Said short after a change of kit.** A staff, cloak or pack taken, or a blessing put in a slot,
  while at home: "Try it on the straw Hollow by the south road." Once per change.
- **While it is asked (16 s, or until the figure is struck or a plan is taken up):** the target
  is larger and glows, a gold ring marks the ground under the figure, `data-try="1"` is on the
  HUD root, and a gold arrow at the page's edge points to the figure when it is off the page
  (`[data-role="try-arrow"]`; hidden while the night Hollow's frost arrow is up).
- **Bank verb:** `VERB_ICON.bank = 'light'` in `ui/touch.ts` (the kiln plate shows the flame).
- **Level tag:** the "Level N" tag on the next-level ring is a named HUD box
  (`data-hud="level"`) and is placed clear of every other named box and the page edge
  (`scenes/hearth/space.ts`; the boxes are read five times a second, not every frame). When no
  place is clear it is hidden.

## Files outside the lane

- `games/hearthwild/game/flow.ts`: new `markSaid(beat)` (a scene may not write progress itself).
- `tests/e2e/hearth.spec.ts`: one new test, "the straw Hollow is pointed out".

## Requests

- **Copy that is no longer true.** `hearthScene.hint.practice` ("Nothing you try at home is
  spent...") and the suggested "nothing is spent at home" contradict D-060(5): a bite at home is a
  real one from the store. The new lines say "It never hits back" instead. The old hint should be
  reworded by its owner.
- **hud-fit does not see the level tag yet.** `tests/e2e/hud-fit.spec.ts` never takes a plan in
  hand, so the new `data-hud="level"` box is only measured if that spec adds a state with a plan
  up. Not edited or run here (one spec only).
- **The straw figure itself is faint** (`scenes/combat-kit/draw.ts`, grey with a pale tint): the
  target carries the reading now, but a warmer straw colour there would help.
- Toasts ("Dusk. The keepers come in for supper.") are not named HUD boxes and can sit close to
  the objective chip at 667x375. Not part of this work.

## Checked by eye

Screens in `docs/design/screens/local/home-try-r8/` at 1280x720 and 667x375: arrival, first line,
quiet, blessing changed, away (gold arrow), beside the figure, plan in hand (level tag).
