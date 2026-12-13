# docs-r6

Branch `ws/docs-r6`, cut from `main` at `8826ef4`. Docs only: `docs/STATUS.md`, `docs/PLAN.md`,
`docs/README.md`, `docs/how-to-play.md`, `docs/testing.md`, `docs/architecture.md`, `README.md`,
and this log. No code changed.

## What changed

- **STATUS.md.** New top: what is live (round 4), merged and being pushed (round 5), in flight
  (round 6, ten lanes). A table of what is checked and the evidence for each. A short list of
  what nobody has tried. Round 4 and round 5 rows brought to "merged", one row per round-5 lane
  with its decision, two rows for round 6. Notes cut down to what is open now, each with the
  round-6 item that owns it; the wave 1 to 3 notes that later rounds closed are gone.
- **PLAN.md.** Milestones M1 to M4 marked done, M5 in progress with what "done" still needs. A
  table of feedback rounds 1 to 6. The backlog's two "open" rows closed with their decisions,
  and the round-6 player request added word for word (from `_round6.md`).
- **docs/README.md.** Row descriptions match the docs; one line of state.
- **testing.md.** Counts (1035 unit in 49 files; 138 browser tests in 14 files, two projects);
  `test:e2e:fast` and `test:e2e:full`; the `--repeat-each=2` lane gate; the spec table brought
  up to the tests on `main` and a row for `panels.spec.ts`; the pause cooldown that D-039
  removed; three new timing traps (the `place` prompt, held input across a scene change, the
  round-5 retries under load); the "never verified" list brought up to date.
- **architecture.md.** Folders (`rules/gather-hold.ts`, `content/gather.ts`,
  `game/pause-audio.ts`, `ui/toast-place.ts`, `scenes/hold-ring.ts`, the three scripts, the
  befriend line file); C3 befriend signature and view (D-040), the gather hold (D-033), `isHarm`
  and dimmed tiers (D-043); C6 settings (`effects`, touch), the panel shape (D-044), autosave
  (D-039); the touch contract with scenes (D-034, D-041, D-042); befriend dev route options; a
  note of what round 6 may add that is not on `main`.
- **how-to-play.md.** See "Mismatches" below for what was wrong. Added what rounds 4 and 5 made
  true: the night Hollow at the hearth, the frost warning on a cold placement, a click sets a
  plan down, the Warden strip and dash arrows, brown brambles, dimmed blessings casting one step
  weaker, a berry worth about three open hands and the free first mistake, the panel shape.
- **README.md.** The controls table matches the game's (Move and Use on touch, the Eat label);
  what has not been tried; `panels.spec.ts`; `scripts/`.

## Mismatches found

Fixed here (my files):

1. `how-to-play.md` said tap to walk does not work in a meadow ("the free stick takes over").
   It does: `ui/touch.ts` lists `befriend` in `TAP_SCENES`, a tap only walks, and `touch.spec.ts`
   tests it.
2. `how-to-play.md` said the hearth and supper fill the lantern. The game's page
   (`shell.how.ruleBody`) says a berry does; the flow starts each trip with a full flame. The doc
   now says both.
3. `how-to-play.md` and `README.md` gave "Tap what you want" for menus on touch; the game adds
   "Tap outside a page to close it" (`touch.how.menus`).
4. `how-to-play.md` said a keeper with no nest "dims" a blessing with no word on what dimmed
   means. Since D-043 it casts one tier lower.
5. `README.md` touch column said "Drag anywhere on the left" and "Use"; the game says "Drag a
   thumb on the left, or tap the ground (Settings)", and the button names the job.
6. `testing.md` said pause has a 0.25 s cooldown (removed by D-039) and that the atlas is about
   200 MB (the plates log cut it to about 75 MB).
7. `testing.md` gave 811 unit tests in 34 files and had no row for `panels.spec.ts`.
8. `architecture.md` gave `stepBefriend(state, holding: boolean, dt)`; it takes a
   `BefriendInput` (`offer`, `moving`, `gap`) since D-036.
9. `STATUS.md` still said rounds 2 and 3 were the live build and round 5 was in progress.
10. `PLAN.md` showed M1 as in progress and M2 to M5 as not started.

## Requests

For other owners. None is fixed here.

- **PM, then whoever owns `ui/lines.ts` and `ui/panels.ts` (no round-6 lane does):** the
  hearth-r6 brief asks that "How-to-play lines … mention it once" for the fighting kit at the
  hearth, but the how-to-play page's lines are `shell.how.*` in `ui/lines.ts`, which hearth-r6
  does not own. When the kit lands, `shell.how.eat` ("Eat a berry, on the road"),
  `shell.how.build` ("Plans, at the hearth") and `shell.how.hearthBody` will be wrong or short,
  and pad Y is both Eat and Plans (D-015), which the hearth-r6 input table must settle.
- **docs (next round):** after hearth-r6 merges, `docs/how-to-play.md`, the `README.md` controls
  table and `architecture.md` (Input; `scenes/combat-kit/` if it exists) need the fighting kit
  at the hearth. Nothing here describes it, because it is not on `main`.
- **Owner of `ui/panels.ts` / `ui/touch.ts`:** the how-to-play table's touch cell for "Use (hold
  to work)" shows a button named "Use", but on screen the button reads "Gather", "Talk",
  "Open" and so on. `docs/how-to-play.md` says the truer thing. The same gap is the panels-r5
  request about "Hold Use" where the button says "Gather".
- **Owner of `content/lines/tutorial.ts`:** the `tutorial.howto.*` lines (about 22) are a second
  how-to-play page that no scene shows; only `story-tutorial-ui.test.ts` reads one of them.
  Two are also out of date: "Use, or hold to offer" (an offer is a tap since D-036) and "Hearth
  ledger, at home" (the page says "Keeper ledger"). Delete them or fold them into `shell.how.*`.
- **Owner of `content/lines/tutorial.ts`:** `tutorial.note.dimmed` says a dimmed blessing is
  "dimmer"; the road says "a tier lower (never below I)". One wording, please (journey-r6 item 1
  fixes the map's).
- **Owner of `docs/design/game-design.md`:** §2's control table says "Use / hold to work or
  offer", and §4 and the teaching table in §6 still say "Hold E to offer a berry" and "Trust
  ring: hold, let go when it startles". Befriending has been a timed tap since D-036, with
  D-040's numbers (the meadow-r5 request, still open).
- **PM (`CLAUDE.md`):** `pnpm check` is described as "typecheck + lint + boundaries + unit
  tests"; it also runs `check:public`.
- **PM (`_round6.md`):** the docs-r6 file list leaves out this log, which "Common to every lane"
  asks for. I wrote it.
- **PM (gate):** no run of the whole browser suite on `main` after the follow-ups merge is on
  record in any log. Worth one run before or after the push, and one look at the published page.

## Verified, and what is taken on trust

Verified by me on `main` at `8826ef4`:

- `pnpm check`: 49 files, 1035 unit tests passed.
- `pnpm exec playwright test --list`: 138 tests in 14 files (137 in `chromium-webgpu`, 1 in
  `full-run`). Listed, not run.
- The how-to-play page's rows and words, read from `ui/panels.ts`, `ui/lines.ts`, `ui/touch.ts`
  and `game/actions.ts`; the spec table, read from the test names in each spec; the folders and
  exports named in `architecture.md`, read from the tree.
- `origin/main` in this clone points at `8826ef4`.

Taken on trust, and said so where used:

- "The whole browser suite, 138 passed, before the follow-ups merge" and "round 4 is live":
  from the PM. No log records the full run, and I did not open the published page.
- Each round-5 lane's own gate numbers, from its log.
- CPU frame times (perf-audit log) and texture memory (plates log).
- Player-facing claims in `how-to-play.md` that come from decisions and line files, not from
  playing: I did not start the game or take screenshots, so nothing here was read cold on screen.

Not done: I did not check `docs/engineering.md`, `docs/engine-conventions.md` or the design docs
beyond the searches behind the requests above; they are not this lane's files.

## Gates

- `pnpm check`: 49 files, 1035 tests passed (docs-only change; run before and after).
- `pnpm build`: passed, `check-dist` ok.
- No e2e spec belongs to this lane; none was run.
