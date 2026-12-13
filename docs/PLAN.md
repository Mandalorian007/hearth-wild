# Plan

**Goal:** ship *Hearthwild* v1: a polished, intuitive, tested, documented browser game (WebGPU, ThunderClap engine), 75–100 minutes from cover to ending, delivered on GitHub Pages. Built from [design/pitch.md](design/pitch.md) via [design/game-design.md](design/game-design.md).
**Mode:** autonomous build (user direction 2026-12-12): the PM decides and executes; the user checks in, playtests the result and gives tweaks. Quality over speed.

## Hard constraints
See `CLAUDE.md` non-negotiables: the light rule, intuitiveness, green gate, procedural art/audio, layering, public-repo hygiene, performance.

## Milestones

| # | Milestone | State | Exit criteria |
|---|---|---|---|
| M0 | Scaffold + docs | ✅ 2026-12-12 | Repo, tooling, CI/Pages workflows, pitch recorded, design, architecture, contracts, briefs |
| M1 | Foundations (wave 1) | ⏳ | Art + Stage + light with gallery; hearth sim; combat sim + befriend + bot; shell (boot, save, flow, UI kit, title, story reader, e2e harness); story copy + audio |
| M2 | Playable book (wave 2) | — | Hearth scene + panels; expedition scene + HUD; befriend, map, homecoming, ending; flow wired end to end with real saves; full story completable |
| M3 | Truth + polish (wave 3) | — | Scripted full-run e2e; first-time-player screenshot review of every screen; onboarding pass; balance pass with the bot; audio mix; perf pass; a11y/settings; README + how to play |
| M4 | Alpha on Pages | — | Public repo, Pages deploy green, playtest link to the user |
| M5 | Feedback rounds | — | User playtest items closed |

## Waves (disjoint file ownership; PM merges between waves)

**Wave 1 — foundations (parallel):** `art`, `rules-hearth`, `rules-combat`, `shell`, `story-audio`.
**Wave 2 — scenes (parallel, after wave 1 is merged):** `hearth-scene`, `expedition-scene` (incl. befriend), `journey` (flow integration, map, homecoming, ending, tutorial director).
**Wave 3 — polish (parallel where files allow):** `playtest` (full-run e2e + bot balance), `first-look` (cold-read review of every screen, fixes), `juice` (feel, particles, audio mix), `perf-a11y`, `docs`.

## Feedback backlog
| Date | Feedback (verbatim) | Owner | State |
|---|---|---|---|
| 2026-12-12 | "this is an autonomous build out. I will check in occasionally but you are expected to make decisions and execute and I will react to produced result for tweaks." | PM | standing direction |
| 2026-12-12 | "I authortize up to 10 parallel subagents and as versions come out you are welcome to send them live via github. Just ensure there are no secrets checked in and we are good to go. The goal has not changed." | PM | standing direction; repo public and Pages live |
| 2026-12-12 | "Initial gameplay feedback: gathering isn't clear if it's tap or hold. Berries being healing is important and should make sure new players stock up. Fights feel awkward for a player trying to get staff to hit just right. Ideally touch controls should be supported and not just keyboard well designed flexible ux. Boss battle felt long and tiring with infinitely respawning twigjack and I wasn't sure if boss was immune when it was up or not not clear enough UX on that and it felt like a long fight for first boss with challenging staff targeting. seemed to only swing in direction I was walking? not sure would prefer that maybe auto target. Building the base kind of fun, but after gathering what to do while waiting on building or crafting?" | PM | round 1 merged (D-016 to D-018) |
| 2026-12-12 | "play test results: collecting in the home area doesn't feel the same way as collecting out and about with the hold pleae align it to collecting with thehold like while adventuring. Catpuring pets with berries is too... one dimensional needs signals or timing or something to the game" | PM | open: feedback round 2 (ws/gather-hold, ws/befriend-depth). Played on the build before round 1 went live, where glades said "Hold to gather". |
| 2026-12-12 | "reminder you havae up to 10 concurrent subagents to work on things plan out parallel work to move things forward" / "also touch controls please need movement options like standard arpg need to reconsider control input and get it polished." | PM | open: round 2 runs ten lanes (`docs/workstreams/_round2.md`); ws/touch-arpg reworks touch movement and the action cluster |
