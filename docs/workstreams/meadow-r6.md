# meadow-r6: the befriend meadow, round 6

Brief: the meadow-r6 lane of round 6 (`docs/workstreams/_round6.md`, "Common to every lane").
Owns `scenes/befriend/**`, `rules/befriend*.ts`, `content/lines/befriend.ts` and its test,
`tests/e2e/befriend.spec.ts`, the making-a-friend parts of `docs/design/game-design.md`, and
this log. Sources: `cold-keys-3.md` finding 9, `cold-touch-3.md` finding 6, D-036, D-040.

Branch `ws/meadow-r6`, from `main` at "Merge ws/cold-touch-3".

## Log

### 2026-12-13: round 6

**What landed, by brief item**

1. **Arriving with no berries.** The page says so at once, in two places: the line beside the
   bar reads "No berries in your pack. An open hand works too. It takes longer." (it stands
   for the first 18 s, or until the first hand is taken; a just-said line still goes over it),
   and the pack chip reads "No berries" at full strength where the count would be. A berry is
   never drawn that the pack does not hold:
   - the creature's thought is an open hand, not a berry (`viewBefriend` thought `'hand'`);
   - the traveller's held-out hand is drawn open and empty (an ink-and-skin palm over the spot
     where the baked `offer` pose has its berry), also in the instant after a berry is taken;
   - the creature nods at a hand (`blink` pose): the `eat` pose has a berry in its mouth;
   - a hand set down for Grubble leaves no berry on the ground, and its prompt is "Step back.
     Let it come to you." (`befriend.prompt.stepBackHand`).

2. **One truth: line, number and pose agree.**
   - *A line goes when its cause ends* (`scenes/befriend/why.ts`, `stillTrue`). "It has not
     looked at you yet" goes at its first look; "It was not looking" goes the moment it is
     curious; "Too far away" goes in reach; startle lines go when it looks back. The 2.6 s timer
     can only take a line down sooner.
   - *The number in a line is what the bar moved by* (`shownDelta`): whole percents before and
     after the step, so "+16" and the bar can never disagree by rounding. A startle that took
     nothing says "It startled. No trust was lost."
   - *A press at its back earns nothing and costs no berry* (rules; see Proposed decisions). The
     old "It took it without looking. Trust +4" is gone. A mistimed offer says "It was not
     looking. You kept the berry. Once more and it startles." with no number, and the second
     one in the same look startles it.
   - *The patience trickle never follows a press.* Any press in a look away that is not taken
     (`kept`, `taught`, "not yet", "too far") sets `hushed`: trust stands still until that look
     ends. Without a press the trickle is the bar creeping and "Standing still. Trust is
     growing.", a line with no number. So no "+n" is ever tied to a press at the wrong moment,
     and the bar cannot tick up just after one. Hushed, the line reads "You reached too soon.
     Trust waits until it looks back."
   - Grubble only: a berry set down and left underfoot is "snatched" as it turns away (the one
     case that still spends a berry badly), and the line says to step back sooner.

3. **The three pips are labelled.** "In a row" beside them; the group is an image for screen
   readers: "Berries it took in a row: n. Each one in a row is worth more." The streak line
   says the same ("2 berries in a row: each is worth more. Trust +19"). Only berries count
   (an open hand never grew with the streak; it no longer lights a pip either). With an empty
   pack and nothing in a row, the pips are not shown.

4. **Touch: the first press cannot spend a berry by reflex.** Two parts.
   - Rules: a berry leaves the pack only when it is taken gladly (or set down). Tapping Use by
     habit on arrival, or at its back, spends nothing: three such taps in the e2e leave 3
     berries, 0 spent, 0 startles.
   - Picture: Use is lit gold only while the prompt is "offer". At all other times in the
     meadow (the arrival beat included) it is dim flat paper at 40% of its strength. This is
     scene CSS over the touch layer's button (`.hw-touch[data-scene="befriend"]
     .hw-tb[data-touch="interact"]:not([data-live])`); the touch owner should take it over
     (Requests).
   - Not done within these files: a separate berry button, or moving Use off Strike's place
     (Requests). With mistimed taps free, the reflex tap now costs nothing; a reflex tap that
     lands *on a curious look in reach* still gives a berry, which is the right offer.

5. **`docs/design/game-design.md`** §2 (control table), §4 (rewritten to the built rules, with
   new times) and §6 (the meadow row of the beat sheet) no longer say "Hold E to offer a berry"
   or "Trust ring: hold, let go when it startles". Not touched: §8 Sound still mentions "the
   trust ring has a rising hum" (outside the three sections named; the scene has chimes on
   each beat, no hum).

6. **Cold read**, 1280×720 keys and 667×375 touch, with 4, 1 and 0 berries
   (`docs/design/screens/local/meadow-r6/`, `before-*` and `after-*`). Fixed from the read:
   - the 0-berry pack chip ran under the prompt at 667 wide: now "No berries" (tested: no
     part overlaps another at 667×375);
   - a red berry showed at the creature's mouth after an open hand (the `eat` pose);
   - the open-hand mark first sat beside the baked berry instead of over it;
   - the end plate said "wasted on looks away" for berries that are no longer wasted: it now
     says "n offers came at the wrong moment", and "snatched" for Grubble's case.

**Times (rules sim, 60 seeds, mean seconds; startles; berries given)**

| keeper | attentive, 4 | attentive, 1 | attentive, 0 | clumsy (walks at its back) | presses without looking |
| --- | --- | --- | --- | --- | --- |
| twigjack | 36 | 75 | 85 | 100 s, 10.8 startles | 100 s, 1 startle, ≤1 berry |
| tumblemoss | 33 | 79 | 90 | 99 s, 9.7 | 100 s, 1, ≤1 |
| pailican | 33 | 79 | 88 | 99 s, 11.0 | 100 s, 1, ≤1 |
| grubble | 31 | 78 | 88 | 100 s, 9.0 | 100 s, 1, ≤1 |
| kilnback | 30 | 75 | 86 | 100 s, 10.0 | 100 s, 1, ≤1 |
| glimmoth | 39 | 79 | 84 | 100 s, 16.0 | 100 s, 2 to 12.8, ≤1.4 |

Attentive play never startles it. Careless play now rides the 20 s to 100 s floor: before
this round a push at its back earned +3 to +5 and a berry, so mashing was a slow way to win
that ate the pack.

**Tests**

- `rules/befriend.test.ts`: 59 (kept berry, empty-pack push, hushed trickle, no press raises
  trust unless taken, never thinks of a berry it cannot be given, the plate's counts).
- `scenes/befriend/why.test.ts` 13, `tally.test.ts` and `content/lines/befriend.test.ts`:
  23 in the three files.
- `tests/e2e/befriend.spec.ts`: 12 tests (was 9). New: no-berries arrival; small-phone
  no-overlap; small-phone arrival (Use dim, habit taps spend nothing, lit when curious).
  Rewritten: the mistimed-offer test (kept, no number, bar still, line gone when curious,
  second push startles, loss in the line equals loss on the bar). Two older tests raced the
  clock and were made to wait on facts: the "early" press is read from a mutation log of
  `data-why` (the line is now true only until the first look), and Grubble's step back starts
  before the screenshot, not after it.

**Verified versus assumed**

- Verified by test or by reading the screenshots: everything in items 1 to 4 and 6 above for
  Twigjack (and Grubble's set-down path) on keys at 1280×720 and touch at 667×375 and 844×390.
- Assumed, not looked at: the open-hand mark over the other way round (traveller facing left;
  the mark mirrors the same offset); the other four keepers' `blink` pose as a "nod"; gamepad.
- Not measured: any person's time. The sim's "attentive" reacts 0.25 s into each look.
- The scene's new per-frame work is field writes into two reused fact objects; the hand is
  drawn with `fx.streak`/`fx.dab` calls (no allocation). Not profiled on an integrated GPU.

## Proposed decisions (for the PM; `DECISIONS.md` is not this lane's file)

1. **A mistimed offer keeps the berry and earns nothing** (amends D-036 "a mistimed offer
   wastes the berry", and D-039(d)/D-040 where they describe the grudging take). The cost of a
   bad press is time: trust stands still for the rest of that look, and a second press in the
   look startles it. Why: both cold reviews lost the whole pack to presses they did not
   understand, and "+1 for a bad press" contradicted "stand still".
2. **Only berries count in the row of pips**; an open hand never lights one.
3. **Careless play takes the full 100 s** (it was 95 to 100 s, paid for in berries).
4. `BefriendEvent` gained `kept`; `grudging` now only means "snatched from underfoot"
   (Grubble). `BefriendRun` gained `mistimed`. `viewBefriend().thought` gained `'hand'`.

## Requests

- **Touch owner (`ui/touch.ts`).** (a) Please own this rule, now in the meadow's scene CSS:
  "In the meadow, Use without `data-live` is dim paper (40%, no gold, no glow); with
  `data-live` it is gold." (b) The review's deeper point stands: in the meadow Use sits where
  Strike was. Asked for: "In the meadow, put Use where Use is on the road (not in Strike's
  place), or give the berry its own button (the berry icon and the count) beside a plain
  'Hand' button, so a thumb that taps Strike's place by habit offers an open hand, never a
  berry." (c) The button's word stays "Use" when lit; "Offer" would say what it does.
- **Art owner (`art/painters/characters.ts`).** An `offerHand` hero pose (the `offer` pose
  with an open palm and no berry) and a keeper `sniff` pose (`eat` without the berry) would
  replace the scene's drawn-over palm and its borrowed `blink`.
- **Content owner (`content/befriend.ts`).** `BEFRIEND_RULES.grudgingHand` is no longer read.
  Each keeper's `grudging` is now only the gain for a berry snatched from underfoot.
- **Lines owner (`content/lines/expedition-scene.ts`).** `meadow.berries` is no longer used by
  the meadow (it reads `befriend.pack.berries`).
- **`tests/e2e/play-steps.ts` and the bot.** A press on a curious look in reach still gives a
  berry; presses at other times no longer spend one. Nothing there should need to change.
