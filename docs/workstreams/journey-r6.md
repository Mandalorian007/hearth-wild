# journey-r6

Brief: `docs/workstreams/_round6.md`, "Common to every lane" and "journey-r6". Branch
`ws/journey-r6`, cut from local `main` at 8826ef4.

## Log

### Round 6

**1. The map's "dimmed" says why and what it costs.**
- New pure module `scenes/map/carry.ts` reads `blessingStatus` for each carried blessing and
  returns the chip and the one line under "You carry". The map cannot say anything the rules do
  not.
- Chip: "Gale Step I, dimmed from II" when a tier is lost; "Gale Step I, dimmed" at tier I, where
  nothing is lost (D-043e), so the chip never claims a fall that did not happen.
- Line under the row, one of five:
  - hungry: "Gale Step is dimmed: Twigjack went hungry. It casts at tier I, not II, until
    Twigjack eats."
  - no nest: "... slept on the ground. It casts at tier II, not III, until Twigjack sleeps in a
    nest."
  - either reason at tier I: "... Tier I cannot go lower, so it costs nothing yet. It clears
    when ..."
  - several: "2 blessings are dimmed: their keepers went hungry or slept on the ground. Each
    casts one tier lower (never below I) until its keeper is cared for."
- A blessing the mending bench has mended, or one not carried, is left out. No frost anywhere
  (the e2e reads the computed colours).
- Also on the map: the staff chip read "Staff level 0". It now uses the forge's own name
  ("Untempered staff", `GEAR_NAMES.staff`).

**2. Homecoming builds "What to do next" straight after the headline.**
- `scenes/homecoming/index.ts` appends the block right after the headline and the days line, in
  the DOM. The e2e reads the page's children in order (head, days, next ... end) on a fall, on
  a keeper's homecoming and after the ending, and checks the block is fully in view at 667x375.
- The CSS `order` rules in `ui/styles.ts` are now no-ops (see Requests).

**3. The shell read cold** (667x375 and 1280x720; before and after shots in
`docs/design/screens/local/journey-r6/`). Clear as it stood: title (fresh and continue),
prologue, the first map, the fall page, the keeper's homecoming, the ending's two answers. Fixed:
- **Story reader:** the last button of every chapter said "Begin", including the warm ending's
  last page and the credits. It now says where it leads (`chapterLeads` in
  `scenes/story/pages.ts`): the prologue and a road's chapter page keep "Begin"; a page where
  the story turns, and the credits, say "Back to the hearth"; an ending says "Turn the page"
  the first time (the credits follow) and "Back to the hearth" after that. The button carries
  `data-last="true"` on the last page so tests do not read its words.
- **Ending page:** no answer starts focused (on purpose), and nothing said how to answer with
  keys. A small line over the answers shows the keys ("← → Move to an answer, Enter Choose
  it"), or "Tap an answer" on touch.
- **Map after the end:** the Ringworks stop wore the badge "Freed" (it is not a region) and a
  bare "Turn back the page". Badge is now "Read", and a line over the button says what it does:
  "Turn back the last page to choose again. Your hearth and its keepers stay as they are."
- **Title:** at 667 wide the line under Continue broke inside a part ("One / keeper home").
  Each part is now a no-wrap span, so it breaks at a dot. The text is unchanged.
- **Homecoming before the choice:** home from the Ringworks with "Not yet", the advice was "The
  road leads to the Ringworks", which is walked. It now says "The last page is waiting. Open the
  map when you are ready to choose." (`suggest()` in `game/run.ts`, the one source, D-039h).

**4. The ending.** What happens, checked in play (dev server, both sizes):
- Choose → the ending's pages → credits (once) → the homecoming report for the Ringworks walk
  → the hearth. Play goes on: the hearth, its keepers, building and the night all carry on, and
  the save keeps the ending.
- It did not feel finished at home: the report said "You are home from the Ringworks." like any
  other walk. Now the headline is "The book is read to its end. Your hearth goes on.", and a
  line under the advice says "The story is told. Tend the hearth as long as you like. The road
  sign can turn the last page back, to choose again." Both are true today.
- Turning the page back (road sign, or the map's Ringworks stop) reopens the choice. Choosing
  again plays that ending's pages, no credits a second time, and no days pass (no report).
- **Not true yet, and not mine to fix:** with an ending chosen, the hearth's road sign only
  turns the page back, so the player cannot open the map and cannot walk a freed road again for
  goods and Light. The map and the flow already allow it (the e2e opens the map through the dev
  handle and finds "Set out" enabled on a freed road). My copy does not promise it. See Requests
  and Proposed decisions.

### Tests
- Unit: `scenes/map/carry.test.ts` (6), `game/run.test.ts` (4), `scenes/story/pages.test.ts`
  (+3 for `chapterLeads`).
- E2E: new `tests/e2e/journey-shell.spec.ts` walks title → end of the book once at 667x375 and
  once at 1280x720 and asserts every item above. `journey.spec.ts` checks the report
  no longer advises the walked road (the advice itself is unit-tested: a blessing waiting for a
  slot rightly comes first in that walk).
  `journey-steps.ts` and `screens.spec.ts` find the last page by `data-last`.

### Gates
- `pnpm check`: pass. 51 test files, 1048 tests; boundaries and public checks ok.
- `pnpm build`: pass (`check-dist: ok`, 17 files).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test screens story journey --repeat-each=2`: 66 passed,
  0 failed, 0 flaky, 0 skipped (33 tests, twice).

### Verified versus assumed
- Verified by running: everything above, in headless Chromium with WebGPU on the dev server, at
  667x375 and 1280x720, mouse and keyboard input. Screenshots read cold.
- Assumed: the "Tap an answer" line on a real touch device (it is switched by `data-input` in
  CSS, the same way as the map's hint; emulation is not a phone, and this spec does not run
  under touch). Gamepad glyphs on the ending hint (the kit swaps them; not looked at).
- Not walked by hand: the fights and the meadow. This spec ends them through the dev flow, as
  `journey.spec.ts` does.

### Not done, and why
- The road sign after the ending (hearth lane's file).
- The CSS `order` rules (panels/ui lane's file). Harmless while they stay.
- The title line after an ending still reads "The ring is mended · All six keepers home". It
  read clearly cold, so it stays.

## Proposed decisions
- **After the ending the road stays open.** The road sign opens the map as before; the map's
  Ringworks stop is where the last page is turned back ("Turn back the page" is already there,
  with its line). Then "Walk it again to gather goods and Light" is true after the book ends,
  and the homecoming line can say "The roads stay open".
- **The story reader's last button says where it leads** ("Begin", "Turn the page", "Back to
  the hearth"); tests find the last page by `data-last`, not by words. Amends D-044 ("the
  story's last page button says Begin") for chapters that do not begin play.

## Requests
- **late-game-r6 (or whoever owns `tests/e2e/play-steps.ts`), needed at merge:**
  `readOpenChapter` (about line 706) finds the last page by the word "Begin". Chapters
  `turn.*`, `mend`, `keep` and `credits` no longer say it, so that loop would wait on a closed
  chapter and time out. Change the line to
  `const last = (await turn.getAttribute('data-last')) === 'true';`.
  `tests/e2e/helpers.ts` `readStory` and `touch.spec.ts:174` read only the prologue, which still
  says "Begin"; the same one-line change would make them safe too.
- **hearth-r6 (`scenes/hearth/index.ts`, about lines 1416-1428):** with an ending chosen, the
  road sign calls `flow.turnBackPage()` and never opens the map. Open the map instead (prompt as
  before the ending); the map's Ringworks stop offers "Turn back the page".
- **panels/ui (`ui/styles.ts` lines 117-125):** delete the `order` rules on `.hw-home` children
  and their comment; the page builds that order itself now.
- **`ui/lines.ts`:** none needed; the new button words live in `content/lines/journey.ts`.
