# Status

_Updated by the PM. Last brought up to date by `join-r7` on 2026-12-13, against `pm/merge-hearth` at `67ca6f2` (every round-6 lane merged)._

## Now

_PM, 2026-12-13, against `main` = `pm/merge-hearth`._

- **Live on GitHub Pages:** the head of `main`: everything through round 8. The whole fighting kit at the hearth with the straw Hollow pointed out, gear reveal and worn look, the menu book, no carrying, roads with shape and their polish, telegraphed Wardens, befriending in the Warden's glade (D-064), the ending with thanks and the Discord link.
- **Checked with:** `pnpm check` 1871 pass (macOS and Linux CI); build; whole browser suite on `4e4f0f4`: 335 of 336 in 17.4 min on 5 workers (the one failure, `befriend.spec.ts:104`, was the test reading the mending prompt after a slow run had already brought the ring; the test now allows for it, 3 of 3). The whole-story walker passed on this build: New story to an ending through the real scenes, 23.5 min, game speed 1.00x.
- **Closed since the push:** the kit test's one failure was the test tapping Strike mid-berry (the rule refuses a strike while eating); the test now waits the berry out. Home keeps a tapped strike 0.32 s, as the road does. The straw Hollow is drawn in straw. The book's tab row holds still under a finger (`ws/strike-fix-r8`, merged; `hearth.spec.ts` 16 of 16, `panels.spec.ts` 33 of 33).
- **Seen by eye (`ws/eyes-r8`, merged):** all six mended glades, the Ringworks doors, the kilns, the straw Hollow by day and night; fixes for the kiln boulders, Low Fens gates and water, a frozen blessing glow, the ring banner, the phone tally. `expedition`, `touch`, `hearth` specs: 132 of 132.
- **Truth fixes (`ws/truth-r8`, merged):** a replayed Warden's fall says "The cold lets go", the hearth prompt steps clear of the straw Hollow, the befriending camera keeps the creature below the trust bar. `befriend`, `expedition`, `hearth`, `gamepad` specs: 114 of 114; check 1871.
- **One garden bed (ws/one-garden, D-067):** one bed with three levels in place of up to three beds; old saves fold their beds into one (save version 3, tested on built saves, not on a real browser save).
- **Open:** link previews: share tags and a card picture are in (`ws/social-embed`, D-066), not yet seen in a real Discord, iMessage, Slack or X preview; a replayed Warden's fight still speaks of its ring (design call: what is a replayed Warden?); on a phone the traveller's feet sit behind the creature's first caption for a few seconds; the Blessings label crosses the straw Hollow's foot; `hearth.spec.ts:635` failed once in six runs, error not captured; Warden guard packs not moved back; one Warden sim number differs on Linux (bound held on the mean); `pnpm gate` never run end to end; the walker still follows a script, not the screen.
- **No person has tried:** a real phone, a real gamepad, an integrated GPU's frame rate, the sound by ear, rounds 6 to 8 by hand, the Discord link.
- **Deploy note:** a Pages deployment that times out is keyed to its commit; reruns of that commit are cancelled. Push a new commit to redeploy.
- **Decisions taken:** D-001 to D-067.

_The tables below were last brought up to date by `join-r7` and describe that base; the tester's hand-back replaces them._

## What is checked, and how

| What | Evidence |
|---|---|
| Unit tests: 1403 in 60 files | `pnpm check` on `ws/join-r7` (1403 passed) |
| Browser suite: 220 tests in 18 spec files (219 quick, plus the whole story) | `E2E_SKIP_BUILD=1 pnpm test:e2e` on `ws/join-r7` after a fresh build: 220 passed, 0 failed, 32.2 min (the whole story 23.8 min). The same run on the base before the lane (`67ca6f2`): 214 tests, 210 passed, 4 failed, each a seam between two lanes ([workstreams/join-r7.md](workstreams/join-r7.md)) |
| Tests that failed under load | None in the two whole-suite runs of join-r7 (five workers). Round 5's `raiseNest` and the two retried tests were hearth-r6 items; `befriend.spec.ts` "not yet" failed once for the PM on `main` and has not failed since (3 of 3 alone, and in both whole runs) |
| Import boundaries, public-repo check, production-build check | Part of `pnpm check` and `pnpm build` ([testing.md](testing.md)) |
| Warden numbers | Measured headless on 8 seeds by road-r5 and follow-ups, not changed (D-043) |
| The live site | Opened once in a WebGPU browser after an early deploy: boots, no console errors, no outside requests, dev hook absent. Not repeated for rounds 4 or 5 |

## What nobody has tried

Every check above is a machine checking a machine. The full list is in [testing.md](testing.md#never-verified-by-a-person-or-on-real-hardware). In short:

- **A real phone or tablet.** Touch is checked in Chromium emulation only, at 667×375, 844×390, 932×430 and 1180×820.
- **A real gamepad.** `gamepad.spec.ts` plays every scene with a scripted standard-layout pad, and reads the PlayStation and Nintendo names from the pad's id; no controller has been held.
- **An integrated GPU.** No frame rate has been measured on a real display. `perf.spec.ts` guards allocation and CPU time per frame headless, which is still not a GPU.
- **Sound on speakers.** Every sound is rendered and measured; none has been listened to, including the round-5 "curious" chirp, the "no" and the late-supper sound.
- **A person playing.** The owner has played and sent feedback three times ([PLAN.md](PLAN.md)): on the first build, on the build before round 1 went live, and the round-6 request, for which the build played is not recorded. Nobody is recorded as having played the later regions or the ending. The cold reviews are agents playing headless.
- **Browsers other than Chromium**, and the browser suite on Linux or GitHub's runners.

## Workstreams

| Workstream | Wave | Branch | State |
|---|---|---|---|
| scaffold + docs | 0 | main | ✅ |
| art | 1 | ws/art | ✅ merged: 876 frames, Stage + light pass; fps unverified on a real display; atlas ~200 MB then, cut to ~75 MB by plates |
| rules-hearth | 1 | ws/rules-hearth | ✅ merged: 172 tests; balance against assumed loot only |
| economy | 1.5 | ws/economy | ✅ merged: one yield table, `kitFromHearth`, campaign test (lantern loss 42–66% per expedition, no falls, 24 seeds; bot-measured) |
| rules-combat | 1 | ws/rules-combat | ✅ merged: bot wins all 20 stages on seeds 1–8; balance is bot-only (flame left high, light 7–29 per stage), loot/kit tables to align with hearth costs |
| shell | 1 | ws/shell | ✅ merged (`a5d99f7`): 42 unit, 29 e2e; fonts bundled after (D-011) |
| story-audio | 1 | ws/story-audio | ✅ merged and wired (lines registry, story reader pages, typed `ctx.sfx`/`ctx.music`, `?scene=audio`); audio is measured, not yet listened to |
| hearth-scene | 2 | ws/hearth-scene | ✅ merged: hearth scene with the playable first visit, building, jobs, hearthstone, rest; 761 unit / 49 e2e. Gamepad and frame rate unverified |
| shell-docs | 3 | ws/shell-docs | ✅ merged: screens read cold at 720p/1080p and 150% text, how to play matches bindings, six distinct region plates, audio mix measured, stubs removed, README + how-to-play; 762 unit / 61 e2e. Pad-only menus, audio by ear unverified |
| hearth-polish | 3 | ws/hearth-polish | ✅ merged: news queue, keepers step aside, night Hollow objective, pad plans (simulated pad), gear panel fits, juice. Real pad unverified |
| expedition-polish | 3 | ws/expedition-polish | ✅ merged: first-fight lessons, frost telegraphs, four slots always shown, freed glades warm, low-flame state, meadow berries shown, allocations cut (0.4 ms update+render at the busiest stage, headless). Real pad and integrated GPU unverified |
| playtest | 3 | ws/playtest | ✅ merged: full-story e2e through the real scenes, economy pass (`docs/design/balance.md`), meadow berries charged to the pack. |
| journey-truth | feedback 1 | ws/journey-truth | ✅ merged: homecoming/map/story/befriend/title wording and day counts agree, one Enter sets out, warm blessing icons, befriend plate waits for the player. Open from it (PM, after playtest hands back game/ and rules/): `suggest()` nest before slot; drop `home.nobody` when a keeper arrives; `finishBefriend({berriesSpent})` charges the pack and sets `chargesMeadowBerries`; title art anvil crosses the frame (art/cover.ts); release label with a version; prologue page 3 plate is still a night scene |
| combat-feel / hearth-loop / touch | feedback 1 | ws/<name> | ✅ merged 2026-12-12 (D-016 to D-018). Agent-verified only: nothing played on a real phone, by gamepad, or by a person. Open requests are in each log under "Requests". |
| build-hygiene / keeper-life / art-audio / shell-truth / touch-arpg / gather-hold | feedback 2 | ws/<name> | ✅ merged and live (`005aee0`, 97 e2e, 900 unit): one hold to gather everywhere (D-033), three touch movement modes (D-034), edition mark (D-035), keepers forage before the sawmill, `check:public` and `check:dist` guards. Not tried on a real phone or pad |
| warden-length | feedback 2 | ws/warden-length | ✅ merged (D-032): guards 720 to 2400, a careful bot breaks Gale in ~30 s and the Ringwright in ~46 s; thorns are fair. Bot times only |
| befriend-depth | feedback 2 | ws/befriend-depth | ✅ merged (D-036): read the creature, offer on the curious look. Script times only; no person has played it |
| expedition-truth / shell-polish / hearth-truth | feedback 3 | ws/<name> | ✅ merged: true Hollow count, Warden round and guard notes, hit and miss marks, walk-home cost stated once (D-037), pause bugs fixed, tap-to-walk steers, touch settings in Settings, live prompts and true reach at the hearth, cold-placement second confirm, keeper greeting. The intermittent hearth test was a passing keeper taking the store's prompt, fixed (D-038). Live |
| round4-polish / cold-keys-2 / cold-touch | feedback 4 | ws/<name> | ✅ merged and live: night-Hollow edge arrow, toasts below the objective chip, one Escape per layer, tap a Hollow to strike, meadow free lesson, Effects setting (D-039). The two cold reviews are docs; their findings drove round 5 |
| meadow-r5 | feedback 5 | ws/meadow-r5b | ✅ merged (D-040): a well-timed berry is worth about three open hands, one view of the look drives pose, chip, ring and offer, no berry spent before it is time. Phone emulation only |
| touch-r5 | feedback 5 | ws/touch-r5b | ✅ merged (D-041): no tap-to-walk hold leak, one gather rule, stick inside the picture, corner keep-out published, no input carried across scenes. Not tried on a real phone |
| engine-conventions | feedback 5 | ws/engine-conventions | ✅ merged: audit against the engine and last-rune ([engine-conventions.md](engine-conventions.md)), the boundary check covers all of rule 5, game sounds hold under the pause menu |
| hearth-r5 | feedback 5 | ws/hearth-r5b | ✅ merged (D-042): the store keeps one supper, a hungry keeper is fed from the pack, the hearth Hollow is struck like the road's, seconds left on builds and gear, wider reach, road kept clear |
| road-r5 | feedback 5 | ws/road-r5b | ✅ merged (D-043): Warden targeting and one strip, dash lane chevrons, brambles never frost, no silent press, carry line counts banked loot |
| panels-r5 | feedback 5 | ws/panels-r5b | ✅ merged (D-044): one panel shape that fits a phone, pinned buttons, 44 px floor under touch, words match the device; `panels.spec.ts` (14 panels, four sizes, two text sizes) |
| followups-r5 | feedback 5 | ws/followups-r5 | ✅ merged: touch mirrors dimmed slots, the whole-story bot follows the new hearth steps, a "curious" chirp, how to play. 1035 unit; whole story 1 passed |
| hearth-r6 / road-r6 / journey-r6 / shell-r6 / meadow-r6 / perf-r6 / audio-r6 / gamepad-r6 / late-game-r6 / docs-r6 | feedback 6 | ws/<name> | ✅ merged (D-045 to D-047, D-051): the whole fighting kit at the hearth and Use in its own place on touch; boulder sprite, hurt flash, later fights read cold; shell read cold and the ending; pages after a fight ignore presses in flight; a mistimed offer keeps the berry; a frame cost guard (`perf.spec.ts`); sound levels and loop seams; gamepad end to end (`gamepad.spec.ts`); late game by bot and by hand; the docs. Mocked pad and emulated touch only |
| moment-r7 | feedback 7 | ws/moment-r7 | ✅ merged (D-050): `showMoment`, its dev room and `moment.spec.ts`. No scene calls it yet |
| join-r7 | feedback 7 | ws/join-r7 | ✅ ready to merge: the seams between the round-6 lanes (pad map, words, the meadow glyph, the left-handed arrow, How to play on a small phone), the whole suite run before and after, docs brought up to date |
| craft-r7 / space-r7 / wardens-r7 | feedback 7 | ws/<name> | 🔵 in flight: the bench works on its own and gear lands with a moment; the lit area's edge and growth, moving buildings; Warden lines, phases and earned openings (D-048, D-049) |
| perf-r7 | feedback 7 | ws/perf-r7 | ⏳ after the three above merge: `spriteOpts()` everywhere, no per-frame strings, sounds built off the boot path |
| cold-keys-3 / cold-touch-3 | feedback 6 | docs only | ✅ third cold reviews (keys and mouse; touch at 844×390 and 667×375), no code; their findings drove rounds 6 and 7 |
| perf-audit / cold-keys | feedback 2 | docs only | ✅ `docs/workstreams/perf-audit.md` (CPU 0.08–0.26 ms a frame headless; GPU unmeasured on an integrated chip), `docs/workstreams/cold-keys.md` (17.5 min cold play, top-ten list) |
| expedition-scene | 2 | ws/expedition-scene | ✅ merged: combat scene, HUD, Wardens, Ringworks, befriending meadow, dev `?bot=1`; 745 unit / 47 e2e. Feel, gamepad and frame rate unverified |
| journey | 2 | ws/journey | ✅ merged: run banking (C9), map, homecoming, ending, chapters in the flow; 721 unit / 36 e2e |
| plates | 2 | ws/plates | ✅ merged: 23 story plates, live title cover, atlas 186 → 75 MB (+3–16 MB on demand), parallax; 745 unit / 36 e2e |

## Notes

Open now. Some of the round-6 items below may be closed by the lane named; check that lane's log before acting on one. Round 7 is in [workstreams/_round7.md](workstreams/_round7.md).

- Live: https://mandalorian007.github.io/hearth-wild/ (Pages deploys on every push to `main`). Before each push: scan the diff for secrets and personal data (`pnpm check:public` does part of it).
- This machine exports `NODE_ENV=production`: run `NODE_ENV=development pnpm dev` for dev routes.
- The GitHub e2e workflow runs by hand only and is not a gate (software WebGPU is too slow, D-039). The gate is the local suite on macOS.
- Open from round 5, now round-6 items: `raiseNest` fails under load (hearth-r6 1); keeper chip 32 px on phones (hearth-r6 2); second Plans card cut off at 667 px (hearth-r6 3); "Something is in the way" names nothing (hearth-r6 4); a click in placement sets the plan at the ghost, not the cursor (hearth-r6 6); boulders reuse the gatherable stone, greyed (road-r6 1); the map's bare "dimmed" (journey-r6 1); homecoming advice ordered by CSS, not in the page (journey-r6 2); `followChip` gives up at `buildWork` and `makeGear` (late-game-r6 2); the "Sidestep" word at 844×390 was reported clipped and not rechecked (road-r6 5).
- Open and not in a round-6 brief: `docs/design/game-design.md` §4 does not yet carry D-040's befriending numbers (meadow-r5 request); a traveller build rate of 3 needs the campaign lantern band and the Warden time bound retuned first (D-042). Closed by join-r7: "Hold Use" said where the touch button reads "Gather" (How to play now shows the button's own word).
- Mismatches between the docs, the game's own How to play page and the line files, found by docs-r6, are requests in [workstreams/docs-r6.md](workstreams/docs-r6.md).
- Balance to revisit with a person at the keys: standing still and holding Strike falls to Warden Gale's dashes every time, by design (D-043); Shalefall glade 2 is soft; late berry glut; pack level 2 is rarely worth making; a careless hearth makes the finale tight. late-game-r6 measures the late game.
- Art: big figures (`hollow.<keeper>`, `warden.<element>`, `ringwright`) are baked lazily: scenes call `ctx.art.stage.prepare([...])` while loading or the figure misses its first frame. Softer ink above 1080p.

Older notes from waves 1 to 3 were closed by later rounds (run banking and the flow contract, D-026; meadow berries charged, D-021; the pause panel owns the walk-home question, D-035; per-destination stage counts; the whole-story spec; pad Y for plans; volume readouts). The history is in the workstream logs.
