# befriend-r8: the befriending is played where the Warden fell

Round 8. Branch `ws/befriend-r8`, cut from `pm/merge-hearth` (merged again at `8616494` for the
browser queue and the e2e kit). Proposed decision: D-064 (the PM logs it). The design as built
is in `docs/design/game-design.md` §4.

## What the player sees

| Game time | What happens |
| --- | --- |
| 0 s | The Warden breaks. Its last line shows. Hazards, pulses and marks are gone; any Hollow left is stilled; what was left to gather goes in the pack. The stage is banked. |
| 0 to 2.6 s | A front of warm light runs out from where the Warden fell. Behind it the ground takes the region's mended colour and grass and flowers come up. Prompt: "The fight is over. The glade is mending." The fight's buttons and the goal chip are put away. The traveller can walk. |
| after the banner and the Warden's words | The road's HUD comes down and the befriending's goes up, on the same ground. Prompt: "The glade is safe now. Watch the ring of light." A gold ring draws itself round (1.1 s), closes with a flash and a short proud sound (0.35 s), and the keeper steps out (0.75 s). No trust bar yet. |
| then | The befriending, unchanged (D-036, D-040, D-051): "It has not seen you yet. Stand still and watch it." and on from there. The camera frames the traveller and the creature. |
| befriended | "It trusts you.", the tally and the naming plate; the pair sits lower on the page, under the words. Use, or the button, walks home together: homecoming, as before. |

On the Cinder Steps the cracked ring is returned first, as before; the ring of light waits for
it. The Ringworks has no creature and is unchanged. A freed region walked again mends the same
way and is left by the gold marker, as before.

A reload at any point after the fall: the stage is already banked, so the next trip opens the
mended glade with the creature in its ring (D-020's rule, kept).

## Controls in the phase

| Action | Keys | Pad | Touch | Mending (before the ring) | Ring and befriending |
| --- | --- | --- | --- | --- | --- |
| Move | W A S D, arrows | left stick, d-pad | stick, or tap to walk | walks | walks (footsteps at its back still startle it, as before) |
| Use | E | A | the gold button, "Offer" | nothing | offers a berry or an open hand; once befriended, walks home together |
| Strike | J, mouse | X | not shown | nothing, says nothing | nothing, says nothing |
| Sidestep | Space | B | not shown | nothing | nothing |
| Blessings 1 to 4 | 1 2 3 4 | LB RB LT RT | not shown | nothing | nothing |
| Eat | Q | Y | not shown | nothing | nothing (berries are for offering) |
| Pause | Escape | Start | pause button | pause menu | pause menu; "Walk home" asks the befriending's question and leaves the keeper waiting |

## What was built

- `rules/combat/glade.ts` (pure): `settleGlade`, `openMended`, `gladeSeat`, `standOff`,
  `walkGlade`, `wardenGround`.
- `scenes/expedition/glade-phase.ts`: the phase clock, `fight → mending → ring → befriend →
  done`.
- `scenes/expedition/mend.ts`: the mending, one look per region, nothing allocated per frame.
- `scenes/befriend/befriending.ts`: the meadow scene, moved (`git mv` from `index.ts`) and made
  a component the expedition scene hosts. The separate meadow scene is gone; the flow's
  `befriend` scene name now builds the expedition scene already mended, so the dev route
  `?scene=befriend` (inert in production, tested) opens the mended glade.
- `game/flow.ts`: `creatureWaits()` and `wardenFell(result)`.

## Hunks in files other lanes hold

- `games/hearthwild/scenes/expedition/index.ts`: the glade fields and constants; `enter` for a
  mended glade; `mendBeat`, `startFriend`, `mendWalk`, `settle`, `befriend`; the `wardenBroken`
  branch; exit marker and prompts off once the glade is on, with the mending prompt first in the
  prompt chain; `hud.fact('glade', …)`; the camera framing the pair; `friend.draw` in `render`.
- `games/hearthwild/scenes/expedition/draw.ts`: `View.mend, mendX, mendY, glade, offer`; the
  `MendDraw` field and its draw call; no exit marker in a glade; the `offer` pose.
- `games/hearthwild/scenes/expedition/run-seam.ts`: `creatureWaits`, `wardenFell`; the dev kit
  default also for `scene=befriend`.
- `games/hearthwild/scenes/expedition/styles.ts`: one block of rules (the bar and goal hidden
  while mending; no trust bar while the ring draws).
- `games/hearthwild/ui/touch.ts`: one condition (no fight buttons while `data-glade` is
  `mending` or `ring`).
- `games/hearthwild/game/flow.ts`, `flow.test.ts`: `mended` param, the two methods, two tests.
- `games/hearthwild/main.ts`: the `befriend` factory.
- `games/hearthwild/rules/combat/index.ts`: one export line.
- `games/hearthwild/content/lines/befriend.ts`: two lines (`befriend.prompt.mending`,
  `befriend.prompt.ring`).
- `tests/e2e/play-steps.ts` `playMeadow` (name and signature kept): reads `data-hero` and
  `data-seat`, and walks toward or back from the creature on whichever side it sits; `hold`
  takes several keys.
- `tests/e2e/gamepad.spec.ts`, the meadow test: reached through a Warden's fall; the stick leans
  toward the seat; the fight's buttons are pressed and spend nothing.
- `tests/e2e/touch.spec.ts`, tap to walk in a meadow: the creature's place is read from
  `data-seat` (was a fixed point).
- `docs/architecture.md`, `docs/testing.md`: one sentence each.
- `tests/e2e/full-run.spec.ts`, `tests/e2e/hearth.spec.ts`: not touched.

## Requests

- road-polish: `expedition.next.meadow` ("Walk through the gold marker to the meadow.") is no
  longer shown on a first clear, and is wrong on a freed region's replay, where there is no
  meadow to walk to. It wants new words, or `expedition.next.on` there.
- audio (optional): the ring closing reuses the `befriended` cue, quieter and pitched up. A cue
  of its own would be better.
- PM: log D-064. `docs/testing.md` still says "meadow" in several rows; the word now means the
  mended glade.

## Verified, and how

- `pnpm check`: green.
- `pnpm build`: green (run twice: the cold read of the first screenshots changed game code).
- `tests/e2e/befriend.spec.ts`: 12 passed, twice (the second after those fixes). The machine was
  not quiet either time, by the suite's own report.
- Screenshots read cold at 1280×720 and 667×375, in `docs/design/screens/local/befriend-r8/`.
  What they showed and what was changed: "The way is open" and Strike, Sidestep and Eat were
  still shown while the ground mended; the trust bar read "Standing still. Trust is growing."
  before there was a creature; "It trusts you." sat on top of the pair.

## Not proven

- Only High Draught was seen in a browser. The other five regions' looks are held by a unit
  test (all differ, none near frost), not by eyes. Cinder Steps (ring returned first) was not
  run in a browser after this change.
- Not run here, and they pass through this code: `gamepad.spec.ts -g meadow`, `touch.spec.ts -g
  meadow`, `panels.spec.ts`, `perf.spec.ts`, `boot.spec.ts`, `journey.spec.ts`, `story.spec.ts`,
  `expedition.spec.ts`, `pause.spec.ts`, `save.spec.ts`, `full-run.spec.ts`.
- Frame cost of the mending on an integrated GPU was not measured.
