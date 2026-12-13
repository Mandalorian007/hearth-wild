# Cold play review 3: keyboard and mouse

Review-only lane. No code changed. Local `main` at `8826ef4` (title screen: `Edition v0.1.0 ·
8826ef4`), production build (`pnpm build` passed, `check-dist: ok`, no dev routes), served with
`vite preview`, fresh browser profile. I read only `CLAUDE.md` and my brief before playing. No
design doc, source file or other workstream log was opened until play ended; `cold-keys-2.md` was
read afterwards for the comparison at the bottom. No source was read at any point, so every cause
below is a guess from the screen.

Screenshots: `docs/design/screens/local/cold-keys-3/NNN.png` (git-ignored, 001 to 312), cited by
number. `001-first.png` in that folder is from another lane's server and is not mine.

## What this evidence is worth

- **Harness.** Headless Chromium with WebGPU (the flags `tests/e2e` uses), 1280x720, one page
  held open, driven by real key and mouse events. No dev routes, no `window` hooks, no save
  edits. Everything was read from screenshots.
- **I act blind in bursts.** Through the first four Warden attempts the game ran in real time
  while I read pictures, and I sent 2 to 3 second scripted bursts. I cannot react to a tell as a
  person can. On the fifth attempt I paused with Escape between bursts of about 1 second. So the
  observations below are solid; the conclusion "the Warden is too hard" is weaker than they are.
  A person with hands on the keys must confirm it.
- **Reached:** title, prologue, hearth tutorial, High Draught stages 1 to 3, Warden Gale (fell
  four times, won on the fifth, Day 5), Twigjack befriended, homecoming, nest, Gale Step carried,
  ledger, Greenwake stage 1 (first seconds only), pause menu, settings, reload to the title.
- **Not reached, and why:** Greenwake past its first seconds, Warden Briar, sawmill, bound staff,
  a night at the hearth with a keeper, keeper supper and the dimmed blessing. Four falls at the
  Warden used the time. Mouse was used little: clicks on the first bush did nothing (see 4); I
  did not test click-to-strike or mouse placement.
- **Not judged:** sound, feel in the hands, frame rate, gamepad, touch, other window sizes.
- **Checks I ran:** `pnpm build` (passed). I did not run `pnpm check` or `pnpm test:e2e`; this
  lane changes no code.
- **Console:** one warning for the whole session, `Calling [RenderPassEncoder "warm"].Draw with a
  vertex count of 0 is unusual.` No errors.

## Findings, most serious first

### 1. Warden Gale is a wall after stages that teach nothing

Stages 1 and 2 and the three Hollows on the Warden's ground were won by standing still and
holding J. I lost between 5 and 24 flame in total and never needed Sidestep or a berry. The
Warden then sent me home four times (Day 1 to Day 5).

- Attempt 1, standing and holding J as the stages taught: 76 to 36 in about a second at first
  contact, 20 a second later, fell in round 2 (110-114, 125).
- Attempt 2, Sidestep on a blind rhythm: 100 to 28 in round 1 (151); fell from 41 within about
  2.5 s of round 2 starting (157, 158).
- Attempt 3, strafing across the lane while holding J: round 1 nearly free (90 of 100 with its
  bar at a third, 173-175). Round 2: 58 to 26 (177-180), 39 to 7 (183-185), fell with the Warden
  at about 8% (186).
- Attempt 4: round 2 began at 44 of 100 (201); I was at 0 about 1.5 s later, already
  sidestepping away (203).
- Attempt 5, paused between bursts: won with 76 flame and an empty pack (212-254).

What I think a first-time player cannot work out:

- **Round 2 opens with a burst around the Warden** (177) at the moment round 1 ends, when you
  are beside it because you just landed the last hit, and while its line is still on screen. On
  attempt 5 I ran before the last hit landed and took nothing (227-230). Nothing teaches that.
- **Only the dash is ever named.** The one hint is "Its dash hit you. When a frost lane points at
  you, step out (Space)." The lane itself reads well (146, 150, 217, 236). The burst and the thin
  pale ring on the ground (247) are never named. The ring is a hairline; I read it as decoration
  until attempt 5.
- **The safe moment is not shown.** Standing beside it and holding J right after a dash took its
  bar from about 62% to 30% in 1.25 s with no flame lost (240-244). Striking while moving did
  almost nothing (235). Nothing marks that window.
- **It chains.** I stepped out of one lane and was hit, with the next lane already drawn on me
  (244, 245).
- Hits were 32 each on attempts 1 to 4 and 16 each on attempt 5. I do not know why they differ.

The previous review (`cold-keys-2.md`, at `d207a70`) beat this Warden first try, standing still,
with two berries. Either it has been made much harder since, or that run was lucky. Worth a look
by whoever owns the fight numbers.

### 2. Berries do not save you

- Q pressed at 7, 15 and 41 flame did not stop the fall, and the berry was not used: the pack
  count was unchanged at home (124 to 125, 185 to 186).
- Three quick Q presses ate one or two (115-117, 181).
- Healing is slow, shown as "+N" beside the bar (106). I dropped from 34 to 9 while eating (118).
  There seems to be a wait between berries that nothing shows.
- "Your flame is low. Eat a berry (Q)." appears at 20 or below. Against 32-point hits that is one
  hit from the end.
- On attempt 5, eating early (at 68 and 82) and well away from the Warden worked (217, 224, 246,
  249).

### 3. The fall pages are dismissed by the keys you are mashing

There is a good "The lantern gutters" overlay (203) and a good "You fell on the road" page (206)
with days passed, light carried, "What to do next" and "While you were away". On falls 1 to 3 I
saw neither. The Space, J and Q presses still in flight closed them, and the next picture was the
hearth (125, 158, 186). I only saw them on fall 4, when I happened to send no keys afterwards.
A person mashing Sidestep and Strike as they die will do the same. For three falls I did not know
a day had passed or that my Light came home.

### 4. You must stand on a thing to use it, and nothing tells you that you are near

- First berry bush: standing beside it and overlapping its edge gave no prompt. Tap E, hold E,
  click, Space, F and Enter did nothing (015-028). The prompt appears only with the bush at my
  feet (040, 064, 132).
- Day 3: 80 px left of a bush, no prompt, hold E does nothing (164); one step right and it works
  (165, 166). Day 7: 130 px from a bush with its gold ring showing, no prompt (295); one more
  step (296).
- Same at the stage-end signpost (090) and coming up to the hearthstone (135 against 139).
- The gold trail stops short of the thing, and the gold ring jumps to whichever bush is nearest
  (038).

This was the first minute of the game and I spent it thinking the E key was broken.

### 5. The HUD covers the fight

The camera does not keep the Warden in view, and the arena runs under every panel.

- Warden under the boss panel (198), under the region label and Light chip in the top-right
  corner and half off screen (155, 157, 226, 228), under the flame bar and berry chip (183, 185),
  under the action bar (181).
- Me under the boss bar and Light chip (153, 154), and under the Warden's speech plate at the
  start of round 2 (230).
- The hint plate and the speech plate sit over the Warden when it is low on screen (152, 175,
  177).
- "Hold E to gather stone" pops up in the middle of the fight when I pass a rock (220, 224, 228).

### 6. Hints that come late, or that I could not read

- "Frost on the ground shows where it will strike. Sidestep out (Space)." appeared after the
  stage 1 Hollow was already broken, and I saw no ground frost in any stage (076-082). The first
  ground frost I met was the Warden's.
- "Your hits count. The Hollow beside it is no shield" (108, 212) is on screen before there is
  anything beside it. The thing beside it is a dark stag that gets the tag "Out of the fight"
  (114). I did not learn it was Twigjack until the meadow. After the win it stays dark, gives no
  prompt, and E does nothing (256, 257); the creature I am told to bring home is found by walking
  into the signpost ring instead.
- The Warden attacks while its opening line is still up (146).
- "Flits are brittle. One swing each." stays after they are gone (096).
- "Its dash hit you…" stays on screen through whole stretches where nothing hit me (218-223).

### 7. Strike reach is shorter than the picture

"Too far. Step closer to the Hollow" while the swing arc touches it (053). My first presses from
just outside reach gave no sign at all.

### 8. Days are counted but not explained

- Night fell during the Day 1 tutorial (059).
- The road sign says "It is Day 2. You come home on Day 4, or Day 3 if you fall. The hearth does
  not wait." (142, 300). Read cold, falling sounds quicker, and nothing says what "does not wait"
  costs. Each time the page said "The store gained nothing."
- Warmth went from 29 of 60 to 57 of 60 on the trip that carried 8 Light home (211, 278). I do
  not know where the rest came from.

### 9. Meadow: clear, but two lines contradict the picture

The meadow is the best-taught part of the game (259-274). Two things:

- I arrived with no berries because the Warden took all four. Twigjack's thought bubble shows a
  berry (259). The game copes ("E to offer an open hand", "A berry is worth three") but nothing
  before the meadow says to keep berries for it.
- "It was not looking. Offer when it looks at you." stayed on screen while the top line said "It
  is curious. E to offer an open hand" (266). And "It was not looking. Trust +1" (272): a mistake
  that is rewarded reads oddly.
- With no berries, the hero is still drawn holding out a red berry (267, 273).
- The three pips beside the trust figure: one lit, then none, then one (267, 272, 273). I never
  learned what they count.

### 10. Smaller things

- Tapping E on a "Hold E" prompt shows nothing (010).
- Placing the nest: the ghost was grey with "Keep the road clear." and only "Press B to put the
  plan away" (280-282). Nothing says to walk to move it. Walking left found a spot at once (283).
- The Warmth bar on the hearthstone panel shows a sliver at 67 of 150 (290, 291); the HUD bar for
  the same number is about half full (289).
- A stray line under the hearthstone buttons, "The keepers eat, sleep and wake. Your flame is
  full again." (291), with no label. I guess it describes "Rest until morning".
- "Empty. Choose a blessing from the bench." (290): no bench has been mentioned.
- The road page says "An empty slot. Set a blessing at the hearthstone." when I own no second
  blessing (300).
- The first hint panel covered the first bush, and the bottom prompt covered the road sign (069).
  The road sign sits under the bottom edge of the screen when you walk down to it (298).
- The goal stayed "Take the road to the High Draught" with the pack at 3 of 4 (164, 191). "Pick
  berries for your pack" and "Fill your pack at the store" appeared only after a fall.
- A tree by the road sign hid the hero and blocked the way (167).
- Stage 2 became the Warden's ground with no pause while I was still fighting (104, 105). The
  goal count vanishes between waves.
- "+3" and "+9" beside the flame bar and refills between stages are not explained.
- White diagonal streaks cross the screen at times (085, 157, 181, 223, 231, 246). Wind, I think.
  They are pale like frost and I first read them as harm.
- A Hollow drawn as a clipped black rectangle once (080). A frozen swing pose with J held and
  nothing to hit (081, 082).
- How to play does not scroll with the arrow keys; "More below" hides one clipped line (030-032).
  Focus is pale, not gold, after leaving it (035).
- The prologue card changes height between pages.
- "keeper" is used on the hearthstone panel before anything defines it (014). The road page does
  define it (142).
- Greenwake brambles are dark hooks on dark ground (303, 306). I could see them, but only just.
  After Gale Step I was still "In brambles" with the dash cooling down (308).
- The Gale Step slot on the action bar has an icon and "1" but no name (303).
- The meadow's end text runs across Twigjack's antlers (274).

## What read well

- Title, prologue, the first goal and the gold trail, lighting the hearthstone.
- The Hollow tutorial copy, Plans and Ledger panels.
- The road page: region, Warden, keeper, blessing, "Next: stage 3 of 3, the warden's ground",
  "YOU CARRY" (142, 300).
- "The way is open" with the land turned green and a gold-ringed signpost (087); "The High
  Draught wakes" (253).
- A retry starts at the Warden's ground with flame at 100 (143). Light carried home survives a
  fall.
- The Warden's gold name tag with "The Warden wears the gold name. Every hit chips its frost bar.
  Empty it to break the ring.", the round pips, and the frost lane with chevrons.
- The store lines ("3 berries into your pack, 1 to the store").
- The meadow's top line and state chip, and its end card, which told the truth about my run: "2
  startles on the way. It forgave you. No berries given. 7 open hands came at the wrong moment."
- The homecoming page (275): what happened, "What to do next", who the keeper is and what a
  blessing is, in one screen.
- The nest: "Twigjack is on it: about 12 s left. It finishes without you" (285).
- "Your hearth has risen. Another blessing slot is open." and the goal moving to the hearthstone
  (289).
- The title after a reload: "Continue · On the road in the Greenwake · One keeper home" (312).

## Against `cold-keys-2.md` (read after play)

Fixed, as far as I saw:

- "Round 2 of 2" on a part-used bar: round 2 now starts with a nearly full bar (228).
- Waiting with no time shown: the nest now gives seconds left and says it finishes without you
  (285). Sawmill and staff not reached.
- The meadow end card praising a clean run after mistakes: it now lists startles and mistimed
  hands (274).
- An open hand being worth nearly a berry: the line now says "Trust +5. A berry is worth three"
  (267).
- The road gather prompt overlapping the Blessings label and lacking a keycap: it has a keycap
  and clears the label (220).
- The large pale-blue disc over the Greenwake: not there (303-308).
- Brambles not visible: they are drawn now, though dim (303, 306).
- The Warmth bar drawn empty: the HUD bar is right (289). The hearthstone panel's bar is still
  wrong (290).

Not fixed:

- "Too far. Step closer" at touching distance on the first Hollow (053).
- A tap on a hold prompt is silent (010).
- Berries have three jobs and room for four; I reached the meadow with none.
- Stage exits fire on touch (104 to 105, 258 to 259).
- The harm ring that is not read as a warning (247).
- The gold name on an enemy (explained in copy, still gold).
- A rock on the Warden's ground: it now has a prompt, but the prompt shows during the fight (220).

Could not check (not reached or not tried): the store, pack and supper trap and the dimmed Gale
Step; pressing 1 on a dimmed blessing; held J at the hearth at night; arrow keys in the walk-home
question; Escape in Gear closing two panels; mouse in placement; sawmill placement; the greet
hold; task flicker at night; Hollows drawn over the hero; the keeper eating from an empty store.
After the nest, the goal read "Pick berries for your pack. They heal you out there", not "Fill
your pack at the store", which may be the fix for the trap. I left the same day, so I cannot say.

New this time: the Warden as a wall (1); berries not saving you (2); fall pages dismissed by
combat keys (3); the HUD over the fight (5). The interaction range (4) is close to what the
earlier review called a silent tap, but it is wider than that: position, not the key.

## Proposed decisions

1. Fall pages ignore input for about a second, and take only Enter or a click.
2. The round change gives the player a beat: no burst until the Warden's line has gone, or the
   Warden steps back first.
3. Every Warden attack gets a named hint the first time it hits, as the dash has. The ground
   ring is drawn as boldly as the lane.
4. One stage before the Warden has a Hollow that must be sidestepped, so Space is learned before
   it is needed.
5. The low-flame hint fires at a level that leaves one hit to spare. A berry pressed while one is
   still working shows that on the Q chip.
6. Prompts appear at the distance where the gold ring appears, and the hero walks the last step
   or the hold works from there.
7. The camera keeps both the hero and the Warden inside the area free of panels.

## Requests for other lanes

- Fight owner: findings 1, 2, 5, 6, 7 and decisions 2 to 5 and 7. Check whether the Warden's
  numbers changed since `d207a70`.
- Flow or UI owner: finding 3 and decision 1.
- Hearth or interaction owner: finding 4 and decision 6; the nest placement hint; the panel
  Warmth bar; the stray line under the hearthstone buttons.
- Copy owner: findings 8 and 9, "bench", the empty-slot line on the road page.
- Someone with hands on a keyboard: play the Warden once without pausing and say whether finding
  1 holds for a person.
