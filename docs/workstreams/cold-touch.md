# cold-touch: a first-time player, touch only, phone held sideways

Branch `ws/cold-touch`, cut from local `main` at `d207a70`. This file is the only change.

## What this was, and what it was not

**This was emulation, not a phone.** A production build (`pnpm build`, passed) served by
`vite preview`, driven in headless Chromium with WebGPU and emulated touch (CDP touch events,
two fingers at once where a person would use two thumbs). No keyboard, no mouse, no dev routes,
no `window` hooks, no save editing. Before playing I read only `CLAUDE.md` and
`docs/how-to-play.md`; `touch-arpg.md` was read afterwards.

It cannot show: thumb reach and comfort, whether a thumb hides what it is pressing, touch
latency, haptics, iOS Safari or Android Chrome behaviour (address bar, edge swipes, long-press
callouts), notches, phone GPU frame rate, sound.

Three more limits of my own, which matter for every judgement about fights:

- **I am a slow player.** I act, take a screenshot, read it, act again. My reaction time is
  seconds, not a fifth of a second. I cannot dodge on sight.
- **Frame rate was wrong in both halves.** Headless Chromium capped the page at 11 to 13
  frames a second (measured with `requestAnimationFrame` after about 16 minutes; the first
  half used the same flags, so I take it to have run at that rate too). I then restarted the
  browser with the frame limit off (700 to 1500 callbacks a second) for the second half.
  Neither is 60. The first two Warden deaths were at about 12 fps, the third death and the win
  were uncapped.
- **Play time.** The game ran for about 27 minutes (two sessions, 16 + 11.5). Of that about
  11.5 minutes was scripted touch input; the rest was the game idling while I read pictures.
  Night did pass at the hearth during those gaps.

Screenshots: `docs/design/screens/local/coldtouch/000.png` to `269.png` (git-ignored).
Console: one warning at boot (`RenderPassEncoder "warm" Draw with a vertex count of 0`), no
errors.

## How far I got

New story, prologue, first evening (light the hearthstone, gather, first Hollow), map, High
Draught stages 1 and 2, Warden Gale (fell three times, won the fourth), the meadow (Twigjack
befriended), home, nest set down and raised, hearth level 2, Gale Step set at the hearthstone,
Ledger, keeper card, Plans, second trip (Greenwake stage 1, used Gale Step, walked home from
Pause), then 667×375 and 1180×820. Not reached: any sawmill work, gear, a second Warden.

## Verdict per way of moving

| Way | Hearth | Road | Verdict |
|---|---|---|---|
| Free stick (default) | Good. Lands under the thumb, the onboarding note says "Walk with your left thumb". | Good. Move plus held Strike with two thumbs worked every time. The only way I beat the Warden (circling). | **Keep as default.** The best of the three. |
| Fixed stick | Works. A touch off the stick does nothing, as intended. | Works, tried left-handed in the Warden's ground. | Fine, two faults: at 844×390 it straddles the dark side bar, and on the tablet it stays phone-size (about 110 px) in the far corner while Strike grows to 114 px. |
| Tap to walk | The pleasant surprise. Tap a bush and the hero walks there and picks without a hold; tap the road sign and the map opens; gold ring on the ground; "Tap the ground to walk" hint. | Usable for walking to markers and for gathering. In a fight it is the weakest: I could not kite with it, and things sit under buttons (below). | Good for the hearth, not enough for a Warden. Say so in Settings ("best at the hearth") or let a held finger steer more obviously. One real bug (below). |
| Left-handed | Mirrors buttons, stick and pack chip. | Same. The stage arrow can sit at the stick. | Works. |

Is gathering clearly a hold? **Yes on the button** ("hold" under the verb, a gold ring that
fills). The hold is short, about half a second for a berry and two seconds to raise the nest.
But tap-to-walk gathers with no hold at all, so the two ways teach different rules.

Do strikes land without fiddly aiming? **Yes against small Hollows** (held Strike picked
targets and cleared stages 1 and 2 with no aiming). **No in the Warden's ground**, see below.

## Verdict per screen (844×390 unless said)

| Screen | Fits? | Notes |
|---|---|---|
| Title | Mostly | Buttons 159×44. "Settings" is cut by the bottom edge (y 366 to 410 of 390), shot 152. |
| Prologue / chapter cards | Yes | "Turn the page" 94×44, "Skip" 79×44. A "Use" chip sits beside the page button and is not a button. The Greenwake card's only button says "Close the chapter", which reads like leaving (247). |
| Hearth HUD | Yes | Pause 48, Strike 82, verb button 63, Plans and Ledger 76×44. Bottom-centre is crowded: prompt chip, Plans, Ledger and whatever stands there. |
| Road HUD | Yes | Eat 55, Step 55, blessing 55, Strike 82. Gaps between them are 2 to 5 px. |
| Map | Yes | Stops are 27×27 (current 32×32). They answered taps, but they are small. "Set out" 243×44. |
| Pause | Yes | 126×44 at the hearth, 196×44 on the road. |
| Settings | Scrolls | Touch is the last section, two swipes down, no cue that there is more. Checkboxes are 20×20 but the row takes the tap. "Reset story" sits beside "Close" (I did not press it). |
| How to play | Yes | Touch column only, footer pinned. Good. |
| Hearthstone | **No** | Footer buttons are below the fold: y 362 on first visit, y 440 to 500 once a blessing exists. No pinned footer, no cue. |
| Gear | **No** | "Close" at y 363 to 407, cut by the edge. |
| Plans | **No** | "Close" at y 441. At 667×375 the second card is cut off on the right (259). |
| Keeper card | **No** | "Close" at y 402. |
| Ledger | Yes | Fits, clear. |
| Fall / homecoming | Partly | "Back to the hearth" is pinned, good. The "What to do next" box, the most useful line, hides under the pinned footer until you scroll (222 vs 223). |
| Befriend | Yes | One big Use button. Readable. |
| Store | Yes | Fill works with one tap. |

### 667×375 (small phone)

HUD fits; Pause moves below the hearth card (607,101); Strike 79, verb 60; no side bars. Pause
and How to play fit. Plans is cut off on the right. Not checked: the road at this size.

### 1180×820 (tablet)

Playfield has bars top and bottom (78 px); Pause sits in the top bar. Strike 114. Problems:

- **Panel buttons shrink below 44 px**: Ledger work buttons 45×28, 63×28, 61×28; Ledger
  Plans/Close 67×33; Settings choices 33 high, sliders 29 high; Pause menu 42 high.
- Plans and Ledger sit at bottom-centre, about 500 px from either thumb.
- The fixed stick does not scale (above).
- Not checked: the road at this size.

## Everything too small, covered, off-screen, under a thumb, or naming a key

| Where | What | Size / place |
|---|---|---|
| Map | Stop markers | 27×27 |
| Hearth HUD | Keeper chip (opens the card) | 172×32 |
| Settings | Checkboxes | 20×20 (row is tappable) |
| Tablet | Ledger, Settings, Pause buttons | 28 to 42 high |
| Title | Settings | Half below the fold |
| Hearthstone, Gear, Plans, keeper card | Close and the footer | Below the fold |
| Hearthstone | "Carry" | y 344 to 388, touching the edge |
| Hearth | Road sign | Hidden behind Plans/Ledger when you stand above it (067) |
| Road | Stage exit sign and gold arrow | Under or beside Step/Strike (079, 084, 107); at the stick when left-handed (118) |
| Hearth, first Hollow | The Hollow | Covered by the stacked prompt, "Pack full" and Plans/Ledger (019) |
| Warden's ground | The Warden | Walks under the top HUD strips (126, 144) |
| Road | Blessing button | Its badge says "1", a key. The hint says "tap its picture", which is right. |
| Prologue | "Use" chip beside "Turn the page" | Names an action that is not on screen |
| Prompts | "Hold Use to gather wood" | The button says "Gather". How to play also says "Use". |
| Result of befriending | Use button | Still on screen, does nothing; "Walk home together" is the real button |
| DOM only | Plans and Ledger carry hidden "B", "Y", "Tab", "Select" glyphs | Not visible; a screen reader would hear them |

## Moments I did not know what to do

Times are driven-input seconds; "s1" is the first session, "s2" the second.

1. **s1 ~40 s, shots 010 to 016.** Stood touching a bush. Expected a Pick button. Nothing.
   The button appears only when the hero stands on the thing. About 15 s lost. Same again at
   103, 108, 132.
2. **s1 ~75 s, 019 to 032.** First Hollow. Expected to hit it by holding Strike. "Too far.
   Step closer" while I was beside it; the hero walked into it and vanished behind it; no
   visible damage on either side in stills; about 8 s of holding before it broke.
3. **s1 ~150 s, 049.** Hearthstone open. Expected a Close button. It was below the fold.
4. **s1 ~200 s, 067.** Told to take the road. Could not see the sign: it was behind
   Plans/Ledger.
5. **s1 ~240 s, 083.** Glowing rocks on the road. Expected to gather them like the logs.
   No button.
6. **s1 ~303 s, 120 to 128.** Warden Gale. Did not know which figure to hit: a deer-shaped
   Hollow, a tall horned Hollow, bats, and a small teal figure with a gold name. The hero
   swung at the thing marked "Out of the fight". Lantern 85 to 0 in about 12 s. No moment of
   falling was shown; the fall page just appeared.
7. **s2 ~125 s, 200 to 205.** Meadow. I arrived with the stick still held from the road and
   startled Twigjack at once. Then "Too far away. Step into the gold ring" with two rings on
   the ground (a small solid one and a large dashed one).
8. **s2 ~147 s and ~161 s, 211 to 217.** Twice the banner invited an offer ("It is curious",
   then "It is turning back to you. Get ready") and my tap, a fraction of a second later, got
   "It was not looking. The berry is gone." Both berries wasted. The deer's pose and bubble
   change before the chip does. The second one is my fault for tapping on "Get ready"; in neither
   case did anything on screen show when the window closes.
9. **s2 ~288 s, 260 to 261.** Setting down the sawmill: "Something is in the way" twice. The
   picture did not show what.

## Bugs, with steps

1. **Panels overflow a phone and hide their own Close.** 844×390. Open the hearthstone, Gear,
   Plans or a keeper card. Close is at y 363 to 500. Touch-scrolling reaches it; nothing says
   so. (173, 174, 225, 233, 235.)
2. **Tap to walk: a finger held on Pick becomes a walk order when the bush empties.** Tap to
   walk, stand on a bush with one berry left, hold Pick. The button goes away, the same finger
   is read as a ground touch, the hero walks to the spot under the thumb. (058 to 060.)
3. **Interact reach is tighter than the picture.** Any way of moving. Walk until the hero
   touches a bush or log from the side. No verb button until the hero stands on it.
4. **Tablet panels drop below touch size.** 1180×820, open Ledger or Settings: 28 to 33 px
   buttons. (267, 268.)
5. **Plans cut off at 667×375.** Open Plans with two cards. The second is clipped on the
   right. (259.)
6. **Homecoming hides "What to do next" under the pinned footer.** Come home with a keeper
   or walk home early. (222, 257.)
7. **A held stick carries into the meadow and startles the creature.** Hold the stick through
   the exit of the Warden's ground. First line in the meadow: "It startled." (200.)
8. **Befriend chip lags the creature.** The sprite turns and the bubble changes while the
   chip still says "Looking away" (203), and the reverse (211). On a small screen the chip is
   what I read.
9. **One scroll swipe did nothing.** Hearthstone, swipe up starting on a slot card at
   (420,300): no scroll. The same swipe from (600,340) scrolled. Seen once; not chased.
10. **Road sign and exit markers under controls** (table above).
11. **Toasts cover the goal chip and the store chips** (134, 232).
12. **Copy.** "Pick berries in the meadow" means the hearth. "Hold Use" where the button says
    Gather. "Close the chapter" to begin one.
13. **Side bars at 844×390.** About 75 px of dark bar each side; the fixed stick straddles one.

## Warden Gale on a small screen

- **State is not clear enough.** "Round 1 of 2" is tiny. Up to three text strips at once at
  the top and one at the bottom. The frost bar moves slowly, so for the first 10 s I could
  not tell my hits counted. The gold name tag is the one clear thing; it is small and the
  Warden is the smallest figure in the ring.
- **Auto-target did not prefer the Warden.** Held Strike swung at whatever was nearest,
  including the figure labelled "Out of the fight".
- **Standing and striking loses.** Third try, uncapped frame rate: I stood beside the Warden
  holding Strike and went from 52 to 0 in about 3.5 s.
- **Circling wins.** Fourth try: stick rotating slowly, Strike held, Step every 2.4 s, three
  berries. Lantern never under 50.
- The full-screen pale flash on a hit hides the hero for a moment (098, 101). Hollows are
  dark on dark and merge into one shape.
- When the ring breaks the ground turns to day at once. That is the clearest feedback in the
  game.

Whether three falls is the game being hard or me being slow and at 12 fps, I cannot say. A
person with thumbs should try it before anything is rebalanced.

## The meadow

Readable and playable by touch. One big Use button, a trust bar with a percentage, a state
chip, a line that says what just happened, and standing still is rewarded, which suits a
phone. Faults: the two rings, the chip lagging the creature, berries lost at the edges of the
window, and the carried-over stick. Forgiving overall: I wasted both berries and was startled
once and still made a friend with an open hand.

## Timings

| What | Time |
|---|---|
| First evening, New story to the map | about 3.5 min of input |
| High Draught stages 1 and 2 | about 1.5 min |
| Warden Gale, try 1 (about 12 fps) | fell about 12 s after it appeared |
| Try 2 (about 12 fps) | fell after about 20 s |
| Try 3 (uncapped) | fell after about 14 s |
| Try 4 (uncapped, circling) | ring broken in about 40 to 45 s |
| Befriending Twigjack | about 50 s from arriving to "It trusts you" |
| Nest, plan to raised | about 15 s |
| Night at the hearth | about 40 s |

## Top ten for touch, ranked

1. **Make every panel fit a phone.** Pin the footer (as How to play and the fall page do),
   scroll only the body, show a fade or arrow when there is more. Hearthstone, Gear, Plans,
   keeper card, and the title's Settings button.
2. **Warden's ground: make held Strike prefer the Warden,** never the "Out of the fight"
   figure, and make "Round 1 of 2" and the bar's movement readable at arm's length. Then have
   a person with thumbs judge the damage rate.
3. **Widen interact reach** so that touching a thing is enough, in every way of moving.
4. **Keep world things out from under controls.** Move or fade Plans/Ledger and the cluster
   when a sign, exit marker, Hollow or Warden is behind them; keep the Warden below the top
   strips.
5. **Fix the tap-to-walk hold leak** (bug 2), and decide one rule for gathering: hold
   everywhere or tap everywhere.
6. **Tablet: keep touch sizes in panels** (44 px floor), scale the fixed stick with Strike,
   bring Plans/Ledger within reach of a thumb.
7. **Befriend: one ring, chip in step with the creature,** do not spend a berry during
   "Get ready", and drop any held input on arriving.
8. **Homecoming: put "What to do next" above the fold.**
9. **Words match the button.** Prompts and How to play name the verb on the button; no "1"
   on the blessing, no "Use" chip beside "Turn the page"; "Begin" instead of "Close the
   chapter"; "meadow" vs "hearth".
10. **Move Touch to the top of Settings on a touch device,** and add a one-line cue that the
    panel scrolls. Bigger map stops (27 px now) and keeper chip (32 px) while there.

## Against what `touch-arpg.md` intended

- Three ways of moving, left-handed, opacity, buzz, verbs on the Use button, hold ring, Eat
  count, multi-touch: all present and working as described.
- Sizes match its table (Strike 82, Use 63, Step/Eat/blessing 55, Pause 48 at 844×390).
- "On arriving, a tap uses what is in reach (hold-prompts are held for the player)": true,
  and it is why tap and stick teach different gather rules. The leak in bug 2 is the other
  side of it.
- "Befriend falls back to the free stick": true, unannounced; I only noticed after reading.
- Its request 6 (the "(1)" in the bramble hint) is done in the hint; the badge on the button
  still says 1.
- Its request 2 (Touch section placed after Comfort) leaves Touch last on a phone.
- Its unit test says cluster buttons are at least 48 px at 1180×820. That holds for the
  cluster. The panels at that size are outside its lane and are where the small buttons are.
- It did not cover: panels on a phone, the Warden, the meadow. Most of this report is there.

## Requests

None for code from this lane. The top ten above is for the PM to assign.
