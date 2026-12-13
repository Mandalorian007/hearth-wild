# strike-fix-r8

Branch `ws/strike-fix-r8`, from `pm/merge-hearth`. Three small jobs.

## 1. The "lost" Strike after a plan is put away: the test, not the game

`hearth.spec.ts` "the whole fighting kit at home, by keys" took a bite (Q), took up a plan, put
it away with Backspace and tapped J once. The tap was not lost by the plan or by Backspace: the
traveller was still eating.

- The rule (`rules/combat/traveller.ts`, `game-design.md` "Pack"): a berry is eaten over 1.5 s of
  the game's time; "you can move, not strike". `mechanics.test.ts` "eats a berry ... and cannot
  strike meanwhile" holds it. It is the road's rule and home runs the same rules.
- Read through, nothing else can take the press. Backspace is `cancel`, handled in
  `updatePlacing`, which calls `putAway()`: no cooldown, no strike block, no focus change. On the
  next frame `canStrike()` is true and `stepFight` reads `pressed('strike')` as on any other
  frame. `modalCool` and `strikeBlock` are set by panels and HUD buttons only.
- The timing: on a quiet machine the test reached the J tap 2.7 s (wall) after the bite, three
  runs of three (2714, 2817, 2764 ms). The book is open for part of that, and the hearth's clock
  (the fight's with it) stands still under a panel. What is left is a little over the 1.5 s the
  berry needs. In a whole-suite run the game runs under real time while the test's own steps
  (taps counted in frames) do not stretch with it, so less game time passes, the berry is not
  finished, and one tap is no swing. Nothing presses again, so the 5 s poll runs out.
- Proof in the browser: the test now taps J in the middle of the berry and checks that no swing
  comes and the berry is still being eaten; then, after Backspace, waits for the berry to be
  done before the tap that must strike. Passed in the one `hearth.spec.ts` run.

Changed in the game all the same, because home and the road differed:

- A tapped strike was kept 0.12 s at home and 0.32 s on the road (the comment at home said "the
  road's"). Home now keeps 0.32 s, so a tap a moment before the hands are free is the same tap
  in both places.
- A tap kept from before a page opened is dropped when it opens (the clock stands still under a
  page, so it would have swung when the page shut).

## 2. The straw Hollow is straw

`scenes/combat-kit/draw.ts`: the figure was the Brute washed 45% toward white under a pale tint,
which on lit grass came out close to the ground's own colour, its ink gone with the rest. Now a
deeper wash and a gold-straw tint, with a dark straw edge (the same shape four times just
behind it, 2.5 px out each way, sorted with the figure so the traveller still stands in front).
No frost anywhere on it. Read at 1280x720 and 667x375 beside the gold target, standing and
struck: `docs/design/screens/local/strike-fix-r8/` (`before-*`, `v2-*`).

Four more sprites a frame while the figure stands; no allocation (the scratch options object is
reused).

## 3. A hand that changes on a panel waits for the click

`ui/touch.ts`: a press that begins on the panels layer keeps `data-input` as it was until that
press's click reaches the document (capture phase: the click has its target by then), or 400 ms
after the finger lifts when no click follows (a scroll, a drag). So the Esc chip does not appear
or go, and the tab row does not close up, between touch-down and click. A press on the field is
touch at once, as before. Unit test in `ui/touch.install.test.ts`.

## Ran

- `pnpm check`: 90 files, 1869 tests, pass.
- `pnpm build`: pass. Built twice (once before job 2 was in, for the kit test's three repeats;
  once on the final tree for the spec).
- `hearth.spec.ts -g "the whole fighting kit at home, by keys" --repeat-each=3`: 3 of 3.
- `hearth.spec.ts`, once, on the final build: 16 of 16.

## Not verified

- The cause in job 1 was not reproduced as a failure under load (that needs a whole-suite run).
  It rests on the rule, the read of the code, the measured margin and the mid-berry tap.
- Job 3 in a browser: no browser spec was run for it (`panels.spec.ts` at 1180x820 covers the
  book's tabs by touch). The unit test stands in for real pointer events; the order of
  `pointerup` and `click` on a real tablet is as the platform sends it.
- The straw figure at night, fallen, and in the tutorial's first strike were not looked at.

## Requests

- A Strike pressed while eating does nothing and says nothing, at home and on the road (an Eat
  press while eating says "Still eating"). A word beside the pack on a refused Strike would tell
  the truth about the rule. Both scenes; not this lane's.
