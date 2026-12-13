# ws/expedition-truth: the road screen tells the truth

Round 3. Lane: `scenes/expedition/**`, `content/lines/expedition-scene.ts`,
`tests/e2e/expedition.spec.ts`, this file. Rules were not touched (D-032 already fixed them).

## What changed

1. **True countdown.** "Break the Hollows · N left" reads `hollowsLeft(state)`. The page
   publishes it as `data-left`. It only falls.
2. **Warden clarity.**
   - The dots beside the bar are named: "Round n of m" (`wardenPhase`/`wardenPhases`).
   - A note under the bar says whether hits count, from `wardenGuard(state)`:
     `shell` → "Stone shell: land all three swings", `wick` → "Lit by a cold wick: snuff it",
     `open` with a companion standing → "Your hits count. The Hollow beside it is no shield"
     (quieter, dark chip). The page publishes `data-guard`.
   - While shut, the bar is hatched in ink and outlined (`data-shut`). A blocked hit shakes the
     bar and swells the note for 0.3 s (`data-block`), and in the world shows a frost ring with
     a crossed mark (no gold, no sparks, no slash). A landed hit shows a gold cut and sparks.
   - A broken companion is drawn grey, small (×0.8), faint (alpha 0.55) and tagged
     "Out of the fight".
   - The taught line on a blocked hit now names what truly blocked it (wick line when the
     Warden is wick-lit, shell line when it is in its shell).
   - The aim ring and chevron on a target are cream, not gold (gold stays "yours").
3. **Strike feedback.** Hit: gold slash (`FX.slash`) + the existing sparks, stop and sound.
   Miss: three pale streaks along the swing, a soft air sound (`sidestep` at gain 0.3,
   rate 1.9), no ring, no spark. Blocked: see above. All marks come from the fixed pool.
4. **Berry clarity.** The eat hint waits until a berry would not be wasted
   (`flame <= maxFlame - 30`). A dropped Eat press says why in the pack chip for 1.6 s, with a
   soft `deny`: "Still eating", "Your flame is full", "Your pack is empty". The first time the
   pack runs empty it says so for 4 s. Light that refills the flame shows "+N" by the bar.
5. **Art and audio.** `stage.fx.rim` on a Warden only when the traveller stands in front of
   and over it (alpha ×0.6, within 170 px below): subtle, judged by screenshot.
   `ctx.sfx('flameLow')` runs while low (the `trustDown` entry sound and `telegraphLand` beat
   are gone). `ctx.sfx('gatherDone')` on `gathered`. Glimmoth heart moved to 206 px above feet.
6. **Holds.** Ring return and blessing choice draw the shared `holdRing` and drain at
   `GATHER.drain` (0.3 s) instead of snapping. Every hold publishes `--hold` on the prompt chip
   (touch already reads it there, `ui/touch.ts:1583`). A pick hook for touch:
   `root.hwHollowAt(x, y)` on the scene root (frame px → Hollow id or -1); nothing is written
   to the DOM per frame for it.
7. **Walk home.** The scene calls `ctx.panels.walkHome({ body, result })`. The question is
   "Walk home now? You keep what you carry. 2 days pass at your hearth, and this stage starts
   again when you come back. Stages you finished stay cleared." (`AWAY_DAYS.expedition`).
   `guardRetreat` is now a one-line shim (see Requests).
8. **Performance** (perf-audit 2, 7, 8, 9).
   - Sprite options never hold `undefined`: `sortY`, `alpha`, `hop` are always numbers
     (`put()` sets `sortY = y` before each sprite).
   - Goal name, off-screen arrows and the "out of the fight" tag write `--x/--y/--a` custom
     properties, only when the rounded value changes; the transform lives in CSS. No template
     string transforms or `data-*` writes per frame (`fact()` is cached).
   - `ROAD_QUALITY { frostLights: 6, pollen: 14, blightAir: true }` and
     `setRoadQuality(0|1|2)` in `draw.ts`; level 2 is today's look and the default.
9. **Cold-keys extras.** Hint clock runs at half speed while Hollows are alive
   (`HINT_FIGHT_PACE = 0.5`), so lessons are not lost mid-fight. `shellUp` no longer uses the
   blocked-hit mark.

## Decisions

- Blessing choice keeps its 0.9 s fill (longer than the 0.5 s gather: a choice should not be
  made by accident) but shares the 0.3 s drain and the ring look.
- "Pack full" does not exist in the rules (road berries go to loot). "Full" is said of the
  flame, which is the true reason Eat does nothing.
- Walk-home copy starts with the old sentence so `pause.spec.ts:89` (not in lane) stays true.
- Whiff sound reuses `sidestep` pitched up and quiet; no new sound was added.

## Verified

- `pnpm check`: pass (41 files, 951 tests). `pnpm build`: pass (check-dist ok).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/expedition.spec.ts
  tests/e2e/pause.spec.ts`: 23 passed (17 + 6). New: "the count of Hollows left only ever
  falls", "a Warden in its stone shell says why hits do nothing", "a Warden lit by a cold wick
  says to snuff it"; the walk-home test now checks the cost is told.
- Screenshots at 1280×720 and 844×390 (`docs/design/screens/local/truth-*.png`): wave with
  countdown, hit, miss, eat at full flame, walk-home question, Warden open / shell / wick,
  blocked hit. Read cold. Fixed after reading: whiff streaks made longer and wider, round
  label enlarged, the taught line under a wick-lit Warden said "stone shell".

## NOT verified

- Sound by ear (flameLow loop, whiff, deny, gatherDone levels).
- A real person, a gamepad in hand, a phone. Touch does not call `hwHollowAt` yet.
- Real GPU frame time and allocation counts: the allocation fixes are by reading, not by a
  heap profile.
- `full-run`, `journey`, `screens`, `touch`, `befriend` specs were not run (not road-only).
- Warden guard screens for Wardens other than Gale (open), Cairn (shell), Sluice (wick).
- The rim on Wardens other than those three.

## Skipped

- Light total across stages in the HUD: the run total is not reachable from the scene.
- Cold-keys 32/33 (Briar frost overlap, the prompt after Briar): not addressed.
- At 844×390 the Strike/Sidestep slot labels crowd their key caps; that is `ui/` layout.

## Requests

- `scenes/befriend/index.ts:29,183`: call `ctx.panels.walkHome(...)` and drop the
  `guardRetreat` import; then delete `guardRetreat` and `RetreatQuestion` from
  `scenes/expedition/run-seam.ts`.
- `ui/touch.ts`: on a tap in the play field call
  `(root as { hwHollowAt?: (x: number, y: number) => number }).hwHollowAt?.(x, y)` to aim at a
  Hollow.
- `rules/combat/traveller.ts` (ring-return `stepHold`): drain `holdProgress` over
  `GATHER.drain` instead of snapping to 0; the scene only smooths the display today.
- `art/` `effects.blightAir`: take a dab count so the quality knob can scale it (today on/off).
- Settings: a control that calls `setRoadQuality(0|1|2)` (`scenes/expedition/draw.ts`).
- `content/lines/combat.ts:105` `hint.shell`/`hint.wick`: fine as is; no change asked.
