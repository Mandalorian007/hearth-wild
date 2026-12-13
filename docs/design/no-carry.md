# No carrying, and nothing shown before it works

> **Status.** D-055 amends this design: goods count in the store as they are made, and the
> supper load is not built. The rules are built that way (`docs/workstreams/econ-r8.md`); the
> section "As built" below is the truth, and every part of the older text that D-055 replaces is
> marked "superseded". Sections 1, the pack, the opening, "nothing before it works" and the
> lines still stand, read without the supper walk and the "+n" chips.

Round 8, items 1 and 2 (`docs/workstreams/_round8.md`). A design and a build plan; no game code
changed here. Line numbers are from `pm/merge-hearth` at `bf6f784`; where `ws/craft-r7` differs
it is said. The build lane sits on top of craft-r7 once it is merged.

The player's words: "carry to store is confusing. Tonics are shown from beginning, but don't seem
to work till pelican or something? Also I would prefer players carry no goods around seems like a
task pets are good for and makes interactions more confusing."

## In short

- "Carry to the store" is not carrying. It is one press at a building that moves up to 12 goods
  at once. The chip asks for it whenever 4 or more goods wait, which is most of the time, even
  with Twigjack at home, because he saws until more than 6 wait.
- The goods the traveller really holds at the hearth are in the **pack**: berries go there first,
  the picking prompt flips to "Pack full", and the store's one button means three things.
- Tonics: the store panel has a tonics row with two dead buttons from the first minute. The first
  tonic cannot exist before day 6.6 of the ideal story.
- The design, as amended by D-055: gathered goods count in the store at once, and so does
  everything a building makes. Nobody carries: there is no hauling job and no load at supper.
  The road sign packs the pack. Nothing that cannot be used yet is on screen.
- Measured as built: 35 of the ideal story's 37 milestones stay within 0.02 day. The first tonic
  is 0.19 day sooner (it no longer waits to be carried) and the mending bench 1.95 days sooner
  (wood is no longer what the late hearth is short of). No supper is missed. The most the store
  ever holds is 126 goods against 113 (431 was measured with the rates unchanged).

## As built (D-055)

Rules only; the scenes follow. Numbers are from `playStory('ideal')`, seeds 1, 7, 42, 2024 and
99991 (all the same).

1. **Goods count in the store as they are made.** A building has no stock of its own. Each unit
   made is one `hauled` event (`by` the keeper, `from` the building, one good): a cue for the
   picture of a creature walking a bundle in, read by no rule.
2. **A full store idles the building, and nothing is lost.** When the store has no room for
   anything a job makes, the keeper's reason is `storeFull` (one reason, shown by `fix.storeFull`
   and `home.idle.storeFull`). A job with two outputs (the quarry) keeps making the one that
   fits; the other holds its part-made unit.
3. **Plenty.** The saw rests at 40 wood (`HEARTH.woodTarget`) and the still at 6 tonics
   (`tonicTarget`), with the reason `plenty`. Resting beside a full pile counts as the day's
   work: it never costs a skill day. This, with lumber at 11 a day, is what keeps wood from
   piling up.
4. **Every keeper's day is making, eating and resting.** Twigjack's job is the sawmill's alone.
   No keeper fetches loose wood or stone; those are the traveller's to gather.
5. **The Hollow leaves a building cold.** A making building outside the light when the Hollow
   comes loses the next goods it makes: a quarter of a day's output at its level, at least one
   (sawmill 3 wood, bed 1 berry, still 1 tonic, quarry 2 stone and 1 ore, forge 2 ingots). A
   cold tonic or ingot takes no inputs. The cost is set, not added, so two nights do not stack.
   `isCold(building)` is there for the frost.
6. **The traveller holds no goods at the hearth.** Hands put everything in the store.
   `roadPack(state)` says what the sign will pack (tonics up to half the pack, berries for the
   rest, supper left in the store), `packForRoad` packs exactly that, the homecoming unpacks what
   was not eaten, and a bite at home is one from the store by the same count (`eatFromStore`).
7. **Rates.** Lumber 16 to 11 a day. Planting 4, gathering 7, stone 7, ore 4, ingots 8 and
   tonics 4 are unchanged.
8. **Old saves** (save version 2). Goods waiting at buildings, a load in a keeper's arms and
   food in the pack at home move to the store on load; a keeper pinned to hauling is unpinned.
9. **Nothing before it works.** `shown(state, thing)` answers for each good's counter, the Plans
   and Ledger buttons, each blessing slot, the pack chip, the bite hint and each gear row.

| | before | as built |
|---|---|---|
| Milestones (37) | — | 25 equal; 8 are 0.01 later, 2 are 0.02 later; first tonic 6.6 to 6.41; mending bench 14.23 to 12.28 |
| End day, warmth | 15, 738 | 15, 758 |
| Most in the store at once | 113 | 126 |
| Goods made at buildings | 269 | 330 (wood 60 to 112: the old count left out 50 or so that Twigjack fetched loose) |
| Suppers missed, goods lost to the Hollow | 0, 0 | 0, 0 |
| Daylight idle | Glimmoth 31%, others 0% | Twigjack 9% (resting at a full woodpile), Glimmoth 31%, others 0% |

The full table, by milestone, is in `docs/workstreams/econ-r8.md`.

## 1. How it is now

### How goods move at the hearth

| Goods | Who picks up | Who carries | Where they count |
|---|---|---|---|
| Wood, stone, fibre picked by hand (2 a pick) | traveller | nobody | the store, at once |
| Berries picked by hand | traveller | the traveller, in the pack | the pack while it has room, then the store |
| What a building makes | its keeper | Twigjack (job `hauling`), 12 a load, 6 s a leg | `waiting` at the building until hauled; then the store |
| The same, by hand | traveller | nobody: one press moves up to 12 | the store, at once (`haulByHand`) |
| Loose wood and stone | Twigjack, when nothing waits | Twigjack, 2 a load | the store |
| Road loot | traveller | the homecoming | the store, at once (`addLoot`) |
| Pack food | traveller, at the store or the road sign | the traveller | the pack; what is left stays in the pack at home |

Things worth knowing about the keeper side (`rules/hearth/keepers.ts`):

- Only a keeper whose job is `hauling` moves waiting goods. That is Twigjack and nobody else.
- Twigjack's other job is lumber. While wood is under 40 he keeps sawing until more than 6 goods
  wait anywhere (need for hauling is `0.5 + 0.5 × waiting / 12`, lumber is 0.6, and a keeper
  changes task only when another is 0.15 more needed).
- A building stops work when its site is full (`siteCap`).
- At night a Hollow snuffs goods waiting at a building outside the warm light. Never the store.
- Every building that makes goods comes with a keeper, and the first one (the sawmill) comes with
  Twigjack. So there is never output with no hauler in the house. The only stuck case is a hauler
  set to another job in the ledger; `haulByHand` is today's way out of it
  (`story.test.ts`, "no deadlock without a hauler").

### Where the traveller carries goods

1. **Worksite goods: never, really.** `haulByHand(state, uid)` moves up to `HEARTH.handCarry`
   (12) from `waiting` to the store in the same instant. Nothing is in hand and nothing is walked
   anywhere. The words say "carry", the picture shows nothing, and that is the confusion.
2. **The pack.** Berries picked by hand go to the pack first. The pack chip counts them. At the
   store they can be put back, swapped for tonics, or given to a hungry keeper.
3. Plans and buildings being moved are carried too ("Walk to carry the plan", "Walk to carry the
   {building}"). These are not goods and they stay.

### Every mention of carrying, hauling or the store

Prompts and hints (`content/lines/hearth-scene.ts`):

- `prompt.haul` "Press {key} to carry {goods} to the store" (a building with goods waiting)
- `hint.thenGear` "With the goods carried, press again to ask for gear"
- `prompt.packFull` "Pack full. Hold {key} to pick for the store"
- `prompt.topUp` "Press {key} to fill your pack from the store"
- `prompt.feed` "Press {key} to give {keeper} supper from your pack"
- `tutorial.prompt.store` "Press {key} to open the store"
- `hint.store`, `hint.supper`, `hint.supperOne`, `hint.few`, `hint.none`

Chip steps (`scenes/hearth/guide.ts`):

- `haul` "Carry the waiting goods to the store" (when 4 or more wait: `HAUL_WORTH`)
- `fillPack` "Fill your pack at the store"
- `pickForPack` "Pick berries for your pack. They heal you out there"
- `feed` from the pack "{keeper} went hungry. Give it supper at the store", or from the bush
  "{keeper} went hungry. Pick berries, then give them at the store"
- `carryFlame` "Carry your flame to the hearthstone" (the first words of the game)
- `carryBlessing` "Carry {blessing} in your open slot"

HUD (`scenes/hearth/hud.ts`):

- Stock chips with "+{n} waiting" (`hud.waiting`, lines 348–362)
- Pack chip: Eat key, "Pack {count} of {max}", "heals you"; shown once the hearthstone is lit
- Toasts: "{goods} to the store", "{goods} into your pack", "{packed} into your pack, {stored} to
  the store", "{goods} from the store into your pack"

Store panel (`scenes/hearth/panels.ts` `store()`, 894–1026): the stock list, "Your pack · n of
max", and for berries and for tonics a row with "Pack one", "Put one back", then "Fill the pack";
"None in the store", "Your pack is full", the supper line.

World (`scenes/hearth/world.ts`): spot kind `'haul'` (193, 319: any building with goods waiting),
and the rule that a bench with goods waiting is a haul spot first (295).

Homecoming and advice (`content/lines/hearth.ts`, `journey.ts`, `game/run.ts` 175, 221):

- `home.waiting` "Nobody hauled from the {building}: {goods} still waiting there."
- `home.idle.siteFull` "The {building} filled up, so {keeper} stopped. Its goods need carrying to
  the store."
- `fix.haul` "Carry its goods to the store by hand, or set Twigjack to hauling."
- `journey.next.haul` "Carry the goods from the {building} to the store."
- `journey.next.pack` "Fill your pack at the store before you set out."
- `journey.map.carry.packEmpty` "Pack empty. Fill it at the store first."
- `ui.map.packEmpty` "Your pack is empty. Fill it at the store first?"
- `no.nothingToHaul` "Nothing is waiting here."
- `ui.region.highDraught.blurb` "The hearth gains haulage. Goods move without you."

A line that exists and is never shown: `tutorial.note.haulage` "Twigjack hauls goods to the store
now. You no longer have to." No scene code shows it. The same is true of `tutorial.note.tonic`.

Tests that mention it:

- Rules: `story.test.ts` (4, 259, 280: the deadlock case), `testkit.ts` (`clear()`, 69),
  `room.test.ts` (211), `building.test.ts` (294–321), `report.ts` 152 and scene `index.ts` 2338
  (`e.by !== 'traveller'`).
- Scenes: `world.test.ts` 252–259, `guide.test.ts` (haul, fillPack, pickForPack, feed).
- E2E: `tests/e2e/play-steps.ts` `followChip` (branches `feed` with prompt `store-feed`, `haul`,
  `fillPack`, `pickForPack`, and the bench walk that answers a `haul` prompt first),
  `fillPackAtStore`, `takeRoad`; `hearth.spec.ts` 655–658 (one press fills the pack), 862–878
  (`store-feed`); `panels.spec.ts` 298 (the store panel).

### A fresh save to the second keeper, as the player meets it

On craft-r7 the opening is: carry the flame, light the hearthstone, pick berries, bind the staff,
strike the Hollow, take the road.

1. "Carry your flame to the hearthstone." Walk. Hold to light.
2. The HUD arrives all at once: clock, hearth level, stock chips, **Plans and Ledger buttons**
   (both empty), and the **pack chip** reading "Pack empty" with the Eat key on it.
3. "Pick berries." Each pick goes into the pack: "Pack 2 of 8". When the pack fills, the prompt
   turns to "Pack full. Hold E to pick for the store", and the hold stops by itself once.
4. Gather 6 wood (it goes to the store), bind the staff at the bench, strike the Hollow.
5. Road sign: the pack is topped up from the store without a word, then the map.
6. Home with Twigjack, about day 2.2. Open plans, set the nest down, help raise it. Choose the
   blessing at the hearthstone. Set the sawmill down.
7. From here the building is a haul spot whenever anything waits. After a few minutes the chip
   says "Carry the waiting goods to the store". Walking to the sawmill shows "Press E to carry 6
   wood to the store", and a second press at the same place asks for gear. Twigjack, standing
   beside it, is the hauler. The stock chip says "+6 waiting".
8. Before leaving: "Fill your pack at the store". The store's button says "fill your pack" this
   time, "open the store" another time, and "give Twigjack supper from your pack" on a bad day.

So the first carry prompt comes with the first keeper, not before. The opening itself uses no
worksite carrying; what it uses is the pack.

### Tonics, and everything else shown before it works

**Tonics.** The store panel always appends a tonics row: icon, "Tonics 0", "A tonic mends more,
and your strikes land harder.", "Pack one" and "Put one back" (both disabled), "None in the
store". It is there from the first time the panel opens, before any keeper. A tonic needs
Pailican (third keeper, the Low Fens) and a still (10 wood, 6 stone, 4 fibre). In the ideal story
the still stands at day 6.28 and the first tonic is in the store at day 6.6. That row is what the
player saw. Other tonic places already wait: the stock chip appears when the first tonic is seen,
and the road HUD hides the tonic until one is carried.

Everything found, with whether it works when first shown:

| Shown | From | Works from | Verdict |
|---|---|---|---|
| Store panel: tonics row, 2 buttons | first minute | day 6.6 | hide |
| Store panel: pack buttons for berries | first minute | first berry | goes with the pack change |
| HUD: Plans button (and its key) | hearthstone lit | first keeper (day 2.2): "No plans yet" before | hide |
| HUD: Ledger button (and its key) | hearthstone lit | first keeper: "No keepers yet" before | hide |
| HUD: pack chip with the Eat key | hearthstone lit | first berry, seconds later | hide until the first berry |
| Hearthstone panel: 4 slots, all "unopened", an empty bench line, a gear button | hearthstone lit | slot 2 at day 2.2, slot 3 at 6.4, slot 4 at 10.3 | show open slots and the next one only |
| Fight bar, at home and on the road: 4 slots saying "Not open" | first fight | as above | show open slots only |
| Gear panel (craft-r7): cloak and pack rows with a why-not line | first minute | their makers: Tumblemoss day 4.2, Twigjack plus store level for the pack | a row arrives with its maker |
| Cloak 3 cost names 2 tonics | cloak 2 made, day 6.2 | day 6.6 | keep (see open questions) |
| How to play: blessings, ledger, plans rows | first page | first keeper | list only what works |
| Ledger: hauling and jobs that need a building | first keeper | said with a reason | keep: it says why |
| Map blurbs ("tonics can be brewed") | the map | later | keep: words that promise, not controls |
| Stock chips, road HUD tonic | when first seen or carried | then | already right |

Not looked at on a screen: the keepers strip with no keepers, and whether the touch layer draws a
shut slot (it mirrors the HUD bar, so it should follow the bar). The build lane checks both.

## 2. The design

### Rules

1. **What hands gather is in the store at once.** Berries too. One toast: "{goods} to the store".
   No pack-first, no "Pack full", no second mode of picking.
2. **The traveller holds no goods at the hearth.** The pack is packed at the road sign, by the
   rule that exists (`topUpPack`: tonics up to half the pack, berries for the rest, supper left in
   the store). What comes home uneaten goes back to the store. At home `state.pack` is empty.
3. *(Superseded by D-055: see "As built". What a building makes counts in the store at once.)*
   ~~**What a building makes waits at the building, and only keepers move it.**~~ Twigjack hauls all
   day, as now. New: **at dusk every keeper brings one load (up to 12) of the goods of its own
   making jobs to the store, before anyone eats.** This is the replacement for the hand carry.
4. **A place has one verb and it does not change with what waits there.** A building's Use verb
   is its bench (craft-r7) or nothing. The store's Use verb opens the store.
5. **Nothing is shown before it works.** A control, a slot, a counter, a row or a key hint
   appears when the player can use it, and it arrives as a `showMoment` (D-050) that says what it
   does and how. Words may promise ("tonics can be brewed" on the map); controls may not.

### Why goods wait at the building, and are not counted at once (superseded by D-055)

The player asked a second time, and the PM decided for "counts at once" with the rates retuned.
The pile-up measured below is answered by the plenty rule and lumber at 11 a day; the Hollow
has the cold rule. The text is kept for the record.

"Counts where it stands" was tried in the sim (the "at once" column in section 3). It makes 44%
more goods over the story (431 against 300), because sites never fill and Twigjack never leaves
the saw. Wood piles to 106 where today has 7. It also empties two things of meaning: Twigjack's
hauling (the pitch is a creature-run hearth) and the Hollow at the edge, which would have nothing
to snuff. Rebalancing all of that is a far bigger change than the player asked for.

Removing the hand carry and adding nothing was tried too ("no hands"): the second pack comes 4
days late, the dynamo 2 days late, and a hauler set to another job starves the house with no way
out.

The supper load fixes both. It costs no pacing (section 3), it cannot deadlock (every maker
empties its own site once a day, hauler or not), and it is a thing to see.

### What the creatures visibly do

- As built, the walk is a picture only: each `hauled` event is one good made, and the scene may
  draw its keeper walking a bundle to the store. The two bullets below are superseded.
- Twigjack trots loads from buildings to the store all day. Unchanged.
- **The supper walk.** At dusk each maker picks up its own goods (wood on Twigjack's back, a
  basket for Tumblemoss, a pail for Pailican) and walks to the store before going to eat. Every
  evening the whole house walks in with the day's work. It reuses the haul drawing and the
  `hauled` event, with the keeper's own id.
- Goods waiting at a building stay drawn there, and the stock chip keeps a small "+n" for them,
  reworded (below) so it reads as a fact and not a job.

### What the traveller still does with hands

Gather (hold). Bind and ask for gear at a bench (craft-r7). Open plans, set a plan down, help
raise it. Pick a building up and move it (space-r7). Light, strike, sidestep, cast, eat for
practice. Open the hearthstone, the store, the ledger. Read the road sign. Six verbs fewer:
carry goods, fill the pack, pack one, put one back, feed from the pack, pick for the store.

### The pack without hands

- Picking berries raises the berries chip. The pack chip at home shows what the sign **will**
  pack: "For the road: 6 of 8". It rises as berries are picked, so the opening keeps its feedback.
- The road sign packs and says so in the toast that exists: "6 berries from the store into your
  pack". The "A light pack" question stays (reworded), with "Pick more" and "Set out anyway".
- A keeper that went hungry eats the moment the store holds its supper. That rule exists
  (`sim.ts` 170–178, the `ate` event with `late`). So the chip only has to say "pick berries".
- The store panel is a list to read: what is in the store, supper kept, and one line for the
  road. No buttons.
- The player no longer chooses the mix of berries and tonics. The sign's rule does. See open
  question 2.

### The opening, and what the chip says at each step

Nothing in the opening needed worksite carrying, so no step is replaced; three change their
count or words.

| Step | Chip | Change |
|---|---|---|
| `carryFlame` | "Bring your flame to the hearthstone" | word only: "carry" is now a word the game does not use for the player's hands at home |
| `lightHearthstone` | "Light the hearthstone" | none |
| `pickBerries` | "Pick berries. They heal you in the blight" | counts berries in the store, not the pack. The pack chip appears with the first berry |
| `bindStaff` (craft-r7) | as craft-r7 has it | none |
| `strikeHollow` | "Something cold is at the edge. Strike it" | none |
| `takeRoad` | "Take the road to {region}" | the sign packs the pack, as it already does |
| first keeper home: `openPlans`, `placePlan`, `raisePlan` | as now | the Plans button arrives here, with the keeper's moment |
| `chooseBlessing`, `carryBlessing` | "Choose your blessing at the hearthstone", "Set {blessing} in your open slot" | word only |
| `openLedger` | "Open the hearth ledger" | the Ledger button arrives here |
| `buildWork`, `makeGear`, `gatherFor`, `helpRaise` | as now | none |
| `haul` | gone | the chip falls through to the next real step |
| `fillPack` | gone | the sign does it |
| `pickForPack` | "Pick berries for the road. They heal you out there" | kept, renamed `pickForRoad`: shown when the sign would pack fewer than `packWanted` and berries are on the bushes |
| `feed` | "{keeper} went hungry. Pick berries: it eats as soon as the store has them" | one form, no store visit |
| `takeRoad`, `rest`, `stay` | as now | none |

### Nothing before it works, item by item

| Item | Hidden until | How it arrives |
|---|---|---|
| Store panel tonics row | the first tonic is in the store (`seen` has `tonics`) | a moment, once: title "Tonics", "{keeper} brewed the first tonic.", "A tonic mends more flame than a berry, and your strikes land harder." and "The road sign packs them. Out there, {key} drinks one when your flame is low." Shown at home when it is brewed, or after the homecoming page if it was brewed while away |
| Plans button and key, How to play row | the first plan exists (`state.plans.length > 0`) | the keeper moment that exists gains a line: "It brought a plan. Open your plans with {key}." The chip's `openPlans` step then points at the new button |
| Ledger button and key, How to play row | the first keeper is home | the `openLedger` step that exists; the button fades in with `data-want` |
| Pack chip and its Eat key | the first berry is picked (`seen` has `berries`) | it fades in beside the first "berries to the store" toast: "For the road: 2 of 8" |
| Hearthstone panel slots | show open slots, plus the next one with its condition. No keepers: no slots, one line: "A keeper you bring home lends a blessing. You set it here." | the level moment and keeper moment already say when a slot opens |
| Fight bar slots (home and road) | show open slots only | same moments |
| Blessings row in How to play | the first slot is open | none needed |
| Gear panel rows (craft-r7) | a row shows when its maker is home | the keeper moment gains "It can make your {gear}." |
| `tutorial.note.tonic`, `tutorial.note.haulage` | never shown today | the tonic words move into the moment; the haulage note is deleted |

A save that already has the thing does not get the moment again: on load, whatever is already
true is marked as told.

## 3. Proof by sim

Throwaway copies of the rules were patched and run with `playStory` over seeds 1, 7, 42, 2024 and
99991 (all five gave the same values). Times are days from the start (day − 1 + time / 300),
sampled at home. Scripts are untracked, in `docs/design/screens/local/r8a-measure/`.

On craft-r7's rules (`8ca110d`), ideal player:

| Milestone | today | no hands, nothing added | **supper load (chosen)** | counts at once |
|---|---|---|---|---|
| staff 1, hearth level 1 | 2.2 | 2.2 | **2.2** | 2.2 |
| nest, slot 2, level 2 | 2.22 | 2.22 | **2.22** | 2.22 |
| sawmill | 2.29 | 2.29 | **2.29** | 2.29 |
| garden bed | 4.25 | 4.26 | **4.26** | 4.25 |
| level 3 | 4.3 | 4.33 | **4.33** | 4.3 |
| cloak 1 | 4.39 | 4.39 | **4.39** | 4.38 |
| cloak 2 | 6.2 | 6.2 | **6.2** | 6.2 |
| still | 6.28 | 6.28 | **6.28** | 6.26 |
| slot 3, level 4 | 6.36 | 6.36 | **6.36** | 6.33 |
| first tonic in the store | 6.6 | 6.6 | **6.6** | 6.41 |
| pack 1 | 8.2 | 8.2 | **8.2** | 8.2 |
| quarry | 8.26 | 8.26 | **8.26** | 8.25 |
| level 5 | 8.32 | 8.3 | **8.32** | 8.25 |
| cloak 3 | 8.53 | 8.52 | **8.53** | 8.52 |
| forge, slot 4, level 6 | 10.27 | 10.27 | **10.27** | 10.25 |
| pack 2 | 10.4 | 14.39 | **10.4** | 10.38 |
| staff 2 | 10.45 | 10.45 | **10.45** | 10.43 |
| level 7 | 12.2 | 12.21 | **12.2** | 12.2 |
| dynamo | 12.25 | 14.25 | **12.26** | 12.25 |
| staff 3 | 12.57 | 12.56 | **12.57** | 12.58 |
| goods made at buildings | 300 | 296 | **302** | 431 |
| goods snuffed, suppers missed | 0, 0 | 0, 0 | **0, 0** | 0, 0 |
| warmth at the end (day 15) | 738 | 723 | **738** | 768 |
| wood in the store, homecomings 2 to 7 | 45, 54, 31, 19, 8, 7 | 45, 54, 28, 9, 1, 5 | **45, 55, 36, 22, 11, 9** | 54, 80, 69, 75, 88, 106 |
| gear at the end (staff, cloak, pack) | 3, 3, 2 | 3, 3, 1 | **3, 3, 2** | 3, 3, 2 |
| hauler set to lumber, 3 days away: suppers missed | 4 | 4 | **0** | 0 |
| the same: wood in store, wood waiting | 0, 24 | 0, 24 | **26, 14** | 40, 0 |

The neglectful player is the same in all four (18 suppers missed, warmth 428): it builds nothing.

The largest move under the chosen rule is 0.03 day (9 seconds): level 3, from 4.3 to 4.33.

Checked again on this branch's rules (`bf6f784`, which has the wider circle and room rules that
craft-r7 lacks), and with rule 1 added (berries picked go straight to the store):

| | today | supper load | supper load + berries to the store |
|---|---|---|---|
| All 26 milestones | — | 21 equal; slot 3 and level 4 0.02 sooner; quarry, level 5 and dynamo 0.01 to 0.02 later | the same as the middle column, every one |
| goods made at buildings | 269 | 271 | 277 |
| warmth at the end | 738 | 738 | 738 |
| suppers missed, goods snuffed | 0, 0 | 0, 0 | 0, 0 |
| wood, homecomings 6 and 7 | 3, 5 | 4, 9 | 3, 7 |
| hauler set to lumber: suppers missed | 4 | 0 | 0 |

How long a good waits at a building (two days at home, craft-r7's rules, no hand carry):

| House | today's keeper rules | with the supper load |
|---|---|---|
| Twigjack and a sawmill, wood short | median 40 s, longest 194 s (overnight) | median 39 s, longest 74 s |
| the same, wood at 45 or more | 6 s | 6 s |
| plus Tumblemoss and a bed | median 40 s, longest 193 s | median 29 s, longest 74 s |
| three keepers and a still | median 29 s, longest 182 s | median 29 s, longest 62 s |

So a good is seen waiting for about half a minute, and never overnight.

**Test floors.** None of the floors in `story.test.ts` moves (slot 2 by Greenwake, slot 3 by
Shalefall, slot 4 at Stormfield, tiers, no dimmed blessing, all buildings and 6 nests, staff 1 at
Greenwake, staff 2 at Stormfield, staff 3 and cloak 3 at the end, pack 1 or better, flame 160,
the neglectful floors, determinism). One test changes meaning: "no deadlock without a hauler"
now asserts that with the hauler set to lumber for 3 days nobody misses supper and wood reaches
the store (measured: 0 missed, 26 wood), with no call to `haulByHand`.

Not measured: anything on a screen. The sim cannot say whether the supper walk reads; that is for
the build lane's screenshots.

## 4. The build plan

Five commits, in this order. Each leaves `pnpm check` green.

### Commit 1: makers bring a load home at supper (rules only) (superseded by D-055, not built)

- `rules/hearth/keepers.ts`: add `bringHome(state, keeper)`. For each job of the keeper with a
  `site` and outputs, for each built building of that kind, move
  `min(waiting, storeRoom, room left of HEARTH.haulLoad)` per good to the store; add to
  `tally.taken`; push one `hauled` event with `by: keeper.id` if anything moved. (The measured
  version is in the untracked `supper/…/sim.ts`; it used a cast for the event's goods and should
  not.)
- `rules/hearth/sim.ts` `onDusk`: two loops. First every keeper `deliver`s and `bringHome`s. Then
  every keeper eats. Order matters: with one loop, the first keeper eats before the last has
  brought its berries in (measured: 1 supper missed).
- `rules/hearth/story.ts` `chores()`: delete the `haulByHand` line.
- `rules/hearth/story.test.ts`: rewrite "no deadlock without a hauler" as above. Add a unit test
  beside `keepers.ts`: a load is at most 12, respects store room, only the keeper's own kinds.
- `content/hearth.ts`: nothing new; the load is `haulLoad`.

### Commit 2: the carry verb goes

- `rules/hearth/actions.ts`: delete `haulByHand`. `rules/hearth/index.ts`: drop the export.
  `content/hearth.ts`: delete `handCarry`. `rules/hearth/types.ts` (27 and the `hauled` event):
  `by` is a `KeeperId` only. `report.ts` 152 and `scenes/hearth/index.ts` 2338: drop the
  `!== 'traveller'` checks.
- Tests that used it as a helper: `testkit.ts` `clear()` moves `waiting` to the store directly;
  `room.test.ts` 211 and `building.test.ts` 294–321 use `clear()` or a day's tick; delete the
  tests of the hand carry itself.
- `scenes/hearth/world.ts`: remove `'haul'` from `SpotKind` (193), the rule at 295 and the
  `waitingTotal(b) > 0` branch (319). This is also where craft-r7's requests land: remove
  `sawmill` and `storeShelf` from `BENCHES` and the craft-over-haul rule.
  `world.test.ts` 252–259: delete.
- `scenes/hearth/guide.ts`: delete the `haul` step (73), `HAUL_WORTH` (288), lines 342–345; and,
  for craft-r7, the dead `helpGear` and `gearBeingMade`. `guide.test.ts`: delete its cases.
- `scenes/hearth/index.ts`: delete the haul case (1525–1556; on craft-r7 it is the
  `case 'haul':` label beside `case 'craft':` and the `hint.thenGear` branch), the `haul`
  objective (2658), the imports (56, 60).
- `content/hearth.ts`: delete `travellerCraftRate` (craft-r7's request), with `helpCraft` if
  craft-r7 left it.
- Lines: see the table below.
- `tests/e2e/play-steps.ts` `followChip`: delete the `step === 'haul'` branch and the `haul`
  answer inside the bench walk (the walk waits for `bench`, `store` or `craft` only).

### Commit 3: berries to the store, the pack at the sign

- `rules/hearth/actions.ts` `gatherByHand`: everything goes to `putIn`; the result keeps
  `{ res, n }` (drop `packed`, `stored`). Delete `packToSupper`, `fillPack`'s `want` argument and
  `setPack`'s use from the store panel (keep `setPack` for the homecoming). Keep `topUpPack`,
  `topUpRoom`, `unpack`. Add selector `roadPack(state)`: what `topUpPack` would pack now.
- `game/run.ts` `applyHomecoming` step 1: `setPack` from `run.carry`, then `unpack(state)`,
  **before** the `before` snapshot, so leftovers do not read as goods carried in. `nextStep`
  (221): the `journey.next.pack` branch tests `roadPack` being light, and reads as below.
- `rules/hearth/story.ts`: `fillPack(state)` at both places becomes `topUpPack(state)`; at 225
  add `unpack` after `setPack`.
- `scenes/hearth/index.ts`: the store case (1369–1400) keeps one verb, `tutorial.prompt.store`;
  delete the feed and top-up branches. The node case (1426–1430): one prompt, delete
  `prompt.packFull` and `gatherRest` (366, 1844–1881). `afterGather` toast: `toast.stored` only.
  `setOut()` (1791) stays; it counts `roadPack`. `pickBerries` (2444, 2494) counts
  `state.stock.berries`. HUD call (2857): `hud.setPack(roadPack…)`.
- `scenes/hearth/guide.ts`: delete `fillPack`; `feed` loses `from`; `pickForPack` becomes
  `pickForRoad`; `packLight` reads `roadPack`.
- `scenes/hearth/panels.ts` `store()`: delete the pack rows and buttons (940–1022). Add one
  line: "For the road: {goods}" and keep the supper line.
- `scenes/hearth/hud.ts` `setPack`: text "For the road: {count} of {max}".
- E2E: `play-steps.ts` delete the `fillPack` branch and `fillPackAtStore`; `feed` becomes "walk
  to a bush, hold, wait for the step to clear"; `pickForPack` renamed. `hearth.spec.ts` 655–658:
  assert instead that leaving by the sign packs the pack (`saved().hearth.pack`); 862–878: a
  hungry keeper eats after berries are picked, and the store prompt stays `store`.
  `panels.spec.ts` 298: the store panel has no buttons.

### Commit 4: nothing before it works

- `scenes/hearth/panels.ts` `store()`: the tonics row only when `state.seen` has `tonics`.
- `scenes/hearth/moments.ts` (craft-r7): add `tonicMoment(ctx, keeper)`. `scenes/hearth/index.ts`:
  show it when the `made` event first brings a tonic at home, or after the homecoming page when
  `seen` gained `tonics` while away.
- A once-only record: use the one the level moment uses (space-r7, "says a slot or plan once"); if
  it does not fit, add `told: string[]` to the hearth save with a default in `repairSave` (the
  version stays 1). On load, mark as told whatever is already true.
- `scenes/hearth/hud.ts`: `setHome(lit)` no longer shows the bar buttons and the pack; add
  `setHas({ plans, ledger, pack })`, called from the scene's HUD sync, toggling
  `plansBtn.hidden`, `ledgerBtn.hidden`, `pack.hidden`. The scene ignores the plans and ledger
  keys while hidden.
- `scenes/hearth/panels.ts` `hearthstone()`: draw `state.slots` slots plus the next one; with no
  keepers, the one line. The gear button (craft-r7) stays: the staff works from the start.
- `scenes/combat-kit/bar.ts` (56–83) and `scenes/expedition/hud.ts` (258–275): build open slots
  only; delete `expedition.slot.shut` and `.shut.word`. `ui/touch.ts` mirrors the bar; check it.
- `scenes/hearth/gear/panel.ts` and `gearRows` (craft-r7): a row only when its maker is home.
- How to play (`HOWTO_CONTROLS`): each row gets a `when(state)`; plans, ledger, blessings rows
  follow the rules above.
- `scenes/hearth/moments.ts` `keeperMoment`: the two added lines.

### Commit 5: the documents

`docs/design/game-design.md` (hauling, the pack, the HUD rule "a slot not yet open says so"),
`docs/how-to-play.md` if it names the pack or carrying, `docs/DECISIONS.md` (below).

### Old saves

- **Goods in the pack at home.** On entering the hearth scene from a save that is at home, call
  `unpack(state)`. Nothing is lost; the berries chip rises by what was in the pack. A save made
  on the road keeps its pack: the homecoming unpacks it.
- **Goods waiting at buildings.** As built: moved to the store on load, with any load a keeper
  was carrying (`carryToStore`, save version 1 to 2).
- **A save in the opening with berries in the pack.** After `unpack` the `pickBerries` count
  reads the store, so the step is still done.
- **Moments.** A save that already has tonics, keepers or plans is marked as told on load, so
  nothing replays. The save version is 2 (the migration above).

### Lines

Delete: `hearthScene.prompt.haul`, `hint.thenGear`, `objective.haul`, `prompt.packFull`,
`prompt.topUp`, `prompt.feed`, `objective.feedPack`, `toast.packed`, `toast.both`,
`tutorial.objective.fillPack`, `tutorial.note.haulage`, `tutorial.note.tonic`,
`no.nothingToHaul`, `journey.next.haul`, `ui.store.take`, `ui.store.putBack`, `ui.store.fill`,
`ui.store.packFull`, `ui.store.none`, `ui.store.pack`, `ui.store.packRoom`,
`expedition.slot.shut`, `expedition.slot.shut.word`, and their key entries.

Change or add (final words):

| Key | Now | Final |
|---|---|---|
| `tutorial.objective.carryFlame` | Carry your flame to the hearthstone | Bring your flame to the hearthstone |
| `tutorial.objective.carryBlessing` | Carry {blessing} in your open slot | Set {blessing} in your open slot |
| `hearthScene.objective.pickForPack` → `pickForRoad` | Pick berries for your pack. They heal you out there | Pick berries for the road. They heal you out there |
| `hearthScene.objective.feedBush` → `feed` | {keeper} went hungry. Pick berries, then give them at the store | {keeper} went hungry. Pick berries: it eats as soon as the store has them |
| `hearthScene.hud.waiting` | +{n} waiting | +{n} to come in |
| `hearthScene.hud.packCount` | Pack {count} of {max} | For the road: {count} of {max} |
| `ui.hud.packEmpty` (at home) | Pack empty | Nothing for the road yet |
| `hearthScene.hud.packAria` | Your pack: {count} of {max}. Berries heal you in the blight | The road sign will pack {count} of {max}. Berries heal you in the blight |
| `hearthScene.toast.toppedUp` | {goods} from the store into your pack | Packed for the road: {goods} |
| `hearthScene.hint.few`, `few.body` | Only {goods} in your pack. … | Only {goods} for the road. Berries heal you out there |
| `hearthScene.hint.none`, `few.bodyNone` | Your pack is empty. … | Nothing to pack. Berries heal you out there |
| `hearthScene.hint.store` | The store is the shelf by the hearthstone. It feeds the keepers | The store is the shelf by the hearthstone. All you gather lands here |
| `ui.store.lead` | Everything the keepers have carried home. | Everything gathered, made and brought home. |
| `ui.store.road` (new) | | For the road: {goods}. The road sign packs it. |
| `home.waiting` | Nobody hauled from the {building}: {goods} still waiting there. | {goods} still at the {building}. They come in at supper. |
| `home.idle.siteFull` | The {building} filled up, so {keeper} stopped. Its goods need carrying to the store. | The {building} filled up, so {keeper} stopped until supper. |
| `fix.haul` | Carry its goods to the store by hand, or set Twigjack to hauling. | Its goods come in at supper. Set Twigjack to hauling to bring them sooner. |
| `journey.next.pack` | Fill your pack at the store before you set out. | Pick berries before you set out. The road sign packs them. |
| `journey.map.carry.packEmpty` | Pack empty. Fill it at the store first. | Pack empty. Pick berries at home first. |
| `ui.map.packEmpty` | Your pack is empty. Fill it at the store first? | Your pack is empty. Pick berries at home first? |
| `hearthScene.keeper.hauling` | Hauling carries goods from worksites to the store. With nothing to carry, it fetches loose wood and stone, slowly. | Hauling brings goods from the buildings to the store all day. With nothing to bring, it fetches loose wood and stone, slowly. Every keeper brings one load of its own at supper. |
| `ui.region.highDraught.blurb` | The hearth gains haulage. Goods move without you. | Twigjack hauls for the hearth, and cuts wood. |
| `hearthScene.moment.tonic.title` (new) | | Tonics |
| `hearthScene.moment.tonic.what` (new) | | {keeper} brewed the first tonic. A tonic mends more flame than a berry, and your strikes land harder. |
| `hearthScene.moment.tonic.how` (new) | | The road sign packs them. Out there, {key} drinks one when your flame is low. |
| `hearthScene.moment.keeper.plan` (new) | | It brought a plan. Open your plans with {key}. |
| `hearthScene.moment.keeper.gear` (new) | | It can make your {gear}. |
| `hearthScene.hearthstone.noKeeper` (new) | | A keeper you bring home lends a blessing. You set it here. |

`journey.home.brought.*` ("You carried in {goods}") stays: that is the road, where the traveller
does carry.

### Conflicts

- **craft-r7** (not merged when this was written): `scenes/hearth/index.ts` (the shared
  `craft`/`haul` case, `hint.thenGear`), `scenes/hearth/gear/panel.ts` and `gearRows`,
  `scenes/hearth/moments.ts`, `content/lines/gear.ts`, `tests/e2e/play-steps.ts` (the bench walk),
  `gear.spec.ts`. Build after it merges. Commit 2 also does the clean-up craft-r7 asked space-r7
  for, since it is the same lines.
- **space-r7** (merged): `scenes/hearth/world.ts` spots and `BENCHES`, `guide.ts`, the level
  moment's once-only record, the move-a-building verb (untouched, but it shares the Use key at a
  building: check a building with nothing to do still offers Move and nothing else).
- **wardens-r7** (merged after this branch was cut): `scenes/expedition/hud.ts` slots, for
  commit 4 only.
- The numbers above were measured on craft-r7's rules and on this branch's rules apart, not on
  the two merged. Run the story tests on the merged tree before trusting them.

## 5. Proposed decisions

**D-052 The traveller carries no goods at the hearth.** What hands gather is in the store at
once, berries included. The road sign packs the pack (tonics up to half, berries for the rest,
supper left in the store); what comes home uneaten goes back to the store. There is no carry
verb, no pack buttons, no feeding from the pack. This replaces the part of D-042 that sends
picked berries to the pack and feeds a hungry keeper from it; the supper reserve itself stands.

**D-053 Makers bring a load home at supper.** *(Amended by D-055: goods count in the store as
they are made; there is no load at supper.)* What a building makes waits at the building and
only keepers move it. The hauler hauls all day; at dusk every keeper carries up to one load of
its own goods to the store before anyone eats. Goods do not count where they stand: measured,
that makes 44% more goods and leaves hauling and the Hollow's snuffing with nothing to do.

**D-054 Nothing is shown before it works.** A control, slot, counter, row or key hint appears
when the player can use it, and arrives as a `showMoment` that says what it does and how. Words
may promise what is ahead; controls may not. This replaces "a slot not yet open says so" in the
HUD spec: the bar shows open slots only, and the hearthstone panel shows the next one with its
condition.

## 6. Open questions

Each has a recommendation; the PM decides.

1. **Is the pack part of "carries no goods"?** The brief names the carry verb; the pack is wider.
   **Recommend yes** (commit 3). It is where the hands-full state really is, it is what makes the
   store's button mean three things, and it costs nothing in the sim. If the PM wants the smaller
   change, commits 1, 2 and 4 stand without it.
2. **The player can no longer choose the mix of berries and tonics.** **Recommend accept.** The
   sign's rule (tonics up to half) is what the one-press fill already did, and the e2e player
   uses only that one-press fill. If players ask, add one toggle at the sign, not at the store.
3. *(Superseded by D-055: nothing waits, so there is no "+n".)*
   **"+n to come in" on the stock chips, or nothing?** **Recommend keep it**, reworded. It tells
   the truth about why a plan cannot be paid yet, and the wait is short (median 29 to 40 s).
4. *(Superseded by D-055: there is no hauling.)*
   **Should Twigjack haul sooner when a plan the player has set down is short of a good that is
   waiting?** **Recommend not now.** The longest wait measured is 74 s. Revisit if a screenshot
   shows a player stuck beside a full sawmill.
5. *(Superseded by D-055: the Hollow now leaves a making building cold; see "As built".)*
   **Does the supper load take the teeth from the Hollow's snuffing?** Less waits outside the
   light at night. In the ideal story nothing is snuffed today either. **Recommend accept**, and
   let the round that next touches the Hollow decide whether night work should be the risk.
6. **Cloak 3's cost names tonics about 0.4 day before the first tonic.** **Recommend keep.** A
   cost is a goal, not a control, and Pailican has just arrived saying what it brews.
7. **"Carry your flame" and "Carry {blessing}".** **Recommend the rewording above** ("Bring",
   "Set"), so the word is not taught in the first second and then never used.
8. **Should the Plans and Ledger buttons hide?** They are small and labelled. **Recommend yes**:
   both open onto "nothing yet" for the first 2 days, and each already has a chip step that
   introduces it.
9. **Shut blessing slots on the bar.** Hiding them changes a line of the HUD spec. **Recommend
   hide**: four "Not open" boxes on the first road are the same complaint as the tonics row. The
   hearthstone panel still shows the next slot and what opens it.
10. **Leftover pack food at homecoming: say it?** **Recommend no line.** It is put back before
    the report's count, so the report stays about what the road gave.
