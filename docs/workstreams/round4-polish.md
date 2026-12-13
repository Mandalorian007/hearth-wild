# Round 4 polish

Branch `ws/round4-polish`, cut from `main`. Small, exact fixes from the "Requests", "Skipped" and
"Not verified" lists of the round 3 workstreams. Screenshots were taken at 1280×720 (`-d`) and
844×390 (`-p`) into `docs/design/screens/local/round4/` (git-ignored) and read cold.

## What changed

| # | Item | Change | Screens |
| --- | --- | --- | --- |
| 1 | Night Hollow arrow | A large frost arrowhead on the page edge in the Hollow's direction, with a short pulse. Frost, never gold. (`scenes/hearth/index.ts`, `hud.ts`, `styles.ts`) | `1-arrow-before-*`, `1-arrow-after-{left,up}-{d,p}` |
| 2 | Keeper greeting marks | The hearts rise clear of the keeper's head and are spaced so two read as two. | `2-greet-before-*`, `2-greet-after-{15,45,75}-{d,p}` |
| 3 | Toast over the goal chip | Toasts are placed below the objective chip and clear of a prompt (`ui/toast-place.ts`, pure, with a unit test; wired in `main.ts`). | `3-toast-after-{short,long}-{d,p}` |
| 4 | Escape, panel in a panel | Escape and Close go back one layer: gear → hearthstone, plans → ledger (`scenes/hearth/panels.ts`). New e2e test in `hearth.spec.ts`. | `4-escape-1-gear-{d,p}`, `4-escape-2-hearthstone-{d,p}` |
| 5 | Strike / Sidestep labels | The two act slots grow to fit the word and its key cap; the word never wraps or clips (`scenes/expedition/styles.ts`). | `5-slots-before-*`, `5-slots-after-{d,p,d150,p150}` |
| 6 | Tap a Hollow to aim | `ui/touch.ts` asks the road's `hwHollowAt(x, y)` on a play-field tap. Tap to walk: walks into reach and strikes that Hollow. Stick modes: a tap on a Hollow outside the move zone swings at it. Two e2e tests in `touch.spec.ts`. | `6-tap-hollow-stick-p`, `6-tap-hollow-tapwalk-p` |
| 7 | Ring-return hold | `stepHold` drains `holdProgress` over `GATHER.drain` when the hold is let go, instead of snapping to 0 (`rules/combat/traveller.ts`, `RING_HOLD`). The scene's own smoothing is gone: the view shows the rule's number. Unit test in `mechanics.test.ts`. | (rule; no screen) |
| 8 | Meadow | The first mistimed offer of a player's first meadow costs nothing and says why, once (`rules/befriend.ts` `lesson`, event `taught`). The meadow publishes `data-hero`, and tap to walk works there (a tap only walks; the Use button offers). A well-timed offer plays `berryTimed`. `ui.befriend.calm/startled/walkHome` removed. `shell.how.meadowBody` says the meadow as it is played. | `8-meadow-taught-{d,p}`, `8-how-meadow-{d,p}` |
| 9 | Housekeeping | `prompt.gather` and its test use removed. `art/effects.ts` pose is `'idle'`. The dead `Object.hasOwn(ctx.flow, 'retreat')` branch in `ui/panels.ts`, its comment and its e2e test removed. `docs/architecture.md` pause wording. Hearth edge: below the meadow's bottom edge and off the road stub, the nearer edge stops the walk (`scenes/hearth/world.ts`); reproduced first as a failing unit test (-968,1149 → -260). | `9-edge-after-{d,p}` |
| 10 | Effects setting | Settings → Comfort → "Effects: Full / Light (faster)". Kept in the save (`settings.effects`, repaired to `full`). `main.ts` calls `setRoadQuality(2 or 0)` at boot and on change, and writes `data-effects` on the overlay. | `10-settings-effects-{d,p}`, `10-road-{full,light}-{d,p}` |

## Decisions

- **Hollow arrow** stays frost: it points at harm. Gold would say "go here".
- **Greeting hearts** keep their ember red; only height and spacing changed.
- **Stick modes, tap on a Hollow**: it swings (the facing is already toward the nearest Hollow in
  reach); it does not walk the hero there, because a stick player is steering.
- **`RING_HOLD = -2`** marks the ring-return hold in `holdNode`, so the drain can tell it from a
  gather hold without a new field in the traveller.
- **The meadow lesson** covers both wrong looks (wary and startled), happens once per meadow and
  only while no keeper has been befriended. It spends no berry and moves no trust.
- **A tap in the meadow only walks.** Offering stays on the Use button, so a tap to move can never
  spend a berry.
- **Light effects is level 0** of `setRoadQuality` (no drifting blight air, no pollen, two frost
  lights). Frost marks themselves are still drawn, so harm reads the same. With only two choices,
  the second should be the cheapest one.
- **Hearth edge**: the clamp picks the nearer of the two edges, so a walk down beside the road
  stops at the meadow's edge and a step sideways on the road stops at the road's side. Neither
  can move the hero more than the step it just took.

## Verified

- `pnpm check`: typecheck, lint (one warning that was there before, `tests/e2e/play-steps.ts:767`),
  boundaries, public check, 43 unit files, 964 tests passed.
- `pnpm build`: passes, `check-dist` ok.
- e2e (headless Chromium, WebGPU), run as files: `hearth`, `expedition`, `befriend` 32 passed;
  `settings`, `touch`, `pause`, `screens` 56 passed. 88 in all, none skipped, no retries.
- One fault found by the run and fixed at the cause: the new Effects row made Settings taller, and
  on a laptop with a touch screen the last row ("Buzz on press"), when brought into view, stopped
  under the sticky Reset/Close row. The panel now has `scroll-padding-bottom`, so a row reached by
  Tab or by a scroll stops above that row (`10-settings-touch-laptop-d`).
- Every item was looked at in a screenshot at both sizes, except 6 (touch: 844×390 only) and 7
  (a rule).

## Not verified

- A real phone or tablet (touch was driven by Playwright's touch emulation).
- A game pad.
- Sound by ear: `berryTimed` and the `deny` on the lesson are called, not listened to.
- Frame time on an integrated GPU, and whether "Light" is enough for a slow one. It was only
  checked that the setting reaches `setRoadQuality` and that the road draws less.
- The 150% "before" shots of item 5 were taken at 100% by mistake; the "after" shots are true 150%.

## Requests

- `docs/DECISIONS.md`: record the meadow lesson (first mistimed offer is free, once) and the
  Effects setting, if the PM wants them there.
- `docs/how-to-play.md` / `docs/design/game-design.md`: mention tap a Hollow to aim, and Effects.
- `tests/e2e/play-steps.ts:767`: Biome `useOptionalChain` warning (unsafe fix), left alone.
- `content/lines/ui.ts` still holds a `ui.settings.*` set that the shell does not read (it reads
  `shell.settings.*` in `ui/lines.ts`). One of the two should go.
