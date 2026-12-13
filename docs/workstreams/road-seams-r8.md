# road-seams-r8: the five red road tests, and two touch seams

Branch `ws/road-seams-r8`, cut from `pm/merge-hearth` at "D-061: the build guard allows the one Discord link".

## The five failures: cause, and which side was wrong

All five were the tests. None was a fault a player would feel, with one design question (wind, below).

| Test | Cause | Evidence | Wrong side |
| --- | --- | --- | --- |
| `gamepad.spec.ts` "a road fight: strike, sidestep, a blessing and a berry" | Greenwake 1 now starts shut in behind a hedge gate (x 620 to 700) that opens when the lane lamp at (470,300) is lit. The test pushed the stick right into the shut hedge for 30 s. | Region data: `greenwake.ts` stage 1; `expedition.spec.ts` already lights the lamp first. | Test (stale choreography). Now the pad walks to the lamp, the prompt names A, a press lights nothing, a hold lights it (`stones` 0/2 to 1/2), then the walk right. |
| `touch.spec.ts` "on the road: the thumb walks, Step and Strike answer, the HUD stays clear" | A bug in the test's `Fingers` harness: `lift(id)` and `tap()` sent CDP `touchEnd` listing the fingers that *stay down*. Chromium ends the points it is given (all of them when given none). So tapping Step with a second finger lifted the walking thumb and left the button finger down. | DOM event log: lifting finger 9 gave `pointerup` for the stick's pointer; stick `data-rest=""` after the tap; traveller stopped at x=940 (the end of the wind lane, which had carried it). A standalone CDP probe confirmed the `touchEnd` rule. It was masked before because the first pack used to wake near the start; it now wakes at x of about 1090. | Test harness. `touchEnd` now lists only the lifting finger. |
| `touch.spec.ts` "the fixed stick: pinned in the picture's corner, and only there" | The "a thumb far from the stick does not take it" check stood the traveller inside High Draught 1's wind lane (x 420 to 940), which carries whoever stands in it (traversal.md 3.2). `tx` moved from wind, not from the stick. | Expected 700, got 820, then 660/760 after the harness fix: always a drift of +x at the lane's pace. | Test. The far-thumb check is now asked at the start (x=220, 200 px before the lane), same `toBe`. The second-hand strike now also asserts the stick is still held after it and rests after the lift (which the old harness could not have passed). |
| `touch.spec.ts` "tap to walk: a tap goes there, a hold steers, a tap on a thing uses it" | The tapped place (world x of about 470) was inside the wind lane: the walk arrived and the wind carried the traveller on (−103 to −153 px). The gather part tapped `nodex/nodey`, the nearest glow as the crow flies, which is now (240,880) across a drop. | Stage data; the measured overshoot is in the wind's direction only. | Test. The place is now 160 px from the start, asserted short of the lane; the glow is the one on the first straight (1060,1300). |
| `touch.spec.ts` "tap to walk: a finger on the thing, or on Use, never turns into a walk" | Same `nodex/nodey` glow across the drop: Use never went live because the traveller could not get there. | As above. | Test. Same glow on the first straight (517 px from the first pack, outside its 470 wake). |

What a player would have felt: nothing from these five. The one thing worth a decision: after a tap walk arrives inside a wind lane the traveller is carried on, as with any standing traveller. That is the wind rule as designed; it is not changed here.

## Built besides (the brief's two gaps)

(a) Tap to walk goes round a wall. `ui/touch.ts`: `TapWalk.step` takes an optional way round (`far`, `viaX`, `viaY`); `driveTap` asks the screen root's `hwWayTo(x, y, out)` hook (same pattern as `hwHollowAt`). `scenes/expedition/index.ts`: `wayTo` answers 0 in plain sight (`clearLine`), the grid length and next point from `walkDistance`/`wayToward` otherwise, −1 beyond `TAP_ROUND_MAX` (1600 px) or with no way; then the old behaviour holds (walk straight, "No way there"). No allocation per frame (one scratch point).

(b) Stick modes: a finger that lands on a Hollow strikes it wherever it is on the glass, the thumb's half included; the thumb still takes the stick. One moved line in the pad's `pointerdown`.

## Not done

- No e2e yet for (a) or (b). (a) has three unit tests in `ui/touch.test.ts` on `TapWalk` (takes the way round, same wall is "blocked" without it, gives up when the way round is shut); the scene's `wayTo` hook is typechecked only. (b) is untested.
- `befriend.spec.ts:68` and `expedition.spec.ts:70` were not run ×5.
- No screenshots taken. `pnpm build` and the three-spec run were not repeated after the changes (round 8 rule: only the five by `-g`).

## Hunks outside the named tests

- `tests/e2e/touch.spec.ts`: the `Fingers` harness (`send`, `tap`, `lift`), used by every touch test; two constants by `ROAD` (`WIND_FROM`, `GLOW`).
- `games/hearthwild/ui/touch.ts`: `TapWalk` (field `routed`, three optional `step` arguments), `HollowPick.hwWayTo`, `driveTap`, the strike-before-zone line. Nothing near the pause/menu button or the pack chip.
- `games/hearthwild/scenes/expedition/index.ts`: three imports, two constants, one hook line in `enter`, the `wayTo` method.
- `games/hearthwild/ui/touch.test.ts`: three tests, one import.

## Proposed decisions

1. A tap walk routes round walls up to 1600 px of walking; further, or with no way, it walks straight and says "No way there".
2. In stick modes a finger on a Hollow strikes it anywhere on the glass.
3. Open question: should a tap walk hold its ground in a wind lane once arrived? Today it is carried, like any standing traveller.

## Requests

None.
