# wardens-r7

Lane: `rules/combat/**`, `content/wardens.ts`, `content/enemies.ts`, the Warden stage data in
`content/regions.ts`, `content/lines/combat.ts`, `content/lines/expedition-scene.ts`,
`scenes/expedition/**`, `tests/e2e/expedition.spec.ts`. Branch `ws/wardens-r7`.

Brief: build the Warden duel of `docs/design/wardens.md` (D-032, D-043 and D-049 win where they
differ). The player's words: the big fights felt "very run them down". Measured before: a bot
that only holds Strike was the fastest through six of the seven Wardens.

## What a Warden fight is now

- **The guard is closed until you earn an opening.** A strike on a closed guard takes nothing.
  It says so at once and every time: a dull knock (`buildKnock`, pitched down), grey dust and an
  ink ring where the staff stopped, the bar shudders, and the strip reads "Guard closed: answer
  its move". No gold spark, no number, no hit stop. The first knock also says the lesson in words
  (on the first Warden's ground only).
- **Answering a move opens it.** Every move has one answer (step out of it, break what guards
  it, or turn it on the Warden). An answered move leaves the Warden kneeling and open for a set
  time. Open has one picture on every Warden: a turning gold ring at its feet with a gold arc
  that drains as the time runs out, the bar outlined in gold with a gold line draining under
  it, and "Open: strike now". Closed has one picture too: a tight ink ring with a pale grey
  edge, a hatched bar. Neither uses frost.
- **It tires.** After three moves in a row that earned nothing (two for Gale), the guard opens
  for a short breath on its own, so nobody is locked out. A tired opening does not earn the
  "opened" line.
- **Each new move is shown alone** the first time, before it is mixed with the others.
- **Rounds are moments.** At each round the Warden says a line, no move starts until the line
  has gone (3.2 s quiet), the ground picture changes, the light drops a step, and a rising run
  plays. The bar refills as before.
- **It talks.** Six kinds of line per Warden (before, round 2 and 3, hit, opened, low, after),
  short, in a plate that never stops the fight. Limits are in the rules (`say` events): a line is
  up 2.2 s; "hit" the first time and then at most every 12 s; "opened" once a round; "low" once
  at a quarter; a round's line is never replaced.
- **Hit numbers** (D-049.4): a small gold number rises where a strike lands, on Hollows and
  Wardens. Ten pooled elements, restarted by a CSS animation; nothing is allocated or measured
  per frame. A closed guard raises none.

### The seven

| Warden | Round 1 | Round 2 | Round 3 | How it opens |
| --- | --- | --- | --- | --- |
| Gale | dash | double dash, then mixed | | step out of the lane |
| Briar | root patches | + lash | + hedge | step off the patch; a lash that crosses its own bramble snags it (longer opening) |
| Sluice | wave | + cross wave | + cold wick | step through the band; snuff the wick |
| Cairn | slam | + stone shell | + boulders | step out of the ring; a full combo cracks a shell layer, Tide Wall breaks it |
| Ashmother | cone | + sweep | + embers | step round her, not away: the full opening needs you near |
| Glass | bolt | + chain off its flits | + fork | break the flits the chain runs through; step the bolt |
| Ringwright | acts 1 and 2: each ring's own move, alone | | act 3: rings in pairs | the answer already learned for that ring |

Tuning as built (guard / power): Gale 720 / 1, Briar 1300 / 1.15, Sluice 1550 / 1.5,
Cairn 1600 / 1.05, Ashmother 1250 / 1, Glass 1850 / 1, Ringwright 2400 / 1.6.

## Lengths (D-049.2)

`pnpm exec tsx` over `rules/combat` with the bot, 8 seeds a row. Seconds are of fighting on the
Warden's stage. "Careless" holds Strike and never steps.

### Before (base f7c6a69)

| Warden | profile | seconds mean (min–max) | flame lost mean (max) / max flame | falls of 8 |
| --- | --- | --- | --- | --- |
| Gale | standard | 29.1 (27–32) | 18 (40) / 100 | 0 |
| Gale | careful | 29.4 (25–31) | 0 (0) / 100 | 0 |
| Gale | careless | 22.2 (20–25) | 68 (104) / 100 | 0 |
| Briar | standard | 29.1 (27–35) | 11 (35) / 100 | 0 |
| Briar | careful | 31.1 (26–36) | 0 (0) / 100 | 0 |
| Briar | careless | 26.0 (25–29) | 114 (132) / 100 | 0 |
| Sluice | standard | 33.5 (29–42) | 40 (114) / 120 | 0 |
| Sluice | careful | 32.6 (28–38) | 0 (0) / 120 | 0 |
| Sluice | careless | 27.8 (26–32) | 102 (174) / 120 | 0 |
| Cairn | standard | 32.1 (30–35) | 38 (67) / 140 | 0 |
| Cairn | careful | 35.1 (31–38) | 0 (0) / 140 | 0 |
| Cairn | careless | 31.8 (32–32) | 110 (124) / 140 | 0 |
| Ashmother | standard | 38.3 (34–42) | 29 (55) / 140 | 0 |
| Ashmother | careful | 41.8 (39–50) | 3 (9) / 140 | 0 |
| Ashmother | careless | 37.1 (36–39) | 235 (262) / 140 | 1 |
| Glass | standard | 39.3 (37–44) | 33 (52) / 160 | 0 |
| Glass | careful | 42.2 (39–48) | 0 (0) / 160 | 0 |
| Glass | careless | 34.3 (33–36) | 98 (123) / 160 | 0 |
| Ringwright | standard | 44.1 (39–46) | 20 (43) / 160 | 0 |
| Ringwright | careful | 48.9 (46–54) | 0 (0) / 160 | 0 |
| Ringwright | careless | 38.8 (37–40) | 81 (116) / 160 | 0 |

### After

| Warden | profile | seconds mean (min–max) | flame lost mean (max) / max flame | falls of 8 |
| --- | --- | --- | --- | --- |
| Gale | standard | 48.9 (39–58) | 18 (56) / 100 | 0 |
| Gale | careful | 43.8 (40–50) | 0 (0) / 100 | 0 |
| Gale | careless | 53.7 (53–54) | 176 (176) / 100, 4 berries eaten | 0 |
| Briar | standard | 75.5 (68–86) | 45 (67) / 100 | 0 |
| Briar | careful | 63.8 (62–66) | 0 (0) / 100 | 0 |
| Briar | careless | falls | 218 (230) / 100 | 8 |
| Sluice | standard | 73.0 (67–84) | 32 (90) / 120 | 0 |
| Sluice | careful | 65.9 (65–67) | 0 (0) / 120 | 0 |
| Sluice | careless | falls | 240 (249) / 120 | 8 |
| Cairn | standard | 68.6 (65–74) | 51 (105) / 140 | 0 |
| Cairn | careful | 63.4 (63–64) | 0 (0) / 140 | 0 |
| Cairn | careless | falls | 252 (252) / 140 | 8 |
| Ashmother | standard | 76.8 (66–87) | 64 (111) / 140 | 0 |
| Ashmother | careful | 65.1 (63–69) | 0 (0) / 140 | 0 |
| Ashmother | careless | falls | 261 (262) / 140 | 8 |
| Glass | standard | 76.2 (71–82) | 53 (98) / 160 | 0 |
| Glass | careful | 70.4 (65–78) | 0 (0) / 160 | 0 |
| Glass | careless | falls | 279 (281) / 160 | 8 |
| Ringwright | standard | 82.6 (78–92) | 35 (75) / 160 | 0 |
| Ringwright | careful | 71.4 (71–72) | 0 (0) / 160 | 0 |
| Ringwright | careless | falls | 304 (319) / 160 | 8 |

Against D-049.2: Gale standard 45–70 holds (mean 48.9; the fastest seed is 39 s), careful 35–50
holds, careless wins slowly and hurt without falling (it eats all four berries). Later Wardens:
standard means 68.6–82.6 inside 60–90, careless falls on every seed. The "reflex" profile gives
the same rows as careful.

The bot was taught the answers: it steps moves, snuffs wicks, breaks flits, combos a shell, and
stays near Ashmother. It was not taught two: turning Briar's lash into her own bramble (`snag`)
and drawing Sluice's wave over her (`drown`). Both are covered by unit tests only.

## Floors moved (numbers first)

- `rules/combat/wardens.test.ts`: length floors moved to the D-049 bands above.
- `rules/combat/bot.test.ts`: the cap on a Warden stage rose from 100 s to 140 s. Measured
  maxima on the four stages it checks: 101.1, 100.8, 105.9, 103.1 s.
- `rules/combat/road-lessons.test.ts`: Gale's dash floor 16 → 14 (Gale power is 1, was higher);
  the "tired" test was rewritten for the duel (tiring after unanswered moves).
- `rules/campaign.test.ts`: not touched; it passes on this branch as it is.

### The new road-length test on main

`main` has a test this branch's base does not ("takes a minute and a half to three and a half of
fighting a road, and no region is shorter than the one before": mean of the ideal player over 8
seeds, each road 80–210 s, each region at least the one before minus 15 s). Measured on this
branch with the same sum (ideal player, 8 seeds, fighting seconds):

| road | mean | min–max | on main before (its comment) |
| --- | --- | --- | --- |
| High Draught | 146 | 137–164 | 121 |
| Greenwake | 180 | 171–189 | 139 |
| Low Fens | 180 | 175–185 | 139 |
| Shalefall | 182 | 176–189 | 147 |
| Cinder Steps | 214 | 206–224 | 181 |
| Stormfield | 210 | 203–217 | 180 |
| Ringworks | 131 | 124–135 | 91 |

That test would fail here on the upper bound only: Cinder Steps 213.6 and Stormfield 210.3 are
over 210. The "no shorter than the one before minus 15" rule holds for all six regions.
Proposed bounds: lower 80 → 110 (the Ringworks is now 131), upper 210 → 240. The neglectful
player still wins every road with at most two falls (seeds 4, 5 and 8 fall at the Ringworks).

## PM additions

- **R-1** done: `hint.shell` reads "A stone shell. A full combo cracks a layer; Tide Wall breaks
  it."
- **R-2** done, as a general rule: while a Warden's line is up no lesson is shown and a
  lesson's time does not run; it comes back when the line clears. The "next" prompt waits the
  same way. E2E checks on every Warden that a `hint.*` or `expedition.lesson.*` prompt and a
  line are never on the page together.
- **R-3** done without a save field (the save has none for lessons, and `game/save.ts` is not
  this lane's): the lessons the scene says of its own accord have a home region and are said
  only there: `hint.wick` in the Low Fens, `hint.shell` in Shalefall, `hint.warden` in the High
  Draught. On later roads the strip ("Lit by a cold wick: snuff it") and the chip carry it. Not
  the same as "once per save": a player who returns to the Fens hears it once a trip there.
- **R-4** not done; needs a PM call. The Ringworks is 131 s of fighting (was 91), Stormfield
  210. The Ringworks has two stages and the others three. The Ringwright is 82.6 s for the
  standard bot; making that one fight carry 80 s more would put it at about 160 s, far outside
  the 60–90 band of D-049.2. A third Ringworks stage (a second hall) would do it inside the band,
  but it changes the road's shape, the story beats and the campaign floors, so it is a request
  below and not built.

## Phase moments: what changed with the round, and what did not

- Ground pictures per Warden, changing by round and turning warm when the ring breaks: Gale's
  kites and snapped strings, Briar's beds, canes and buds, Sluice's gates and falling water,
  Cairn's block stacks and rubble, Ashmother's ovens and falling ash, Glass's lamp posts, the
  Ringwright's six ring stands lit gold as each ring breaks. They are marks on the floor or
  small things in the air only, so none of them can be read as a wall.
- Light: an ink wash that deepens by round, per Warden.
- Sound: a rising run at the round change. **Music does not change by round**: `ctx.music` has
  one `warden` and one `finale` mood and no tempo control (request below).

## Deviations from `docs/design/wardens.md`, and things not done

- Guard sizes were retuned from the design's numbers to land in the D-049 bands (table above).
- Gale: power 1, tires after 2 (not 3), tired opening 3.5 s, so the careless bot can win.
- Warden back-off after a move was removed (it made openings unreachable on foot).
- Cairn power 1.05, Ringwright power 1.6, lash opening 1.8 s, quiet after a round's line 3.2 s,
  chain windup 1.5 s, bramble stays 8 s, the hedge leaves a clear patch in the centre.
- Arena walls are pictures only. Briar's "arena a third smaller" and the other rule-changing
  walls of the design were not built.
- Lamps and ovens that do no harm are ash-white, not frost (frost is harm and nothing else).
- The Ringwright's trick of a blessing cracking its own ring was not built.
- The road stages that would teach each Warden's answer one glade earlier ("taught first") were
  not changed.
- The bot does not use `snag` or `drown` (above).

## Leftovers from the brief

- `expedition.warden.open` is used ("Open: strike now"); the old `tired`, `winding` and `hits`
  lines are deleted, and so are `beat.refuses` and `hint.round`, which nothing read.
- Freed creature under the action bar: after the ring breaks the camera lowers to keep the
  Warden and its companion clear of the bar, as far as the traveller allows. Seen clear of the
  bar at 1280×720. On a phone it is not solved: when the bot walked off to gather, the freed
  Warden slid under the right-hand buttons (Stormfield, 844×390).
- The "next" prompt after a Warden was seen in screenshots: the "The way is open" chip and the
  gold arrow at both sizes. The sentence prompt itself ("next") waits behind the Warden's last
  line, the banner and any gather prompt, and was not caught in a frame.
- Warden's head under the strip at 844×390: not changed. The name tag still touches the strip's
  lower edge (Sluice, Ashmother, Ringwright frames); the head was clear in the frames looked at.

## Looked at, cold

Recorded with the standard bot (seed 7), a frame every 4–5 s, at 1280×720 and 844×390 for all
seven, and Gale also at 667×375. Frames are in `docs/design/screens/local/wardens-r7/<road>/`.
Frames actually opened and read, final code unless marked:

- Gale: 1280 (six frames, earlier build; one of the final build), 844 (one final), 667 (one).
- Briar: 1280 (three earlier, one final), 844 (two final).
- Sluice: 1280 (three earlier, one final), 844 (one final).
- Cairn: 1280 (two earlier, three final). 844 not opened.
- Ashmother: 1280 (two earlier), 844 (one final).
- Glass: 1280 (one earlier), 844 (two earlier, one final).
- Ringwright: 1280 (two earlier), 844 (two final).

Found and fixed from the frames: a lesson and a line on the page together (R-2); the plate over
the Warden's lower half; the plate too small to read on a phone; hit numbers lost in a gold
flash (now outlined in ink); a plate under the "region wakes" banner.

Seen and left:

- The closed ring on the ground is faint under the lantern light and is often hidden by the
  traveller's own ring. Closed reads from the strip (hatched bar, "Guard closed: answer its
  move"), the knock and the missing gold, more than from the ring. It was thickened twice and
  is still the weakest picture in the fight.
- When the plate stands at the top it covers the Warden's name tag (the strip still names it),
  and it can come within a hat's height of the traveller. The top band was given more room
  after the last frame that showed this; that last change was not looked at again in a frame
  where it matters.
- At the foot on a 1280 page the plate sits at mid-lower screen, over floor marks.
- The standard bot never knocks on Gale (it never strikes a closed guard there), so Gale's
  knock was seen only through the careless-bot e2e test, not in a frame.
- No fight was listened to. Sounds are checked only by reading the code.

## Requests

- **Audio lane**: moods for Warden rounds (`warden2`, `warden3`, or a way to raise the pulse of
  `warden`), a sound of its own for a closed-guard knock and for an opening. Today the knock is
  `buildKnock` pitched down, an earned opening is `trustUp`, a tired one is `sidestep` slowed,
  the round change is `rankUp` at half gain.
- **PM / road lane**: a third Ringworks stage if R-4 is wanted (see above).
- **Save lane**: a "lessons said" set in the save if R-3 must be strictly once per save.
- **PM at merge**: bounds of the new road-length test (proposed 110–240).

## Proposed decisions

- Gold on a Warden means "open: yours to strike now" and nothing else; closed is ink and grey.
- A lesson never shares the page with a Warden's line (general rule, R-2).
- A scene lesson has a home region (R-3) until the save can remember lessons.

## Gates

- `pnpm check`: pass. Typecheck, lint (217 files), boundaries, check-public; 56 test files,
  1349 tests.
- `pnpm build`: pass (check-dist ok: 16 files, no dev routes).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/expedition.spec.ts --repeat-each=2`:
  68 passed of 68 (34 tests twice), 7.7 min.
- `tests/e2e/full-run.spec.ts`, run once: **failed**, 1 of 1, at the 35 min timeout. It played
  the High Draught and the Greenwake through the real scenes (both Wardens beaten, both meadows,
  both homecomings, save checks passing), then hung in the test helper `readOpenChapter` on the
  chapter `turn.greenwake`. Cause, read from the code and not from a second run: on this
  branch's base the helper knows a chapter's last page only by a button that says "Begin", and a
  chapter that leads home ends on a different word, so the helper clicks the chapter shut and
  waits for a button that is gone. `main` already has the fix in `tests/e2e/play-steps.ts` (it
  reads `data-last`). That file is not this lane's and was not touched. So the whole story past
  the Greenwake is **not verified** on this branch; it needs one full run after the merge.
