# walls-r8: walls that hold, and the Ringwright's ring lesson

Branch `ws/walls-r8`, from `pm/merge-hearth`; `pm/merge-hearth` at 95058b5 is merged in.

## 1. Fast moves stop at the near face of a wall, however thin (4843680)

**Cause.** Movement was resolved once a step, at the end point. A Gale Step covers about 64 px in a
1/30 s step, a step-in 37 px, a shove up to 36 px: more than a 20 px hedge. A body that ended past
the wall's middle was pushed out of the far face; one that ended clear of it was never pushed at all.

**Fix.** `sweepBody` in `rules/combat/core.ts`. A move is resolved as before; only when the straight
line it took crosses a wall, or it ends inside one, is it walked again from where it began in steps of
0.4 of the body's radius, pushed out of the walls at each. Used for the traveller's dash, sidestep,
shoves and wind carry, and for every Hollow's step (lunges, charges, knock-backs). No allocation (one
module scratch array for the Hollows' start points). Open gates are not solid, so they let a dash
through; a `drop` or `water` edge is still a wall to a dash and still crossed by a Flit (traversal §3.1).

**Tests.** `rules/combat/walls-sweep.test.ts`: 250 seeded dash-and-sidestep tries at Greenwake 1's
shut `laneHedge` (dt 1/30 and 1/60); 400 at a 20 px wall from both sides (dt 1/30, 1/60, 1/20); a dash
along a wall still slides more than 300 px; a lit gate lets a dash through; shoves on the traveller, a
Flit and a Stalker; a drop holds a dash and lets a Flit over. Five of the six failed before the fix
(the traveller ended at x 1971 beyond a hedge at 620).

**Roads.** No region relied on dashing through a wall: probes over the bot's 20 stages × 8 seeds showed
no body crossing a wall before the fix, and wins, times and hurt are the same after it except
greenwake-2 (50.7 s → 51.2 s, hurt 10.6 → 8.8).

**A test bound I changed (not my file).** `rules/combat/road-lessons.test.ts`, "standing still and
holding Strike gets hit by it": it read 8 seeds and wanted 7. On highDraught-2 a strike step-in used
to hop a 20 px sliver of wall at a corner near (1900, 1100..1120); with that gone the 8-seed count read
5. Over 48 seeds the rate is 40 of 48 before and 41 of 48 after, so the test now reads 48 seeds and
wants three in four.

## 2. A body pushed into a corner of two walls ends outside both (260896e)

**Cause.** `pushOutOfWalls` in `rules/combat/walls.ts` took the nearest face of the wall the centre was
in, even when that face led straight into a neighbouring wall, and went over the walls once, so a wall
already passed could be left overlapped. A centre exactly on the seam of two abutting walls was skipped
by both.

**Fix.** A face whose landing place is inside another wall is not a way out (the next nearest is
tried; walled in on every side, the nearest as before). The walls are gone over again until none is
touched, four passes at most. A centre on a wall's very edge is treated as inside it.

**Tests.** Same file: an L of two abutting walls, either listed first, swept on a 6 px grid over and
round the elbow (both orders failed before: (1524, 780) ended at (1524.5, 778) inside one wall, or at
(1524.5, 822) inside the other); a traveller shoved into the elbow 40 ways stays in the elbow.
The bot's `offGround` / `turnOut` in `bot.ts` are kept: they choose a heading that stays on the
ground, which this does not replace.

## 3. The ring's own blessing (dff1f55, e2e in the commit after the merge)

**Cause, as played** (`?scene=expedition&dest=ringworks&stage=2&seed=7`, keys, 1280×720): the lesson
was raised when the guard opened; the Warden's opening line then held it off the page for about 2.2 s
of a 3 s opening, and `wardenClosed` dropped it (it said "now"). It stood for under a second. At the
next opening a low flame had the prompt, so it was not shown at all. A removed by-hand test timed out
for the same reason.

**Fix.**
- A rules fact, `wardenRingOpen(s)` (`rules/combat/facts.ts`): the element of the ring that its own
  blessing would crack if cast this step; the same test `answerRing` makes.
- The HUD (`scenes/expedition/hud.ts`, `styles.ts`) lights the matching slot while that is true and
  the blessing is ready: lantern gold, a beating glow (the slot does not move), and a "Cast now" tag
  (`expedition.slot.ring`). The touch button mirrors it (`ui/touch.ts`, `data-ring`). It is drawn from
  the sim each frame, so it is there under the Warden's line and under any other prompt, at every such
  opening. Nothing frost-coloured. Fact for tests: `data-ring-slot` (1..4, 0 none).
- The one line is said in the prompt, never with the Warden's caption: "This ring is {name}’s. Cast it
  ({key}) while the guard is open: the ring cracks at once." It is true after the guard shuts, so it
  is no longer dropped then. It is raised when a ring's round begins and at each opening until it has
  stood on the page 3 s in all, or a ring has been cracked that way; it goes when its ring does.

**Read cold** (`docs/design/screens/local/walls-r8/`): keys 1280×720 (`keys-1280-lit`, `nocast-1280-line`,
`ring-cracked`), pad glyphs 667×375 (`pad-667-cracked`: "Cast it (RB)", slot tag over the RB slot),
touch 667×375 (`touch-667-lit`: the Gale Step button glows; `touchline-667-cracked`: the line wraps to
two lines beside the stick, "tap its picture"). On touch the HUD slots are hidden, so the tag is not
shown there; the lit button is.

**Tests.** `duel.test.ts` (the fact, open / shut / reeling). e2e, by hand, no bot: "by hand: the page
says which blessing is the ring’s, its slot lights, and casting it cracks the ring": a player who
sidesteps drawn frost and drinks when low sees one slot lit with its key, reads the line (never with
the caption up), presses the lit key at a later opening, and `rings` rises.

## What I ran

- `pnpm check`: green, 77 files, 1694 tests (after the merge and all three fixes).
- `pnpm vitest run games/hearthwild/rules`: 32 files, 911 tests.
- e2e, `expedition.spec.ts -g` the Ringwright tests, once: 3 passed ("the Ringworks loads…", "Warden
  ringwright: rounds, lines and openings", "the Ringwright calls his Hollow back…"); my new test failed
  in that run on its own mistake (it read `data-ringSlot`; the attribute is `data-ring-slot`) and
  passed when run again alone (38 s). One build, by that run.

## Requests

- Region lanes: walls no longer need to be 120 px thick to hold a Gale Step. highDraught-2 has a 20 px
  sliver at a carve corner near (1900, 1100..1120) that nothing can hop any more.
- The dev server does not hot-reload inside a worktree (`server.watch.ignored` has `**/.claude/**`):
  restart it after an edit, and start it with `NODE_ENV=development` or the dev routes are inert.

## Red or unproven

- Nothing red. Not run: the whole browser suite, `full-run.spec.ts`, and the touch and gamepad specs
  (the touch button's `data-ring` and the pad glyph were read from screenshots, not asserted in e2e).
- A player who stands still in the Ringwright's hall falls in about 50 s with or without the lesson;
  the by-hand test's player steps out of frost.
