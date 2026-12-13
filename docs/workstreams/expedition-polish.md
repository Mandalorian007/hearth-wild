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

## Log

Branch `ws/expedition-polish`. Only owned files changed (scenes/expedition, scenes/befriend,
`content/lines/expedition-scene.ts`, the two e2e specs) plus this Log.

### What landed
- **First fight.** High Draught glade 1 holds a "Strike the Hollow" prompt (with the key or pad
  glyph) until the first blow lands; the first telegraph shows the sidestep line. Telegraphs now
  carry unlit frost edges (ring, cone edges, band rectangle), a faint frost fill on circles and
  up to six cold lights, so they still read frost inside the lantern's warm pool.
- **Each idea once.** `teachOnce` in `scenes/expedition/index.ts` shows a line the first time a
  thing appears in the first glade of a region: Spitter (Greenwake 1), plated Hollows, discharge,
  thorns, puddles, cinders, gusts; and one line as each of Briar, Sluice, Ashmother and the
  Ringwright is met. It queues behind a hint already on screen. The existing `twist.*` lines in
  `content/lines/combat.ts` were shown nowhere before this.
- **Blessing slots.** Always four: "Not open" (dark, dashed) or "Empty", under the label
  "Blessings · lent by keepers at your hearth".
- **Freed glade.** Dead trees are redrawn as trees in leaf, the way on gets a warm light and a
  gold ring, and a glade without a Warden also warms when cleared.
- **Low flame.** Under a quarter: the meter changes, the prompt says "Your flame is low. Eat (Q)."
  (or to walk home when nothing is left to eat), a sound plays once on the way down.
- **Feel.** Input pressed during hit stop is latched, not dropped. The hurt flicker never takes
  the traveller under 56% opacity; the hurt wash is lighter. Shake still honours the setting.
- **Meadow.** A "Berries to offer" chip; each try takes one berry from the pack while any remain
  (an open hand after that, and the page says so). Prompt, trust bar and mood sit together at
  the top centre. Walking home from the meadow asks first.
- **Walk-home question.** `guardRetreat(ctx, {body, result?})` in `run-seam.ts` returns a release
  function; scenes call it in `exit`. One wrapper per flow, restored when the last asker leaves,
  and left alone if someone else replaced `flow.retreat` meanwhile. Behaviour is unchanged.
- **Allocations.** `for…of` in `fx.ts` update/draw and the per-frame `marks.values()` and pose
  template string in `draw.ts` are gone.
- Dev routes still use the campaign kit; `&kit=save` keeps the saved kit (also for the meadow's
  berries).

### How to see it
`?scene=expedition&dest=highDraught&stage=1` (first fight), `&dest=greenwake&stage=3` (Briar),
`&dest=ringworks&stage=1&bot=1` (busiest), `?scene=befriend` (meadow). Tests publish
`data-hits` and `data-low` on the expedition root besides the earlier facts.

### Verified
- `pnpm check`: pass, 761 unit tests. `pnpm build`: pass.
- Own specs, each test twice: 32 of 32. Whole `pnpm test:e2e` once: 54 of 54 (49 on main plus
  three new expedition tests and two new meadow tests).
- Bot tour of all 20 stages (seed 7): every one cleared, no console errors.
- Every lesson line seen on screen in a bot run of 13 stages; screenshots read cold.
- Gamepad, through a stand-in pad injected into `navigator.getGamepads`: stick moves, glyphs
  switch to Y/X/B, X strikes, B sidesteps, Start pauses. Now an e2e test.
- Frame cost, headless Chromium on Metal, 1280x720, bot playing. Ringworks glade 1 (peak nine
  Hollows and telegraphs at once): scene update mean 0.20 ms, render mean 0.19 ms; together mean
  0.39, p99 1.0, max 1.3 ms; 9 draw calls, 79 instances. Stormfield glade 3: together mean 0.32,
  p99 1.2, max 2.2 ms; 8 draw calls, 93 instances. Frame interval p50 16.7 ms.
- Allocation (sampling heap profile, Ringworks 1): before, `fx.ts update` 4.5 KB/frame,
  `draw.ts draw` 1.3, `fx.ts draw` 1.1, `syncHud` 0.9. After, no function in the owned files is in
  the top 28 (all under 0.19 KB/frame). The two samples are single runs of different length, so
  read the totals (60 then 30 KB/frame for the whole page) as rough.

### Not verified
- A real gamepad, and the frame rate on a real integrated GPU.
- The low-flame sound reuses existing sounds (`trustDown`, `telegraphLand`).
- The pause panel's own walk-home path was not changed; only the question in front of it.

### Requests
- **playtest / flow:** `finishBefriend` is called with `{ berriesSpent }` and ignores it, so
  berries offered in the meadow are not yet taken from the pack once you are home. Please charge
  them, and consider a `flow.berries()` so the scene need not read `expeditionRun()`.
- **ui / shell:** the pause panel should own the walk-home question; then `guardRetreat` and its
  wrapper around `flow.retreat` can go.
- **content:** `hint.spitter` sits in Greenwake 2 but Spitters first appear in Greenwake 1; there
  are no content hints for twists or for Briar, Sluice, Ashmother and the Ringwright. The scene
  covers these with `teachOnce`; move them into `content/regions.ts` if you want one home.
- **audio:** a sound of its own for low flame.
- **engine / rules / art:** most per-frame allocation is outside the scene: engine `update`
  (about 12.6 KB/frame), renderer `pushInstance`, `art/stage.ts` `end`/`begin`,
  `art/effects.ts`, rules `resolveBody`/`stepHollows`.
- **build:** `run-seam.ts` looks up `EXPECTED_KIT` on `content/regions` by name as a fallback;
  the build prints an "import will always be undefined" notice. It predates this branch; say if
  the fallback can go now that `campaignKits()` is the only table.
- Biome prints a schema version note (config 2.6.4, CLI 2.6.11).
