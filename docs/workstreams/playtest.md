# playtest: the whole story, played, and its balance

**Owns:** `tests/e2e/full-run.spec.ts` (new), `tests/e2e/journey-steps.ts`, `games/hearthwild/game/**`,
`games/hearthwild/rules/**`, `games/hearthwild/content/*.ts` (numbers; not `content/lines/`),
`docs/design/balance.md` (new, short).

## Goal
One e2e that plays the story from New story to an ending through the **real** scenes on the dev
server, and a game whose numbers hold up when it is played that way.

1. `full-run.spec.ts`: title → prologue → the hearth's first visit by real keys (reuse the
   walking loop from `hearth.spec.ts`; move shared pieces into a helper file you own) → road sign →
   map → each region's three glades with `?bot=1` → the meadow by real input → homecoming → hearth
   chores a player would do (carry the new blessing, rest) → … → Ringworks → ending → credits →
   hearth. Assert the truth at each beat (region freed, keeper at the hearth, blessing carried,
   Light banked, save survives a reload mid-run). Screenshot each beat. It may be long: give it
   its own generous timeout, and keep it deterministic (`&seed=` or a fixed seed).
2. Every bug this run finds across scenes: fix it if it is in your files; otherwise write an exact
   repro under Requests. Known: `flow.retreat` from the meadow goes home without freeing the
   region (decide the right behaviour and make flow do it); the meadow does not spend berries;
   confirm homecoming adds the befriended keeper to the hearth state (the hearth scene also
   reconciles on resume; say which one should own it).
3. Balance with real play, not only `rules/campaign.ts`: STATUS Notes list the soft spots (Gale
   dash dominates High Draught loss, Shalefall glade 2 soft, berry glut ~160, pack level 2 never
   made, neglectful finale tight). Target: an attentive first-timer rarely falls before the
   Ringworks, a careless one falls sometimes and understands why; each region asks for its new
   idea. Change numbers in content, keep `campaign.test.ts` honest, record before/after in
   `docs/design/balance.md`.

## Log

### What landed
- `tests/e2e/full-run.spec.ts`: one test that plays New story → prologue → first hearth visit by
  real keys → road sign → map → six regions (glades by `?bot=1`, the meadow by real keys) →
  homecoming → hearth chores → Ringworks → Mend → credits → hearth. It asserts at each beat: the
  region is freed, the keeper is befriended and seated at the hearth, the homecoming kind, the
  new blessing is carried when a slot is open, Light went up, the run is closed. Two reload
  beats: at home after Greenwake (Continue, hearth unchanged) and on the road one glade into
  Shalefall (the cleared glade is kept, its Light is banked, the homecoming says `retreat`). A
  fall is handled, not failed: home, chores, set out again from the checkpoint (up to 5 tries).
- `tests/e2e/play-steps.ts`: the shared steps (walking by real keys, first visit, chores,
  watching a glade, playing a meadow, reading the save). `hearth.spec.ts` and `helpers.ts` are
  untouched.
- `game/flow.ts`: the meadow now costs berries; `toHearth` repairs a missing keeper (below).
- Economy numbers and two new campaign assertions: `docs/design/balance.md`.

### Gate (after the last change)
- `pnpm check`: pass, 33 files, 775 tests (761 before; +10 campaign, +4 flow).
- `pnpm build`: pass.
- `pnpm test:e2e` (whole suite, once): 50 passed in 17.0 minutes, 0 failed, 0 skipped. Includes
  `full-run.spec.ts` (7 trips, 0 falls) and `journey.spec.ts`.
- Full-run alone, earlier numbers: run 4 passed in 18.5 min (pace 4, 8 trips, 1 fall at the
  Ringworks), run 5 passed in 16.2 min (pace 8, 7 trips, 0 falls).

### How to see it
- `E2E_SKIP_BUILD=1 pnpm test:e2e tests/e2e/full-run.spec.ts` (about 16 minutes alone).
  `FULL_RUN_PACE` (default 8; sim steps per frame during bot glades only; 1 is real time),
  `FULL_RUN_SEED` (default 11). It prints each trip's flame per glade and each home visit.
- Screens of every beat: `docs/design/screens/local/full-run-*.png`.
- Do not edit anything under `games/` while it runs: the dev server reloads the page.

### Contracts
- `flow.finishBefriend(result?: { berriesSpent: number }): void`: **yes, flow now charges the
  berries.** `berriesSpent` is taken from the pack on the road, as far as the pack goes; past
  that the meadow's bush paid (free). No argument spends nothing. This is the call the merged
  befriend scene already makes through `run-seam.ts`, so nothing else is needed there.
- `flow.berries(): number`: berries in the pack on the road now (the carry, or the kit before
  any glade). Asked for by expedition-polish so the scene need not read `expeditionRun()`.
- `flow.toHearth()` seats any befriended keeper the saved hearth lacks (repair for old or
  half-written saves). `applyHomecoming` remains the one place a keeper is normally added.

### Decisions (for `docs/DECISIONS.md`, which is not mine)
- **Who seats the keeper:** flow. `applyHomecoming` adds it; `toHearth` repairs. The hearth
  scene's own reconcile on resume is now redundant and can go.
- **Walking home from the meadow:** the keeper waits. The region stays unfreed, the Warden stays
  broken, and the next trip there opens on the meadow with no fight. Tested in `flow.test.ts`.
- **Meadow berries:** pack first, then the bush for free, so an attempt can always start.
- **Days away:** 2, or 1 after a fall (`game-design.md`). The journey Log's "1 after an early
  walk home" is a slip in the Log, not in the code.
- **Balance scope:** economy only; combat, Warden and stage numbers measured and left
  (`balance.md`, "Left as measured").

### What real play found
- A player who does only what the objective chip says plays the neglectful game: no work
  buildings past the first, no gear, 100 lantern. That player fell at the Ringworks (run 4). The
  same seed with the chores a homecoming page suggests did not fall (run 5).
- Glades 1 and 2 of the first three regions cost the bot no flame at all; the Warden costs
  25–30.
- The meadow's trust bar (`data-trust`) reads 100 a moment before the keeper is won, then can
  fall back.
- The hearth ignores keys for about 0.25 s after a panel or page closes. A fast player's first
  Tab or E after the homecoming page is dropped.
- At the hearth after the Stormfield the keeper list overlaps a hint line ("…what it is doing,
  and what it needs" is cut off behind it).

### Open issues
- One seed of real play. Other seeds: `FULL_RUN_SEED=…`.
- Not run at `FULL_RUN_PACE=1` (real time, about an hour). Pace only adds sim steps during bot
  glades; meadows, hearth and pages run at real speed.
- The Keep ending is not played here (`journey.spec.ts` covers both endings).
- The spec's chores are a plausible player, not the ideal one: in the last run it never built
  the quarry, forge or dynamo and never made the pack gear, and still did not fall. So real play
  has not exercised the new pack level 2 path; only the sim has (all 8 seeds).
- Real-play store is lean after the change (4–13 berries on seed 11). Not seen to cause hunger
  that mattered, but it was not measured directly.

### Requests
- **hearth scene (guide):** the objective chip should follow the homecoming page's "next" line.
  Repro: New story, free High Draught, close the homecoming. The page said "Set down the sawmill
  plan, so Twigjack has work"; after the nest and the blessing the chip says "Take the road".
  Same for gear ("ask at the hearthstone") and for a pack that is not full: the chip asks to fill
  the pack only when it is empty. Also the order differs: the page says "Set Gale Step in the
  empty slot" first, the chip asks for the nest first.
- **hearth scene:** drop the keeper reconcile on resume (flow owns it now); shorten or remove
  the 0.25 s dead time after a modal closes, or buffer the key; fix the keeper list covering the
  hint line.
- **befriend scene:** `data-trust` and the bar should not show full before `mood` is `friends`;
  show whether an offer came from the pack or the bush (`flow.berries()`).
- **lines:** a `journey.next.*` line for a keeper left waiting in the meadow ("Twigjack is still
  waiting in the meadow").
- **docs:** `game-design.md` costs for store shelf level 3 and pack level 2 if they are listed
  (new values in `balance.md`); DECISIONS entries above.
- **combat rework:** start from `balance.md` "Left as measured" (Gale dash, Shalefall glade 2,
  neglectful finale).
