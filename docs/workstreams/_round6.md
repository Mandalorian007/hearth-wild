# Round 6 briefs

Round 5 (hearth, road, panels, touch, meadow, follow-ups) is merged on `main`. Round 6 closes what those lanes left open and looks at the whole game again with fresh eyes. Ten lanes run at once; each owns only the files listed for it. A change needed outside your lane goes under "Requests" in your log.

## Common to every lane

- Your worktree may start at an old commit. First: `git fetch . 2>/dev/null; git checkout -b ws/<lane> main` (the local `main` branch, not `origin/main`). Confirm `git log -1` shows the newest `main`.
- Read `CLAUDE.md`, `docs/README.md`, `docs/DECISIONS.md` D-038 onward, and the round-5 logs that touch your lane (`docs/workstreams/*-r5.md`).
- Colours: gold means yours, safe or usable; frost `#bfeee6` means harm and nothing else.
- `rules/` is pure TypeScript, deterministic with the seeded RNG. No per-frame allocations in update/render. Copy lives in line files: plain, short, sentence case.
- Every fix gets a test (unit for rules, e2e for behaviour). No skipped or flaky tests: fix the cause.
- `NODE_ENV=production` is exported on this machine. Dev server: `NODE_ENV=development pnpm exec vite --port <free port> --strictPort`. Stop any server you start, by pid. Nine other lanes share this machine: a test that fails only under load is still a test to make sturdy (wait on state, not on time).
- Before and after screenshots go to `docs/design/screens/local/<lane>/` (git-ignored). Read them cold as a first-time player.
- Done means `pnpm check` and `pnpm build` pass, plus your lane's e2e spec (`E2E_SKIP_BUILD=1 pnpm exec playwright test <spec> --repeat-each=2`).
- Commit with `git -c user.name=Mandalorian007 -c user.email=3373692+Mandalorian007@users.noreply.github.com commit`. Messages end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- Never merge, rebase onto, or push `main`. No personal names, emails or home paths in any file.
- Keep a log at `docs/workstreams/<lane>.md`. Report back: what changed per item, what you did not do and why, exact test counts, what you verified yourself versus assumed (emulation is not a phone), proposed decisions, and requests for other lanes.

## hearth-r6

Owns `scenes/hearth/**`, `rules/hearth/**`, `content/hearth.ts`, the hearth line files, `tests/e2e/hearth.spec.ts`, and `ui/touch.ts` with its tests and `tests/e2e/touch.spec.ts` (for item 0 only).

0. **The whole fighting kit works at the hearth (first, and the biggest item).** From the player: "enable using skills back at your home area for testing purposes will be natural a player changing things will want to test them there so full combat capabilities should be allowed so player can get used to things. That includes the dashing. So be considerate of interaction model and think through it carefully since the controls should remain consistent."
   - At the hearth the traveller can Strike, Sidestep (the dash), cast every carried blessing and Eat, with the same keys, pad buttons and touch buttons, in the same places, with the same feel, cooldowns, sounds and pictures as on the road. A player who changes gear or blessings at home can try them at once.
   - One interaction model. Write down, before coding, every input at the hearth and on the road side by side (keys, mouse, pad, touch: Use/hold, Strike, Sidestep, blessings 1..n, Eat, Plans, Ledger, Pause, placement confirm/cancel) and resolve every clash so no input means two things. Where the hearth has an extra verb (Plans, Ledger, placement), fighting inputs must not fire it and it must not swallow them; in placement mode say plainly what the fighting keys do (nothing, or put the plan away). Put the table in your log and propose it as a decision.
   - Reuse `rules/combat` (import it; it is road-r6's to edit) so numbers cannot drift from the road. If shared scene code is needed, put it in a new folder `scenes/combat-kit/` and log a request for the road to adopt it; do not edit `scenes/expedition`.
   - Something to try it on: a practice figure at the hearth (a straw Hollow, warm coloured, plainly not harm) that shows hits, damage numbers or a bar, and stands back up. Blessings show their real reach and effect on it. The night Hollow stays the real thing and uses the same kit.
   - Home stays safe: nothing at the hearth costs flame, and trying a blessing or eating must not waste what the road needs without saying so (decide: free at home, or real cost stated; propose it). Keepers and buildings are never harmed.
   - The HUD shows the same action slots as the road, in the same place, at 1280×720, 844×390 and 667×375, clear of Plans, Ledger and the touch corners. On touch the same buttons appear as on the road (D-041 keep-out holds).
   - How-to-play lines and the hearth's first-visit teaching mention it once, plainly. Tests: unit for any rule, e2e for each verb at the hearth by keys and by touch.

1. `tests/e2e/hearth.spec.ts` `raiseNest` presses Enter as soon as `data-fits` is 1, but a cold spot also fits and its first Enter only asks. Under load the walk stops on such a spot and the test fails. Wait for the `place` prompt instead, and look for the same slip elsewhere in the spec.
2. The keeper chip is 32 px: make it 44 px under touch or a coarse pointer.
3. At 667 px the second Plans card is cut off (`.hw-cards` uses `minmax(560px, 1fr)`): one column on narrow panels. `.hw-live` can drop its own `max-height`/`overflow` now that panels scroll their body (D-044).
4. "Something is in the way" during placement names or draws what blocks.
5. A tap at a bench opens the gear panel with no "keep it held" nudge when a hold was meant: make tap and hold at a bench tell the truth.
6. A click in placement sets the plan at the ghost, not at the cursor. Either place at the cursor (a screen-to-world pointer) or make the ghost follow the pointer. Touch must keep working (D-041).
7. The chip flicker ("Help raise the sawmill" / "Strike the Hollow") was never reproduced. Reproduce it in a probe or prove it cannot happen, with a test.
8. Read the first three days at the hearth cold at 1280×720 and 844×390 and fix what is unclear.

## road-r6

Owns `scenes/expedition/**`, `rules/combat/**`, the combat line files, `art/effects.ts`, `art/sprites.ts`, `art/painters/**`, `tests/e2e/expedition.spec.ts`.

1. A boulder sprite distinct from the gatherable stone.
2. A Hollow that is hit shows it (a short hurt flash or flinch), within the frame budget and with no allocation.
3. Check the touch corners with the real touch layer (it is on main now) at 667×375 and 844×390, left- and right-handed: prompt, exit marker, edge arrow, Eat chip, Warden strip. Fix what overlaps.
4. See the dimmed-blessing message on screen: add what the dev route needs to make a slot dimmed, and an e2e test.
5. The "Sidestep" label at 844×390: check it is not clipped after the merges.
6. Fights after the first Warden: play each region's stages through the dev route, read them cold, and fix what is unclear or unfair. Do not change Warden numbers without measuring, and never lower a test floor.

## journey-r6

Owns `scenes/map/**`, `scenes/homecoming/**`, `scenes/title/**`, `scenes/story/**`, `scenes/ending/**`, `game/run.ts`, their line files, and their e2e specs (`screens`, `story`, `journey*`).

1. The map's bare "dimmed" says why and what it costs (a dimmed blessing casts one tier lower until its keeper is cared for).
2. Homecoming builds "What to do next" straight after the headline in the page itself, not with CSS order.
3. Read the whole shell cold: title, new story, continue, map, homecoming, fall, ending, credits. A first-time player must always know what to do next. Fix what is unclear; check each at 667×375 and 1280×720.
4. The ending: does finishing the story feel finished, and can the player keep playing after it? Say what happens and make it true.

## perf-r6

Owns `art/stage.ts`, `art/atlas.ts`, `art/shaders.ts`, `art/index.ts`, `art/ink.ts`, `game/kit.ts`, and a new `tests/e2e/perf.spec.ts`. Other files: requests only, with file and line.

1. Find per-frame allocations in `update`/`render` paths across all scenes and art (known: `art/stage.ts`, the fireflies). Fix those in your files; list the rest as requests with exact lines.
2. Measure frame time in headless Chromium with 4× CPU throttling in the hearth, a road fight with many Hollows, a Warden fight and the meadow, Effects Full and Light. Report numbers and the worst offenders. Software WebGPU is not an integrated GPU: say what the numbers can and cannot show.
3. A cheap guard test that fails if a scene's frame allocates above a small budget or a frame takes absurdly long, sturdy under machine load.

## audio-r6

Owns `audio/**`.

1. Render every sound and each music mood offline and measure peak and RMS. Nothing clips; sounds that mean the same weight sit at the same level; harm sounds read cold, home sounds warm. Report the table.
2. The new `curious` chirp and the round-5 "no" and late-supper sounds: check they sit under the music and are not harsh (spectral centroid, level), since nobody has heard them on speakers.
3. Music: each region and the hearth have a mood that differs audibly (key, tempo, timbre); loops have no click at the seam. Add tests for seam continuity and level bounds.

## gamepad-r6

Owns `game/actions.ts`, a new `tests/e2e/gamepad.spec.ts`, and the pad parts of `ui/kit.ts` glyphs (coordinate nothing else in `ui/`).

1. Is a gamepad supported end to end? Mock the Gamepad API in e2e and play: title, a hearth task (gather by hold, place a plan), a road fight (strike, sidestep, blessing, eat), the meadow, pause and settings.
2. Prompts and how-to-play show pad glyphs when the pad is the last device used, and switch back on a key press.
3. Fix gaps in your files; request the rest.

## cold-keys-3 (review only)

Owns `docs/workstreams/cold-keys-3.md`. No code changes.

Play the built game (`pnpm build`, then serve `dist`, or the dev server without dev routes) from a fresh save with keyboard and mouse only, as a first-time player who has read nothing: the first hour, through the first Warden and one more region. Do not read the code or the design docs first. Write down every moment you did not know what to do, what a thing was, or why something happened, with steps and screenshot names, most serious first. Then read `cold-keys-2.md` and say which of its findings are fixed, which are not.

## cold-touch-3 (review only)

Owns `docs/workstreams/cold-touch-3.md`. No code changes.

The same, with touch only at 844×390 and 667×375 (Playwright touch emulation, real taps and drags), left- and right-handed. Then read `cold-touch.md` and say which findings are fixed.

## late-game-r6 (review and measure)

Owns `docs/workstreams/late-game-r6.md`, `rules/campaign*.ts` tests, and `tests/e2e/play-steps.ts`, `tests/e2e/full-run.spec.ts`.

1. Play the story from the first Warden to the ending by bot (`full-run`) and by hand through the dev routes. Report, per region: time, flame lost, falls, what the player has to learn, and whether the game teaches it.
2. `followChip` still gives up at `buildWork`/`makeGear`: add the cases.
3. Does the hearth keep giving the player something worth doing in the late game (the user asked: "after gathering what to do while waiting on building or crafting?")? Say where it runs dry, with proposals.
4. Proposals only for numbers outside your files.

## docs-r6

Owns `docs/STATUS.md`, `docs/PLAN.md`, `docs/README.md`, `docs/how-to-play.md`, `docs/testing.md`, `docs/architecture.md`, `README.md`.

Bring every doc up to date with `main` and D-001..D-044: what is live, what is verified and how, what nobody has tried (a real phone, a gamepad, an integrated GPU, sound on speakers, a person playing). Check `how-to-play.md` against the game's own how-to-play panel and the line files; list mismatches as requests. No personal names or paths.
