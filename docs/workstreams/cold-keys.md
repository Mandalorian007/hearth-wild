# Cold play review: keyboard and mouse

Read-only review of local `main` at `b0ab747` (contains `9e8653a`), played as a first-time
player who had read no design doc, no how-to-play doc and no source before playing. Source was
opened only at the very end, for three causes, and is marked where used.

Screenshots: `docs/design/screens/local/cold-keys/NNN-*.png` (git-ignored, 389 files). They are
cited below by their number prefix.

## Read this first: what this evidence is worth

- **Harness.** Headless Chromium with WebGPU (flags from `playwright.config.ts` and
  `tests/e2e/fixtures.ts`), 1280×720, real key and mouse events through a small command driver.
  No dev routes. `window.__hw` was only read, never written.
- **The game ran at about 18 fps headless.** Nothing here says anything about frame rate on
  real hardware.
- **The first third is contaminated.** Until about shot 170 I believed the page was frozen
  between my input batches. It was not: the game kept running while I looked at screenshots.
  So for shots 001–170 every flame-loss rate, every hand-played fight duration, "dusk arrived
  after 66 s", and **all three falls (Day 1→2, 2→3, 3→4) are void as balance evidence**. They
  happened because the hero stood still among Hollows while I was reading a picture. They are
  still valid as evidence of what the fall screens say.
- From shot 171 on I paused with Escape between batches. Escape also closes panels, so at the
  hearth I often ran unpaused; the hearth clock therefore ran during my reading time (Day 6
  night arrived while I was reading a screen). Hearth day counts are faster than a person's.
- **Road fights from Day 4 on were played by a reflex script**, not by hand: it presses real
  keys, reads state as its "eyes", steps away 250 ms after a telegraph starts, walks at the
  nearest Hollow holding J, and eats a berry below 45 flame. Its fight times are clean and
  repeatable but they are the times of a patient, never-distracted player with perfect target
  choice. A person will be slower and will be hit more.
- **Play time, honestly:** about 17.5 minutes of controlled input time (681 s driver time plus
  366 s of reflex-script time). The game clock ran far longer than that (11 in-game days), but
  most of the surplus is the contaminated idle time above. **The brief asked for 30 minutes of
  game time; I did not reach 30 minutes of clean, attended play.**
- **Not tested at all:** sound by ear (no audio was heard, at any point); feel in the hands
  (input latency, strike weight, movement feel); frame rate on real hardware; gamepad; touch;
  window sizes other than 1280×720; reload/continue from a save; anything past the second
  homecoming.
- **Not done as asked:** I did not fall *on purpose*. I fell three times by accident (above)
  and read all three fall screens. I retreated once, deliberately.
- Nit for whoever writes the next brief: `pnpm dev -- --port N` passes a literal `--` to Vite,
  which ignores the port. The server came up on 5173.

## Session timeline

| Shots | Day | What happened |
| --- | --- | --- |
| 001–008 | – | Title, New story, prologue pages. Clear. |
| 009–022 | 1 | Light the hearthstone (hold E), pick berries, pack fills at 4. |
| 023–031 | 1 | First Hollow at the hearth: 10 strikes, 7 whiffs. It never attacked. |
| 032–043 | 1 | Plans and Ledger (both nearly empty), dusk, search for the road sign. |
| 044–082 | 1 | Road map, Gale road stage 1 and 2 by hand, fall (contaminated). |
| 083–099 | 2 | Fall screen, hearth, gear panel (all disabled), pause, settings, how to play. |
| 100–170 | 2–3 | Two more runs by hand, two more falls (contaminated). |
| 171–191 | 4 | Clean run: stages 1–3 and Warden Gale. |
| 192–221 | 4 | Befriending Twigjack. |
| 222–283 | 6 | Homecoming; nest, blessing, ledger, sawmill, a night, bound staff ordered. |
| 284–293 | 7 | Greenwake map, stage 1, deliberate retreat from the pause menu. |
| 294–309 | 9 | Retreat screen, restock berries, set out again. |
| 310–355 | 9 | Greenwake stages 1–3 and Warden Briar. |
| 356–386 | 9 | Befriending Tumblemoss with no berries. |
| 387–389 | 11 | Second homecoming; chapter card "A hearth that keeps itself". |

## Fight lengths, flame and berries (clean runs only)

Reflex script, see caveat above. Staff level 0 for Gale, bound staff (level 1) for Briar.

| Fight | Length | Flame | Berries eaten |
| --- | --- | --- | --- |
| Gale road, stage 3 opening wave (3 Hollows) | 4.4 s | – | 0 |
| **Warden Gale** (900 hp, phase change at 450) | **43 s** | 100 → low of 36 → ended 72; five dash hits of 14 | 1 |
| Greenwake stage 1 | 28 s | 100 → 75 | 0 |
| Greenwake stage 2 | 34.5 s | ended 100 | 0 |
| Greenwake stage 3 opening wave | 6.3 s | – | 0 |
| **Warden Briar** (1050 hp, three phases at 630 and 262) | **63 s** | ended 62 | **4 of 4** |

Gale road stages 1 and 2 were only played by hand under the contaminated harness; I have no
clean time for them. Each Hollow broken gave +3 flame, which is why stage 2 ended at 100.

Briar ate the whole pack. A reflex script that never misses a telegraph finished with zero
berries and 62 flame. A person at the same gear level will fall here.

## Moments I did not know what to do, what something was, or why something happened

1. **009–010. Tap E on "Hold E to light the hearthstone".** Expected: some flicker that says
   "keep holding". Happened: nothing at all. When held, progress is a thin underline on the
   prompt that I missed the first time.
2. **014–019, 034–036. Interact distance.** Expected: prompt when the hero touches a thing.
   Happened: at the bush and the log I was visibly touching the sprite with no prompt, moved a
   few pixels and it appeared. I shuffled around objects more than once.
3. **021–022, 096. "Pack full. Press E to pick for the store".** I did not know what "the
   store" was, where it was, or why my pack stops at 4. Nothing had introduced a store.
4. **023–031. First Hollow at the hearth.** Seven of ten strikes passed through it while the
   two sprites overlapped. No miss feedback, no health indication on the Hollow, and it never
   attacked, so I could not tell if I was doing it right or if it was a harmless prop.
5. **032–033. Plans (B) and Ledger (Tab) on Day 1.** Both almost empty, with nothing saying
   "this fills in when a creature moves in". I thought I had missed a step.
6. **040–043, 146, 301–302. Finding and using the road sign.** At night the trail is faint. At
   the sign, three separate times the hero stood pressed against it with no prompt; the prompt
   only appeared approaching from below-left. Third time (301–302) I was stuck against the
   post at about (130, 1222). I expected "touching it" to be enough.
7. **Road, many shots; again in the Greenwake. "Break the Hollows · N left".** It went 1 → 3
   and 1 → 5 as waves arrived. I expected a countdown to the end of the stage. It counts the
   Hollows alive now, so I thought the stage was nearly over three times when it was not.
8. **Road. Gold chevron and gold name over an enemy.** Gold is supposed to mean mine or safe.
   I hesitated before hitting the first one.
9. **Road. Hint cards mid-fight** flash and go before I could read them while moving.
10. **126–127. Pressing Q twice.** The second press did nothing and said nothing. A berry
    heals about 30 over a moment and there is a hidden wait; I thought the key had failed.
11. **Road. "Eat a berry" hint at full flame.** I ate one and wasted it.
12. **Road. Flame goes up when a Hollow breaks (+3).** Never explained; I thought the bar was
    glitching.
13. **Road. Light counter resets each stage.** I thought I had lost my Light.
14. **Road. Hollows are drawn over the hero** in a crowd; I lost my own position.
15. **Road. Walking onto the exit marker ends the stage at once.** I had meant to go back for
    a berry bush. No "leave?" beat.
16. **Road gather vs hearth gather.** On the road one tap of E takes a whole node. At the
    hearth a tap takes a chunk and holding continues. Same key, same-looking bush, two rules.
17. **086. Gear panel before the first creature.** Every row disabled. Opening it taught me
    nothing about what to do to enable one.
18. **177–191. Warden Gale's bar has two dots beside it.** I guessed lives. They are phases.
19. **Warden fights. Is the Warden hurt while its companion is up?** Nothing on screen says.
    (It is; see verdict d.)
20. **198–201. First befriend attempt.** I held E as the prompt said ("Keep holding. The ring
    is closing."), the creature startled, I kept holding because nothing had told me not to,
    and got "Too eager. The ring sprang open." Trust went to zero and a berry was gone. I did
    it twice (3 berries → 1) before reading the small "It startled. Let go" line in time.
21. **222. Homecoming panel is drawn left of centre.** Looked like a layout slip.
22. **238. Hero overlapping the hearthstone from below (y ≈ 217) with no prompt.**
23. **247–249. Holding E at a bush with a full pack.** Prompt says "Press E to pick berries.
    Hold to keep picking". Holding for 6.5 s moved the store from 1 to 2. Tapping moved it 2, 2
    and 1 per tap (296). Hold is far slower than tapping here, or broken.
24. **Depleted wood, stone and fibre nodes say "Nothing left to pick. It grows back."** "Pick"
    is the berry word. The line also stays up as long as you stand there.
25. **257. Night: "A Hollow is at the edge of the light. Strike it".** No arrow, no direction.
    I never found it (it was at about (383, 515)). I ignored it; at dawn it was gone and
    nothing visibly happened. So the objective read as optional.
26. **Sawmill placement.** "It fits, but outside the warm light. A Hollow could reach it" does
    not block Enter, and I confirmed it. Two days later that cost 7 wood. The warning is in the
    same calm style as "It fits here".
27. **260–266. "Help raise the sawmill".** I stood beside the plan outline and held E for 20
    seconds. Nothing. No "Hold E to help build" prompt, because I was standing on a depleted
    fibre node whose stale "Nothing left" line was showing instead; the build prompt only
    appears inside the footprint ring. The hero also would not walk left from that spot for
    about 5 s (cause not found). Worst single moment of the hearth phase.
28. **Sawmill, after it is raised.** The same spot and key alternates between "carry 1 wood to
    the store" and "ask for gear". I pressed E for gear and carried wood instead.
29. **278–279. Gear panel inside the sawmill panel.** One Escape closed both; a second opened
    Pause.
30. **287–293. "Walk home now? You keep what you carry."** I expected to go home and come back.
    It cost two days, restarted stage 1, starved Twigjack for a night and dimmed Gale Step.
    None of that is on the confirm.
31. **Blessing card tag "Dimmed"** after the retreat. The homecoming panel explained it once;
    the card itself does not say how to undo it.
32. **318, 344. Warden Briar's frost patches.** Many overlapping frost circles plus the lash
    line plus spitter shots: I could not tell which circle was about to hurt.
33. **352–355. After Briar: "The way is open"** with a gold arrow at the screen edge. Fine, but
    the companion and the broken Warden stay on screen and I was unsure if I should talk to
    them first.
34. **358–361. Tumblemoss with no berries.** "No berries left. Hold E to hold out an open
    hand" and it works exactly as well as a berry did (36 s to full trust). So berries are not
    needed. The state showed one berry "spent" while the counter read 0.
35. **389. Chapter card "A hearth that keeps itself"** appeared right after the second
    homecoming, before I had built the second nest. Unclear if that is an ending.

## Bugs, with steps

1. **Hold-to-pick is much slower than tapping when the pack is full.** Hearth, pack at 4/4,
   stand at a berry bush, hold E 6.5 s: store +1. Tap E three times: store +5. (247–249, 296.)
2. **Stale node prompt hides the build prompt.** Set a building plan next to a gathered-out
   node. Stand on the node beside the plan and hold E: no build prompt, no progress. Step
   inside the plan's ring: prompt appears. (260–267.)
3. **Hero would not walk left** for about 5 s at the same spot in bug 2 (holding A, position
   unchanged). Not reproduced a second time; likely the plan's solid box. Low confidence.
4. **Road sign prompt missing while touching the sign** from the right or above. Walk down the
   trail and into the sign post from the upper right: no prompt; hero is blocked by the post.
   Move below-left: prompt. Seen three times (041–043, 146, 301–302). From source, the sign's
   logical position is the meadow's bottom edge plus 120 at x = 0 with a reach of 130; what is
   drawn and what is solid do not seem to sit on the same point. Not confirmed further.
5. **"N left" counts Hollows alive, not Hollows remaining.** Any road stage with more than one
   wave: the number rises when a wave arrives. (Source: the HUD prints the objective's `left`
   as given by the sim.)
6. **Second Q press is dropped silently** while a berry is still healing. (126–127.)
7. **Eat hint shows at full flame.** Road stage 1, first berry picked.
8. **Depleted wood/stone/fibre nodes use the berry line** "Nothing left to pick".
9. **Homecoming panel off-centre** (222; the second one at 387 looked centred, so this may be
   tied to the first homecoming or to window state).
10. **Befriend "spent" count is 1 with zero berries carried.** (358–363, read from state.)
11. **How to play lists gamepad Y twice**, and the pause menu shows two highlighted rows at
    once. (087–091.)
12. **Escape closes two nested panels at once** (gear inside sawmill). (278–279.)

Not a bug but worth knowing: the first hearth Hollow whiffed 7 of 10 on Day 1 under the
contaminated harness. Source shows the hearth strike does have a short lunge. I did not
re-test it cleanly, so treat the whiff count as "seen once, at 18 fps", not as measured.

## Verdicts on the earlier complaints

**(a) Tap or hold to gather: partly fixed, still inconsistent.** The hearth prompts now say it
outright ("Press E to pick berries. Hold to keep picking"). Three things still muddy it: the
road takes a whole node on one tap; with a full pack, hold is several times slower than tap
(bug 1); and "Hold E" verbs with no reaction to a tap (hearthstone, building) give no cue that
the key registered. If everything moves to hold-to-gather, the full-pack case and the road are
the two places that will feel wrong first.

**(b) Berries heal and you should stock up: the words are there, the room is not.** The pack
chip and the objective both say berries heal. But the pack holds 4, each heals about 30, and
Warden Briar took all 4 from a script that does not miss cues. "Stock up" has a ceiling of 4
until the store reaches level 2, which needs hearth level 3 (150 warmth; I had 80–85 on Day
9). Also: the eat hint fires at full flame, a second Q is silently ignored, and a failed befriend
attempt takes berries from the same pocket. A new player will arrive at the first Warden with 2.

**(c) Staff hard to land: fine on the road, doubtful at the hearth.** On the road, walking at a
Hollow with J held connects reliably and the strike turns to its target. At the hearth, the
very first Hollow a player ever meets whiffed 7 of 10 with no feedback (one contaminated
observation). There is no "miss" cue anywhere, so a player cannot tell range from bad luck.

**(d) First Warden long and tiring, companion respawning, unclear if it can be hurt: length
confirmed, respawn not seen, clarity still missing.** Gale took 43 s and Briar 63 s for a
script with perfect patience; expect a person to take 1.5 to 2 times that. Gale's companion
lived 31 s, broke as collateral, and **did not come back** in the last 11 s. Briar's companion
was never damaged. In both fights the Warden's health fell steadily while the companion was
up; it is not shielded. But **nothing on screen says so**, and the two dots by the bar are
unexplained, so the owner's doubt is reasonable and still unanswered in the UI. I did not see
endless respawning; I cannot rule it out in a longer, sloppier fight.

**(e) Nothing to do at the hearth while building or crafting: mostly still true.** Building:
you can hold E to help, which is standing still for 25–30 s. Crafting the staff: nothing; the
objective tells you to leave ("Set out: work carries on while you are away"), which is a good
answer if the player trusts it. Worse is the stretch *before* the sawmill: the new keeper
stands idle ("Idle: nothing to do") while the player hand-gathers 12 wood and 6 stone, 4 or 5
per node, pack capped at 4. That is the dullest two minutes of the first hour and it comes
right after the best one (the homecoming).

**(f) Befriending is one-dimensional: yes.** As it plays now: walk into a ring, hold E, a
trust bar fills; at random intervals the creature startles (small "!" marks, tag flips to
"Startled", ring darkens); let go within roughly a second, wait 1.5–2 s for "It has settled",
hold again. Repeat five or six times, 32–36 s in total. Holding through a startle resets trust
to zero and costs a berry. That is the entire mechanic: one key, one cue. Berries add nothing:
with none, "an open hand" works identically. The first failure charges a berry before the
rule has been shown. The creature art and the "It trusts you." card are lovely and carry it.

## Ten changes that would most improve a first hour, ranked

1. **Make the Warden fights shorter and say what hurts what.** Cut Gale to around 30 s of
   clean play, label the phase dots, and show plainly that the Warden takes damage while its
   companion stands (or make it not, and say that). Briar should not drain a full pack from a
   perfect player.
2. **Give the new keeper a job the moment it comes home.** Let Twigjack gather for the sawmill
   plan, or make the first sawmill cost what the homecoming store already holds. No idle
   keeper beside a hand-gathering player.
3. **One gather rule everywhere, and fix the full-pack hold.** Same behaviour on the road and
   at the hearth; hold must never be slower than tapping; every "Hold E" must react to a tap
   with a visible "keep holding".
4. **Fix interaction reach to match what is drawn.** Sign, hearthstone from below, bushes,
   logs: if the hero touches it, the prompt shows. Never let a stale "Nothing left" line mask a
   live prompt (the build prompt).
5. **Make "N left" a true countdown** (waves or total Hollows remaining), never a number that
   goes up.
6. **Tell the truth on the retreat confirm:** "Two days pass. This stage starts again."
   Consider making a first-stage retreat cost less.
7. **Teach the befriend rule before it costs anything** (first startle is free and large on
   screen), and give the meadow a second thing to do, since berries currently do nothing.
8. **Give strikes hit and miss feedback, and make the first hearth Hollow a real lesson:** it
   should swing once, slowly, and a whiff should look like a whiff.
9. **Night Hollow needs an edge arrow and a visible stake.** And make "outside the warm light"
   placement a frost-coloured warning that needs a second confirm.
10. **Berry clarity:** no eat hint at full flame; a "still eating" cue on a second Q; say why
    flame rises on a break; explain the pack limit of 4 and what raises it, at the moment the
    pack first fills.

Close behind: draw the hero above Hollows; slow or pin mid-fight hint cards; de-clutter
Briar's overlapping frost circles; do not use gold marks on enemies; say on the Day 1 Plans
and Ledger why they are empty.

## What worked and should not be touched

Title and prologue; the road map (044, 100, 173, 284), which says who holds the road, what the
creature lends and what you carry; telegraph bands on the road (133–136); the Warden lines;
the fall, retreat and homecoming panels, which explain *why* in plain words better than
anything else in the game; the objective chain on Day 6 (nest → blessing → ledger → sawmill →
staff → set out), which never left me without a next step; Gale Step over brambles.

## Console

One warning, once, at the title:
`Calling [RenderPassEncoder "warm"].Draw with a vertex count of 0 is unusual.`
No errors. The rest were Vite connection debug lines.
