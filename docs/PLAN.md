# Plan

**Goal:** ship *Hearthwild* v1: a polished, intuitive, tested, documented browser game (WebGPU, ThunderClap engine), 75–100 minutes from cover to ending, delivered on GitHub Pages. Built from [design/pitch.md](design/pitch.md) via [design/game-design.md](design/game-design.md).
**Mode:** autonomous build (user direction 2026-12-12): the PM decides and executes; the user checks in, playtests the result and gives tweaks. Quality over speed.

## Hard constraints
See `CLAUDE.md` non-negotiables: the light rule, intuitiveness, green gate, procedural art/audio, layering, public-repo hygiene, performance.

## Milestones

| # | Milestone | State | Exit criteria |
|---|---|---|---|
| M0 | Scaffold + docs | ✅ 2026-12-12 | Repo, tooling, CI/Pages workflows, pitch recorded, design, architecture, contracts, briefs |
| M1 | Foundations (wave 1) | ✅ | Art + Stage + light with gallery; hearth sim; combat sim + befriend + bot; shell (boot, save, flow, UI kit, title, story reader, e2e harness); story copy + audio |
| M2 | Playable book (wave 2) | ✅ | Hearth scene + panels; expedition scene + HUD; befriend, map, homecoming, ending; flow wired end to end with real saves; full story completable |
| M3 | Truth + polish (wave 3) | ✅ by machine. Open: the perf pass has no number from a real GPU, and the audio mix has not been heard | Scripted full-run e2e; first-time-player screenshot review of every screen; onboarding pass; balance pass with the bot; audio mix; perf pass; a11y/settings; README + how to play |
| M4 | Alpha on Pages | ✅ 2026-12-12 | Public repo, Pages deploy green, playtest link to the user |
| M5 | Feedback rounds | ⏳ rounds 1 to 5 live; rounds 6 and 7 and most of round 8 merged on `pm/merge-hearth`, not yet live; the home train, road polish and befriending-in-the-glade in flight | User playtest items closed; a person has played it on a phone, with a gamepad, on an integrated GPU and with sound on |

## Waves (disjoint file ownership; PM merges between waves)

**Wave 1 — foundations (parallel):** `art`, `rules-hearth`, `rules-combat`, `shell`, `story-audio`.
**Wave 2 — scenes (parallel, after wave 1 is merged):** `hearth-scene`, `expedition-scene` (incl. befriend), `journey` (flow integration, map, homecoming, ending, tutorial director).
**Wave 3 — polish (parallel where files allow):** `playtest` (full-run e2e + bot balance), `first-look` (cold-read review of every screen, fixes), `juice` (feel, particles, audio mix), `perf-a11y`, `docs`.

## Feedback rounds (after wave 3)

Each round is a set of lanes with disjoint files; briefs are in `workstreams/_round*.md`, results in each lane's log, decisions in [DECISIONS.md](DECISIONS.md). The live board is [STATUS.md](STATUS.md).

| Round | Lanes | What it settled | State |
|---|---|---|---|
| 1 | combat-feel, hearth-loop, touch | Strike finds its target, gathering and berries, touch as a first-class input (D-016 to D-018) | ✅ live |
| 2 | build-hygiene, keeper-life, art-audio, shell-truth, touch-arpg, gather-hold, warden-length, befriend-depth, perf-audit, cold-keys | One hold to gather (D-033), three touch movement modes (D-034), shorter Wardens (D-032), befriending by reading the creature (D-036) | ✅ live |
| 3 | expedition-truth, shell-polish, hearth-truth | Screens that tell the truth; the walk-home cost (D-037); the prompt follows the traveller (D-038) | ✅ live |
| 4 | round4-polish, cold-keys-2, cold-touch | Small truths (D-039); two cold reviews that drove round 5 | ✅ live |
| 5 | meadow-r5, touch-r5, engine-conventions, hearth-r5, road-r5, panels-r5, followups-r5 | Berries worth three hands (D-040), touch rules (D-041), the hearth's supper, strike and time left (D-042), Warden truth (D-043), one panel shape (D-044) | ✅ live |
| 6 | hearth-r6, road-r6, journey-r6, perf-r6, audio-r6, gamepad-r6, shell-r6, meadow-r6, late-game-r6, docs-r6, cold reviews | The whole fighting kit at the hearth on the road's controls (D-046), gamepad everywhere (D-047), what round 5 left open | ✅ merged, not live |
| 7 | moment-r7, craft-r7, space-r7, wardens-r7, join-r7, kit-fix-r7 | The "you got something" moment (D-050), start-and-leave bench and animated gear reveal with a worn look, room at the hearth, Wardens as duels (D-048, D-049) | ✅ merged except craft-r7, which rides the home train |
| 8 | design-r8a/b/c, econ-r8, menus-r8, hearth-r8 (the home train); road-r8a/b/c, road-seams-r8, wardens-r8, walls-r8 (the road train); ending-r8, stormwatch-r8; road-polish-r8, befriend-r8; tests-r8 | No carrying (D-053 to D-055, D-060), one menu book (D-059), roads with shape (D-056), telegraphed Wardens and useful Hollows (D-062), the ending with thanks and Discord (D-057, D-061), Stormwatch built off (D-058), befriending in the Warden's glade (D-064), a trusted test gate (D-063) | 🔵 road train, ending, Stormwatch merged; home train, road polish, befriending, tester in flight ([workstreams/_round8.md](workstreams/_round8.md)) |

**Still owed before v1 can be called done:** a person playing on a real phone, with a real gamepad, on an integrated GPU, and with sound on speakers; a person playing through to the ending. No agent can do these.

## Feedback backlog
| Date | Feedback (verbatim) | Owner | State |
|---|---|---|---|
| 2026-12-12 | "this is an autonomous build out. I will check in occasionally but you are expected to make decisions and execute and I will react to produced result for tweaks." | PM | standing direction |
| 2026-12-12 | "I authortize up to 10 parallel subagents and as versions come out you are welcome to send them live via github. Just ensure there are no secrets checked in and we are good to go. The goal has not changed." | PM | standing direction; repo public and Pages live |
| 2026-12-12 | "Initial gameplay feedback: gathering isn't clear if it's tap or hold. Berries being healing is important and should make sure new players stock up. Fights feel awkward for a player trying to get staff to hit just right. Ideally touch controls should be supported and not just keyboard well designed flexible ux. Boss battle felt long and tiring with infinitely respawning twigjack and I wasn't sure if boss was immune when it was up or not not clear enough UX on that and it felt like a long fight for first boss with challenging staff targeting. seemed to only swing in direction I was walking? not sure would prefer that maybe auto target. Building the base kind of fun, but after gathering what to do while waiting on building or crafting?" | PM | rounds 1 to 5: strike targeting (D-016, D-022), gathering and berries (D-017, D-033), touch (D-018, D-031, D-034, D-041), Warden length and state (D-032, D-043), time left while waiting (D-042). "What to do while waiting" in the late game is still being looked at (late-game-r6 item 3) |
| 2026-12-12 | "play test results: collecting in the home area doesn't feel the same way as collecting out and about with the hold pleae align it to collecting with thehold like while adventuring. Catpuring pets with berries is too... one dimensional needs signals or timing or something to the game" | PM | closed: round 2 (D-033 one hold everywhere; D-036 and D-040 befriending by reading the creature). Played on the build before round 1 went live, where glades said "Hold to gather". |
| 2026-12-12 | "reminder you havae up to 10 concurrent subagents to work on things plan out parallel work to move things forward" / "also touch controls please need movement options like standard arpg need to reconsider control input and get it polished." | PM | closed by machine: ws/touch-arpg (D-034) and touch-r5 (D-041). Still not tried on a real phone |
| 2026-12-13 | "enable using skills back at your home area for testing purposes will be natural a player changing things will want to test them there so full combat capabilities should be allowed so player can get used to things. That includes the dashing. So be considerate of interaction model and think through it carefully since the controls should remain consistent." | PM | built in round 6 (hearth-r6, D-046), merged, **not yet live**; asked again 2026-12-13 ("4th ask"): ships with the next push |
| 2026-12-13 | Third to sixth playtests (verbatim in `workstreams/_round7.md` and `_round8.md`): crafting waits and has no reward beat; gear hard to read; Wardens "run them down"; hearth cramped; carrying goods confusing; roads all the same; menus unclear; ending should thank and point to Discord; Stormwatch | PM | rounds 7 and 8, see the table above |
| 2026-12-13 | "The testing has been consistently failing and not clean have a targeted agent adjust and polish this" / "get organized and bring this project home ... direct work efficiently" / "If you are wasting too much time testing then batch testing and have tester resolve small issues." | PM | D-063: lanes run `pnpm check` and one spec; `tests-r8` is the tester, runs the suite in batches on the merged branch and fixes small failures itself |
| 2026-12-13 | "capturing the pets should probably happen right after the warden. Do a little ring animation or something to spawn the pet and then go through the capture thing there with terrain changing to be prettier ... I feel like the separate state doesn't offer something." | PM | `befriend-r8` in flight (D-064) |
| 2026-12-13 | "I also asked for upgraded gear to have a visual affect and animation when we get it and I am not seeing that." | PM | built (craft-r7: animated reveal, the traveller wears each gear level), on the home train, **not yet live** |

## The road to the next live version
1. ✅ (live as `0.1.0+5b94fde`) **Interim push:** `pm/merge-hearth` as it stands (rounds 6 and 7, the road train, Wardens, ending) once one browser-suite pass shows the story can be finished. Brings the fighting kit at home to the player.
2. (merged; tester batch running; push next) **Home train** (`ws/hearth-r8`: crafting and the gear reveal, no carrying, the menu book, home screens) merges; the tester runs a batch and fixes small things; push.
3. (merged, rides with step 2) **Road polish and befriending in the glade**, plus the straw Hollow pointed out at home.
4. **Close-out:** whole gate (unit, browser suite, whole-story walker) clean on a quiet machine; docs (how to play, game design, architecture) true to the build; STATUS says what is verified and what no person has tried.
