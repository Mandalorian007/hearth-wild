# Shell polish (round 3)

Branch `ws/shell-polish`, cut from `main` at `44e067e`. Touch settings, device-true words, the
walk-home question, tap-to-walk, pause reliability, one source of homecoming advice, housekeeping.

## What changed

1. **Touch settings in Settings.** `ui/panels.ts` places `touchSettingsSection(ctx)` after Comfort,
   only on a touch device (`data-touchable` on the root, or the last device was touch). The
   self-injection in `ui/touch.ts` is gone. The Reset story / Close row is now sticky at every
   size (`ui/styles.ts`), because with the touch rows the page is taller than 720 px too. A
   keyboard and mouse player has no touch rows to tab through.
2. **Words true on every device.** `keyLabel` on touch returns `touchWords(action)`: the name of
   the touch button, and "tap its picture" for a blessing. The touch layer strips a bracketed
   "(a click ...)" aside from a prompt chip. The owned line files had no key, click or mouse words
   outside `{key}` and the keyboard column of How to play. "Eat on the road" is now "Eat a berry,
   on the road" in How to play and `docs/how-to-play.md`, so the two pad Y rows read apart.
3. **Walk home tells the cost.** The question has a second line (`data-role="cost"`):
   "2 days pass at the hearth, and this stage starts again." In the meadow: "2 days pass at the
   hearth. The Warden stays broken." A third line appears only when it is true: the store holds
   fewer berries than the keepers eat in those nights. The number comes from
   `AWAY_DAYS.expedition`. When a scene asks through `guardRetreat`, the cost line is added under
   the scene's own question. Stay is still primary and focused.
4. **Tap to walk.** `TapWalk` in `ui/touch.ts` now steers round simple obstacles: after 0.3 s
   without 10 px of progress it turns 60 degrees to one side for 0.45 s, then the other side, and
   gives up after 1.6 s without getting nearer. If it gave up more than 120 px from the tap, a
   gold dashed ring and "No way there" show at the tap for 1.4 s. Within 120 px it just stops (the
   tapped thing itself was in the way). A held finger never turns aside. The Use ring reads the
   prompt chip's `--hold`. The `MutationObserver` is connected only in touch mode. No allocation
   per frame.
5. **Pause reliability.** Two real causes, both fixed.
   - Esc: the pause hook had a 0.25 s cooldown counted in game time, so a press soon after a close
     was eaten, for longer under load. Now the press that closed the panel is swallowed until the
     key is released, and nothing else (`game/ctx.ts`).
   - Touch: Pause opened on pointer down, so the panel appeared under the finger and the same
     tap's click landed on the backdrop, which the engine treats as "close". Pause now opens on
     the button's `click`.
   The 400 ms sleep in `pause.spec.ts` is gone; the test opens and closes three times with no wait.
6. **One source of advice.** `suggest()` in `game/run.ts` says nest first, then the blessing slot
   (`journey.next.nestThenSlot`, or `journey.next.nest`). `fromCare` handles
   `home.idle.noBuilding.short` (returns `fix.planShort`). `scenes/homecoming/index.ts` no longer
   re-derives the order.
7. **Housekeeping.** `ui.fall.body` removed (unused). `TRAVELLER.gather` was already gone.
   `content/regions.ts` header was already right. Volume sliders already show a percentage;
   `docs/how-to-play.md` now says so, and matches the game on strike aim, tap to walk, walking
   home and the Touch settings.
8. **Cold-keys.** Bug 11 (two lit rows in the pause menu): the gold first row goes back to paper
   while another row of the same menu has keyboard focus (`ui/styles.ts`).

`content/lines/combat.ts`: no edits.

## Decisions (for `docs/DECISIONS.md`, PM)

- Pause: no cooldown; swallow the closing press until release. Touch Pause opens on click.
- Walk-home question states the cost in days and the restart; supper warning only when true.
- Tap to walk: stall 0.3 s, turn 60 degrees, round 0.45 s, progress 10 px, near 120 px, give up
  1.6 s, cue 1.4 s. The cue is gold: it is information, not harm.
- Homecoming advice has one source, `game/run.ts`.
- Settings' closing row is sticky at every size.

## Verified

- `pnpm check`: typecheck, lint, boundaries, public check pass; 955 unit tests in 41 files pass.
- `pnpm build` passes, with `check:dist`.
- Playwright on a fresh build, headless Chromium with WebGPU: `touch`, `settings`, `pause`,
  `journey`, `screens`: 62 passed, 0 failed, 0 skipped.
- New e2e: Pause under thumb presses of 0, 60, 180 and 320 ms; three immediate Esc open and
  close rounds; Settings at 844x390 at 100% and 150% text (every touch control scrolls into view,
  Close in view at top, middle and bottom, no sideways scroll); Settings at 1280x720 with touch;
  no touch rows for keys and mouse; tap to walk round the hearthstone; "No way there" on the
  road stub.
- Screenshots read cold, in `docs/design/screens/local/shell-polish/`: Settings with Touch
  (844 at 100% and 150%, 1280), walk-home question (844, 1280), Strike prompt on touch (844,
  1280), tap blocked (844).

## Not verified

- A real phone and a real gamepad. Touch is CDP emulation in Chromium only.
- Safari and Firefox click targeting for the Pause button.
- Tap blocked at 1280x720 (same code path; only the 844 shot was taken).
- Cold-keys bug 9 (first homecoming panel off-centre): not reproduced, not changed.
- The pause-menu highlight rule uses `:has()`; without it the menu looks as it did before.

## Requests

- **Expedition owner**, `scenes/expedition/index.ts:1083`: touch gets the mouse wording. Replace
  with `device === 'keyboard' || device === 'mouse' ? 'expedition.lesson.strike.mouse' : 'expedition.lesson.strike',`.
  The touch layer strips the aside until then.
- **Expedition and befriend owners**, `scenes/expedition/index.ts:214` and
  `scenes/befriend/index.ts:183`: use `ctx.panels.walkHome` in place of `guardRetreat`, or keep
  `expedition.retreat.body` and `meadow.retreat.body` to one line; the shell adds the cost line.
- **Hearth owner**, `scenes/hearth/world.ts:175-178`: stepping below `MEADOW.y1 - 30` away from the
  road snaps the hero sideways to the stub (seen: (-968, 1149) to (-260, 1178)). Clamp `y` to
  `MEADOW.y1 - 30` when `Math.abs(p.x - SIGN.x) > 260`, and clamp `x` only when already below.
  Also `data-hero` refreshes every 0.2 s, which makes touch tests poll.
- **Content tests owner**: `'prompt.gather'` at `content/lines/combat.ts:109` is used only by
  `content/combat-content.test.ts:169`. Remove both.
- **Docs owner**, `docs/architecture.md:81`: "with a 0.25 s cooldown" should read "the press that
  closed a panel is swallowed until released".
- **Design note**: a tap on the ground within Use range of a gold thing uses it on arrival (the
  store opened in a test). Left as designed.
