# Hearthwild — the pitch (canonical)

Text transcription of the user's concept artifact, "Hearthwild pitch demo" (a game concept in eleven short chapters). The full artifact, including every painted scene and the drawing code that defines the art style, is saved verbatim as [pitch-demo.html](pitch-demo.html) (open it in a browser). **This pitch is the framing, style, lore and design of the game. Any deviation needs an entry in `docs/DECISIONS.md`.**

> A solo action RPG with a creature-run base, told as a picture book. You fight alone. The creatures you befriend keep your hearth, make your gear, and each lends you one blessing. One rule lights every page: **warm light is home, cold light is harm**.

## 1. The Ringwright
Someone has learned to tear a creature's element out of it and forge it into a ring. What is left behind is a Hollow, an empty husk with a cold light where its heart was. The Ringwright wears six stolen elements, and six Wardens hold the six regions for him.

*Plate: the Ringwright among Hollows, six stolen rings chained above him. Caption: "Six rings, six empty creatures. The only cold light in the book is his."*

Lore notes:
- **Embers.** Every creature carries an ember of one element. It is why moss grows where Tumblemoss sleeps and why Kilnback never goes cold. An ember shared freely is a blessing. An ember taken is a ring.
- **Hearthstones.** Old standing stones that hold a circle of warm light. Creatures settle where one is lit. Yours stood dark for a generation until you carried a flame back to it.
- **The Ringwright.** Once the best keeper in the valley. When his oldest companion died, every blessing it had lent him died too. He swore never to depend on a living thing again, and learned to keep the ember without the creature.
- **Hollows and Wardens.** A creature without its ember does not die. It forgets warmth and hunts for it. The Wardens are keepers who accepted his rings, and each one's own companion is the Hollow that guards them.
- **The lantern.** Your lantern holds flame from your hearthstone. It is your weapon, and it is how a blessing reaches you when you are far from home. If the hearth goes dark, so does the lantern.

## 2. A hearth at dusk
You keep a hearthstone. Around it the light is warm: your lantern, the forge, and the blessings at your feet. Everything you build starts here, and everything out in the dark wants it gone.

*Plate: dusk at the base: the traveller, Kilnback at the forge, the hearthstone, a Hollow at the edge. Caption: "Kilnback minds the forge; something waits past the lamplight."*

## 3. Making a friend
Creatures freed from the blight are wary. There is no fight and nothing to throw. You set the lantern down, crouch, hold out food and wait while the ring of trust closes. If it does, the creature follows you home.

*Plate: the traveller offers a berry to a wary Twigjack in a meadow; HUD chip "Hold to offer a berry". Caption: "Twigjack comes close, backs off, and comes close again."*

## 4. The hearth at work
At home each creature takes the work its element suits. Tumblemoss plants and Pailican waters. Grubble quarries, Kilnback smelts, Glimmoth charges the dynamo that lights the lamps, and Twigjack hauls it all to the store. None of them will ever fight for you.

*Plate: six creatures at work around the hearthstone at dusk; HUD chip "Hearth Lv 4". Caption: "Six keepers, six kinds of work, one warm circle of light."*

**The hearth ledger** (6 keepers · food 124 · comfort good):

| Keeper | Doing | State |
|---|---|---|
| Tumblemoss | Planting, garden bed | Content |
| Pailican | Watering, garden bed | Working |
| Grubble | Quarrying, east face | Working |
| Kilnback | Smelting, forge | Needs ore |
| Glimmoth | Charging the dynamo | Working |
| Twigjack | Hauling to the store | Hungry |

## 5. Six keepers
Each keeper has an element, work it is good at, needs you have to meet, and one blessing it lends you for as long as it lives at your hearth.

| Keeper | Element (colour) | Character | Blessing | Work |
|---|---|---|---|---|
| Tumblemoss | Leaf `#7d9a4e` | Naps in flowerbeds. The sprout on its head blooms when it is happy. | **Root Snare** holds enemies in place | Planting, gathering |
| Pailican | Water `#4f8fa3` | Scoops the river into its bill and empties it over whatever looks thirsty. | **Tide Wall** knocks back and soaks | Watering, cooling |
| Grubble | Stone `#9a8f80` | Digs with shovel claws and hoards shiny pebbles under its bed. | **Stone Skin** absorbs the next hit | Quarrying, building |
| Kilnback | Fire `#d9623a` | Slow and stubborn, with a working kiln for a shell. Keeps the hearth warm in winter. | **Kiln Breath** a sweep of flame | Smelting, kindling |
| Glimmoth | Spark `#e8c14a` | Drawn to anything metal. Its lantern tail charges the dynamo and the lamps. | **Chain Spark** jumps between enemies | Generating, night watch |
| Twigjack | Wind `#a9c7b8` | Skittish and quick. Carries timber on its back and never takes the same path twice. | **Gale Step** a fast dash | Hauling, lumber |

## 6. While you are away
The hearth does not wait for you. Once a keeper has a job it does it every day: the garden is planted, watered, picked and carried to the store without a word from you. At dusk they eat, Glimmoth lights the lamps, and most of them sleep while Kilnback keeps the forge going through the night.

*Plate: a day and a night at the hearth with no traveller: work, supper, lamps, sleep, and a Hollow turned back by the lamplight; HUD chips "Day / Dusk / Night", "Berries 124", "Ingots 12". Caption: "A day and a night in eight seconds. Watch the left edge after dark."*

The lamps matter. Their warm circle is what keeps Hollows out, so a hearth with a fed Glimmoth and a full dynamo is safe to leave, and a neglected one is not.

Chains:
- **Garden to pack.** Tumblemoss plants, Pailican waters, Twigjack carries the harvest to the store. *You leave with food and tonics.*
- **Quarry to staff.** Grubble cuts stone and ore, Kilnback smelts it overnight. *Your lantern staff is tempered and your buildings go up.*
- **Dynamo to lamplight.** Glimmoth charges the dynamo and lights the lamps at dusk. *The hearth holds while you are gone, and keepers can work a night shift.*
- **Care to blessing.** A keeper that is fed, rested and good at its work lends a stronger blessing. *Running the hearth well is how you level up.*

**When you come home:**
- Two days away. The store gained 38 berries, 21 stone and 6 ingots.
- Kilnback finished tempering your staff.
- Kiln Breath rose to Tier II. Kilnback has mastered the forge.
- Twigjack went hungry for a night. Gale Step is a little dimmer until it has eaten.
- A Hollow tested the lamps after dark and turned back.

## 7. Growing the hearth
Stockpiles become buildings. You set a plan down wherever it fits and whoever is free comes to raise it. A new building means better gear, new work, and room for one more creature.

*Plate: creatures raise a sawmill beside the hearthstone; a dashed gold ghost outline becomes the building; HUD chip "Sawmill · 12 wood, 6 stone". Caption: "A sawmill goes up before the lamps are lit."*

## 8. Blessings
Every keeper at your hearth lends you one blessing. You choose which to carry at the hearthstone, and only there. A blessing grows as its keeper is fed, rested and good at its work, so a well-run hearth is how you get stronger.

Slots shown: Gale Step (Twigjack · Tier II), Tide Wall (Pailican · Tier III), Chain Spark (Glimmoth · Tier II), Kiln Breath (Kilnback · Tier I), Unopened (Rank 4), Unopened (Rank 6).
On the bench: **Root Snare** (Tumblemoss) and **Stone Skin** (Grubble). Gear from the hearth: **forge-lit lantern staff** and **mosswoven cloak**.

## 9. Into the blight
Then you go out alone. Your blessings burst out from under your feet and settle on the ground around you (concentric dashed rings, one per blessing carried). When you call on one, an echo of the keeper that lent it rises behind you: Twigjack for the dash, Pailican for the wave, Kilnback for the breath of flame. Each Hollow you break gives back the light that was taken.

*Plate: the traveller fights three Hollows with blessings and creature echoes; HUD chip "Four blessings carried". Caption: "The keepers stay home. Only their warmth comes with you."*

## 10. The road to the Ringwright
Six regions lie between your hearth and the Ringworks. Each is held by a Warden wearing one stolen ring. Break the Warden, and the region's creatures wake, one of them comes home with you, and the hearth learns to do something it could not do before.

*Plate: a parchment map; a dashed road from the hearth through six regions to the Ringworks, a lantern travelling along it. Caption: "Each ring you pass turns from cold to warm."*

**Part one · learning to keep a hearth**
1. **The High Draught** (Wind). Warden Gale. Twigjack comes home. *The hearth gains haulage:* goods move without you. You gain Gale Step.
2. **The Greenwake** (Leaf). Warden Briar. Tumblemoss comes home. *The hearth gains a garden* and its first food chain. You gain Root Snare.

**Part two · what a ring costs**
3. **The Low Fens** (Water). Warden Sluice. Pailican comes home. *Crops grow twice as fast* and tonics can be brewed. You learn that Hollows were once keepers' companions.
4. **Shalefall** (Stone). Warden Cairn. Grubble comes home. *The hearth gains a quarry*, stone buildings and a third blessing slot. The Warden's own Hollow hesitates before it strikes.

**Part three · mending**
5. **The Cinder Steps** (Fire). Warden Ashmother. Kilnback comes home. *The hearth gains a forge* and night smelting. A broken ring, returned to its Hollow, wakes it.
6. **Stormfield** (Spark). Warden Glass. Glimmoth comes home. *The hearth gains power, lamps and a mending bench:* bring a Hollow home with its ember and it becomes a keeper again.

**The last page — The Ringworks.** The Ringwright, six blessings against six stolen rings. By now your hearth can mend what he made, including the Hollow that used to be his oldest companion. What you do with it is the ending.

## 11. And home again
That is the whole book, read in a circle. Each time round the circle is a little wider: one more region, one more keeper, one more thing the hearth does on its own.

1. **Break the blight.** Fight alone and free a region's creatures.
2. **Befriend.** Coax the ones you freed into coming home.
3. **Tend the hearth.** Their work becomes gear, buildings and stronger blessings.
4. **Choose your blessings.** Set what you carry, then go a little further.

Painted in dusk plum, meadow sage, path ochre and parchment, with lantern gold for everything that is yours.

| Dusk | Sage | Ochre | Parchment | Lantern | Frost |
|---|---|---|---|---|---|
| `#3b3350` | `#6f8256` | `#b99766` | `#e6d5ae` | `#f2b54a` | `#bfeee6` |

Type: display *IM Fell English* (italic), body *Alegreya Sans*. Ink `#2a2130`.
