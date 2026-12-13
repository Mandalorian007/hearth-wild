# join-r7

Branch `ws/join-r7`, cut from `pm/merge-hearth` at `67ca6f2` (every round-6 lane and moment-r7
merged). Ten lanes merged, each built on an older base; this lane closes the seams between them.

## 1. What the whole suite said before anything changed

`pnpm build`, then `E2E_SKIP_BUILD=1 pnpm test:e2e`, on an untouched copy of the base:
214 tests, 210 passed, 4 failed, 33.9 min on five workers (the whole story 24.3 min, passed).

| Test | Kind | Cause | Fix |
|---|---|---|---|
| `gamepad.spec.ts` "a hearth task: gather by hold, open the plans…" | seam: hearth-r6 × gamepad-r6 | Plans moved off Y (D-046), and B is Sidestep at the hearth, so B with a plan in hand no longer puts it away | Bindings, glyphs and the spec (section 2) |
| `expedition.spec.ts` "the arrow to the way on never hides under pause or a blessing" (667×375, left-handed) | seam: hearth-r6 × road | Use got its own place above the buttons. `--hw-touch-left-h` / `-right-h` still measured the buttons alone, so the arrow lifted clear of the buttons landed on Use's place (160..228 × 107..175) | `ui/touch.ts`: the buttons' corner is as tall as Use's place. Unit test in `touch.install.test.ts`. A real product bug, not a stale test |
| `journey.spec.ts` "a fall is reported too…" | seam: shell-r6 × journey | The homecoming report is an after-fight page: Escape never closes it. The test pressed Escape | The test now proves the new rule: waits for the guard to drop, Escape leaves the page up, Enter on its button closes it |
| `journey.spec.ts` "a walk home from the meadow names the keeper…" | the same | The same stale Escape | Closes the report by its button (`closeHomecoming`) |

`befriend.spec.ts` "'not yet': a press while it turns back spends nothing" and `boot.spec.ts`
"every build says which version it is", which the PM saw fail on `main` before the hearth merge:
both passed on the base in the whole-suite run, and the befriend test passed 3 of 3 alone. Not
reproduced here; nothing in either was changed. If one fails again, re-run it alone three times
before reading it as more than load.

## 2. Seams closed

**Pad (D-046).** `game/actions.ts`: `build` is `KeyB` and pad button 11 (R3); `eat` is `KeyQ` and
pad Y, in every scene. `ui/kit.ts` names a stick's click R3 / L3 on every pad family. How to
play's Plans row reads `R3 (press the right stick)`, and its menus row uses the pad's own names
for confirm and back (A and B, Cross and Circle, B and A on a Nintendo pad). `gamepad.spec.ts`
presses R3 for Plans and Y for Eat at the hearth, plays the fighting kit at home by pad (Strike
on the straw Hollow, Sidestep, a blessing, a berry, nothing spent), checks that an action with
no pad button reads "Not in this place", and reads the How to play column on an Xbox, a
PlayStation and a Nintendo pad.

**Words.**
- How to play's touch cell for Use: "The gold button. It names what it does here: Gather, Light,
  Open." The `{use}` glyphs in the notes show the button's own word on touch (Gather at the
  hearth and on the road, Offer in a meadow).
- `touch.how.menus`: "Tap what you want. Tap outside a page to close it. A page after a fight
  closes only by its button."
- The meadow's prompt chip wrapped its words and glyph in a row, which hid the verb from the
  touch layer, so the glyph read "Use" beside a button that read "Offer". The chip's words and
  glyph are now its direct children; the glyph reads "Offer". The dim-Use CSS duplicated in the
  meadow scene is gone (the rule lives in `ui/touch.ts`).
- "Step" as a button name is gone from the page and the docs: it is "Sidestep" everywhere.
- Deleted, unreferenced: `ui.hearthstone.slotEmpty`, `ui.hearthstone.rest.hint`, every
  `tutorial.howto.*` and the `HOWTO_CONTROLS` export with its tests.

**How to play on a small phone (found reading it cold).** At 667×375 the table drew three
columns in a page wide enough for two: with a pad in hand the gamepad column was off the right
edge and the keys column was cut mid-word; by touch the touch column wrapped one word a line. On
a phone the table now shows one column, for the hand in use, and a row's name may wrap.
`panels.spec.ts` "how to play on a small phone" checks the column in view and that no cell
passes the page's edge, by keys, by pad and by touch.

## 3. Files outside the list in my brief

- `ui/touch.ts` (free, "only if a seam needs it"): the `touch.how.menus` line; the corner
  heights (the arrow seam); the phone rule for the How to play table (the phone page scale lives
  in this file, so the rule sits beside it).
- `ui/touch.install.test.ts`: the unit test for the corner height.
- `content/lines/story-tutorial-ui.test.ts`: the tests of the deleted `HOWTO_CONTROLS`.
- `tests/e2e/journey.spec.ts`: given by the PM for the two stale Escapes.

## 4. Cold read

Title, hearth, road, meadow, pause, settings and How to play (three scroll positions, in each
place) at 667×375 and 1280×720 by keys, touch and a mocked pad: 83 pictures in
`docs/design/screens/local/join-r7/` (git-ignored). Read: the title, pause, settings and How to
play on a pad at both sizes, How to play by keys and touch at 667, the hearth and the meadow by
touch at 667. Found and fixed: the small-phone table above. Seen and left: by touch at 667 the
controls table is long (one screen shows three or four rows; "More below" says so).

## 5. After

On the lane's commit, after a fresh `pnpm build`: `pnpm check` passes (1403 unit tests in 60
files; lint, boundaries and the public-repo guard ok), `pnpm build` passes, and the whole suite
is 220 tests, 220 passed, 0 failed, 0 skipped, 32.2 min (the whole story 23.8 min: seven trips,
no falls). Six tests are new: three in `gamepad.spec.ts` (a Nintendo pad's names, "Not in this place",
the fighting kit at the hearth) and three in `panels.spec.ts` (the meadow's Offer glyph, and How
to play on a small phone twice). No test was skipped or loosened. The lane specs twice over (`gamepad.spec.ts`, `panels.spec.ts`, `journey.spec.ts`, `--repeat-each=2`): 106 passed, 0 failed, 7.1 min.

`boot.spec.ts` "every build says which version it is" compares the build with the commit: build
after the last commit, or it fails for that reason alone.

## Requests

- **Hearth lane (`scenes/hearth/index.ts`):** `bindPad()` / `PAD_PLANS = 11` pushes a context
  that the base map now already holds. It is harmless; delete it when the file is next open.
- **Hearth lane:** with a plan in hand, a pad player's B says "hands are full". Check the
  put-away prompt shows R3 while a plan is in hand and fits (the spec proves R3 puts it away;
  nothing proves the player is told before the first wrong press).
- **Expedition lines owner (`content/lines/expedition-scene.ts`):** `meadow.berries` has no
  reference; delete it. `expedition.warden.open` has no literal reference, but
  `scenes/expedition/hud.ts` builds `expedition.warden.${note}`: delete it only if no guard note
  is named `open`.
- **Road lane:** `scenes/combat-kit/` is used by the hearth only; the road still has its own
  copies (hearth-r6 request, still open).
- **PM, `CLAUDE.md`:** the commands line leaves out the public-repo guard. Proposed:
  "`pnpm check` (typecheck + lint + boundaries + public-repo guard + unit tests)".
- **Line files, not deleted because nobody asked and some may be reached by a built name:** ids
  with no literal reference outside tests. `tutorial.ts`: 41 `tutorial.prompt.*` and
  `tutorial.note.*` ids (for example `tutorial.prompt.sidestep`, `tutorial.note.telegraph`,
  `tutorial.prompt.forge`). `ui.ts`: `ui.title.*` (13), `ui.common.*` (8), `ui.hearth.*` (9),
  `ui.hearthstone.bench`, `ui.hearthstone.opensAt`, `ui.plans.cancel`, `ui.plans.noFit`,
  `ui.plans.new`, `ui.ledger.pin.*` (3), `ui.map.*` (9), `ui.homecoming.quiet`. `journey.ts`:
  `journey.map.pick`, `journey.home.kept`. `ui/lines.ts`: `shell.back`. A lane that owns the
  line files and their test should delete them in one pass.

## Not verified

No real phone, no real gamepad (the PlayStation and Nintendo names come from a pad id string fed
to the page), no integrated GPU, no sound by ear. The How to play page on a tablet with a pad was
not looked at.
