# expedition-polish: the fight and the meadow, read cold and made good

**Owns:** `games/hearthwild/scenes/expedition/**`, `games/hearthwild/scenes/befriend/**`,
`games/hearthwild/content/lines/expedition-scene.ts`, `tests/e2e/expedition.spec.ts`,
`tests/e2e/befriend.spec.ts`.

Read `expedition-scene.md` Log first. Play every destination by hand-like input and with `?bot=1`.

- First fight clarity: within ten seconds a new player must know how to strike, that frost on the
  ground is where harm lands, and how to get out of it. Check each new Hollow kind and each
  Warden introduces its idea once, in the world, before it can hurt much.
- First trip shows no blessing slots: show the four slots truthfully (empty / unopened) so the
  HUD teaches what the hearth gives.
- A freed glade keeps dead trees and cold tints: the clear must *look* warm (non-negotiable 1).
- The meadow: berries offered must come from what you carry (ask `playtest` via Requests if flow
  needs a method; work through `flow.expeditionRun()` carry meanwhile); make trust, mood and
  the next action unmistakable; walking home from the meadow asks first.
- The walk-home question is a monkeypatch of `flow.retreat` in `run-seam.ts`: keep the
  behaviour, make the code plain and safe (restore on every exit path).
- Feel: hit stop, shake (honour the setting), flashes that never hide the traveller for long,
  sounds for strike/hit/break/telegraph/low flame, a clear low-flame state. Tune within the scene.
- Dev routes now use the campaign kit (`&kit=save` keeps the saved kit): keep that.
- Gamepad glyphs and play; frame cost at the busiest stage (measure, report numbers, remove
  allocations).
