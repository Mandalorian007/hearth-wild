# Truth, round 8: three things eyes-r8 saw and left open

Branch `ws/truth-r8` (from `pm/merge-hearth`). Screenshots at 1280x720 and 667x375 through the dev
routes, in `docs/design/screens/local/truth-r8/` (git-ignored), each read cold.

## 1. A freed region walked again says nothing untrue

- The scene knows a replay when the stage opens (`walkedAgain` in `scenes/expedition/run-seam.ts`:
  the region is already freed in the save; unit-tested).
- When the Warden falls on a replay the banner is "The cold lets go" (`ui.stage.wardenAgain`), not
  "The ring breaks"; when the stage clears it is "The blight lifts", not "<Region> wakes".
- The cracked ring does not fly to the traveller a second time, so "You take the cracked ring. It
  goes home with you." is not said again.
- The line that follows is "The glade is warm again. Walk through the gold marker to go home."
  (was "The ring is broken. ..."). The objective chip reads "The way is open", which is true.
- First walks are unchanged. No rules change.
- Seen: High Draught and Cinder Steps replays, bot-played, both sizes (`replay-hd-*`, `replay-cs-*`).

## 2. The hearth prompt steps off the straw Hollow

- Moving the figure could not fix it: prompt and action slots fill the middle of the foot of the
  page, and the figure stands on the road south, which is the only ground nothing is built on.
- The prompt box now steps to the nearer side of the figure when it would cover it
  (`Hud.promptClearOf`, called once a frame from `tickTry`; writes only when the step changes; keys,
  pad and mouse only). By touch the prompt already lives between the thumbs and is left alone.
- Seen: standing at the hearthstone, day and night, both sizes (`hearth-before-*`, `hearth-after-*`).

## 3. The creature stays clear of the trust bar

- The befriending camera keeps the creature's feet at least 125 px below the middle of the page,
  so the tallest creature (Kilnback, chimney and thought bubble) clears the prompt and trust bar; the
  traveller may stand up to 410 px below the middle for it (`PAIR_FEET`, `PAIR_FLOOR` in
  `scenes/expedition/index.ts`). Camera only; the seat and the rules are untouched.
- Seen: Cinder Steps after a bot fight, seed 7, both sizes (`cinder-before-*`, `cinder-after-*`).

## Open

- On a replay the fight itself still speaks of the ring: the Warden's lines, the strip's ring
  meter, "The way on opens when the ring breaks", and on the Cinder Steps the whole "give the ring
  back" step (rules: `ringReturn`). A design call on what a replayed Warden is, not a copy fix.
- At 667x375 with the creature far up the page, the traveller's feet sit behind the creature's
  opening caption until it clears (a few seconds).
- The small "Blessings · lent by keepers" label still crosses the straw Hollow's foot at the
  hearthstone.

## Requests

None.
