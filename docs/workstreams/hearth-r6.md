# hearth-r6 log

Branch `ws/hearth-r6`. Brief: `docs/workstreams/_round6.md`, lane hearth-r6.

## Item 0: the input table (written before any code)

One model: an input means the same thing at the hearth and on the road. Where the hearth has a
verb the road lacks (Plans, Ledger, placement), it sits on an input the road leaves free.

| Verb | Keys | Mouse | Pad | Touch | Road | Hearth |
| --- | --- | --- | --- | --- | --- | --- |
| Move | WASD, arrows | - | left stick, D-pad | left stick | walk | walk |
| Use (tap or hold) | E | - | A | Use button | gather, shrine, exit | light, gather, haul, help, greet, open |
| Strike | J | left button | X | Strike button, tap a Hollow | 3-hit combo | the same combo (same rule, same numbers) |
| Sidestep | Space | - | B | Sidestep button | dash with no-harm frames | the same dash |
| Blessing 1..4 | 1 2 3 4 | - | LB RB LT RT | slot pictures | cast, cooldown | cast, same cooldown, costs nothing |
| Eat | Q | - | Y | Eat button | berries or tonic, flame back | a practice bite: same eating, pack not spent |
| Plans | B | Plans button | R3 (was Y) | Plans button | - | open plans, or put a carried plan away |
| Ledger | Tab | Ledger button | Select | Ledger button | - | open ledger |
| Pause | Esc | - | Start | Pause button | pause | pause |
| Set a plan down (placement only) | E, Enter | click the spot | A | Use button, tap the spot | - | place (a cold spot asks once first) |
| Put a plan away (placement only) | B, Backspace | Plans button | R3 | Plans button | - | back in the plans |

### Clashes found and how each is resolved

1. **Pad Y was both Eat (road) and Plans (hearth).** Y is Eat everywhere now. Plans moves to R3
   (right stick click), which nothing else uses. The binding lives in the hearth's own input
   context, so it is changed here; the pad glyph table (`ui/kit.ts`) is gamepad-r6's: see Requests.
2. **Space was both Sidestep (road) and "confirm" (set a plan down).** In placement Space no
   longer sets the plan down. Enter, E, pad A, a click and touch Use do.
3. **Pad B was both Sidestep and "cancel" (put the plan away).** In placement pad B no longer
   puts the plan away. The Plans input does (B key, R3, Plans button), and Backspace.
4. **Strike (J, click, pad X) used to set a plan down.** A click still does, because a click on a
   spot is pointing, not fighting (item 6 makes it place where you point). J and pad X do not.
5. **Fighting inputs while a plan is carried.** Hands are full: Strike (J, X, touch Strike),
   Sidestep, every blessing and Eat do nothing, and one line says so: "Your hands are full. Set
   the plan down or put it away first." They never place, never cancel, never fire. The action
   bar dims while a plan is carried, so the screen says the same thing before a key is pressed.
6. **Plans and Ledger never fire from a fighting input**, and fighting inputs are not read while
   a panel is open (panels keep the engine's menu confirm and cancel, the same as the road's
   pause and shrine panels).
7. **Mouse left on a HUD button** (Plans, Ledger, a keeper chip) is not a swing: the existing
   strike block after a HUD press is kept.
8. **E and Enter**: E is Use everywhere. Enter is only a menu and placement key; it does nothing
   in the open world on either scene.

### Costs at home (proposed)

Nothing at the hearth costs flame, and nothing the road needs is spent:

- Blessings cast free; only their cooldown runs (the same cooldown as the road).
- Eat is a practice bite: the same lock, sound and picture as the road, the pack count does not
  change, and a line says so: "A practice bite. Nothing is used at home." With an empty pack the
  road's own "Nothing to eat" note shows.
- The practice figure gives no light and drops nothing (it cannot be farmed). It stands back up.
- Keepers and buildings cannot be hit: the hearth's fighting has only two possible targets, the
  practice figure and the night Hollow.

## What changed, by item

**0. The fighting kit at home.** `rules/hearth/practice.ts` wraps `rules/combat` (same rule,
same numbers; nothing copied): a small sim that holds the traveller, a straw Hollow that takes
hits and stands back up, and tonight's Hollow. The kit is refitted from the saved hearth each
time the HUD refreshes, so a blessing or a staff changed at home is what is tried next.
`scenes/combat-kit/` (new, shared) holds the action bar, the drawing of swings, casts and hit
numbers, and the event sounds; the hearth uses it and the road can adopt it (Requests). The
bar and the touch buttons are out whenever the hearthstone is lit; the straw Hollow stands by
the hearthstone once the first visit's teaching is over. Nothing is spent at home (see "Costs
at home"). How to play says it once (`shell.how.hearthBody`), and the prompt beside the straw
Hollow says what it is for.

**Touch layout (the player's second note).** The ring round Strike holds only what is always
there: Sidestep beside it, Eat above it, the blessings on the outer arc. Use is not in the
ring. It stands past the outer arc, towards the middle of the screen, bigger than the others,
gold, named for what it will do ("Open", "Pick", "Light"), and is there only while something
is at hand. Nothing else moves when it comes or goes, and the buttons are in the same places
at the hearth and on the road (tested). A button that cannot be used in a scene is absent:
before the hearthstone is lit only Pause shows.

| Situation | What shows | Checked |
| --- | --- | --- |
| Hearth, first visit, unlit | Pause only; Use when the stone is at hand | e2e (844, 932, 1180) |
| Hearth, lit, idle | Strike, Sidestep, Eat, carried blessings, Pause | e2e + screenshot (667, 844) |
| Hearth, a thing at hand | the same, plus Use in its own place with its verb | e2e + screenshot (667, 740, 844, 1180; both hands) |
| Hearth, plan in hand | fighting buttons dimmed and inert, same places; Use sets down | e2e + screenshot (844) |
| Hearth, night Hollow | as lit idle; held Strike turns to it and breaks it | e2e by keys; first Hollow by touch at 667 |
| Road, fight | the same buttons in the same places | e2e compares positions with the hearth (667, 844) |
| Road, gather mid-fight | Use appears in its place; Strike stays under the thumb | existing road touch tests pass; not screenshotted |
| Warden | as road fight | not looked at this round |
| Meadow (befriend) | its own offer buttons; Use always shown there | existing tests pass; unchanged |
| Panels open | no play buttons | existing tests pass |
| Left hand | mirrored; Pause stays top right | unit (all sizes) + e2e |
| 667×375, 740×360, 844×390, tablet | no two buttons touch, all at least 48 px | unit + e2e |

Eat stays on the inner arc beside Sidestep, not on the outer arc as the note first put it:
five buttons do not fit the outer arc at 667×375 with 8 px between them, and Eat is always
available, which is the rule the player gave for the inner ring.

**Reach by touching (cold-keys A(a), cold-touch B(a)).** One rule in `scenes/hearth/world.ts`
(`inReach`, `BODY`): a fixed thing is at hand when the traveller's drawn body is within 24
world px of its box, or within its old reach, whichever comes first. Keys, stick and
tap-to-walk all use it. Keepers keep their own reach (they walk). The prompt and the gold ring
come from the same spot, so they appear together.

**Pad Y (addition D).** Y is Eat at the hearth as on the road. Plans is R3 (button 11) in the
hearth's own bindings, because D-pad up is movement. The B key still opens Plans.

**1.** `raiseNest` and the day-at-home test now wait for `data-prompt="place"` (warm light and
fits), not `data-fits`. No other test presses Enter on `data-fits` alone.
**2.** Keeper chips are at least 44 px high under touch and under a coarse pointer.
**3.** Plan cards are one column when the panel is narrow; `.hw-live` no longer has its own
`max-height`/`overflow` (D-044).
**4.** "The store is in the way" is tested (e2e, with a screenshot).
**6.** A plan follows the pointer and a click sets it down there: tested (e2e).
**7.** The chip flicker: the night chip already holds through a flicker of the Hollow
(`nightHoldT`). A new e2e records every text the chip shows while a plan is taken up and put
away and the traveller walks, with a Hollow standing and a nest waiting: once it says the
Hollow it never says anything else. I did not reproduce the original report.
**9.** After an ending the sign still opens the map: tested (e2e).

**Cold-read fixes.** The hearthstone panel's Warmth bar uses the HUD's own fill; the rest line
sits before the buttons and says what resting does; "bench" is gone from the empty-slot line;
the gear card says where fibre comes from when fibre is what is missing; the dusk note says the
road stays open. On touch the prompt sits between the thumbs and wraps, so Use no longer cuts
it off.

**Road-lane requests for `ui/touch.ts` (merged on main, done here).** The button reads
"Sidestep". Eat dims while a berry works (`data-eating="1"` on the scene root, read
defensively; the hearth publishes it too). Pause gives way to the thumb buttons: up to 5 px
higher, else along past the button it would touch (`pausePlace(view, frame, size, avoid)`);
unit-tested at eight sizes, both hands, and by e2e with all four blessing buttons shown. "Too
far" shows only when a swing at tonight's Hollow fell short of `FOE_REACH` and clears the
moment the traveller is inside it (existing keys test, new touch test at 667×375).

### Late requests (road and meadow lanes, through the PM)

- **Road:** the base move reads "Sidestep" on its button; Eat dims while a berry works (the
  hearth publishes `data-eating="1"`, the road's is read if present); Pause steps aside so no
  two buttons touch at any size, either hand, with four blessings (unit and e2e); "Too far"
  comes from the shared kit, so it cannot show while the drawn arc touches.
- **Meadow:** the button reads "Offer" there, lit or dim (unit-tested); it stands in Use's own
  place (Strike's place is empty in a meadow); the dim-paper rule (40%, no gold, no glow
  without `data-live`) is now in `ui/touch.ts` as well, same selector, so the copy in the
  meadow's scene CSS can go. The meadow's own e2e is on main, not on this base: not run here.
- **Found by the gates:** a plan chosen with the mouse jumped from under the pointer to the
  traveller's feet on the next key, so Enter could set down a place that was not the one
  shown (or refuse a place that was shown as fitting). Now a key that is not a step leaves the
  plan where it is shown, and the click that chose the plan in the panel does not move it
  (e2e: the pointer test runs with a click and with Enter).
- **Tests made sturdy:** the free stick's walk and run paces are read over a stretch of road
  (the published place is rounded to 10); the stick's tap on a Hollow steps a measured
  distance when the Hollow is on the thumb's side, and no longer runs to the road's start.

## Not done, and why

- **Pause in a top corner at small sizes.** No top corner is free on both scenes (goal and
  flame left, day and level right, the road's boss bar in the middle). Pause now moves aside
  instead. A HUD-owned Pause slot is a request.
- **5. Bench tap and hold.** Left alone on the PM's word: the bench is rebuilt next round.
- **8. Cold read of days 1 to 3.** Only what the two cold readers reported was fixed; I did not
  do a fresh full read at both sizes.
- **Four real blessings on touch.** The overlap test shows the three unused blessing buttons
  by hand (their places are fixed); it does not play with four keepers home.
- **A touch on Strike with a plan in hand** does nothing (right) but does not always raise the
  "hands are full" line (Sidestep, Eat and the blessings do). The dimmed buttons say it.
- **A click shorter than one frame** is not seen by placement (the pointer is read once a
  frame). Not noticed by hand; seen under heavy machine load in e2e. The test holds the press
  for three frames.
- `docs/how-to-play.md`, `ui/panels.ts`, `game/actions.ts`, pad glyphs: not mine (Requests).

## Verified, and assumed

Verified by e2e in headless Chromium with touch emulation, and by reading screenshots in
`docs/design/screens/local/hearth-r6/`: every verb at the hearth by keys and by touch; button
places equal at hearth and road; no overlap at 667×375, 740×360, 844×390, 1180×820, either
hand; first Hollow at home by touch at 667×375.

Assumed: a real phone (emulation is not a phone: thumb reach, safe areas and notches were not
tried); a real gamepad (R3 for Plans and Y for Eat are bound in the hearth's input context and
unit-typed, but I pressed no pad, and the pad spec is another lane's); sounds (the same event
table as the road is called; I did not listen); 60 fps on an integrated GPU (no per-frame
allocation was added on purpose, not profiled).

Gates, last run on this branch: `pnpm check` green (typecheck, lint, boundaries, public;
50 unit files, 1054 tests); `pnpm build` green (`check-dist: ok`); `hearth.spec.ts` and
`touch.spec.ts` with `--repeat-each=2`: 108 passed, 0 failed, 0 flaky. Earlier runs under
machine load failed on timing in tests (a press swallowed as a panel closes or in a dash, a
walk that stopped on a place that only fitted while turning, a speed read in rounded tens):
each was made to wait on state, and is listed above.

## Proposed decisions

1. **The input table above**: one meaning per input on both scenes.
2. **Pad: Y is Eat everywhere; Plans is R3.** Supersedes the pad part of D-015.
3. **Practice at home is free**: blessings cost nothing, a bite is not spent, the straw Hollow
   gives nothing.
4. **Hands full**: with a plan carried, fighting inputs do nothing and say so.
5. **Reach is touching**: a thing the traveller's body touches is in reach, one rule for keys,
   stick and tap-to-walk (`BODY`, 24 px).
6. **A carried plan follows the pointer**; a click sets it down there.
7. **Touch**: the inner ring is only what is always available (Sidestep, Eat); blessings on
   the outer arc; Use in its own fixed place outside both, only while something is at hand;
   its ground is walkable again 0.6 s after it goes; places never differ between scenes.
8. **The kit shows whenever the hearthstone is lit**, not only once teaching ends.
9. **Pause gives way** to the thumb buttons on short screens instead of overlapping them.
10. The touch layer's attribute is `data-arms` (`data-kit` is reserved by `check-dist`).

## Requests

- **road**: adopt `scenes/combat-kit/` (bar, draw, events) so the two scenes cannot drift;
  honour the touch keep-out's separate `use` box in the road HUD and the meadow.
- **art**: a real straw-Hollow sprite (the figure is drawn from existing parts, warm).
- **gamepad**: `game/actions.ts` `build` to pad button 11 and off Y; `ui/kit.ts` glyph for
  Plans (R3); the pad spec should press R3 for Plans and Y for Eat at the hearth.
- **shell (`ui/panels.ts`)**: How to play shows Y for Plans on a pad and "Use" for the touch
  cell; they should read R3 and the verb button ("Open, Pick, Light").
- **journey (`content/lines/journey.ts`)**: "You come home on Day {back}, or Day {fell} if you
  fall" reads as a riddle; and Warmth rising at homecoming (29 to 57 in the cold read) is not
  explained anywhere.
- **`content/lines/ui.ts`**: `ui.hearthstone.slotEmpty` and `ui.hearthstone.rest.hint` are no
  longer used by the hearthstone panel.
- **meadow (`scenes/befriend/index.ts`)**: the dim-paper Use rule is now in `ui/touch.ts`; the
  scene's copy can be removed. If the meadow's prompt glyph should also read "Offer", its
  chips need the `.hw-prompt` class (or say so, and the touch layer will scan them).
- **docs**: `docs/how-to-play.md` should say the fighting kit works at home and Plans is R3.
- **HUD**: a Pause slot owned by each scene's HUD at small sizes.
- Unused lines of mine left in place: `hearthScene.prompt.signTurnBack`, `hearthScene.place.walk`.
- **engine/input**: a pointer press that begins and ends inside one frame is lost to scenes
  that read `pointer.down` once a frame.
