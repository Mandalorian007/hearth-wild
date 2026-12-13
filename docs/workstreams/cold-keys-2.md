# Cold play review 2: keyboard and mouse

Read-only review of local `main` at `d207a70` (title screen: `v0.1.0 · d207a70`), production
build (`pnpm build` passed, `check-dist: ok`), served with `vite preview`. Played as a first-time
player who had read only `CLAUDE.md` and `docs/how-to-play.md`. No design doc, source or
workstream log was opened before play ended; `docs/workstreams/cold-keys.md` was read afterwards
for the comparison at the bottom. No source was read at any point, so every cause below is a
guess from the screen.

Screenshots: `docs/design/screens/local/cold2/NNN-*.png` (git-ignored, 001 to 210), cited by
number. Times are driver wall-clock seconds from page load.

## What this evidence is worth

- **Harness.** Headless Chromium with WebGPU, 1280x720, one page held open by a small command
  driver. Real key events and mouse clicks only. No dev routes, no `window` hooks, no save
  edits. On-screen words were read from the DOM HUD; the canvas was read from screenshots.
- **Pausing.** On the road I pressed Escape at the end of every batch and again at the start of
  the next, so the game did not run while I read pictures. Fight lengths below are sums of
  unpaused batch spans, not wall-clock differences. At the hearth I could not pause (Escape
  closes panels), so the hearth clock ran while I read; hearth days passed faster than they
  would for a person.
- **Play time.** 1766 s of driver time (29 min). That includes paused reading gaps on the road,
  which I did not total exactly. Unpaused, attended play is above 20 minutes.
- **Frame rate was not measured.** The previous review saw about 18 fps headless. Walk speed
  looked like about 150 px/s. All timings are for this headless machine.
- **My fighting was crude.** I mostly stood and held J. I never used Sidestep in the Warden
  fight. Flame-loss numbers are those of a player who does not dodge.
- **A script cannot judge:** sound (none heard), feel in the hands (input latency, strike
  weight, movement), whether timing windows feel fair to a person, whether the meadow is fun
  rather than merely readable, frame rate on real hardware, gamepad, touch, other window sizes.
- **Not reached:** Greenwake past the middle of stage 1 (12 Hollows left when I stopped), Warden
  Briar, Tumblemoss, a second nest, reload/continue from a save, settings. A keeper greet was
  attempted and failed (see confusion 17); I never saw a keeper card.
- **Console.** One warning at boot, the same as last time:
  `Calling [RenderPassEncoder "warm"].Draw with a vertex count of 0 is unusual.` No errors.

## Timeline

| Time (s) | Shots | What happened |
| --- | --- | --- |
| 0-79 | 001-014 | Title, prologue, light the hearthstone, pick berries (tap and hold). |
| 79-175 | 015-031 | First Hollow at the hearth. |
| 175-238 | 032-043 | Plans, Ledger, road map, first road gather. |
| 238-404 | 044-066 | High Draught stage 1. Mouse-strike test. |
| 404-577 | 067-076 | Pause, walk-home question, walked home, came back. |
| 577-683 | 077-091 | Stage 1 again, stage 2. |
| 683-844 | 092-112 | Warden's ground, Warden Gale. |
| 844-946 | 113-127 | Meadow, Twigjack befriended. |
| 946-1612 | 128-196 | Homecoming, nest, blessing, sawmill, two nights, bound staff, hungry keeper. |
| 1612-1672 | 197-200 | Greenwake stage 1 with Gale Step dimmed. Fell on purpose. |
| 1672-1766 | 201-210 | Fall page, home, Greenwake stage 1 with Gale Step working. |

## Measured numbers

| Thing | Measure |
| --- | --- |
| Home berry pick | Hold about 0.7 s per pick, 2 berries a pick, chains while held. Tap: nothing. |
| Home log | Hold about 1 s, 3 wood, then "Nothing left here. It grows back". |
| Road node | Hold about 0.6 s, 2 wood, node used up. Tap: nothing. |
| Road Hollow, held J | About 3 s for one; three in about 3 s with mouse held and cursor pointing away. |
| High Draught stage 2 | 20 Hollows, cleared standing still holding J, ended 100/100. |
| **Warden Gale** | **About 31 s of fighting** (six held-J batches: 4.5, 5.3, 5.4, 5.2, 5.3, 5.6 s) plus about 12 s of intro. Flame 100 to a low of 24, ended 44 after +20 on the break. **2 berries eaten.** One hit did 32. No Sidestep used. |
| **Befriend Twigjack** | **About 60 s unpaused.** 2 berries offered (1 well timed for +14 trust, 1 at the wrong moment for +4), then 5 open hands at +9 to +12 each. |
| Nest | Free; raised in about 8 s with E held. |
| Sawmill | 12 wood, 6 stone; about 28 s of holding E alone at night. |
| Bound staff | 6 wood, 4 fibre; about 45-50 s of holding E to help. |
| Hearth day | About 3 min real; night about 95 s. |
| Fall | Standing still among flits in brambles: 95 to 0 in about 32 s. |

## Verdicts on the player's complaints

**1. "Gathering isn't clear if it's tap or hold" / "home doesn't feel like out and about":
partly fixed.**
Both places now say "Hold E" and both are hold-only, with a fill and a gold ring (011-014,
042-043). The rule is one rule. What is left:
- A tap does nothing and shows nothing in either place (011). The key gives no sign it was
  heard.
- The two prompts look different. Home: a gold chip with a boxed keycap. Road: a plain chip with
  no keycap box, and it overlaps the "Blessings" label (042).
- Home nodes give repeat picks and regrow; a road node gives one pick and is gone. Reasonable,
  but nothing says so.
- E is overloaded at the sawmill: "carry waiting goods" first, then "ask for gear" (168). My
  first E there looked like it did nothing.

**2. "Berries being healing is important, new players should stock up": partly fixed.**
The first task says "Pick berries. They heal you in the blight", the pack chip says "heals you"
on every screen, and the Warden fight shows "Your flame is low. Eat a berry (Q)." at the right
moment (108). The room to stock up is still 4. Two new costs make it worse:
- The meadow counts the same berries. I ate 2 against the Warden and arrived with "Berries to
  offer 2" (113). Nothing before the meadow says berries are also for the creature.
- The task "Fill your pack at the store" takes berries from the keeper's supper. See confusion
  1; it is the worst trap in the build.

**3. "Fights feel awkward… staff to hit just right" / "only swing in direction I was walking":
fixed on the road, not fixed at the hearth.**
Road: the first banner says "Tap or hold (a click strikes too): you turn to the nearest one"
(044), and it is true. With the mouse held and the cursor pointing away from three Hollows, all
three broke in about 3 s (060, 061). Holding J standing still cleared a 20-Hollow stage.
Hearth: the first Hollow of the game does not behave this way. "Too far. Step closer to the
Hollow" showed while the sprites nearly touched, about 150 px apart on screen (025), and a swing
out of reach went in my walking direction (017, 022). At night, holding J for 3.5 s next to a
Hollow did not break it (187, 188); four taps did, in about 2.5 s. So the first fight a player
has is the one that still feels wrong. No Hollow has a health bar anywhere, so progress on one
is invisible.
The other side of this: road fights are now so forgiving that holding one key wins. A script
cannot say whether that feels good.

**4. "Boss battle felt long and tiring with infinitely respawning twigjack… wasn't sure if
immune": fixed.**
- Length: about 31 s of fighting for a player who never dodged (was 43 s for a reflex script).
- Respawning: none. Twigjack stands as a grey statue labelled "Out of the fight" (097). Three
  ordinary Hollows come first and do not return.
- Immunity: answered on screen three ways: a gold name tag on the Warden, the chip "Your hits
  count. The Hollow beside it is no shield", and the banner "Every hit chips its frost bar.
  Empty it to break the ring." (095). The bar fell on every batch.
- Leftovers: "Round 1 of 2" reads as two bars, but round 2 starts at about a third of the same
  bar (around 770 s). The gold name tag on an enemy still bends the "gold is yours" rule. One
  hit took 32 flame from a grey circle I did not read as a warning (108).

**5. "After gathering, what to do while waiting on building or crafting?": partly fixed.**
Twigjack now works from the first minute ("Fetching loose wood and stone"), the task counts
down "Gather N wood for the sawmill" as both of you haul, and a night Hollow gives one thing to
strike. But the answer to "what do I do" is still mostly "hold E": 28 s for the sawmill, 45-50 s
for the staff ("Lend a hand: your bound staff is made faster", 174), standing still. The staff
shows only a small bar under the prompt; there is no time left and no line saying it will
finish without me. Sawmill output is about 1 wood per 30 s, so waiting for 6 wood is minutes.

**6. "Capturing pets with berries is too one dimensional, needs signals or timing": fixed as a
readable system; whether it is fun needs a person.**
The meadow now has a look-at/look-away cycle of about 5 s each, a state chip (Curious, Looking
away, Glad, Friends), a thought bubble, a trust bar with three pips, and a top line that tells
you what to do in each state (113-127). Timing matters: a well-timed berry gave +14, a berry at
the wrong moment gave +4 and was lost with the line "It was not looking. The berry is gone."
(118). Leftovers:
- With no berries, "an open hand, well timed" gives +9 to +12 (124). A berry is worth only a
  little more than nothing, so berries barely matter.
- I walked while it looked away and saw no penalty; the line still read "Standing still. Trust
  is growing" (126). Either moving is free or the line is wrong. Not verified.
- The end card said "You read it well. Not one startle." after I had wasted a berry (127).
- The whole thing is still one key.

## Moments I did not know what to do, or misread the screen

1. **About 1000-1500 s, 144, 146, 179, 181. The task told me to starve my keeper.** Task: "Fill
   your pack at the store". I did; the store went from 4 berries to 0. Expected: nothing bad,
   the game asked for it. Happened: Twigjack went hungry at dusk, and the hearthstone showed
   "Gale Step… Dimmed until Twigjack is cared for (hungry)". No warning at the store, no toast
   at dusk; the keeper chip only gains a red left edge. I put 5 berries in the store and rested
   until morning: still dimmed, because it eats only at dusk. The road map says "Gale Step I,
   dimmed" with no reason (195), and the Greenwake hint says "Gale Step clears them (1)" while
   slot 1 reads "Dimmed" (200).
2. **About 1622 s, 198. Pressing 1 on a dimmed blessing.** Expected: a dash, or a "dimmed
   because…" line. Happened: nothing visible.
3. **About 1620-1672 s, 199, 200. Brambles.** The chip "In brambles" was on, but I could not
   see brambles under the hero in either shot. I did not know where they began or ended.
4. **1612 s and 1730 s, 197, 205. A huge pale-blue disc** covers most of the Greenwake screen
   with the hero outside it at the start. Expected: a wipe that ends. It stays. I do not know
   if it is the arena, fog, or harm. It is cold-coloured, so I first read it as harm.
5. **79-175 s, 025. "Too far. Step closer"** while nearly touching the first Hollow.
6. **About 400 s, 066. Walking into the road-sign ring ended the stage at once.** No "go on?"
   beat. The Light chip reset and "4 wood · 2 stone" left the HUD; I thought the loot was lost.
   It was not. Same at 844 s into the meadow (112).
7. **About 430 s, 070. Walk-home question.** Left and Right arrows do not move between the two
   side-by-side buttons. The focus ring was on one button and the gold fill on the other; I did
   not know which Enter would press.
8. **About 500 s, 075. Escape inside Gear** closed the hearthstone panel too.
9. **About 640 s. "Break the Hollows · N left"** went 11, 10, 5 in successive reads. Not
   verified as wrong, but it did not read as a steady countdown.
10. **Road, 050, 059, 088, 092. Hollows are drawn over the hero.** I lost my own position.
11. **About 770 s. "Round 2 of 2"** began with the bar a third full, not a new bar.
12. **About 830 s, 111. A rock after the Warden** looked gatherable; no prompt came. I gave up.
13. **About 960-1000 s, 132, 133. Placing the nest with the mouse.** Moving and clicking the
    mouse does nothing and says nothing; the ghost follows the hero. Mouse works on every panel
    button, so I expected it here.
14. **About 1010 s, 140, 142. Warmth bar looked empty** at "60 of 150". At 70-76 it shows a
    small fill. 60 of 150 should be 40% full.
15. **About 1040 s, 144. The task changed from "Fill your pack at the store" to "Open the hearth
    ledger"** within seconds, before I had done the first.
16. **About 1150-1175 s, 153-157. Sawmill placement.** The 3x2 plan barely fits inside the warm
    ring beside the hearthstone and store. One step flipped the message from "Leave room around
    the hearthstone" to "Outside the warm light". I ended up placing it on the path to the road
    sign (193, 194) and nothing objected.
17. **About 1440 s, 177-179. Greeting Twigjack.** "Hold E to greet Twigjack, or press for its
    card". It walked off mid-hold, the prompt target switched to the hearthstone, and my hold
    opened that instead. I never greeted it.
18. **1188-1228 s, 159, 160. First night Hollow.** The task flipped to "Strike the Hollow for 1
    light" while I was holding E on the sawmill, then flickered between the two tasks. A frost
    pointer showed the way (good), I got caught on the store, and the Hollow was gone by 1228
    with no line saying what that cost.
19. **Hearth, several times. The hero snags on the store and hearthstone** after closing a
    panel; it looked like the keys had stopped working.
20. **About 1117 s, 153. Supper with an empty store.** Twigjack's sprite was shown eating a
    berry while the store read 0 berries.
21. **About 250 s, 055. A pale ring** in the telegraph lesson: I could not tell if it was the
    harm area or a decoration.
22. **About 190 s, 032. "Take the road to the High Draught"** while a dusk note pulled me to
    stay home.

## Bugs, with steps

1. **Following "Fill your pack at the store" dims the blessing with no warning.** Day 5 after
   the first homecoming: set the nest, carry Gale Step, stand at the store when the task says
   "Fill your pack at the store", press E (takes all 4 berries). Wait for dusk. Open the
   hearthstone: "Dimmed until Twigjack is cared for (hungry)". Restocking and resting until
   morning does not clear it; it cleared only after the next dusk (it was back to normal on
   Day 8, 205, 206). (146, 179, 181.)
2. **Held J does not repeat at the hearth.** At night, stand next to the Hollow at the ring's
   edge and hold J for 3.5 s: it does not break. Tap J four times: it breaks. On the road, a
   held J repeats. (187, 188.)
3. **Arrow Left/Right do not move focus in the walk-home dialog.** Road, Escape, "Walk home",
   then press ArrowRight or ArrowLeft: focus stays. ArrowUp/Down move it. (070, 071.)
4. **Warmth bar draws empty at 60 of 150.** Right after the nest is raised and the hearth
   reaches level 2. (140, 142.)
5. **Escape in the Gear panel closes the parent panel too.** Hearthstone, open Gear, Escape.
   (075.)
6. **Greet hold is hijacked.** Start holding E on "Hold E to greet Twigjack" near the
   hearthstone; when Twigjack walks out of reach the same hold opens the hearthstone. (177-179.)
7. **Task text flickers** between "Help raise the sawmill" and "Strike the Hollow for 1 light"
   during a night with both active. (159, 160.)
8. **"Too far. Step closer to the Hollow" at near-touching distance** with the first hearth
   Hollow. (025.)
9. **Road gather prompt overlaps the "Blessings" label** and has no keycap box. (042.)
10. **The E prompt chip covers the night Hollow** when it stands low on screen. (186.)
11. **Meadow end card says "Not one startle"/"You read it well"** after a mistimed, lost berry.
    (118, 127.) Possibly true to its own rule, but it reads wrong.
12. **Keeper shown eating with zero berries in the store.** (153.) Low confidence: it may have
    been a different animation.

## Top ten things that hurt a new player now, ranked

1. **The store/pack/supper trap** (bug 1). The game's own task leads to a dimmed blessing on the
   very trip that needs it, and no screen says why or how long. Fix the task (leave supper in
   the store, or warn "Twigjack eats 1 at dusk"), say the reason on the road map, and let a fed
   keeper clear it at once.
2. **The first Hollow at the hearth teaches the wrong fight.** No auto-turn, "Too far" when
   touching, held J does not repeat, no health shown. Make hearth strikes behave like road
   strikes.
3. **Waiting is still "hold E and stand".** About 75 s of held E across sawmill and staff, with
   no time left shown and no line that it finishes without you.
4. **A dimmed or unseen thing gives no feedback.** Pressing 1 while dimmed, tapping E on a
   hold prompt, clicking the mouse in placement: all silent.
5. **Brambles and the Greenwake disc are not readable.** I could not see what slowed me or what
   the blue circle was.
6. **Berries have three jobs and room for four.** Heal, offer, feed. Eating two in the Warden
   fight left two for the meadow; nothing warned me.
7. **Stage exits fire on touch,** and the HUD drops the loot line, so it looks lost.
8. **Placement is cramped.** The sawmill barely fits in the warm ring and can be set on the
   path. The mouse is ignored there.
9. **Hollows cover the hero,** and no Hollow shows damage taken.
10. **Small dialog and panel slips:** arrow keys in the walk-home dialog, Escape closing two
    levels, the empty Warmth bar, the flickering task, "Round 2 of 2" on a part-used bar.

## What I liked

- The prologue and "Carry your flame to the hearthstone" with the gold coin trail. I always
  knew where to go at the hearth; the trail also led me to the next log.
- "The blight lifts": the world turning green after a stage (062) and after the Warden (109,
  110).
- The Warden intro. Name tag, "no shield" chip, statue labelled "Out of the fight". Every
  question the earlier player asked is answered before the first hit.
- The meadow's top line. It always said what the creature was doing and what I should do.
- The cold-spot placement: frost outline and a two-step "set it down in the cold anyway" (134,
  135).
- The walk-home question now tells the truth: "2 days pass at the hearth, and this stage starts
  again" (068).
- The homecoming and fall pages. "You left on Day 7 and woke on the morning of Day 8. A fall
  cuts the road short. You carried nothing in. Stages you cleared stay cleared." (201). Plain
  and complete, with a "what to do next" line.
- The road map's "It is Day 1. You come home on Day 3, or Day 2 if you fall."
- The night Hollow now has a pointer and a stake line ("The hearth took back 1 light").
- Gale Step, once not dimmed: a clear cooldown wipe on the slot (206).

## Against the previous review (`cold-keys.md`, read after play)

Fixed since then, as far as I saw: the retreat confirm tells the cost; the Warden says what
hurts what and is shorter (31 s against 43 s); the keeper has a job on arrival; cold placement
is frost-coloured with a second confirm; the night Hollow has a pointer and a stake; the
befriend no longer punishes before it teaches and has a second signal; the road sign prompt
appeared each time I reached it; gather is hold in both places; the full-pack line now explains
the store.

Still there: Hollows drawn over the hero; stage exit on touch; Light counter reset looking like
loss; Escape closing two panels; no miss or damage feedback on Hollows; gold mark on the Warden;
the hearth Hollow feeling unlike the road; "N left" not a clean countdown (unverified this
time); the dimmed blessing not saying how to undo it; an open hand working nearly as well as a
berry; E doing two jobs at the sawmill.

New this time: the store/pack/supper trap as a result of following the task; held J not
repeating at the hearth; the Warmth bar; arrow keys in the walk-home dialog; mouse ignored in
placement; the unread Greenwake disc and unseen brambles.
