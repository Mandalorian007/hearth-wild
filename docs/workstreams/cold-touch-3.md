# cold-touch-3: a first-time player, touch only, 844×390 and 667×375

Branch `ws/cold-touch-3`, cut from local `main` at `8826ef4`. This file is the only change.

## What this was, and what it was not

**Emulation, not a phone.** A production build (`pnpm build` passed, "check-dist: ok, no dev
routes") served by `vite preview`, driven in headless Chromium with WebGPU, a touch context
(`hasTouch`, `isMobile`, device scale 2) and real touch events through CDP (two fingers at
once where a person would use two thumbs). No keyboard, no mouse, no dev routes, no `window`
hooks, no save editing. Before playing I read only `CLAUDE.md` and my brief. `cold-touch.md`
was read after playing.

It cannot show: thumb reach and comfort, what a thumb hides, latency, haptics, Safari or
Android browser chrome, notches, phone frame rate, sound.

Limits of my own:

- I act, take a picture, read it, act again. For fights I used a small loop that reads the
  screenshot and steers toward the nearest cold shape while holding Strike, with Step and Eat on
  simple rules. It is a poor player: it does not dodge, and it sometimes stands still. Every
  judgement about difficulty below carries that caveat.
- The browser session crashed once (my driver's fault, not the game's) in the middle of the
  second Warden attempt at 844×390. I started again from a fresh save at 667×375, left-handed.
  So the two sizes were not played to the same depth (see the table).
- `pnpm check` was not run: there is no code change.

Screenshots: `docs/design/screens/local/cold-touch-3/` (git-ignored). Numbers below are file
name prefixes (`019` is `019-*.png`). `001` to `083` are
844×390 right-handed; `100` to `200` and `203` to `208` are 667×375 (left-handed to `194`,
right-handed and tap-to-walk `195` to `200`); `201`, `202` are 844×390 left-handed.
Console: only the repeated warning `Calling [RenderPassEncoder "warm"].Draw with a vertex
count of 0 is unusual`; no errors.

## How far I got

| | 844×390 | 667×375 |
|---|---|---|
| Hand | Right (left-handed hearth layout looked at, `202`) | Left (right-handed hearth layout looked at, `197`) |
| First evening, map | Yes | Yes |
| High Draught stages 1, 2 | Yes | Yes |
| Warden Gale | Fell once, second try lost to the driver crash | Fell once, fell once more while idle, won the third |
| Meadow, Twigjack home | No | Yes |
| Nest, hearth level 2, Gale Step carried, Ledger, Gear, keeper card | Hearthstone and Gear only | Yes |
| Second region (Greenwake stage 1) | No | Entered, used Gale Step through brambles, broke 14 of 19 Hollows, fell |
| Pause, Settings, How to play, tap to walk | Settings, How to play | All |

Not reached: clearing a Greenwake stage, the sawmill, any gear, a second Warden.

## Findings, most serious first

### 1. With a save, the title's Settings button is off the screen

667×375: the title shows Continue, its chapter line, New story, How to play, and then the top
edge of a fourth button below the screen edge. Settings cannot be seen or reached; a drag does
not scroll (`203`, `204`). 844×390: the word "Settings" is half cut by the bottom edge (`201`).
On a fresh save (no Continue) all three buttons fit (`001`, `100`). Settings is still reachable
from Pause in play, so this is not a dead end, but the place a left-handed player would look
first is hidden exactly once they have a save. New story asks before wiping ("Keep my story"
is the gold button, `205`), which is right.

### 2. You must stand on a thing to use it, and the picture says otherwise

Both sizes, both hands, stick or fixed. Walk up to a ringed berry bush, the hearthstone or the
road sign until the keeper touches it: no button, no prompt. One more step so the keeper
stands on top of it (and hides it) and the button appears (`011` to `013`, `107`, `110`,
`142`, `143`, `178` then `179`). Tapping the thing itself does nothing with the stick. I lost
time to this at every new kind of object. Tap to walk hides the fault: tap the bush and the
keeper walks onto it (`200`).

### 3. The first Hollow: "Too far" while touching it, and it arrives under the buttons

- The first Hollow at the hearth walks in under the bottom-centre stack (the Strike prompt,
  "Pack full", Plans, Ledger) at both sizes (`014`, `112`, `113`).
- Holding Strike with the sprites overlapping gave "Too far. Step closer to the Hollow"; 3.5 s
  of holding did nothing (`019`, `114`, `115-667-toofar`). Once in range the keeper is hidden
  behind the taller Hollow (`022`).
- A tap on a button that wants a hold gives no sign that a hold is wanted beyond the small
  word "hold".

### 4. Warden Gale is a cliff after two stages that ask nothing

Stages 1 and 2 were cleared by holding Strike; the lantern stayed at 94 to 100 and I never
needed Step or Eat. In the Warden's ground:

- 844×390: 46 to 0 in about 4 s (`068`). 667×375: fell once fighting, once more while I was
  standing idle reading a screenshot, and won the third by pursuing with Strike held (ended at
  84 to 86 of 100, one berry eaten, about 30 s). Each dash took about 24.
- The Warden, its Hollows, a stag marked "Out of the fight" and the keeper pile into one heap.
  The "Out of the fight" label sits over the name tag and the keeper (`064`, `067`,
  `082-burst-4`, `082-burst-7`, `137-w3`, `137-w5`).
- Nothing in stages 1 and 2 teaches the thing the Warden needs (move out of the dash).

My fight loop is a bad player, so I do not claim the numbers are wrong. I do claim the first
two stages do not prepare a first-timer for the third.

### 5. A thumb already on Step dismisses the fall report unseen

844×390, right-handed: I tapped Step a moment after the lantern went out; the tap landed on
"Back to the hearth", which sits where Step and Strike are. I never saw "You fell on the
road" on that run and woke at the hearth not knowing why (`068`, `069-step`). At 667×375
left-handed the button is on the stick side and I read the report, which is clear and kind
(`139`, `140`, `191`). The new "The lantern gutters..." beat (`190`) helps; the report still
needs a short delay before its button takes a tap, or a button away from the thumbs.

### 6. Berries are healing and the offer to a creature, and nothing says so before the meadow

The pack chip says "heals you". In the meadow the same berries become "Berries to offer 3"
and the Strike-place button becomes Use. I tapped Use as I would Strike and spent all three
("Its mouth is full"). Tapping Use while it looked away gave "Trust +1", against the advice to
stand still. It still came home on an "open hand" (`150` to `157`). Forgiving, but I did not
understand why it worked.

### 7. After the Warden falls, the freed creature just stands there

A grey Twigjack stands in the lit field with no prompt. The only cue is the gold pointer to
the exit sign (`148-bot-end`, `149`). I walked to the creature first and nothing happened.

### 8. The Greenwake's first stage is a second jump

19 Hollows, some that hit from range, thorn rings that hold you. With four berries my loop
fell in about 50 s with 5 left (`189-gw-19`, `189-gw-44`, `190`). The loop parked the keeper in
a corner, so discount this heavily. What I can say from the pictures:

- At 667×375 left-handed two tall Hollows stood under and beside the Pause button (`189-gw-19`,
  `189-gw-44`), and the keeper fought on the spot where the free stick is drawn.
- Two buttons side by side are called "Step" and (by the hint) "Gale Step" (`183`). The hint
  says "tap its picture", which worked, and the dash did cross brambles (`186`).
- The "In brambles" chip is clear (`185`).

### 9. Things under controls

- 667×375 left-handed: the next gold marker under Pause (`123-667`); Pause sits mid-right
  below the hearth card, inside the stick thumb's area, with the pack chip under it (`116`,
  `162`, `165`); the store building sits under Pause and the pack chip (`116`); the free stick
  drawn over Twigjack (`148-bot-33`); the keeper starts a stage beside Eat and Step (`121`);
  the bottom hint and the dialogue line stack beside Step (`137-w0`).
- 844×390: a Hollow where the left stick lives (`043`); marker, sign or log under the bottom
  banner or Step (`040`, `045`); the ringed road sign partly behind Ledger.
- Tap to walk: its "Tap the ground to walk" hint is cut off by the Open prompt (`197`).
- 844×390 has dark bars each side; Pause and half of Strike sit in a bar (`202`).

### 10. Plans

- 667×375: the Sawmill card is cut by the right edge ("Stone 0 of 6", text clipped) (`160`).
- Setting a plan down: the ghost first appears on a bad spot with "Keep the road clear." and
  "Tap Plans to put the plan away". Nothing says that walking moves it. Once it fits, "It
  fits here / Tap Set to set the plan down" is clear (`161`, `162`), and the build with
  "Twigjack is on it: about 17 s left. It finishes without you" and Hold Help is very good
  (`163`, `164`).

### 11. Words

- "keeper" is the player ("Turn back, keeper") and also the creatures ("Opens when a keeper
  comes home", "One keeper home"). The map does define it for creatures (`079`).
- How to play says "Hold Use"; the button says Light, Pick, Open, Read, Gather, Set or Help
  (`101`, `102`). Prompts in play do name the button.
- "blight" in the first berry goal is not explained. "Light N" on the road is not explained
  until a report.
- The dusk line "Most work stops. Rest at the hearthstone" shows next to the goal "Take the
  road to the High Draught" (`024`, `116`).
- The hearthstone footer "The keepers eat, sleep and wake. Your flame is full again." shows
  without resting (`072`).
- The map says "An empty slot. Set a blessing at the hearthstone" when the only blessing is
  already carried (`180-667-map`).
- After a fall the report says "The sawmill plan needs 4 wood more" and the goal chip says
  "Open the hearth ledger", which I had already done (`191`, `192`).
- Gear needs Fibre; nothing says where Fibre comes from, and the reeds at the hearth give no
  prompt (`077`, `206`). "Mastery" on the keeper card is a bar with no words (`208`).
- "Read" uses the same door picture as "Open".

### 12. Smaller things

- The goal flips between "Break the Hollows · N left" and "Follow the gold marker".
- Hint banners stay after the enemy they describe is gone.
- The gold triangle that points to the goal first read as the way I was facing.
- Hollows appear on top of the keeper at a marker (`184`).
- Lantern numbers and the berry count are very small at 667×375.
- Story buttons move up and down between pages; "Skip" is small.
- Gathering finishes in under a second; walking feels slow next to it.

## What worked

Title and its confirmation; Settings with Touch first, three ways to move, opacity,
left-handed, buzz, and a "More below" cue (`103`, `194`); left-handed mirrors buttons, stick
and pack chip at both sizes and the prompt says "your right thumb" (`106`, `197`, `202`);
two-thumb play (stick plus held Strike) never missed a touch; the map with locked stops, day
cost and "Next: stage 1 of 3" (`079`, `119`, `180-667-map`); fall and homecoming reports with
"What to do next" above the fold; cleared stages stay cleared; the goal changes to "Pick
berries for your pack" when the pack is low (`141`, `173`); the land turning green when a
stage clears; "Twigjack needs a nest. Open your plans" with Plans lit (`159`); every panel I
opened at 667×375 had a pinned footer and "More below" (hearthstone `167`, Gear `206`, keeper
card `208`, Ledger `173`); tap to walk walks to a tapped bush and offers Pick (`200`); Pause is
four plain buttons (`193`).

## Against `cold-touch.md`

| Its finding | Now |
|---|---|
| Panels hide their own Close (hearthstone, Gear, Plans, keeper card) | **Fixed** at 667×375: footer pinned, "More below" shown (`167`, `206`, `208`). Hearthstone and Gear also seen at 844×390. |
| Title "Settings" cut by the bottom edge | **Not fixed**, and worse with a save at 667×375 (finding 1). |
| Interact reach tighter than the picture | **Not fixed** (finding 2). |
| First Hollow covered by the prompt stack; "Too far" beside it | **Not fixed** (finding 3). |
| Plans cut off on the right at 667×375 | **Not fixed** (`160`). |
| Homecoming hides "What to do next" under the footer | **Fixed** (`139`, `191`). |
| No moment of falling shown | **Fixed**: "The lantern gutters..." (`190`). |
| Touch is the last section of Settings, no scroll cue | **Fixed** (`194`). |
| Blessing button badge says "1" | **Fixed**: no badge (`183`). |
| "Close the chapter" to begin a chapter | **Fixed**: "Begin" (`181-667-gw`). |
| "Pick berries in the meadow" meaning the hearth | **Fixed**: "Pick berries for your pack" (`174`). |
| Prompts say "Hold Use" where the button says Gather | **Fixed** in prompts ("Hold Pick to pick berries", `175`). **Not fixed** in How to play. |
| "Something is in the way" with no reason | **Better**: "Keep the road clear." names it (`161`). Still no hint that walking moves the ghost. |
| Toasts cover the goal chip and store chips | **Not seen**: toasts sat beside the keeper chip (`165`, `192`). |
| Road sign and exit markers under controls | **Partly**: still happens (finding 9). |
| Warden: heap of figures, "Out of the fight" confusion, standing loses | **Not fixed** as far as I can see (finding 4). I could not tell from stills whether held Strike still picks the "Out of the fight" figure. |
| Side bars at 844×390 | Unchanged. |
| Tap-to-walk hold leak on an emptied bush | Not retested. |
| Held stick startles the creature on arriving in the meadow | Not retested (my stick was up). |
| Befriend chip lags the creature; two rings; "Use" still shown after | Not checked closely. |
| One swipe that did not scroll | Not seen; every drag scrolled. |
| "Use" chip beside "Turn the page" | Not noticed; not checked on purpose. |
| Tablet (1180×820) findings | Outside this brief. |
| Map stops 27 px, keeper chip 32 px | Not measured. Both took a tap first time. |

## Verified myself, and assumed

Verified by playing under emulation: everything in "Findings" and "What worked", at the size
and hand stated. Assumed, not verified: that a person's thumbs would rest where I say (the
fall-report tap, the Pause position), that the fights are as hard for a person as for my loop,
anything about frame rate (not measured), and the 844×390 game past the first Warden attempt.

## Proposed decisions

1. Title menu must fit four buttons at 667×375 and 844×390 (smaller gaps, or two columns, or
   Settings and How to play side by side).
2. Interact reach: touching counts. One rule for stick and tap to walk.
3. Reports take no tap for the first second or so, on every screen that follows a fight.
4. Stage 1 or 2 of the High Draught teaches the dodge with one slow dash, before the Warden.
5. Say once, before the first meadow, that berries are also what you offer.
6. In fights, world things that matter (Hollows, markers, exit sign) fade or shift the control
   they are under; Pause at 667×375 moves out of the thumb's area to the top corner.

## Requests

None for code from this lane. For whoever owns each area: title layout (finding 1), interact
reach (2), first Hollow placement and Strike reach (3), Warden readability and teaching (4),
report input delay (5), befriend copy (6), a prompt on the freed creature (7), Plans card
width at 667 (10), How to play wording (11). A person with a phone should judge findings 4, 5
and 8 before anything is rebalanced.
