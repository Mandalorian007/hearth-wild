# kit-fix-r7 log

Branch `ws/kit-fix-r7`, cut from `pm/merge-hearth` at `60ee55b`. Lane: the fighting-kit e2e
tests that failed about one run in three (`hearth.spec.ts` "the whole fighting kit at home, by
keys", `gamepad.spec.ts` "the whole fighting kit at home, by pad"), and `touch.spec.ts` "a tap on
a Hollow strikes it (stick)".

## 1. A blessing pressed during a sidestep was thrown away (product bug)

Seen: in the failing run the `1` key landed on the last frame of the 0.18 s sidestep
(`sidestepT` 0.013). `stepTraveller` returned early for the whole sidestep (and the whole Gale
Step dash), so the press was never read. A player felt a dead button: a blessing asked for just
as a sidestep ends did nothing, at home and on the road.

Fix (`rules/combat/traveller.ts`): a blessing or sidestep pressed mid-sidestep or mid-dash is
kept for `PRESS_KEEP` (0.25 s, longer than either move) and taken on the first free step. A fresh
press goes first; a kept blessing still on cooldown is let go; nothing is kept while free.
`Traveller` gains `keptBlessing`, `keptSidestep`, `keptT` (`types.ts`, `sim.ts`).
Tests: `rules/combat/press-keep.test.ts`.

The bot (`rules/combat/bot.ts`) asks on every step, so a kept press would fire a stale wish: it
now asks for no blessing or sidestep while it is mid-move, which is what the old rule did with
those presses. The balance floors are untouched.

## 2. The practice prompt showed where a strike could not reach (product bug)

Seen: the failing pad run stood 296 px from the straw figure with the "practice" prompt up; the
prompt showed within 300 px of the figure's middle, but a strike reaches 250 px to its edge
(294 px to its middle). In that 6 px band the swings met air.

Fix: `figureInReach` (`rules/hearth/practice.ts`) says whether a held strike will find the
figure, from the same numbers the fight uses, less 8 px. The hearth scene's prompt asks it
instead of its own 300 px. Tests: `rules/hearth/practice.test.ts`.

## 3. The stick tap test stepped about where no tap could land (test)

Seen: near the road's start the camera stops at the road's edge, so the traveller stands in the
thumb's half of the glass and so does a Hollow beside them. In stick mode that half is the
stick's, so the test found nothing to tap for the whole minute while it stepped back and forth
there. The test now keeps its steps to the stretch where the camera follows (`FOLLOWS`); what it
asserts is unchanged.

Note for the touch lane: in stick mode, at the first 700 px or so of a road, a Hollow beside the
traveller cannot be tapped (the strike button still works).

## Requests

- None.

## Not found

- `hearth.spec.ts` "tonight's chip never blinks…" (Plans never opened after `b`): failed once in
  40 runs under load, then 0 in 160 with probes in. In the probed runs every `b` reached the
  scene as a press with no modal up. Cause unknown.
- `touch.spec.ts` "tap to walk: a tap goes there, a hold steers, a tap on a thing uses it": in
  the last four-spec run (each test twice) one of its two runs failed at the hold on Use (the
  node count did not fall in 6 s). Alone it then passed 20 of 20. Not looked into; nothing this
  lane changed is on that path (no sidestep, no blessing, no hearth).
