# ws/hearth-truth

Round 3: the hearth tells the truth, wastes less, and always has something to do. Brief:
`_round3.md` plus the lane message. Branch `ws/hearth-truth`, cut from `main` at `44e067e`.

## What changed

### 1. Performance (`scenes/hearth/index.ts`, `hud.ts`)

- **Fix 1, the hint.** `interact()` no longer clears and sets the hint each frame. It gathers
  the hint in three fields and calls `hud.setHint` once at each exit; `setHint` and `setPrompt`
  compare fields and return when nothing changed. Lines with parameters are built once and kept
  (`kept` / `keep`, one slot for the prompt, one for the hint).
- **Fix 2, sprite options.** The shared options object is created with every numeric field as
  a number and is never written `undefined`; all ten draws go through one `draw()` helper.
- **Fix 4, the HUD.** `refreshHud` runs once a second (the sim's rate) and on change, not at
  5 Hz. `ledgerRows` is computed once per refresh and handed to `nextGoal`. Dataset writes are
  made only when the value changed.
- **Fix 6, autosave.** Saved every 10 s only when something changed. With nothing changed (only
  the clock moves) it saves every 60 s, and not at all during the first visit.
- **Fix 10.** The hearth art import is static.

Measured (dev build, headless Chromium, 10 s each, sampling heap profiler, same script before
and after; the machine was shared, so total bytes are noisy):

| Where | DOM mutations per frame | Total B/frame | `setHint` / `setPrompt` B/frame |
| --- | --- | --- | --- |
| At the road sign, before | 10.81 | 20599 | 326 |
| At the road sign, after | 0.02 | 19486 | not in the list |
| By the hearthstone, before | 0.87 | 17502 | 300 |
| By the hearthstone, after | 0.03 | 16653 | not in the list |
| Open meadow, before | 0.95 | 18377 | none |
| Open meadow, after | 0.05 | 16159 | none |

**Fix 2 did not measurably help.** `drawWorld` is charged about 1450 B/frame before and after
(1514 to 1447 at the sign), and `drawGround` 817 to 816. With inlining turned off the bytes
stay on `drawWorld` itself, and pure arithmetic such as `boxDistance` is charged too, so this
looks like number boxing in code the dev build has not optimised, not objects my code makes. I
did not measure a production build. Most of the per-frame total is in the engine and
`art/stage.ts` (see Requests).

### 2. A stale line never masks a live prompt; every hold answers a tap

- A picked-clean node is a `dull` spot (`world.ts`, `DULL = 1000` added to its score), so any
  live spot in reach wins over "Nothing left here".
- A press at a hold prompt (unlit hearthstone, node, site, keeper) starts the ring at once
  (`KICK = 0.2` of the ring) and it falls back over `KICK_SECONDS = 0.3`. The hearthstone hold
  drains back; it used to snap to zero. A tap at a building site also knocks (spark and sound).

### 3. Reach matches the picture (`world.ts`)

- The hearthstone's reach is measured from a box about the drawn stone (`STONE_BOX`: centre
  y 10, half width 60, half height 40; reach 180), so it is offered from below.
- The road sign's reach is measured from a box about the drawn post and board (`SIGN_BOX`:
  60 up, half width 50, half height 70; reach 120).
- Bushes and logs: reach unchanged. The existing gather test already asserts that the prompt
  shows from beside a bush (more than 60 px from its centre).

### 4. Always something to do

- The objective chip now follows `suggest()` from `rules/hearth`: set a plan for a keeper,
  build its work building when the store can pay, make gear when a rank can be made, lend a
  hand to gear in the making (`helpGear`), and gather the exact goods a gear rank lacks
  (`gatherForGear`). Order after the ledger: set plan, build work, make gear, help raise, help
  gear, haul, pack, gather for a plan or gear, road, rest, stay (`guide.ts`).
- A new keeper is given its task the moment it arrives (`chooseTask` in the scene's
  `reconcile`). Twigjack reads "Fetching loose wood and stone" at once. A keeper that cannot
  forage reads "Waiting for a {building}", which is true, and its ledger fix names the plan.
- **Greeting.** Hold Use beside a keeper for 0.6 s: it turns to you, hops (30 px, not with
  reduced motion), two warm hearts and three gold sparks rise, a soft `trustUp` sound, and the
  note "{keeper} is glad to see you." No effect on the rules. A tap still opens its card. A
  sleeping keeper is not woken: the prompt offers its card only. A keeper whose prompt is up
  waits up to 2.5 s for you (`LINGER_SECONDS`), and stands still while held; this is drawing
  only and does not slow its work in the sim. No allocations per frame.

### 5. Placement outside the warm light

A spot that fits but is outside the light draws its footprint in frost, and a frost-toned hint
says "Outside the warm light. A Hollow can snuff the goods that wait here". The first confirm
costs nothing and asks again ("Press {key} to set it down in the cold anyway"); the second
places. Moving to another cell or back into the light disarms it. `data-cold` on the HUD root
is `ask`, `sure` or empty.

### 6. The night Hollow

- **Why strikes whiffed at the hearth.** Walking overwrote the facing in the middle of a
  swing and carried the lunge off the target, and the hearth aimed only within 230 px of
  centre while the road aims within 250 px of the Hollow's edge. Now a swing that has taken aim
  keeps its facing, aims within `TRAVELLER.autoAim.range` of the edge, and steps in by what the
  gap needs (up to `stepIn.distance`). In the screenshot run three strikes from 150 px away
  broke the 30 hp Hollow.
- A miss within 900 px says why for 1.6 s: "Too far. Step closer to the Hollow".
- A frost arrow points to the Hollow when it is off the page (`hud.point`, drawn in the clear
  middle of the page so chips and notes do not cover it).
- A plain line says what is at stake: goods snuffed at a named building, a Hollow prowling at a
  named building outside the light, or a Hollow stopped at the light's edge. The chip reads
  "Strike the Hollow for {n} light" (or "… at the {building} …").

### 7. Requests owed to others

- `data-hero` is refreshed every 0.08 s, written only when the rounded position changed.
- `ctx.sfx('gatherDone')` when a hearth gather ring completes; `'gather'` stays for the start.
- `hearthScene.keeper.hauling` reworded; the dead `morning.gather` case and its line removed
  from `panels.ts`.
- Hearth art import is static.

### 8. Cheap confusions fixed

- Depleted wood, stone and fibre nodes say "Nothing left here. It grows back" (prompt and the
  rules line `no.nothingToGather`).
- "Pack full. Hold to pick for the store" has a hint under it saying what the store is.
- Plans and the ledger explain themselves when empty on day 1 (`plans.early`, `ledger.early`).
- A haul spot at a gear bench says gear comes next (`hint.thenGear`).

## Verified, and how

- `pnpm check`: 41 files, 957 tests passed. `pnpm build`: ok, `check-dist: ok`.
- `pnpm exec playwright test tests/e2e/hearth.spec.ts`: 6 passed, three runs in a row.
- New tests. Item 2: `world.test.ts` (dull node never masks a live spot; hearthstone and sign
  from where they are drawn) and e2e (a tap at a bush and at a keeper raises `data-hold` above
  zero, then it returns to 0). Item 4: `guide.test.ts` "never at a loose end" (4 tests) and the
  e2e "a keeper: a hold greets it, a tap opens its card, and it is never idle". Item 5: e2e, in
  the chip test (`data-cold` ask, then sure, store and buildings unchanged, then placed).
- Screenshots at 1280×720 and 844×390 in `docs/design/screens/local/truth-*.png`: first
  evening, a hold in progress, placement warm / cold / confirm, the night Hollow with its
  arrow, the Hollow up close and struck, a greeting, three chip states. Read cold; what that
  changed: the arrow was an even triangle that did not read as a direction and sat under the
  notes (now longer, 52 by 30, and nearer the middle); the night chip was long enough to run
  under the toast (shortened); the greeting marks were hidden behind the keeper's head (raised
  and enlarged).

## NOT verified

- Performance in a production build, and on an integrated GPU. Frame rate was not measured.
- Autosave timing was read in code, not timed in a test.
- The reduced-motion greeting (no hop) and the greeting sound were not checked by eye or ear.
- The `snuffed` and `prowled` Hollow lines and the arrow for a Hollow at a building were not
  seen in a screenshot; only the "stopped at the edge" case was.
- Touch: tap-to-walk against the new `data-hero` cadence was not run (not my spec).
- Only `tests/e2e/hearth.spec.ts` was run, not the whole e2e suite.
- Baseline e2e at `44e067e` was not run before my edits.
- At 844×390 the toast still covers the objective chip while it shows (see Requests).

## Skipped, and why

- **The Hollow attacking at the hearth.** It still stands and waits. Making it strike the
  traveller inside or beside the warm light changes the rule that cold stays out of the warm;
  that is a design decision (Request 2).
- **Escape closing two nested panels** (cold-keys 278-279). Not investigated; the panel stack
  is in `ui/**`.
- **Sawmill spot alternating haul and gear.** Not changed; the new hint says gear comes next.

## Requests

1. **PM, `docs/DECISIONS.md`:** record (a) a plan outside the warm light needs a second
   confirm and is drawn in frost; (b) greeting a keeper has no rules effect; (c) a keeper waits
   up to 2.5 s beside the traveller, drawing only; (d) the hearth autosaves on change (10 s) or
   every 60 s when idle.
2. **PM, design:** should the night Hollow at the hearth ever harm the traveller? Today it
   only threatens goods outside the light, and the first one is a free strike lesson.
3. **`ui/**` (toasts):** a toast is drawn over the objective chip at 844×390, and over the
   end of a long chip at 1280×720. Either cap the toast's width to leave the chip clear or put
   it below the chip row.
4. **`ui/**` (panels):** Escape with the gear panel open inside the sawmill panel closes both
   (cold-keys 278-279); not looked at here.
5. **`art/effects.ts:15`:** `so.pose = undefined;` in `mark()` writes `undefined` into the
   shared options object. Give it a fixed pose (`'idle'`) so the object's shape stays put.
6. **`art/stage.ts`, perf:** with inlining off, `end` (line 671) is charged 1075 B/frame and
   `begin` (line 376) 769 B/frame at the road sign, `field` (418) about 200, and
   `effects.fireflies` (`art/effects.ts:17`) 546 B/frame in the meadow. These are the largest
   game-side allocations left at the hearth.
7. **`art/ink.ts:341`:** the heart mark is ember red (`#d9623a`). The brief asked for a gold
   heart; I drew it larger with gold sparks. A gold variant of `fx.heart` would need a new
   sprite in `art/sprites.ts:233`.

## Follow-up: the chip test that failed now and then (`ws/hearth-flake`)

**Fault.** `tests/e2e/hearth.spec.ts`, "while work is under way the chip always names a next
thing to do", failed about once in 15 to 30 runs under load. It was a fault in the game, not in
the test.

**Cause.** A keeper walking past took the prompt from a fixed thing the traveller stood at.
`nearestSpot` gave a keeper only a 30 px handicap, so one passing nearer than the store's edge
won. Twigjack now fetches from the first morning and carries to the store, so it walks through
that spot, and the 2.5 s wait added in hearth-truth then held it there with the prompt.
E then went to the keeper: either the pack stayed empty, or the press filled the pack and the
release, with the prompt changed under the held key, counted as a tap on the keeper and opened
its card. An open card takes B and Tab, which is the second failure the PM saw.

**Evidence.**
- Reproduced on `main` (`fad8b41`): hearth spec, `--repeat-each=5 --workers=10`, 29 passed,
  1 failed, in this test. The page at the failure had Twigjack's card open, the pack at 4 of
  4, and the step at `openLedger`; Tab could not open the ledger.
- The new e2e test sets Twigjack beside a traveller standing at the store. With the fix taken
  out it fails with `data-berries` expected "4", received "0": the PM's first error, on demand.

**Rule now.** The prompt changes because the traveller moved, never because a keeper did.
While the traveller stands still, a fixed thing that has the prompt (store, sign, hearthstone,
site, node, bench) keeps it while it is in reach and of use; no keeper is offered. Walking, the
old scoring holds, so walking up to a keeper beside a building still offers the keeper. Also: a
press of E that began on anything but a keeper never greets one or opens its card.

**Changes.** `scenes/hearth/world.ts` (`nearestSpot` takes the kept spot),
`scenes/hearth/index.ts` (passes it when not walking; disarms the greeting for a press begun
elsewhere), `world.test.ts` (2 tests), `tests/e2e/hearth.spec.ts` (1 test: "a keeper passing by
never takes the prompt of the store you walked to").

**After the fix.** Hearth spec (7 tests) under the same load: 28 of 28 (`--repeat-each=4
--workers=8`), then 70 of 70 and 70 of 70 (`--repeat-each=10 --workers=10`): 168 in a row, 24
runs of the whole spec. `pnpm check` 42 files, 952 tests; `pnpm build` ok.

**Not confirmed.**
- The key press lost in one slow frame: not seen. Read only: the engine's input keeps a key
  that went down and up between two ticks (`keysTapped`) and reports it pressed on the next
  tick, so `tap` should not lose a press. Not tested under a forced slow frame.
- The older failure (`data-placing` still "sawmill" after Enter) was not reproduced. A keeper
  card cannot open while placing, so it may have another cause.
- A walking traveller can still be offered a keeper that crosses the path; this is as before.
