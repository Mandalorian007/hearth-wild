# wardens-r8

Lane: the Warden parts of `rules/combat/**` and their tests, `content/wardens.ts`, the Warden
lines, the Warden drawing, telegraph and speech code in `scenes/expedition/**`, the Warden tests
in `tests/e2e/expedition.spec.ts`. Branch `ws/wardens-r8`, from `pm/merge-hearth` at "Round 8:
the sixth playtest".

Brief (round 8, item 9). The player's words: "bosses need more telegraphing and interest. The
hollows the boss have go down quck maybe think about how to use them more tactically."

## What I saw before changing anything

All seven played with the bot at 1280×720, frames read cold.

- A move's frost was on the ground, but nothing said what to do about it. The only words were
  the strip's "Guard closed: answer its move", which does not say how.
- There was no timer on the frost a stranger could follow: the fill grew, but with no edge to
  watch.
- Closed guard was a thin ring at the feet, lost under the frost shapes. The body said nothing.
- The Warden's speech plate sat over its gold name tag.
- The Hollow beside the Warden was stilled 2 to 3 seconds into six of the seven fights (the bot
  and a player both go for it first, since it is the only thing that can be hurt), and then it
  was gone for the whole fight. Snag, drown and link (the r7 answers that needed a second body
  or a blessing) never happened with the bot.

## What is built

### Its Hollow is part of the duel

One rule carries most of it, and it is the same on all seven:

- **Caught.** A Warden's own blow lands on its own Hollow as well as on you. Stand so the frost
  covers the Hollow: the Hollow is thrown down (9 s, pushed 150 px, and it gets up again) and
  the guard opens for 4 s with a quarter more taken per strike. It is an answer you earn by
  where you stand, and it pays more than a plain sidestep (3 s). Cause `caught`.
- **Called back.** A Hollow stilled by hand stays down, except at a round change in the rounds
  marked `call`: the Warden says one line and raises it once. Never more than twice in a fight
  (measured and tested), so nothing respawns without end.
- **Carrier** (Sluice, round 3). Its Hollow carries the cold wick. While it stands the guard is
  shielded and no other wick is raised. Lead the wave over the Hollow (cause `drown`, the long
  opening) or still it by hand.
- **Ring answer** (Ringwright). Cast the blessing of the ring he is spending while his guard is
  open and that ring cracks at once: one ring per opening, and the opening ends with it. This is
  the trick r7 left out.

Stilling the Hollow by hand still works and still gives the short 3 s opening, so the old habit
is not punished; it is only the weaker choice. Its hit points are up and its blows are down
(table below) so it lasts long enough to be used and does not make the fight meaner.

The bot learned it: `lure` stands on the far side of the Hollow (or the bramble) from the
Warden, never in or through fire, and only strikes the Hollow by hand when its flame is at 40%
or less; `ringAnswer` casts the ring's blessing in an opening.

### Telegraphs a stranger reads

- **A timer on the frost.** Every Warden move's shape carries an ink-cased frost clock that
  drains to the moment it lands: round the whole edge of a circle, a small clock on a lane or a
  fan.
- **The answer in words, once.** The first time each move is used, the prompt says what it does
  and what to do, with the key or the button ("It slams the whole frost ring. Get outside it
  (Sidestep)."). Once that move has opened the guard for you it is never said again in that
  fight. Ten moves, ten different lines.
- **A wind-up on the Warden.** A frost ring closes on its ring hand while a move winds up.
- **A sound of its own.** Each move pairs the telegraph tone at its own pitch with a second
  voice (see "Verified and assumed").
- **Closed reads from the body.** A closed guard is an ink band with a grey edge round the
  Warden's middle; it jumps when a strike knocks on it. Gold on a Warden still means only "open,
  strike now"; nothing new on a Warden is gold.
- **The Hollow tells the truth about itself.** A gold dashed ring under it when it stands inside
  the Warden's frost (gold: this is yours to use), a tag ("in the frost", "thrown down",
  "carries the cold wick"), and a frost flame with a thread to the Warden when it carries the
  wick.
- **Crowding.** The Warden's name tag hides while its speech plate stands over it; the goal tag
  hides under the Warden's caption; the ring lesson goes when the guard shuts, since "cast it
  now" is only true while it is open (see "Known gaps").

### Each Warden in one line

| Warden | Its moves say | Its Hollow |
| --- | --- | --- |
| Gale | dash: a frost lane, "step off the lane" | caught by the dash when you stand behind it |
| Briar | root patch: "leave the patch"; lash: "step back out of reach" | caught by the lash; the Warden snags in its own bramble; called once in round 3 |
| Sluice | wave: "get behind its line" | caught by the wave; in round 3 it carries the cold wick: drown it or still it |
| Cairn | slam: "get outside the ring"; boulder: "put it between you" | caught by the slam; a boulder led onto the Warden still opens it |
| Ashmother | fire fan: "go round to her side"; embers: "keep off the marks" | it hesitates, so it is easy to stand behind: caught by the fan; called once |
| Glass | bolt: "step off the mark"; chain: "stand apart from its Hollow" | caught by the bolt; called once in round 3 |
| Ringwright | each ring's move with that ring's answer | caught; called twice; a ring's own blessing cracks the ring |

No two share the same set of answers: Gale steps aside, Briar turns the bramble, Sluice drowns
the carrier, Cairn leads the boulder, Ashmother is flanked, Glass is kept apart from its Hollow,
the Ringwright is answered with the blessings you won from the other six.

## Measured (8 seeds, the rules bot)

"Before" is the base of this lane (round 8 start). "After" is this branch with
`pm/merge-hearth` (road slice A and the kit fix) merged in, re-measured after the merge.

Seconds to win the Warden stage: mean (shortest to longest). "Careless" holds Strike and never
steps.

| Warden | Standard before | Standard after | Careful before | Careful after | Careless after |
| --- | --- | --- | --- | --- | --- |
| Gale | 48.9 (39.4–57.8) | 49.8 (43.8–60.4) | 43.8 | 44.2 | wins, 53.7 |
| Briar | 75.5 (68.1–86.3) | 76.0 (68.0–91.7) | 63.8 | 68.9 | falls 8/8 |
| Sluice | 73.0 (67.0–84.0) | 74.2 (68.4–78.8) | 65.9 | 64.8 | falls 8/8 |
| Cairn | 68.6 (64.7–74.5) | 68.0 (60.4–81.3) | 63.4 | 59.4 | falls 8/8 |
| Ashmother | 76.8 (66.0–87.0) | 77.0 (68.7–87.1) | 65.1 | 62.8 | falls 8/8 |
| Glass | 76.2 (71.3–81.6) | 67.3 (60.9–71.6) | 70.4 | 65.1 | falls 8/8 |
| Ringwright | 82.6 (77.7–91.9) | 76.8 (68.6–88.2) | 71.4 | 68.3 | falls 8/8 |

All inside D-049 (first 45–70 s, later 60–90 s mean, careless falls except to the first).
Careful loses no flame on six and 0.4 on Ashmother.

How the Hollow is used now (8 fights each, standard / careful): times the Warden's blow caught
it: Gale 6/7, Briar 7/5, Sluice 32/36, Cairn 22/24, Ashmother 30/26, Glass 24/24, Ringwright
30/19. Rings cracked by their own blessing: 13/14. Calls over 8 fights: Sluice 2/0, Ashmother
2/0, Glass 3/3, Ringwright 6/8. Before: caught 0 everywhere, and the Hollow was stilled in the
first 3 s.

The roads (ideal campaign, seeds 1–8): share of the lantern spent, and fighting seconds. The
middle column is `pm/merge-hearth` alone (road slice A, old Wardens), since the road itself
changed under this lane.

| Road | Cost: base | merge-hearth alone | this branch | Seconds: base | merge-hearth alone | this branch |
| --- | --- | --- | --- | --- | --- | --- |
| High Draught | 0.52 | 0.52 | 0.54 | 146 | 137 | 136 |
| Greenwake | 0.57 | 0.64 | 0.68 | 180 | 187 | 187 |
| Low Fens | 0.57 | 0.50 | 0.53 | 180 | 174 | 172 |
| Shalefall | 0.70 | 0.69 | 0.66 | 182 | 165 | 164 |
| Cinder Steps | 0.62 | 0.47 | 0.47 | 214 | 197 | 195 |
| Stormfield | 0.57 | 0.66 | 0.67 | 210 | 186 | 184 |
| Ringworks | 0.52 | 0.50 | 0.43 | 131 | 132 | 124 |

Ideal play never falls. The neglectful player (seeds 1–5) falls 0, 0, 0, 1, 0 times (at the
Ringworks); on merge-hearth alone it is 0, 0, 0, 2, 1.

**No test floor moved.** D-049's bounds and the campaign bounds (35–70% of the lantern, 110–240
s, neglect ≤ 2 falls) are as they were.

**The campaign tests sit close to their edges after the merge**, and that is worth knowing:
Greenwake (0.68) and Stormfield (0.67) are near the 0.70 ceiling, most of it now from the new
glades (0.28 and 0.39 of the lantern before the Warden). Low Fens' 172 s is just over the "no
region more than 15 s shorter than the one before" line (Greenwake 187). And the attentive
player on seed 4 only makes the biggest pack if the standard bot eats no more than one tonic at
Shalefall and none at Cinder Steps: one extra tonic costs the wood the pack needs. Right after
the merge five campaign tests failed on exactly these; the second tuning pass below fixed them
by numbers, not by moving a floor.

## Numbers changed (`content/wardens.ts`)

| | Before | Now |
| --- | --- | --- |
| Briar power | 1.15 | 1 |
| Sluice guard, power | 1550, 1.5 | 1700, 1.4 |
| Cairn guard, power | 1600, 1.05 | 1800, 0.95 |
| Ashmother guard, power | 1250, 1 | 1450, 0.7 |
| Glass guard, power | 1850, 1 | 2000, 0.75 |
| Ringwright guard | 2400 | 2600 |
| Hollow hp / damage: Briar | 60 / 1 | 110 / 0.5 |
| Sluice | 80 / 1.1 | 140 / 0.9 |
| Cairn | 110 / 0.9 | 170 / 0.6 |
| Ashmother | 120 / 0.9 | 180 / 0.4, hesitates |
| Glass | 90 / 1.1 | 140 / 0.6 |
| Ringwright | 140 / 0.8 | 200 / 0.7 |

New in `WARDEN_RULES`: `caughtOpen 4`, `caughtBonus 0.25`, `caughtDown 9`, `caughtThrow 150`,
`calledPause 0.8`. Guards went up because the caught opening is longer and pays more; without
that the fights fell under D-049's floor. Powers came down in the pass after the merge, to keep
each road's cost under the ceiling on the new glades. Gale is unchanged.

## Tests

- Rules (`rules/combat/duel.test.ts`): a Warden's blow on its own Hollow (4), the call at a
  round change (3), Sluice's carrier (3), the ring answer and one ring per opening (2).
- Lengths and use (`rules/combat/wardens.test.ts`): the bots turn the Warden's blows on its
  Hollow on every road; snag at Greenwake, drown at the Low Fens, boulder at Shalefall, at
  least one ring answered per fight on average, never more than two calls in a fight.
- Scene (`scenes/expedition/lessons.test.ts`): every move has an answer line of its own that
  names the key; the answer goes when its frost has landed; which openings count as answering.
- e2e (`tests/e2e/expedition.spec.ts`): one test per Warden (the first move's answer is shown
  with its frost, its blow fells its own Hollow, an answered move is not explained again);
  Sluice's carrier; the Ringwright's ring answer and call; and at 667×375 the
  answer names the Sidestep button and covers no control and not the Warden strip.

## Shared files (road-r8a is in the same folders): every hunk

- `rules/combat/types.ts`: `OpenCause` gains `'caught'` (with its comment); `Hollow.carries`;
  three events (`companionCaught`, `companionCalled`, `ringAnswered`). Four hunks, all additions.
- `rules/combat/bot.ts`: two import lines; three constants after `PAD`; a companion score in
  `pickTarget`; two small hunks in `botInput` (wait for the lure, cast the ring's blessing); new
  functions `lure` and `ringAnswer` after the `aim` scratch object.
- `rules/combat/traveller.ts`: one import and one line (`answerRing(s, meta.element)`) after the
  `blessingCast` event.
- `rules/combat/hollows.ts`: one condition in the shield loop (a carrier shields its Warden).
  This was the one merge conflict with slice A (its soaked wick); resolved keeping both.
- `scenes/expedition/draw.ts`: two imports; `CLOCK_R`; two lines in the telegraph loop; three
  additions inside the Hollow draw (wind-up ring, closed band, carrier mark); new private
  methods `clock` and `lure` before `warden`.
- None in `sim.ts`, `hud.ts`, `styles.ts`, `content/regions*`, `content/enemies.ts`.
- `scenes/expedition/index.ts`, `lessons.ts`, `content/lines/expedition-scene.ts` and
  `content/lines/combat.ts` are additions in the Warden code paths; if road-r8a touched the
  same `switch` in `index.ts` the cases are separate.

## Verified and assumed

Verified: all the numbers above are from runs on this branch; the frames in
`docs/design/screens/local/wardens-r8/` (`after-desk/`, `final-phone/`) show all seven at
1280×720 and 667×375 with the bot playing.

Not done, or assumed:

- **Played by the bot only.** I did not play the Wardens by hand through Playwright, so "a
  stranger reads it" rests on reading frames cold, not on hands.
- **844×390 was not captured.** 667×375 (smaller) and 1280×720 were. The speech plate and
  goal-tag fixes are size-independent, but that size itself is unchecked.
- **Sounds are not new sounds.** Each move pairs the existing telegraph tone at a different
  pitch with an existing effect at low gain. They differ from each other; they were not written
  for the moves. See Requests.
- **The wind-up pose** is a frost ring closing on the ring hand, the same for every Warden. A
  body pose per move is not built.
- **Answers are remembered per fight,** not in the save: a player who meets the same Warden
  again is told each answer once more. I took that as right for a game played in short sittings;
  it is one line to change.
- The Hollow's desktop name tag is plain text beside it; on a phone only the state tags show.
- "Sent back" (strike a staggered Hollow into the Warden) was considered and not built: caught
  already covers "use the Hollow against the Warden" with one rule.
- `warden.cairn.call` has a line and no phase uses it.

## Asked of this lane by road slice A, and not done

"Warden guard packs standing within 600 px of the start should move back." Not done. The guard
pack of every Warden ground is built in one line of `content/regions/kit.ts` (`wardenStage`:
guards at x 820 with a wake radius of 470, 130 px from the start; the Warden at x 1800 with a
radius of 560). To wake 600 px out with that radius the guards must stand at x 1290 or more,
which is inside the Warden's own wake ring, so both would wake at once. Doing it properly means
a wider ground and a Warden further along, which also moves `ARENA_X` in `draw.ts`, the three
`hint` positions at x 1800 in the region files (two of them in regions 4–7, where slices B and
C are working now) and each Warden's props, and then a re-measure of roads that sit near their
ceilings. I judged that too wide a change to make at the end of this lane beside two running
slices. Proposal: a 3000-wide ground, guards at 1290, Warden at 2300, as its own small task once
B and C have landed.

## Requests

- **Audio:** ten short wind-up voices, one per Warden move (`wardenDash`, `rootPatch`, `lash`,
  `wave`, `wardenSlam`, `boulder`, `flameCone`, `ember`, `chain`, `bolt`), plus one for a Hollow
  thrown down, one for a Hollow called back and one for a ring cracked by its blessing. The
  call sites are in `scenes/expedition/index.ts` (`MOVE_SOUND`, and the `companionCaught`,
  `companionCalled`, `ringAnswered` cases).
- **HUD (not my file):** while the ring lesson shows, light the matching blessing slot.
- **Docs:** `docs/design/wardens.md` gives the old guard totals and has no section on the
  Hollow's uses.
- **Proposed decision** for `docs/DECISIONS.md`: "A Warden's Hollow is part of the duel. The
  Warden's own blows land on it: caught, it is thrown down for 9 s and the guard opens for 4 s.
  A Hollow stilled by hand is raised at most twice a fight, at a round change, with a line.
  Sluice's carries the cold wick in round 3. A blessing of the Ringwright's current ring, cast
  in an opening, cracks that ring: one ring an opening."

## Gates

- `pnpm check`: green on the merged tree (67 files, 1583 unit tests; typecheck, lint,
  boundaries, public check).
- `pnpm build`: green (check-dist ok) on the merged tree, before the last two scene-only edits.
- e2e, by `-g`, once each on the final code or the commit before it: the seven "says its answer
  once, and its blow fells its own Hollow" tests, Sluice's carrier, "the Ringwright calls his
  Hollow back", the phone answer test, and r7's "Warden ringwright: rounds, lines and
  openings": all pass. The whole `expedition.spec.ts` ran twice before the post-merge tuning
  (106 passed, 6 failed, all six mine and since fixed); it was not re-run whole afterwards, by
  the PM's rule.

Known gaps in the proof:

- **The ring lesson has no e2e.** It waits under the Warden's line like every hint (one voice
  at a time, which r7's test enforces), and it is dropped when the guard shuts. With the bot it
  is answered within a frame, and standing still by hand it never showed in 200 s; I did not
  find out why before handing back. It was seen in capture frames before the "drop it when the
  guard shuts" change. Treat "the ring lesson reaches a player" as unproven.
- r7's other six "Warden <name>: rounds, lines and openings" tests last ran green before the
  post-merge tuning and the last two scene edits.
