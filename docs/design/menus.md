# Menus, place cards and the hearth screen

Round 8, lane design-r8c. Docs only: no game code changed. This is the design for D-056 (one card
per place, one menu) and the plan to build it. It sits on top of `docs/design/no-carry.md`
(D-053, D-054, D-055) and on what the craft-r7 branch built.

The player, in order:

1. "The situational items for see pet/check building/help with thing are tricky. Seeing what
   player has gear wise vs what can be crafted is confusing. Have a clean, clear, intuitive menu
   system."
2. "Pack contents menu on left side covers working pets details."
3. After finishing the game: "Overall upgrade clarity is still low menu wise."

Every choice below was judged as a first-time player on a phone who has read nothing.

## In short

- **One button, one word.** The gold button at anything at home says **Look**. It opens that
  place's card. It never spends, starts or carries anything. Holding is kept for two things only:
  gathering from a bush, tree, stone or reed, and lighting the hearthstone the first time.
- **One menu.** Esc, Start, or the Menu button at the top right of the screen, on every device, in
  every scene. Pages: **Gear, Hearth, Keepers, Plans**, then **How to play, Settings**. A page is
  there only once it works. Pause is this menu. The Plans and Ledger buttons, the B and Tab keys,
  pad Select and R3, and the touch pause button all go.
- **One frame.** Tabs on top (the selected tab is the title), Close at the top right, one
  scrolling body, buttons at the bottom right. Cards, questions and moments use the same frame
  without tabs.
- **One upgrade row.** Everything that can get better (gear, buildings, the hearth, blessing
  slots, keepers) is shown with the same row: what it is now, what the next step gives, what it
  costs, and either one button (**Start it**) or one line saying what is missing and where to get
  it. A line under the tabs says what is ready right now.
- **Gear: have and can make are two boxes.** "You wear" has no buttons. "Can be made" has the
  rows with buttons. Starting a piece from the menu is allowed: the traveller asks, a keeper makes.
- **The hearth screen has a fixed place for each thing** and no two of them can touch. The pack
  chip leaves the hearth screen; its count rides on the Eat control. Keepers become a row of
  faces on a phone.

## 1. How it is now

Played on two builds: the round 8 base (`pm/merge-hearth` at `642146f`) and the craft-r7 branch
(not merged, played from an archive copy). Sizes: 667×375 with touch, 1280×720 with keys. The pad
was read from `game/actions.ts` and `tests/e2e/gamepad.spec.ts`, not played by hand. Screenshots
are in `docs/design/screens/local/design-r8c/` (git-ignored): `base/` and `r7/`, `phone-*.png`
and `desk-*.png`, and `r7/hud/` for the hearth screen.

### Panels and pages

| Panel | Opened by | Closed by | What is in it | Foot buttons |
|---|---|---|---|---|
| Title | Start of the game | Choosing | New story or Continue, How to play, Settings, edition | none |
| Paused | Esc, pad Start, touch pause button (48 px, right side under the hearth level box) | Esc, Start, Resume. No Close button, no foot | Resume, Settings, How to play, Walk home to the hearth (road only), Close the book | none: a narrow list |
| Settings | Title, Paused | Close, Esc, pad B | Sound, Comfort, Touch | Reset story, Close |
| How to play | Title, Paused | Close, Esc, B | The rule, the hearth, the road, the meadow, a controls table | Close |
| Plans | B key, pad R3, touch Plans button, the ledger's foot | Close, Esc, B | "Set it down" (new buildings), "Make it better" (upgrades), "Move a building", "Going up" with "Take it back up" | Close |
| The hearth ledger | Tab key, pad Select, touch Ledger button | Close, Esc, B | A table: keeper, doing, state, blessing, work pins (Auto or a job) | Plans, Close |
| Keeper card (title is the keeper's name) | Tap of the gold button at a keeper; a tap on its row in the keepers strip | Close, Esc, B | Blurb, doing and state, "What would help", nest, "Lends you …", tier, mastery bar, "Choose its work" pins | Close |
| The hearthstone | Gold button at the hearthstone | Close, Esc, B | "Choose which blessings you carry. You can only choose here.", carried slots (with "Unopened / Needs hearth level n"), "Waiting here, not carried", hearth level, warmth, a long "What warms it" text | Gear from the hearth, Rest until morning, Close: three buttons |
| Gear from the hearth (base) | Gold button at a bench ("Ask"); the hearthstone's foot | Close, Esc, B | One row per piece: "Now: … / Next: …", "Ask for it" on every row, working or not | Close |
| Your gear (craft-r7) | A tap at a bench ("See"); the hearthstone's foot | Close, Esc, B | One row per piece: "Untempered staff → Bound staff", "Strike hits for 14, was 12", need chips, "Start it" or a why-not line, or a making line | Close |
| The store | Gold button at the store, when it does not mean something else | Close, Esc, B | Stock, supper line, pack rows with "Pack one" and "Put one back" | Fill the pack, Close |
| The road to the Ringwright (map) | Gold button at the road sign ("Read") | Back to the hearth, Esc, B | Regions, "You carry" chips, Set out | Set out, Back to the hearth |
| Questions ("Set out anyway?", reset, walk home) | Their buttons | An answer | Two answers | the answers |
| Moments (D-050) | Things won | "Carry on" | Picture, name, one line | Carry on |

### On the hearth screen

| Thing | Where at 667×375 touch | Where at 1280×720 keys | Opens |
|---|---|---|---|
| Objective chip | Top left | Top left | nothing |
| Gear chip "Bound staff: ready in about 2 minutes" (craft-r7) | Under the objective | Under the objective | nothing |
| "In the store" chips | Under that, wraps to two rows from four goods | One row | nothing |
| Keepers strip: one row per keeper, name and doing | Left, under the stock; two columns from four keepers | Left, one column | A tap opens the keeper card (touch and mouse only) |
| Note | Right of the keepers | Right of the keepers | nothing |
| Clock "Day 1 · Day" | Top right | Top right | nothing |
| Hearth level and warmth | Top right, under the clock | Top right | nothing |
| Pause button | Right, under the level box | not shown | Paused |
| Plans, Ledger buttons | Bottom centre | Bottom left, with key names | Plans, the ledger |
| Prompt and its hint | Bottom centre, above those buttons | Bottom centre | nothing |
| Fight bar: Strike, Sidestep, blessings (with "Not open" slots) | Touch buttons at the right | Bottom centre | practice |
| Pack chip "Pack 3 of 4 · heals you" | Left at 46% of the height | Bottom right | Eat |

### The gold button at home: every verb

The word on the touch button is cut from the prompt by a pattern, so each prompt makes its own
word. Measured by standing at each place.

| Place | Prompt today | Button word | Press | What decides it |
|---|---|---|---|---|
| Hearthstone, unlit | Hold to light the hearthstone | Light | hold | first minute |
| Hearthstone | Tap Open to open the hearthstone | Open | tap | always after that |
| Store | Tap Fill to fill your pack from the store | Fill | tap | pack not full and food in the store |
| Store | Press to give Twigjack supper from your pack | (give) | tap | a keeper is hungry and you hold food |
| Store | Open the store | Open | tap | neither of the above |
| Road sign | Tap Read to read the road sign | Read | tap | always; goes straight to the map |
| Bush, tree, stone, reed | Hold Pick to pick berries | Pick | hold | has goods left |
| Keeper | Hold Greet to greet Twigjack, or press for its card | Greet | hold or tap | hold is a picture only; tap opens the card |
| Building site | Hold Help to help build | Help | hold | a plan is going up |
| Bench (craft-r7) | Hold Make to make your bound staff | Make | hold; a tap opens Your gear | a piece can be started here |
| Bench (craft-r7) | Tap See to see your gear | See | tap | nothing can be started here |
| Bench (base) | Tap Ask to ask for gear | Ask | tap | no piece in the making |
| Bench (base) | Hold to help Twigjack make your gear | Help | hold | a piece is in the making |
| Building with goods waiting | Press to carry 4 wood to the store | Carry | tap | goods wait; hint adds "press again to ask for gear" |
| Building next to its keeper | whichever is nearer wins, with a handicap on the keeper | Greet or the bench word | | where your feet are |
| Straw Hollow | A straw Hollow, for practice. Strike with Strike | none | | always |

### What is wrong, worst first

1. **One button, eleven words.** Open, Fill, Read, See, Ask, Make, Greet, Help, Pick, Carry,
   Light, and the store's "give". A player cannot learn what the gold button does.
2. **The same place answers differently from one visit to the next.** The store has three
   meanings. A bench means Make, See, Ask, Help or Carry by what happens to be going on.
   Standing at the garden bed with its keeper beside it offers the keeper, not the bed.
3. **Two gestures hide on one button.** At a keeper, hold greets and tap opens a card. At a
   craft-r7 bench, hold spends goods and tap opens a panel. Nothing on screen says a tap does
   something else, and the hold is the one that costs.
4. **Have and can make are one row.** "Untempered staff → Bound staff, Strike hits for 14, was
   12" reads as if the bound staff is already held. The base build is worse: "Ask for it" shows
   on rows that cannot work.
5. **Gear can only be reached by walking.** A bench, or the third button at the foot of the
   hearthstone. There is no key and no HUD button for it.
6. **Upgrades are in four places with four layouts.** Gear in the gear panel. Buildings under
   "Make it better" in Plans, away from the building itself. The hearth's level in the
   hearthstone, with a paragraph instead of a next step. Blessing slots as "Unopened" boxes.
   A keeper's mastery on its card. No one place says what can be improved now.
7. **The pack chip covers a keeper.** On a right-handed phone the chip sits on the keepers strip
   as soon as two keepers are home (numbers in section 6).
8. **Pause is a different shape.** No foot, no Close, a narrow list; every other panel has both.
9. **Esc means two things at home.** In play it opens Paused; in a panel it closes the panel.
   That is fine as a rule ("Esc closes the top thing, or opens the menu") but nothing says so.
10. **Work pins are in two places** (the ledger and the keeper card) with different looks.
11. **Buttons move with the device.** Plans and Ledger are bottom centre on touch and bottom
    left on keys. The pack is mid left on touch and bottom right on keys.
12. **Things show before they work** (D-054): the tonics row, "Not open" bar slots, "Unopened"
    blessing slots, "Ask for it" buttons, Plans and Ledger before there is a plan or a keeper.
13. **Three foot buttons on a phone** in the hearthstone panel, one of them a door to another
    panel.
14. **The ledger's Plans button and the hearthstone's gear button are side doors.** Each page is
    reachable from one odd place and no other.

## 2. One menu

### How it opens

| Device | Opens and closes the menu | Shown as |
|---|---|---|
| Keys | Esc | "Esc Menu" on the Menu button |
| Pad | Start | The Start glyph on the Menu button |
| Touch, mouse | The Menu button, top right corner of the screen, 48 px | A book picture and "Menu" |

The Menu button is in the same corner on every device and in every scene that has a menu (hearth
and road). It replaces the touch pause button. When something is ready (see "Ready now" below),
or the objective chip points at a page, the button wears a gold dot.

Rule for Esc, pad B and Close, everywhere: **it closes the top thing.** With nothing open, Esc and
Start open the menu. Pad B with nothing open is still Sidestep. The deepest the player can ever
be is menu, then a card, then a question.

What goes away:

| Today | Becomes |
|---|---|
| Plans button and Ledger button on the hearth screen | Pages in the menu |
| B key and pad R3 (Plans), Tab key and pad Select (Ledger) as openers | Unbound in play. Inside the menu, Tab moves to the next page |
| Touch pause button | The Menu button |
| "Paused" list | The menu itself. "Resume" is Close |
| Hearthstone foot button "Gear from the hearth" | The Gear page |
| Ledger foot button "Plans" | The Plans page |
| Keeper rows on the hearth screen opening a keeper card | They open that keeper's place card |

### The frame

Every panel in the game is this frame.

- **Top row: tabs, then Close at the top right.** The selected tab is the page's title: bigger,
  gold underline. Each tab is a picture and a word. If the row does not fit (large text on a
  phone), tabs that are not selected drop their word and keep the picture; the selected tab
  always keeps its word. Close is always the last thing in the top row, 44 px on touch, and
  shows "Esc" or the B glyph beside it on keys and pad.
- **Second row, home menu only: "Ready now".** One line, one button (section 3).
- **Body.** One column that scrolls, with the "More below" cue from D-044.
- **Foot.** Only buttons that do something, the main one at the bottom right. With no button
  there is no foot. On keys and pad the foot's left end carries the hints; on touch there are no
  hints.
- **Without tabs** the top row is a plain title and Close. Place cards, questions and moments are
  this. A question has no Close: its safe answer is on Esc and pad B.

On a phone the frame fills the screen with an 8 px margin. From 900 px wide it is a centred sheet
880 px wide and at most 600 px tall. In between it fills the width to 880 and the height to 600.

### Moving between pages

| Device | Next and previous page | Inside a page |
|---|---|---|
| Keys | Tab and Shift+Tab, from anywhere in the menu. Left and Right when the focus is on the tab row | Arrows or WASD move, Enter or E presses, Esc closes |
| Pad | RB and LB, from anywhere in the menu (no fight input is read under a panel, so they are free) | D-pad or stick moves, A presses, B closes |
| Touch | Tap a tab. No swipe: the body scrolls and a sideways swipe would fight it | Tap |

Hints in the foot, keys: `Tab next page · Esc close`. Pad: `LB RB page · B close`.

Focus on opening goes to the first button in the body. If the page has none, to the selected
tab. Up from the first row goes to the tab row; Down from the tab row goes to the body.

### The pages

Order is fixed. Home pages are on the left in the order a player meets them; the two pages that
are always there are at the right end.

| Page | Appears (D-054) | Shows, top to bottom |
|---|---|---|
| **Gear** | Always | "You wear": the traveller, staff, cloak, pack, the blessings carried. "For the road: n of m". "Can be made": upgrade rows |
| **Hearth** | Once the hearthstone is lit | Hearth level upgrade row. Blessings: carried and waiting, with slot rows. Rest until morning |
| **Keepers** | With the first keeper home | One row per keeper: picture, name, what it is doing, how it is. Each row opens its place card |
| **Plans** | With the first plan | "Can be built": new buildings. "Can be made better": building upgrade rows. "Going up": sites |
| **How to play** | Always | Rows appear as they become true (no-carry.md) |
| **Settings** | Always | Sound, Comfort, Touch, then "The story": Close the book, Reset story |

A page that arrives does so as a moment (D-050, D-054): "A new page in your book: Keepers".

**Which page opens.** The first time ever: Gear. After that, the page last looked at in this
sitting, unless the objective chip points at a page ("Open your plans"): then that page, and its
tab wears a gold dot until looked at. On the road: always Gear.

### Elsewhere

| Scene | Menu |
|---|---|
| Hearth | All pages |
| Road | Gear (read only: what you wear, the pack, and "Being made at home" lines with no button), How to play, Settings. The Gear page's foot has "Walk home to the hearth", which asks its question first. The fight stops while the menu is open |
| Map | No menu. Esc and pad B are "Back to the hearth", as now. The map is one step from home and has its own two buttons |
| Title | "How to play" and "Settings" open the same frame with those two pages. Close goes back to the title. No "The story" group there |
| Befriending, wardens | As the road |

"Close the book" and "Reset story" live in a last group on the Settings page, each behind its
question. They are rare and should not sit on the first page of anything.

## 3. Upgrades: one row for everything that gets better

### Everything that can be improved

| Thing | Steps | What a step gives (shown as a number or a plain effect) | Paid with | Where it is shown |
|---|---|---|---|---|
| Staff | 3 (strike 12, 14, 16, 19) | "Strike hits for 14" | Goods; made at the store's workbench, then by Kilnback at the forge | Gear page; the maker's place card |
| Cloak | 3 (flame 100, 120, 140, 160) | "Flame 120" | Goods; Tumblemoss at the garden bed | Gear page; the garden bed's card |
| Pack | 2 (holds 4, 6, 8) | "Pack holds 6" | Goods; the store at level 2, then Twigjack | Gear page; the store's card, then the sawmill's |
| Store | 2 (levels 2 and 3) | "Holds 160 of each good" (now 80, then 160, then 240) | Wood and stone; needs hearth level 3, then 4 | Plans page; the store's card |
| Garden bed, sawmill, still, quarry, forge | 1 each | "Makes 6 a day" (now 4; half as much again) | Goods; needs hearth level 3, 3, 4, 5, 6 | Plans page; that place's card |
| Dynamo | 1 | Twice the output | Ingots and stone; needs hearth level 7 | Plans page; its card |
| Nest, mending bench, trough | none | | | Their cards say nothing about levels |
| Hearth level | 2 to 8 | What the next level opens, by name: "Opens a second blessing slot", "Lets the sawmill be made better" | Not bought. Warmth: keepers at home, buildings and their levels, gear made, mastery, lights brought home | Hearth page, first row; the box at the top right of the hearth screen |
| Blessing slots | 2nd, 3rd, 4th at hearth level 2, 4, 6 | "Carry a second blessing" | Not bought. Hearth level | Hearth page, as the next step of the hearth level row and as one waiting-slot row |
| Keeper mastery | Steps by good work days | "Works faster. Its blessing grows stronger" | Not bought. Days of good work; the trough helps | That keeper's place card; a small bar on its Keepers row |
| Blessing tier | Follows mastery | The blessing's own number ("Gale step goes further") | Not bought | Hearth page, on the blessing; the keeper's place card |

Numbers in rows come from the rules (`GEAR`, `BUILDING_DEFS.levelMult`, `RANK_AT`, `SLOT_RANKS`),
never typed into lines. The yields above are examples of the form, not measured values.

### The upgrade row

One layout, used on the Gear page, the Plans page, the Hearth page and every place card. The
parts are always in this order and in the same place.

```text
+---------------------------------------------------------------------------------+
|[pic]  Bound staff                                    Strike hits for 14 (now 12)|
|       Costs  [wood 6 of 6]                                                      |
|       Made at the store's workbench. Ready in about 1 minute        [ Start it ]|
+---------------------------------------------------------------------------------+
```

1. **Picture and the name of the next step.** The name is what you will have, not what you have.
2. **What it gives, at the right:** the new number first, the old one in brackets: "Strike hits
   for 14 (now 12)". For an effect with no number, plain words: "Carry a second blessing".
3. **Costs:** one chip per good, "have of need". A chip with enough wears a gold tick. A chip
   that is short is plain ink with a hollow ring. Never frost, never red.
4. **One line:** who makes it and how long, in the time words from craft-r7 ("in about 1 minute",
   "by nightfall"). Never seconds.
5. **One button, or one line in the button's place.** Never both, never neither.

The button says **Start it** for every upgrade in the game. It is the truth for all of them: the
traveller starts it and leaves; a keeper or the bench does the work (D-049.5).

The five states, all in the same row shape:

| State | Line 3 | In the button's place |
|---|---|---|
| Ready | "Twigjack makes it. Ready in about 2 minutes" | **[ Start it ]** |
| Short of goods | "2 more ingots. Kilnback smelts them at the forge" | "Not yet" in plain ink, no button |
| Needs a hearth level | "Needs hearth level 3. Warmth 60 of 150" | "Not yet" |
| Being made | A gold bar, "Twigjack is on it. Ready in about 1 minute" | nothing; the row cannot be pressed |
| Earned, not bought (hearth level, slot, mastery) | A gold bar and what fills it: "Warmth 60 of 150. Each keeper at home and each building adds to it" | nothing |

A row that is short names **one** thing to do, the nearest: the good that is most short and where
it comes from (craft-r7's `gear.where.*` lines, extended to buildings). A row whose maker is not
home yet, or whose building is not set down, is **not shown** (D-054), with one exception so that
the player always has something to work toward: on each page, if no row at all can be shown, one
line stands in the box: "Nothing more can be made yet. New keepers bring new things to make."

A finished thing has no row. In "You wear" and on a place card a thing at its best says "As good
as it gets".

Rows are ordered: ready first, then being made, then short (nearest first), then needing a
hearth level.

### "Ready now"

The second row of the home menu, on every page, in the same place:

```text
+---------------------------------------------------------------------------------+
|Ready now: Bound staff, and 2 more                                              >|
+---------------------------------------------------------------------------------+
```

- It is one button. Pressing it goes to the first ready row (its page opens, the row takes the
  focus). Pages order ready rows first, so the others are right there or behind the next dot.
- Each tab wears a gold dot with a count when its page holds ready rows: "Gear 1", "Plans 2".
- With nothing ready it says what is nearest, and is still a button to that row:
  "Nearest: Bound staff, 2 more wood".
- With nothing to show at all (the first minutes), the row is not there.

### The five-second test

A first-time player opens the menu on its first page. Without moving, they can read:

- the line under the tabs: what is ready now, by name;
- the dots on the tabs: where the other ready things are, and how many;
- in "Can be made" just below: the next piece of gear, what it gives, what it costs, and a button
  or the one missing thing.

"What can I improve right now?" is answered by the "Ready now" line. "What should I work toward?"
is answered by the first row that has no button: it names one good and one place. The build must
keep this test as an e2e check on the words (section 8).

## 4. Gear: have and can make

The Gear page has two boxes with their own headings and a rule between them. Nothing in the first
box can be pressed. Everything that can be pressed is in the second.

**You wear.** The traveller's picture (the same drawing as in the world, wearing the pieces at
their current level), then one line per piece:

- "Untempered staff. Strike hits for 12"
- "Traveller's cloak. Flame 100" (flame is the bar that is your life on the road; the Gear page
  says so once, under the box: "Flame is how much harm you can take")
- "Pack. Holds 4. For the road: 3 of 4" (D-053: the road sign fills it)
- "Blessings carried: Gale step, Root snare" with their pictures, once a keeper lends one. Not a
  button here; they are chosen on the Hearth page.

**Can be made.** Upgrade rows (section 3), one per piece that has a next step whose maker is
home. While a piece is being made its row stays, in the "being made" state, at the top.

**Ordering from the menu is allowed.** The pitch is a hearth the creatures run; the traveller
asks and goes. Walking to a bench to press a button adds an errand and nothing else, and craft-r7
already starts a piece from the gear panel wherever it is opened. So "Start it" works from the
Gear page anywhere at home, and the same row with the same button is on the maker's place card
for the player who walks there. The world still shows it: the keeper walks to the bench, the
bench glows, and the finished piece arrives as a moment. On the road the rows are replaced by
"Being made at home" lines with no button: nothing can be started from the road.

What goes: the bench's hold-to-make and tap-to-see double gesture, the "→" names that mix now
and next, the lead line "Start a piece and leave it…" (the button and the line under it say it),
and the heading "What you carry" (the traveller carries no goods under D-053; "You wear" is the
word).

## 5. One card per place

### The word

The prompt at every place at home is one sentence with one verb:

- "Press E to look at the sawmill" / "Tap Look to look at the sawmill"
- "… to look at Twigjack", "… the store", "… the hearthstone", "… the road sign", "… the site"

The button always reads **Look** with one picture (an eye). "Look" was chosen over "Open" (a
keeper is not opened), "Talk" (keepers do not talk) and "Use" (it promises a change). Look
promises that nothing is spent, which is true: every card's actions are buttons inside it.

Two holds remain, because they are work done with hands and the bar shows it: "Hold to pick
berries" (and wood, stone, fibre) at a wild spot, and "Hold to light the hearthstone" once.

### The card

A place is a building and the keeper who works there. Looking at either opens the same card.

Title: "{Keeper}'s {building}" ("Twigjack's sawmill"). With no keeper working there: "The
sawmill". A nest: "Twigjack's nest". A keeper with no building yet: "Twigjack".

Body, always in this order; a part with nothing to say is left out:

1. **Who works here.** The keeper's picture, name, what it is doing, how it is ("Fetching wood.
   Rested"). When it is greeted by a Look the keeper in the world turns and waves: the greeting
   is a picture now, not a hold. If the keeper has two or more kinds of work: "Its work:" and
   the pins (Auto, then each job), here and nowhere else.
2. **What it makes.** "Makes wood. About 6 a day. It goes straight to the store" (D-055). Then
   any gear rows made here, as upgrade rows with "Start it".
3. **What it needs.** Only when something is stopping it: "Stopped: the store is full of wood",
   "Twigjack has no nest. Open Plans to set one down".
4. **Level.** "Level 1 of 2", then the upgrade row for the next level. At the top: "As good as
   it gets".
5. **What the keeper lends and learns.** "Lends you Gale step" and its mastery row (an earned
   upgrade row).

Foot: the player's few actions, each present only when it works.

| Button | When | Does |
|---|---|---|
| **Move it** | Any building that stands (D-049) | Closes the card and starts placing, free |
| **Help raise it** | A site | Closes the card; the traveller works on the site until it is done or the player moves. One press, not a hold |
| **Take it back up** | A site | Asks, then gives the goods back |
| **Start it** | In the body, on a ready row | Starts the upgrade or the piece |

Close is at the top right, as everywhere.

### What each verb becomes

| Today | Becomes |
|---|---|
| Open the hearthstone | Look. Opens the menu at the Hearth page |
| Hold to light the hearthstone | Stays, once |
| Fill your pack from the store | Gone (D-053: the road sign packs the pack) |
| Give supper from your pack | Gone (D-053: keepers eat from the store) |
| Open the store | Look. The store's card |
| Read the road sign | Look. Opens the map. Before a road is open the sign has no prompt, only its line |
| Hold to pick | Stays |
| Hold to greet a keeper, tap for its card | Look. The place card; the keeper waves |
| Hold to help build | Look, then "Help raise it" on the site's card |
| Hold to make gear, tap to see gear (craft-r7) | Look. The place card, with the gear row and "Start it" |
| Ask for gear, hold to help make gear (base) | Gone with the base gear panel |
| Carry goods to the store | Gone (D-055) |
| Practice at the straw Hollow | Stays: it is not the gold button |

"Nearest wins" stops mattering between a building and its keeper: both open the same card. The
keeper's handicap in `world.ts` can go.

### The special places

- **Hearthstone.** Not a card: Look opens the menu at Hearth. Blessings can then be chosen from
  the menu anywhere at home. The old lead "You can only choose here" goes; the rule that matters
  is "not on the road", and the road's Gear page shows them without buttons.
- **Store.** "The store". A list: "In the store" (each good, "12 of 80"), "Supper: enough for 3
  days", "For the road: 3 of 4. The road sign packs it". Then its level row and any pack row. No
  pack buttons (D-053). Foot: Move it.
- **Road sign.** Look opens the map. It is the one Look that changes the screen; the prompt says
  "to look at the road sign" and the map's own title says where you are. The hint under the
  prompt stays: "Work at the hearth carries on while you are away".
- **A bench** is just its building. There is no bench spot any more.
- **A site.** "The sawmill, going up". "Twigjack is building it. Done in about 1 minute", the
  goods it took, and the foot buttons above.

### D-046

Kept whole. One control set; the gold verb button stays in its own place on touch; a card is a
panel, so no fight input is read under it. The verb button now shows one of three things at
home: Look, Pick (hold), Light (hold, once).

## 6. The hearth screen: a place for each thing

### What happens now

Measured on the craft-r7 build with a script that lays out the hearth screen at five sizes, with
0 to 6 keepers, the pack empty and full, right and left hand on touch, and checks every pair of
boxes (`docs/design/screens/local/design-r8c/hud.mjs`; results in `r7/hud/hits-*.txt`; pictures
`r7/hud/clean-667-k3.png` and `clean-667-k6.png`).

The pack chip is placed at "28 units from the left, 46% down" on touch (`ui/touch.ts`), which is
inside the column the keepers strip grows down.

| Size | Keepers | Pack chip over the keepers strip |
|---|---|---|
| 667×375, right hand | 0, 1 | none |
| | 2 | 89×3 px |
| | 3 | 89×34 px: the whole chip, on the third keeper's row |
| | 4 | 89×2 px (the strip has turned into two columns) |
| | 5, 6 | 89×34 px: the whole chip, on the third row |
| 740×360, right hand | 2: 88×8. 3: 88×34. 4: 88×7. 5, 6: 88×34 | |
| 844×390, right hand | 3, 5, 6: 91×34 | |
| Any of those, left hand | all | none (the chip moves to the right side) |
| 1180×820 touch | all | none |
| 1280×720 keys | all | none (the chip is at the bottom right) |

The same with the pack empty ("Pack empty") and full. So: on every phone held in the right hand,
from the third keeper on, the chip sits on a keeper's row and hides what that keeper is doing. In
the picture the third row reads "Pack 3 of 4 · heals you" over "…ing by the hearthstone".

Not measured: the pad, real phones (this is emulation), text sizes above 100%, and pairs that
involve the prompt while standing at a place.

Other things seen in the same pictures: the stock wraps to a second row from four goods and
pushes the keepers down; the pause button floats under the level box; Plans and Ledger sit under
the prompt at the bottom centre.

### Why it happens

Nothing owns a place. The left column grows down with the keepers; the pack chip is pinned by a
percentage; the touch buttons are pinned from the other side. Each was placed to miss what was
there that week.

### The layout

Seven things, each with one place that does not change with the device. Left hand on touch
mirrors the whole screen left to right (the stick and the columns swap sides together).

| Place | Thing | Rule |
|---|---|---|
| Top left, row 1 | **Objective chip** | One line, cut with "…" at the width of the left column |
| Top left, row 2 | **Stock** | One row, never wraps. Picture and number. The name shows when the good is new (a moment) and on the store's card. If seven goods do not fit, the gaps shrink, then the label "In the store" drops |
| Left, row 3 | **Keepers** | Below 600 px of height: one row of faces, 44 px each, up to six, each with a small mark (working, resting, needs something in gold). From 600 px: one row per keeper with name and what it is doing, up to six rows. Each opens its place card. The strip never becomes two columns |
| Left, row 4 | **News** | A box two lines tall, always that tall when shown: first the piece being made ("Bound staff: ready in about 2 minutes"), then the newest note. This is where the gear chip goes |
| Top right corner | **Menu button** | 48 px, the same on every device |
| Top right, left of the Menu button | **Hearth box** | Two lines: "Hearth level 2 · Day 1, day" and the warmth bar with "60 of 150". The clock joins it; there is no separate clock chip |
| Bottom centre | **Prompt**, its hint above it | Nothing else is at the bottom centre on touch. On keys and pad the fight bar is under it |

The left column is at most 300 px wide below 900 px of width, and 340 px from there.

What leaves the hearth screen:

- **The pack chip.** At home nothing in the pack can be spent ("Nothing you try at home is
  spent") and under D-053 the road sign fills it. So at home the pack is a count on the Eat
  control only: the badge on the touch Eat button, and "Q Eat 3" in the fight bar on keys and
  pad. "For the road: 3 of 4" is on the Gear page, the store's card and the map. On the road the
  same badge is the pack; the road's own chip is hearth-r8's to place by the same rule.
- **Plans and Ledger buttons.** Into the menu.
- **The pause button.** It is the Menu button.
- **The clock chip.** Into the hearth box.
- **"Not open" slots in the fight bar.** D-054: a slot is drawn when it works.

### The rule the build tests

Every box on the hearth screen carries `data-hud="<name>"`. Every touch control already carries
`data-touch`. The test collects every visible one and checks, for each pair:

- no two rectangles intersect, and there are at least 4 px between them;
- each is wholly inside the screen, 8 px from the edge;
- no keeper row or face is narrower or shorter than 44 px on touch.

At: 667×375, 740×360, 844×390 (touch, right and left hand), 1180×820 (touch), 1280×720 (keys,
and with a pad connected). With 0, 1, 2, 3, 4, 5 and 6 keepers. With and without: a prompt and
its hint (standing at the store), a piece being made, a note, all seven goods in the store. At
text size 100% and at the largest size on 667×375.

It reads sizes from the page, not from a list of pixel positions, so it keeps working when the
art changes.

## 7. Wireframes

Scale. Phone, 667×375: one character is 8 px wide and one line is 15 px tall, so the screen is 83
by 25. Desktop, 1280×720: the menu sheet is 880×600; one character is 12.8 px and one line 24 px,
so the sheet is 69 by 25 and the whole screen 100 by 30. A button is drawn one line tall for
room; on touch it is 44 px (three phone lines) and the body scrolls to make up for it.
`[x]` is a picture. `(1)` after a tab is its gold dot and count. `>>` marks where the focus
starts.

### Hearth screen, 667×375, touch, right hand, three keepers

```text
+---------------------------------------------------------------------------------+
| [>] Twigjack needs a nest. Open the menu       [Hearth level 2 · Day 1, day] [=]|
| [b]30 [w]40 [s]30 [f]20                       [###------  60 of 150       ] Menu|
| (T)   (U)   (P)                                                                 |
| work  rest  needs                                                               |
| Bound staff: ready in about 2 minutes                                           |
| Twigjack came home.                                                             |
|                                                      (Look)                     |
|                                                                                 |
|                                    (traveller)                                  |
|                                                                                 |
|                                                                          (Eat 3)|
|                                                                                 |
|                                                                                 |
|                     Work at the hearth carries on                               |
|   ( stick )         Tap Look to look at the store        (Sidestep)   ( Strike )|
|                                                                                 |
|                                                                                 |
+---------------------------------------------------------------------------------+
```

With six keepers the faces row is six wide (284 px) and nothing else moves. Left hand: the same,
mirrored.

### Hearth screen, 1280×720, keys, six keepers

```text
+--------------------------------------------------------------------------------------------------+
| [>] Twigjack needs a nest. Open the menu                      [Hearth level 2 · Day 1, day] [Esc]|
| In the store [b]30 [w]40 [s]30 [f]20 [o]4 [i]2 [t]1           [###-------  60 of 150      ]  Menu|
| (T) Twigjack    Fetching wood                                                                    |
| (U) Tumblemoss  Tending the garden bed                                                           |
| (P) Pailican    Waiting for a still                                                              |
| (G) Grubble     Resting                                                                          |
| (K) Kilnback    Smelting                                                                         |
| (M) Glimmoth    Waiting for a dynamo                                                             |
| Bound staff: ready in about 2 minutes                                                            |
| Twigjack came home.                                                                              |
|                                                                                                  |
|                                                                                                  |
|                                            (traveller)                                           |
|                                                                                                  |
|                                                                                                  |
|                                                                                                  |
|                                                                                                  |
|                                                                                                  |
|                                                                                                  |
|                                                                                                  |
|                              Work at the hearth carries on while you are away                    |
|                                   Press E to look at the road sign                               |
|                                                                                                  |
|                    [J Strike] [Space Sidestep] [1 Gale step] [2 Root snare] [Q Eat 3]            |
|                                                                                                  |
+--------------------------------------------------------------------------------------------------+
```

### The menu, first open ever, 667×375

Before the hearthstone is lit there are three tabs and one box. Nothing to press but Close.

```text
+---------------------------------------------------------------------------------+
| [GEAR]                                  [?] How to play  [*] Settings  [x] Close|
| ======                                                                          |
| You wear                                                                        |
| +-------+  Untempered staff    Strike hits for 12                               |
| |       |  Traveller's cloak   Flame 100                                        |
| | (you) |  Pack                Holds 4                                          |
| |       |                                                                       |
| +-------+  Flame is how much harm you can take.                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
+---------------------------------------------------------------------------------+
```

Focus: Close (there is nothing else). Tab goes to How to play.

### Gear, 667×375, mid game

```text
+---------------------------------------------------------------------------------+
| [GEAR 1]  Hearth  Keepers  Plans 2      [?] How to play  [*] Settings  [x] Close|
| Ready now: Bound staff, and 2 more                                             >|
| --------------------------------------------------------------------------------|
| You wear                                                                        |
| +-------+  Untempered staff    Strike hits for 12                               |
| | (you) |  Traveller's cloak   Flame 100                                        |
| |       |  Pack                Holds 4.  For the road: 3 of 4                   |
| +-------+  Blessings carried   [g] Gale step                                    |
| Flame is how much harm you can take.                                            |
| --------------------------------------------------------------------------------|
| Can be made                                                                     |
| [s] Bound staff                                      Strike hits for 14 (now 12)|
|     Costs  [w] 6 of 6 ok                                                        |
|     Made at the store's workbench. Ready in about 1 minute       >> [ Start it ]|
|                                                                                 |
| [c] Lined cloak                                              Flame 120 (now 100)|
|     Costs  [f] 4 of 6                                                           |
|     2 more fibre. Fibre grows as reeds at the meadow's edge             Not yet |
|                                                                                 |
| [p] Wide pack                                              Pack holds 6 (now 4) |
|     Costs  [w] 8 of 8 ok   [f] 4 of 6                                           |
|     Needs the store at level 2. Look at the store                       Not yet |
| v More below                                                                    |
+---------------------------------------------------------------------------------+
```

Focus order: the first "Start it", then down the rows' buttons, then "Ready now", tabs, Close.
Rows without a button are skipped by the focus but read by scrolling. Piece names other than
"Bound staff" are examples; the real names are in `content/lines/gear.ts`.

### Gear, 1280×720

```text
+-------------------------------------------------------------------+
| [GEAR 1] Hearth Keepers Plans 2 | [?] How to play [*] Settings [x]|
| Ready now: Bound staff, and 2 more                               >|
| ------------------------------------------------------------------|
| You wear                        | Can be made                     |
| +---------+                     | [s] Bound staff                 |
| |         |  Untempered staff   |     Strike hits for 14 (now 12) |
| |  (you)  |  Strike hits for 12 |     Costs [w] 6 of 6 ok         |
| |         |                   |     Made at the store's workbench.|
| |         |  Traveller's cloak  |     Ready in about 1 minute     |
| +---------+  Flame 100          |                  >> [ Start it ]|
|                                 |                                 |
| Pack. Holds 4                   | [c] Lined cloak                 |
| For the road: 3 of 4            |     Flame 120 (now 100)         |
|                                 |     Costs [f] 4 of 6            |
| Blessings carried               |     2 more fibre. Fibre grows as|
| [g] Gale step                   |     reeds at the meadow's edge  |
|                                 |                          Not yet|
| Flame is how much harm you      |                                 |
| can take.                       | [p] Wide pack                   |
|                                 |     Pack holds 6 (now 4)        |
|                                 |   Costs [w] 8 of 8 ok [f] 4 of 6|
|                                 |     Needs the store at level 2  |
|                                 |                          Not yet|
|                                                                   |
| Tab next page · Esc close                                         |
+-------------------------------------------------------------------+
```

On the wide sheet the two boxes stand side by side: have on the left, can make on the right.

### Hearth, 667×375

```text
+---------------------------------------------------------------------------------+
| Gear 1  [HEARTH]  Keepers  Plans 2      [?] How to play  [*] Settings  [x] Close|
| Ready now: Bound staff, and 2 more                                             >|
| --------------------------------------------------------------------------------|
| [h] Hearth level 3                             Opens: a better sawmill, a trough|
|     [#######-------------]  Warmth 60 of 150                                    |
|     Each keeper at home, each building and each piece of gear adds warmth       |
|                                                                                 |
| Blessings you carry                                                             |
| [g] Gale step        from Twigjack                              >> [ Set down ] |
|                                                                                 |
| Waiting here                                                                    |
| [r] Root snare       from Tumblemoss                                  [ Carry ] |
|     You can carry 1. A second at hearth level 4                                 |
|                                                                                 |
| [s] A second blessing                                       Carry two at once   |
|     [#######-------------]  Hearth level 2 of 4                                 |
|     The hearth opens it as it grows                                             |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                         [ Rest until morning ]  |
+---------------------------------------------------------------------------------+
```

Focus order: the first blessing button, the others down the page, Rest until morning, tabs,
Close. "Carry" is not offered when every slot is full; the line under it says why. Before the
first keeper the page is the hearth level row and "Rest until morning".

### Hearth, 1280×720

```text
+-------------------------------------------------------------------+
| Gear 1 [HEARTH] Keepers Plans 2 | [?] How to play [*] Settings [x]|
| Ready now: Bound staff, and 2 more                               >|
| ------------------------------------------------------------------|
| [h] Hearth level 3            Opens: a better sawmill, a trough   |
|     [########--------------]  Warmth 60 of 150                    |
|     Each keeper at home, each building and each piece of gear     |
|     adds warmth                                                   |
|                                                                   |
| Blessings you carry                                               |
| [g] Gale step       from Twigjack                 >> [ Set down ] |
|                                                                   |
| Waiting here                                                      |
| [r] Root snare      from Tumblemoss                     [ Carry ] |
|     You can carry 1. A second at hearth level 4                   |
|                                                                   |
| [s] A second blessing                         Carry two at once   |
|     [########--------------]  Hearth level 2 of 4                 |
|     The hearth opens it as it grows                               |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
| Tab next page · Esc close                 [ Rest until morning ]  |
+-------------------------------------------------------------------+
```

### Keepers, 667×375

```text
+---------------------------------------------------------------------------------+
| Gear 1  Hearth  [KEEPERS]  Plans 2      [?] How to play  [*] Settings  [x] Close|
| Ready now: Bound staff, and 2 more                                             >|
| --------------------------------------------------------------------------------|
| >> (T) Twigjack     Fetching wood at the sawmill        Rested      [##--] >    |
|    (U) Tumblemoss   Tending the garden bed              Hungry      [#---] >    |
|    (P) Pailican     Waiting. It has no still            Rested      [----] >    |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
| Each row opens that keeper's place.                                             |
+---------------------------------------------------------------------------------+
```

Each row is one button, 44 px tall. The small bar is mastery. The last column says how it is, in
gold when it needs something. There are no pins here: work is chosen on the place card.

### Keepers, 1280×720

```text
+-------------------------------------------------------------------+
| Gear 1 Hearth [KEEPERS] Plans 2 | [?] How to play [*] Settings [x]|
| Ready now: Bound staff, and 2 more                               >|
| ------------------------------------------------------------------|
| >> (T) Twigjack    Fetching wood at the sawmill   Rested  [##--] >|
|    (U) Tumblemoss  Tending the garden bed         Hungry  [#---] >|
|    (P) Pailican    Waiting. It has no still       Rested  [----] >|
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
| Each row opens that keeper's place.                               |
|                                                                   |
| Tab next page · Esc close                                         |
+-------------------------------------------------------------------+
```

### Plans, 667×375

```text
+---------------------------------------------------------------------------------+
| Gear 1  Hearth  Keepers  [PLANS 2]      [?] How to play  [*] Settings  [x] Close|
| Ready now: Bound staff, and 2 more                                             >|
| --------------------------------------------------------------------------------|
| Can be built                                                                    |
| [n] Nest for Pailican                                   Pailican rests and works|
|     Costs  [w] 4 of 4 ok                                                        |
|     Pailican builds it. Done in about 1 minute                >> [ Set it down ]|
|                                                                                 |
| [t] Still                                             Pailican brews tonics here|
|     Costs  [w] 10 of 10 ok   [s] 6 of 8                                         |
|     2 more stone. Stone lies loose in the meadow                        Not yet |
|                                                                                 |
| Can be made better                                                              |
| [m] Sawmill, level 2                                  Makes 6 wood a day (now 4)|
|     Costs  [w] 10 of 10 ok   [s] 8 of 8 ok                                      |
|     Twigjack builds it. Done by nightfall                           [ Start it ]|
|                                                                                 |
| Going up                                                                        |
| [g] Garden bed           Tumblemoss is building it. Done in about 1 minute     >|
|                                                                                 |
|                                                                                 |
|                                                                                 |
| v More below                                                                    |
+---------------------------------------------------------------------------------+
```

"Set it down" is the one button that is not "Start it": it closes the menu and starts placing,
which is a different act (the player chooses where). Placing keeps "Set down" on the gold button
and gains a way out on every device: Esc, pad B, and a "Put it away" button on touch. A "Going
up" row opens that site's card. Moving a building is on its card, not here.

### Plans, 1280×720

```text
+-------------------------------------------------------------------+
| Gear 1 Hearth Keepers [PLANS 2] | [?] How to play [*] Settings [x]|
| Ready now: Bound staff, and 2 more                               >|
| ------------------------------------------------------------------|
| Can be built                                                      |
| [n] Nest for Pailican                  Pailican rests and works   |
|     Costs [w] 4 of 4 ok                                           |
|     Pailican builds it. Done in about 1 minute >> [ Set it down ] |
|                                                                   |
| [t] Still                             Pailican brews tonics here  |
|     Costs [w] 10 of 10 ok  [s] 6 of 8                             |
|     2 more stone. Stone lies loose in the meadow        Not yet   |
|                                                                   |
| Can be made better                                                |
| [m] Sawmill, level 2                 Makes 6 wood a day (now 4)   |
|     Costs [w] 10 of 10 ok  [s] 8 of 8 ok                          |
|     Twigjack builds it. Done by nightfall          [ Start it ]   |
|                                                                   |
| Going up                                                          |
| [g] Garden bed    Tumblemoss is building it. About 1 minute   >   |
|                                                                   |
|                                                                   |
|                                                                   |
| Tab next page · Esc close                                         |
+-------------------------------------------------------------------+
```

### How to play and Settings, 667×375

```text
+---------------------------------------------------------------------------------+
| Gear 1  Hearth  Keepers  Plans 2        [?] HOW TO PLAY  [*] Settings  [x] Close|
| --------------------------------------------------------------------------------|
| The rule                                                                        |
| Warm light is home. Cold light is harm.                                         |
|                                                                                 |
| At the hearth                                                                   |
| Look at a place to see who works there and what it needs.                       |
| Keepers do the work. Goods go straight to the store.                            |
|                                                                                 |
| On the road                                                                     |
| (rows appear as they become true)                                               |
|                                                                                 |
| Controls                                                                        |
| [Look]  Look at a place          [Strike]    Strike                             |
| [Menu]  Open this book           [Sidestep]  Step aside                         |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
| v More below                                                                    |
+---------------------------------------------------------------------------------+
```

```text
+---------------------------------------------------------------------------------+
| Gear 1  Hearth  Keepers  Plans 2        [?] How to play  [*] SETTINGS  [x] Close|
| --------------------------------------------------------------------------------|
| Sound                                                                           |
| >> Music            [ - ] ######---- [ + ]                                      |
|    Effects          [ - ] ########-- [ + ]                                      |
|                                                                                 |
| Comfort                                                                         |
|    Text size        [ 100% ] [ 130% ] [ 150% ]                                  |
|    Less motion      [ Off ]                                                     |
|    Screen shake     [ On ]                                                      |
|                                                                                 |
| Touch                                                                           |
|    Buttons on the   [ Right ] [ Left ]                                          |
|    Button strength  [ - ] #######--- [ + ]                                      |
|                                                                                 |
| The story                                                                       |
|    [ Close the book ]        Back to the title. Your story is kept              |
|    [ Reset story ]           Start again from the first page                    |
|                                                                                 |
|                                                                                 |
|                                                                                 |
| v More below                                                                    |
+---------------------------------------------------------------------------------+
```

These two pages have no "Ready now" row: they are the same on the title, the road and at home.
The controls table shows the glyphs of the device in use (D-047). Setting names are as today;
only the last group is new. At 1280×720 both are the same single column in the 69-wide sheet,
with the hint line `Tab next page · Esc close` at the foot.

### How to play and Settings, 1280×720

```text
+-------------------------------------------------------------------+
| Gear 1  Hearth  Keepers Plans 2 | [?] How to play [*] SETTINGS [x]|
| ------------------------------------------------------------------|
| Sound                                                             |
| >> Music             [ - ] ######---- [ + ]                       |
|    Effects           [ - ] ########-- [ + ]                       |
|                                                                   |
| Comfort                                                           |
|    Text size         [ 100% ] [ 130% ] [ 150% ]                   |
|    Less motion       [ Off ]                                      |
|    Screen shake      [ On ]                                       |
|                                                                   |
| The story                                                         |
|    [ Close the book ]   Back to the title. Your story is kept     |
|    [ Reset story ]      Start again from the first page           |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
|                                                                   |
| Tab next page · Esc close                                         |
+-------------------------------------------------------------------+
```

The Touch group shows only on a touch device. How to play at this size is the phone page in the
wider sheet, with the controls table in three columns.

### The menu on the road, 667×375

```text
+---------------------------------------------------------------------------------+
| [GEAR]                                  [?] How to play  [*] Settings  [x] Close|
| --------------------------------------------------------------------------------|
| You wear                                                                        |
| +-------+  Bound staff         Strike hits for 14                               |
| | (you) |  Traveller's cloak   Flame 100                                        |
| |       |  Pack                Holds 4.  In it: [b] 3  [t] 1                    |
| +-------+  Blessings carried   [g] Gale step                                    |
|                                                                                 |
| Being made at home                                                              |
| [c] Lined cloak     Tumblemoss is on it. Ready when you come home               |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                               >> [ Walk home to the hearth ]    |
|                                                                                 |
+---------------------------------------------------------------------------------+
```

Focus starts on Close, not on "Walk home": the first press of a careless thumb must not leave
the road. At 1280×720 it is the same in the 69-wide sheet with the two boxes side by side.

### Place card: a building with its keeper, 667×375

```text
+---------------------------------------------------------------------------------+
| Twigjack's sawmill                                                     [x] Close|
| --------------------------------------------------------------------------------|
| (T) Twigjack   Sawing wood. Rested                                              |
|     Its work   [ Auto ] [ Saw wood ] [ Build ]                                  |
|                                                                                 |
| Makes wood. About 4 a day. It goes straight to the store.                       |
|                                                                                 |
| [p] Wide pack                                              Pack holds 8 (now 6) |
|     Costs  [w] 6 of 6 ok   [f] 8 of 8 ok   [b] 20 of 20 ok                      |
|     Twigjack makes it. Ready by nightfall                        >> [ Start it ]|
|                                                                                 |
| Level 1 of 2                                                                    |
| [m] Sawmill, level 2                                  Makes 6 wood a day (now 4)|
|     Costs  [w] 10 of 10 ok   [s] 6 of 8                                         |
|     2 more stone. Stone lies loose in the meadow                        Not yet |
|                                                                                 |
| Lends you [g] Gale step                                                         |
| [a] Mastery: next step                    Works faster. Gale step goes further  |
|     [###-------]  3 of 8 good days of work                                      |
|                                                                                 |
|                                                                                 |
| v More below                                                         [ Move it ]|
+---------------------------------------------------------------------------------+
```

Focus order: the first "Start it" in the body; if none, "Move it"; if none, Close. Then pins, row
buttons, foot buttons, Close.

### Place card: a building with its keeper, 1280×720

```text
+-------------------------------------------------------------------+
| Twigjack's sawmill                                       [x] Close|
| ------------------------------------------------------------------|
| (T) Twigjack   Sawing wood. Rested                                |
|     Its work   [ Auto ] [ Saw wood ] [ Build ]                    |
|                                                                   |
| Makes wood. About 4 a day. It goes straight to the store.         |
|                                                                   |
| [p] Wide pack                              Pack holds 8 (now 6)   |
|     Costs [w] 6 of 6 ok  [f] 8 of 8 ok  [b] 20 of 20 ok           |
|     Twigjack makes it. Ready by nightfall       >> [ Start it ]   |
|                                                                   |
| Level 1 of 2                                                      |
| [m] Sawmill, level 2                 Makes 6 wood a day (now 4)   |
|     Costs [w] 10 of 10 ok  [s] 6 of 8                             |
|     2 more stone. Stone lies loose in the meadow        Not yet   |
|                                                                   |
| Lends you [g] Gale step                                           |
| [a] Mastery: next step     Works faster. Gale step goes further   |
|     [###-------]  3 of 8 good days of work                        |
|                                                                   |
|                                                                   |
|                                                                   |
| Esc close                                           [ Move it ]   |
+-------------------------------------------------------------------+
```

### Place card: the first one a new player sees (a keeper with no nest), 667×375

```text
+---------------------------------------------------------------------------------+
| Twigjack                                                               [x] Close|
| --------------------------------------------------------------------------------|
| (T) Twigjack   Waiting by the hearthstone                                       |
|                                                                                 |
| Twigjack has no nest yet. Set one down and it will start work.                  |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                               >> [ Open Plans ] |
+---------------------------------------------------------------------------------+
```

"Open Plans" shows only while a plan for this keeper can be set down; it opens the menu at Plans.

### Place card: a site, and the store, 667×375

```text
+---------------------------------------------------------------------------------+
| The sawmill, going up                                                  [x] Close|
| --------------------------------------------------------------------------------|
| (T) Twigjack is building it. Done in about 1 minute                             |
|     [##########------]                                                          |
|                                                                                 |
| It took  [w] 8   [s] 4                                                          |
|                                                                                 |
| Help and it is done sooner. It finishes without you too.                        |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                         [ Take it back up ] >> [ Help raise it ]|
+---------------------------------------------------------------------------------+
```

```text
+---------------------------------------------------------------------------------+
| The store                                                              [x] Close|
| --------------------------------------------------------------------------------|
| In the store                                                                    |
| [b] Berries 30 of 80   [w] Wood 40 of 80  [s] Stone 30 of 80  [f] Fibre 20 of 80|
|                                                                                 |
| Supper: enough for 3 days.                                                      |
| For the road: 3 of 4. The road sign packs it when you set out.                  |
|                                                                                 |
| [p] Wide pack                                              Pack holds 6 (now 4) |
|     Costs  [w] 8 of 8 ok   [f] 6 of 6 ok                                        |
|     Made at the workbench here. Ready in about 2 minutes         >> [ Start it ]|
|                                                                                 |
| Level 1 of 3                                                                    |
| [s] Store, level 2                             Holds 160 of each good (now 80)  |
|     Costs  [w] 10 of 10 ok   [s] 8 of 8 ok                                      |
|     Needs hearth level 3. Warmth 60 of 150                              Not yet |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                                 |
|                                                                 [ Move it ]     |
+---------------------------------------------------------------------------------+
```

At 1280×720 the site, the store and the keeper-only card are the same single column in the
69-wide sheet, with `Esc close` at the left of the foot, as in the sawmill card above.

### A question, both sizes

```text
+------------------------------------------------+
| Take the sawmill back up?                      |
|                                                |
| You get back  [w] 8   [s] 4                    |
|                                                |
|                                                |
|                                                |
|           [ Take it back up ]  >> [ Leave it ] |
+------------------------------------------------+
```

No Close. Esc and pad B are the safe answer, which also has the focus.

## 8. Build plan

### Order and what waits for what

1. craft-r7 merges (gear rules, time words, the gear chip, `gear/*`).
2. hearth-r8 lands no-carry commits 1 to 3 from `docs/design/no-carry.md` (goods to the store,
   hauling as a picture, the road sign packs). They remove the Fill, feed, Carry and pack-one
   verbs and the `'haul'` spot, which this plan assumes are gone.
3. This plan, in two lanes that run side by side after a short first commit.

No-carry's commit 4 ("nothing before it works") overlaps this plan in `hud.ts` (`setHas`), How
to play rows and the tonics row. It should be folded into lane B below rather than done first
and redone.

### The contract both lanes build on (commit 0, lane A, first, small)

- `games/hearthwild/rules/hearth/upgrades.ts` (new, pure): `upgradesOf(state)` returns one view
  per thing that has a next step: `{ kind: 'gear' | 'building' | 'hearth' | 'slot' | 'mastery',
  id, placeUid?, now, next, cost, have, state: 'ready' | 'short' | 'locked' | 'making' |
  'earned', missing?: { res, n }, needsRank?, maker?, when?, progress? }`, already ordered.
  `readyNow(state)` returns the ready ones. Shown or not (D-054) is decided here.
  `upgrades.test.ts`: every row of the table in section 3, each state, the order, and that a
  thing with no next step gives no view.
- `games/hearthwild/ui/frame.ts` (new): `openFrame(ctx, { title | tabs, selected, strip?, body,
  foot?, onClose })` on top of the kit's `openPanel`; Close in the top row; Tab, Shift+Tab, LB,
  RB; hints by device. `ui/upgrade-row.ts` (new): `upgradeRow(view, onStart)` builds the row.
- `games/hearthwild/content/lines/menu.ts` (new): every word in section 7.
- `data-hud` names agreed: `objective`, `stock`, `keepers`, `news`, `hearth`, `menu`, `prompt`,
  `bar`.

### Lane A: menus-r8 (the frame, the menu, its pages, the shell)

Owns:

| File | Change |
|---|---|
| `rules/hearth/upgrades.ts`, `.test.ts` | New (commit 0) |
| `ui/frame.ts`, `ui/upgrade-row.ts`, tests | New (commit 0) |
| `ui/menu.ts` | New: `openMenu(ctx, { scene, page? })`; which pages exist; which page opens; the "Ready now" row; dots |
| `ui/pages/settings.ts`, `ui/pages/how-to-play.ts` | Moved out of `ui/panels.ts`; Settings gains "The story" |
| `ui/panels.ts` | Pause list removed; `openPause` calls `openMenu`; questions kept |
| `ui/kit.ts`, `ui/styles.ts` | Close in the top row for every panel; foot only with buttons; tab row styles |
| `ui/touch.ts` | Pause button becomes the Menu button at the top right corner; `touch.plans` and `touch.ledger` removed; the pack chip's touch placement removed; `VERB_ICON` cut to look, pick, light |
| `ui/lines.ts`, `content/lines/menu.ts`, `content/lines/ui.ts` | "Menu"; remove Resume |
| `game/actions.ts` | `build` and `ledger` actions removed (B, Tab, R3, Select unbound); `pause` shown as Menu; `menuNext`, `menuPrev` (Tab, Shift+Tab, RB, LB) read only by the frame |
| `scenes/hearth/menu/gear.ts`, `hearth.ts`, `keepers.ts`, `plans.ts` | New pages. Built from `gear/panel.ts`, and from the plans, ledger and hearthstone panels in `scenes/hearth/panels.ts` (read, not edited) |
| `scenes/hearth/gear/panel.ts`, `gear/styles.ts` | Removed once the Gear page stands; `gear/picture.ts`, `words.ts`, `goal.ts`, `hearth-gear.ts` kept |
| `scenes/expedition/*` pause call, `scenes/map/index.ts` | Road menu; map unchanged but for the shared frame |
| `scenes/title/*` | Its two buttons open the frame |
| e2e: `menu.spec.ts` (new), `panels.spec.ts`, `pause.spec.ts`, `settings.spec.ts`, `gamepad.spec.ts`, `gear.spec.ts`, `ui-kit.spec.ts`, `screens.spec.ts` | Below |

Commits: (0) the contract. (1) The frame under every existing panel: Close at the top right,
no behaviour change. (2) The menu with How to play and Settings; pause is the menu; title and
road. (3) Gear page; gear panel removed. (4) Hearth, Keepers and Plans pages; `build` and
`ledger` actions removed. (5) "Ready now", dots, the five-second test.

### Lane B: hearth-r8, continued (the place card, the verbs, the hearth screen)

Owns:

| File | Change |
|---|---|
| `scenes/hearth/card.ts` (new), `card.test.ts` | The place card: `placeOf(state, spot)` (a building or a keeper gives the same place) and the card body from `upgradesOf` and the keeper's state |
| `scenes/hearth/index.ts` | `interact()` becomes: wild spot, hold to pick; unlit hearthstone, hold to light; anything else, Look. Opens the card, the menu at Hearth, or the map. Bench hold and tap code removed. "Help raise it" as a state of the traveller |
| `scenes/hearth/world.ts`, `world.test.ts` | Spot kinds become `hearthstone`, `node`, `place`, `site`, `sign`. `bench`, `craft`, `keeper`, `store` fold into `place`. `BENCHES` and the keeper handicap removed |
| `scenes/hearth/panels.ts` | Plans, ledger, hearthstone and keeper panels removed after lane A's commit 4; store panel becomes the store's card |
| `scenes/hearth/hud.ts`, `styles.ts` | The layout in section 6: `data-hud` names, faces row, news box, hearth box with the clock, no Plans or Ledger buttons, no pack chip; keeper rows open the place card; `setHas` (D-054) |
| `scenes/hearth/gear/bench.ts`, `gear/chip.ts` | Bench prompts removed; the chip's words go to the news box |
| `scenes/hearth/guide.ts`, `guide.test.ts` | Steps point at "Look at …" and "Open the menu"; `openPlans` and `openLedger` become one `openMenu(page)` step that sets `data-want` |
| `scenes/hearth/moments.ts` | "A new page in your book" moments |
| `scenes/combat-kit/bar.ts` | Eat slot carries the count; no "Not open" slots |
| `content/lines/hearth-scene.ts`, `hearth.ts`, `gear.ts` | One prompt line: "{press} to look at {place}"; card words; `where.*` lines for building costs; old prompt lines removed |
| e2e: `place-card.spec.ts` (new), `hud-fit.spec.ts` (new), `hearth.spec.ts`, `touch.spec.ts`, `space.spec.ts`, `play-steps.ts`, `journey-steps.ts` | Below |

Commits: (1) The card for buildings and keepers behind Look, old verbs still present for sites
and the store. (2) Sites, the store, the hearthstone and the sign; old verbs and spot kinds
removed; guide and play steps updated. (3) The hearth screen layout and `hud-fit.spec.ts`.
(4) D-054 for the bar, the pages' moments and the old panels' removal (after lane A's commit 4).

Files both need: `scenes/hearth/panels.ts` is lane B's; lane A reads it and builds new pages
beside it. `content/lines/gear.ts` is lane B's; lane A's words go in `content/lines/menu.ts`.
`tests/e2e/helpers.ts` and `play-steps.ts` are lane B's; lane A asks for helpers in its log.
`ui/touch.ts` is lane A's; lane B asks for anything it needs there.

### Tests

Unit (Vitest, Node):

- `upgrades.test.ts`: as above.
- `frame.test.ts`: Tab and Shift+Tab wrap; LB and RB; Esc closes the top thing only; a tab not
  yet earned is not in the row; focus start.
- `card.test.ts`: a building and its keeper give the same card; parts with nothing to say are
  left out; a button is present only when its action would succeed (checked by running the
  action on a copy of the state).
- `world.test.ts`: one prompt verb per spot kind; no spot's prompt changes with stock or with a
  piece in the making.

e2e (Playwright):

- `menu.spec.ts`: opens with Esc, pad Start and the Menu button at 667×375 and 1280×720; the
  pages present at each point of the opening (nothing before it works); first open is Gear; the
  wanted page opens when the chip points at one; "Start it" from the Gear page starts a piece
  and the row turns to "being made"; the road menu has no "Start it"; the five-second test:
  with a ready staff and a short cloak, the first screen of the menu contains "Ready now: Bound
  staff", a "Start it" button in view, and a line naming one good and one place.
- `panels.spec.ts`: the fit checks for every page and card at both sizes and at the largest
  text: nothing off the sheet, Close in the top right and on screen, the foot on screen, every
  button 44 px on touch, the body scrolls when long.
- `gamepad.spec.ts`: Start opens; RB and LB change page from the body and from the tab row; A
  on "Start it"; B closes a card back to the menu, then the menu; Select and R3 do nothing.
- `touch.spec.ts`: the verb button reads Look at a building, a keeper, the store, the
  hearthstone and the sign, Pick at a bush; no hold at any place but a wild spot and the unlit
  hearthstone; the Menu button is where the pause button's test expects it.
- `place-card.spec.ts`: Look at the sawmill and at Twigjack open the same card (same title);
  Help raise it finishes a site sooner than leaving it; Move it; the store has no pack buttons.
- `hud-fit.spec.ts`: the rule in section 6, all sizes, 0 to 6 keepers, both hands.
- `pause.spec.ts`, `settings.spec.ts`, `screens.spec.ts`, `journey*.spec.ts`, `full-run.spec.ts`:
  updated for the new words and the menu; the full run must still pass with no step that uses
  B, Tab, Select or R3.

### Old saves

Nothing in the save changes shape. The page last looked at is kept for the sitting only. If a
save holds its own key bindings for `build` or `ledger` (the game has binding code in
`game/ctx.ts` and `ui/kit.ts`; whether a save can hold them was not checked), they are dropped
on load without a version bump. A save made while goods were waiting at a building or a piece
was being helped by hand is no-carry's to handle (its section "Old saves").

### What must wait

- Lane B's commit 2 needs no-carry commits 1 to 3 (the verbs it removes must already be dead).
- Lane B's commit 4 needs lane A's commit 4 (the pages that replace the old panels).
- The road's pack chip and Eat badge follow the hearth screen's rule but are hearth-r8's or the
  expedition lane's to place; this plan only removes the chip at home.
- `docs/how-to-play.md` and the How to play page's words: after both lanes, by whoever syncs
  docs.

## 9. craft-r7: what stays, moves, goes

| craft-r7 thing | Fate |
|---|---|
| Gear rules, costs, makers, start-and-leave | Stay |
| Time words ("in about 1 minute", "by nightfall") | Stay; used by every upgrade row, buildings too |
| `gear.where.*` lines | Stay; extended to building costs |
| "Start it" | Stays, and becomes the word for every upgrade |
| "Strike hits for {n}", "Flame {n}", "Pack holds {n}" | Stay. ", was {was}" becomes " (now {was})" on the next step's row |
| "Your gear" panel | Moves: the Gear page. Its rows split into "You wear" and "Can be made" |
| "What you carry" | Goes: "You wear" |
| Lead "Start a piece and leave it. The bench works while you are away." | Goes from the page; stays as the note on the first finished piece |
| Gear chip "{gear}: ready {when}" | Moves: first line of the news box |
| Bench prompts "Hold to make your {piece}", "Press to see your gear", the cost hint | Go: Look, then the card |
| Why-not lines in red | Stay as words; plain ink, in the button's place |
| Rows for pieces whose maker is not home ("Befriend it on the road to …") | Go from the page (D-054). The line stays for the "nothing more can be made yet" case |
| Gear objective lines on the chip | Stay; "at the {building}" lines become "Open the menu" or "Look at the {building}" |
| The moment when a piece is handed over | Stays |

## 10. Proposed decisions and open questions

### Proposed DECISIONS entries

- **D-057: The gold button at home says Look.** One prompt sentence, one word, one picture. It
  opens a card and spends nothing. Holds remain only for gathering and for lighting the
  hearthstone once. A building and its keeper are one place with one card.
- **D-058: One opener, one frame.** Esc, Start and the Menu button (top right corner, every
  device) open the menu; the same keys close the top thing. Pause is the menu. B, Tab, Select
  and R3 open nothing. Every panel has tabs or a title on top with Close at the top right, one
  scrolling body, and a foot only for buttons. Tab and Shift+Tab, LB and RB change page.
- **D-059: Pages: Gear, Hearth, Keepers, Plans, How to play, Settings.** A page appears when it
  works and arrives as a moment.
- **D-060: One upgrade row; the button is "Start it".** Now, next, cost, one line, and one
  button or one reason. A button is on screen only when pressing it works. "Ready now" under the
  tabs names what can be started.
- **D-061: Gear may be started from the menu anywhere at home, never from the road.** The
  traveller asks; a keeper or the bench makes.
- **D-062: The hearth screen has fixed places and nothing overlaps**, checked by a test at five
  sizes with 0 to 6 keepers and both hands. The pack is a count on the Eat control at home.
  Left hand mirrors the whole screen.
- Amend **D-044**: Close moves from the bottom right of the foot to the top right of the top
  row.
- Amend **D-056**: the hearthstone is the Hearth page of the menu, not a card.

### Open questions, each with a recommendation

1. **Does time at home stop while the menu is open?** Recommend: it does on the road (it is the
   pause) and at home it does whatever panels do today; this lane did not check which. If time
   runs, the "ready in about…" words in open rows must refresh.
2. **Blessings chosen from the menu anywhere at home, not only at the hearthstone.** Recommend
   yes: the rule that matters is "not on the road". It costs a small piece of place-feeling; the
   hearthstone still opens that page.
3. **"Start it" for buildings too, where Plans says "Make it better" today.** Recommend yes: one
   word. The heading keeps the meaning: "Can be made better".
4. **Faces without words for keepers on a phone.** Recommend yes: the words are one Look or one
   menu page away and the faces carry a mark. The other choice (rows with words) cannot fit six
   keepers on a 375 px screen without covering the meadow.
5. **No pack chip at home.** Recommend yes. If playtests show players do not know what is packed
   before setting out, the map's "You carry" is the place to make louder, not the hearth screen.
6. **The pack's count on the Eat control on the road too, instead of a chip.** Recommend yes, for
   the lane that owns the road HUD.
7. **"Help raise it" as one press instead of a hold.** Recommend yes: a hold on a card button is
   a new gesture, and the traveller visibly working until done says the same thing.
8. **A swipe between pages on touch.** Recommend no.
9. **Does the Keepers page earn its place, with faces on the screen and cards one Look away?**
   Recommend keep: it is the only list of every keeper with words on a phone, and the one way to
   reach a keeper's card with a pad without walking.
10. **Maker-not-home gear rows hidden (D-054) against "what should I work toward".** Recommend
    hidden, with the one stand-in line when a box would be empty. Showing every future piece is
    a shop list, and the road already promises keepers.
11. **Mastery step names and thresholds, and what each hearth level opens, as words.** The lines
    do not exist yet for all of them. Recommend lane A generates "Opens: …" from
    `SLOT_RANKS`, `rankFor`, `unlockRank` and upgrade ranks so the words cannot drift.

### Checked and not checked

Checked by playing or measuring: every panel and prompt in section 1 on both builds at 667×375
touch and 1280×720 keys; the pack chip overlap at five sizes with 0 to 6 keepers and both hands.
Read from code, not played: the pad; costs, levels and warmth numbers. Not checked: real phones;
text sizes above 100% on the hearth screen; whether time runs under a panel at home; whether
saves hold key bindings; yields per day (the wireframes' "4 a day" and "6 a day" are examples).
