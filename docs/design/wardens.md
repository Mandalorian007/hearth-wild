# The Wardens

Design for round 7 (`wardens-r7`). Build from this page; the numbers marked "start" are a first
setting to tune with the bot profiles, everything else is meant as written.

Sources: `docs/design/pitch.md` (who the Wardens are), `content/wardens.ts`, `rules/combat/boss.ts`,
`rules/combat/wardens.test.ts`, the cold reviews (`cold-keys-3.md`, `cold-touch-3.md`) and
`road-r5.md`.

## 1. What is wrong today, in numbers

Measured on `main` at "Round 7 briefs", eight seeds, the kit the hearth really gives, four berries.

| Warden | Standard bot | Careful bot | Careless bot (holds Strike, never steps) |
|---|---|---|---|
| Gale | 27 s, loses 23 flame | 31 s, loses 0 | 24 s, loses 110, never falls |
| Briar | 32 s, loses 23 | 35 s, loses 0 | 28 s, loses 138, never falls |
| Sluice | 34 s, loses 43 | 36 s, loses 0 | 27 s, loses 95, never falls |
| Cairn | 35 s, loses 43 | 37 s, loses 0 | 35 s, loses 112, never falls |
| Ashmother | 40 s, loses 55 | 41 s, loses 5 | falls 8 of 8 |
| Glass | 42 s, loses 48 | 45 s, loses 0 | 38 s, loses 172, never falls |
| The Ringwright | 46 s, loses 31 | 46 s, loses 0 | 40 s, loses 88, never falls |

- The careless bot is the **fastest** on six of seven Wardens. Ignoring every move is the best
  plan as long as the berries last. That is the "run them down" complaint, measured.
- A Warden can be hurt at any moment except behind a stone shell or a cold wick. Stepping a move
  earns nothing but not being hit.
- A phase is the same loop with one more move and a shorter rest. Nothing in the arena, the light
  or the music changes.
- A Warden says three things in a whole fight (before, one phase line, after) and most of those
  lines are 10 to 13 words.

## 2. The duel rule (all seven share it)

One rule carries the whole design. Everything else is per-Warden content.

1. **A Warden's guard is closed unless the player opened it.** A strike on a closed guard does
   nothing: a dull knock, a small grey puff, no number, no bar movement. The Warden strip says
   `Guard closed: answer its move`.
2. **Every move has one answer.** When the move ends and the answer was given, the Warden is
   **open** for a set time. The three answers:
   - **Step it.** The move ends without hurting the traveller. The Warden overshoots and stumbles.
   - **Break it.** Land a full three-swing combo on the thing that guards it (a shell layer, a
     cold wick, a link).
   - **Turn it.** Make the Warden's own move land on the Warden or on its own things.
3. **Open looks like one thing everywhere.** The ring on the Warden goes from tight and dark to
   loose and **gold-rimmed**, turning slowly; the Warden kneels on one knee; a gold arc drains
   around the ring to show the time left; the strip says `Open: strike now`. Gold means "yours":
   this is the only time the Warden carries gold.
4. **Closed looks like one thing everywhere.** The ring is tight, dark, still. No frost on it
   (frost is harm, and a closed ring harms nobody).
5. **A missed answer costs the opening, not the fight.** If the move hurt the traveller, the
   Warden recovers for 0.7 s (as today) with its guard closed and goes on.
6. **It tires.** After three moves in a row with no opening, the Warden is open for 1.2 s anyway
   (about one combo) and says its "tired" breath sound, no line. A player who cannot yet answer
   still moves the bar, slowly, and pays for it in flame. Three unanswered moves cost 42 to 60
   flame, so this is never the good plan.
7. **A phase line holds the fight.** While a phase line shows (1.5 s stagger, as today) the
   Warden does not start a move (the round-6 rule). The first move of a new phase is the new
   move, alone, once, with a rest half again as long. Then the loop.
8. **Blessings follow the same rule.** A blessing does no harm to a closed guard. In an opening
   it counts in full. Each Warden below names the one blessing trick that is its own.

Budget arithmetic, for tuning. One full combo is 44 damage in 0.98 s before the staff factor.
A 2.5 s opening fits two combos for a player already close: 88 at staff 0, 101 with the bound
staff, 119 and 136 with the forge-lit staffs. A learning player lands about one and a half. One
cycle (rest, telegraph, move, opening) is 5 to 6 s; a cycle with a missed answer is about 3.6 s.

| | Guard today | Guard, start | Openings, flawless | Flawless | Learning player (answers 2 of 3) |
|---|---|---|---|---|---|
| Gale | 720 | 720 | 8 to 9 | about 47 s | 60 to 90 s |
| Briar | 980 | 900 | 9 | about 50 s | 65 to 95 s |
| Sluice | 1080 | 1000 | 10 | about 55 s | 70 to 100 s |
| Cairn | 1250 | 1000 | 9, plus two shells | about 60 s | 75 to 105 s |
| Ashmother | 1500 | 1100 | 10 | about 60 s | 75 to 105 s |
| Glass | 2000 | 1300 | 11 short ones | about 60 s | 75 to 105 s |
| The Ringwright | 2400 | 2400 | 17 | about 105 s | 120 to 160 s |

These are sums, not measurements: the rule does not exist yet. The build lane measures with the
bot profiles and tunes guard first, opening length second, rest last.

## 3. Lines: the shape every Warden follows

Speech plate rules (all Wardens): the plate sits in the top third, never over the Warden or the
traveller (if either is in the top third it moves to the bottom third); one line at a time; a
line shows for 2.2 s; it never pauses the fight; a newer line replaces an older one except that
a phase line is never replaced.

| Key | When | How often |
|---|---|---|
| `warden.<id>.before` | The Warden rises. It does not move until the line has shown for 1.5 s | Once |
| `warden.<id>.phase2`, `.phase3` | Phase change | Once each |
| `warden.<id>.hit` | Its move hurts the traveller | First time, then at most every 12 s |
| `warden.<id>.opened` | Its guard opens by an answer (not by tiring) | First time in each phase |
| `warden.<id>.low` | Guard at or under 25% | Once |
| `warden.<id>.after` | The ring breaks | Once |

Every line is under nine words, sentence case, picture-book plain. The older, longer lines in
`content/lines/combat.ts` are replaced by the ones below (the `story.warden.*` page lines are
not touched).

## 4. Warden Gale, the High Draught

**Who.** The hill's kite-keeper. Twigjack ran ahead of her and found the wind. She took the ring
so the wind would never drop and no kite would ever come down. Now she cannot stop running, and
the Twigjack beside her is a Hollow that only chases.

**Blessing won:** Gale Step. **Signature:** the run-through. **Target:** 60 to 90 s for a
learning player. **Phases:** 2.

### Phase 1, "The run" (guard 100% to 50%)

- **Pattern:** `dash` only. Rest 1.5 s. Her companion stays back at the arena edge in this phase
  and does not lunge (it is drawn straining forward, held by a thread of frost from her ring).
- **Telegraph picture:** she plants one foot and leans; a frost band 480 by 100 px draws from her
  through the traveller's place over 0.9 s, filling from her end like a breath of cold air; grass
  in the band lies flat.
- **Answer: step it.** Leave the band before it fills. She runs past, skids, and drops to one
  knee at the far end: **open 2.5 s**.
- **If it lands:** 16 flame, she wheels round (0.7 s), guard closed.

### Phase 2, "The gust back" (50% to 0)

- **New move, alone first:** `dash2`, the run-through. She dashes, turns on the spot and comes
  back down a second lane 0.7 s later. Both lanes draw at once at the start: the first bright
  frost with one pip, the second paler with two pips, so the player sees "one, then two".
  Introduced once on its own with a 2.3 s rest after it.
- **Loop:** `dash2`, `dash`. Rest 1.5 s.
- **Answer: step both.** The opening comes only after the second pass misses: **open 3.0 s**.
  Stepping the first and being hit by the second earns nothing.
- **Companion:** let go of its thread, it now lunges (as today). Stilling it still staggers her
  for 3 s, and that stagger counts as an opening: the one fight where the "break it" answer is
  shown as a bonus, not a need.

**Signature and the blessing.** The run-through is Gale Step seen from the wrong side: a dash
that passes through and cuts. The win plate says `Gale Step: now you run through them`.
**Blessing trick:** none yet (the player has no blessing here).

**Arena, light, music.**

| | Arena | Light | Music |
|---|---|---|---|
| Phase 1 | A bare hilltop. Six kites on long strings stand stiff in a wind that never changes. Grass leans one way | Pale, flat, the lantern is the only warm thing | `warden` mood as today |
| Phase 2 | The wind turns round: grass flips to lean the other way in one sweep, two kite strings snap and the kites tumble across the arena (picture only, no harm) | A shade darker; the kneeling pose and gold rim read brighter against it | The pulse gains a fourth beat and the arp chance rises; a rising bell run marks the change |
| Freed | The wind drops. Grass stands. The four kites left drift down on slack strings | Warm gold washes out from the broken ring | The home theme, four bars |

**Lines.**

| Key | Line |
|---|---|
| `before` | The wind never drops here. I made sure. |
| `phase2` | Twigjack used to run ahead of me. |
| `hit` | Too slow, little lantern. |
| `opened` | My feet. They will not hold. |
| `low` | If I stop, the kites come down. |
| `after` | So still. I forgot how heavy I was. |

**What must be taught first.** Today stages 1 and 2 are won standing still and holding Strike
(cold reviews), so the first Warden is the first time a step matters.

| Stage | Must teach | How |
|---|---|---|
| High Draught 1 | Step a lane, then strike the thing that missed | The first stalker's lunge draws the same band, takes 0.9 s, and a lunge that misses leaves the stalker sat down for 1.5 s with the same gold rim. A stalker that is not sat down takes half damage from the front while it winds up, so trading blows is plainly worse. Hint: `Step aside (Space), then strike` |
| High Draught 2 | Do it twice in a row; eat between | Two stalkers that lunge one after the other, 0.7 s apart: the shape of `dash2` before the Warden shows it |

## 5. Warden Briar, the Greenwake

**Who.** A gardener who could not bear one more autumn. The ring keeps every leaf where it is:
nothing wilts, nothing flowers, nothing leaves. Tumblemoss used to roll through the beds
spreading seed. The Hollow beside Briar only holds things down.

**Blessing won:** Root Snare. **Signature:** caught in its own roots. **Target:** 65 to 95 s.
**Phases:** 3.

### Phase 1, "The beds" (100% to 60%)

- **Pattern:** `rootPatches` only (two circles, radius 105, 0.95 s). Rest 1.6 s.
- **Telegraph picture:** a vine runs along the ground from Briar's feet to each patch, so each
  patch is plainly tied to Briar. The circle draws in frost, thorns push up as it fills. A patch
  that caught nobody stays as dull brown bramble for 2.5 s (never frost: D-043).
- **Answer: step it.** Both patches close on nothing; Briar hauls on slack vines and tips
  forward: **open 2.0 s**.
- **If it lands:** 6 flame and held for 1.0 s (a sidestep tears free, as today).

### Phase 2, "The lash" (60% to 30%)

- **New move, alone first:** `lash`, a band 420 by 92 px, 0.7 s. Introduced once on its own.
- **Loop:** `rootPatches`, `lash`. Rest 1.5 s.
- **Answer: turn it.** If the lash band crosses one of Briar's own standing bramble patches, the
  whip snags in it. Briar is held by its own roots: **open 3.0 s, and strikes land 25% harder**
  (the same number as Root Snare). The player learns to stand with a bramble between themselves
  and Briar. A lash that is only stepped earns a short opening, **1.2 s**.
- **Picture for the snag:** the whip wraps the bramble, the vine pulls tight, Briar is yanked to
  one knee facing the patch. The word `Snagged` rises once, in gold.

### Phase 3, "The hedge" (30% to 0)

- **New move, alone first:** `hedge`. Six patches in a ring of radius 260 around the traveller,
  one place in the ring left empty, 1.1 s. The gap is on the side away from Briar the first
  time, and random after.
- **Loop:** `hedge`, `lash`, `rootPatches`. Rest 1.4 s.
- **Answer:** leave by the gap (step it: **open 2.0 s**), and the lash that follows nearly always
  crosses the hedge (turn it: **open 3.0 s**, harder strikes).

**Signature and the blessing.** Being caught in one's own roots, with the +25%, is Root Snare.
Win plate: `Root Snare: now you hold them still`. **Blessing trick:** Gale Step crosses a closing
patch or the hedge gap without being held.

| | Arena | Light | Music |
|---|---|---|---|
| Phase 1 | A walled garden, every bed full and still. Not one petal on the ground | Deep green shade | `warden` mood |
| Phase 2 | The beds along two walls heave up into bramble: the arena is a third smaller (picture and wall, no harm) | Shade closes in at the edges | A low plucked figure joins on the off-beat |
| Phase 3 | Buds show on the brambles, still shut | A little warmer at the centre | The lead moves up an octave |
| Freed | Every bud opens at once; leaves start to fall, slowly | Gold | Home theme |

| Key | Line |
|---|---|
| `before` | Nothing here wilts. Nothing here leaves. |
| `phase2` | My garden never flowers either. |
| `phase3` | Hold still. Please. It is easier. |
| `hit` | There. Rooted. Now you can stay. |
| `opened` | My own roots. Let go of me! |
| `low` | One autumn. I could not bear one. |
| `after` | It let go. I thought I held it. |

**Taught first.** Greenwake 1: a bramble patch alone on the path with a Hollow behind it, and a
sign-post picture of a lunge snagging (Hollows that lunge through bramble are held 1.5 s).
Greenwake 2: Gale Step across a gap, as the teaching table already asks.

## 6. Warden Sluice, the Low Fens

**Who.** The lock-keeper. One spring the fen took three houses, and Sluice swore the water would
never move again unless told to. The ring holds all of it back. Pailican, who poured water on
anything that looked thirsty, was the price.

**Blessing won:** Tide Wall. **Signature:** the flood that puts out its own lights.
**Target:** 70 to 100 s. **Phases:** 3. This is the fight where the player learns Hollows were
companions (`phase2`).

### Phase 1, "The gate" (100% to 65%)

- **Pattern:** `wave` only: a band 760 by 320 px, 1.0 s, pushes 260 px and soaks. Rest 1.6 s.
- **Telegraph picture:** Sluice lifts both arms and a low frost wall stands up across the arena
  on Sluice's side, with chevrons showing which way it will roll. The ground it will cross
  darkens like wet stone.
- **Answer: step it.** The band is too wide to walk out of from its middle; the player must be
  near an edge, or sidestep **through the crest** (the 0.25 s of the sidestep). Either way the
  wave empties Sluice's arms: **open 2.5 s**.
- **If it lands:** 15 flame, pushed, soaked 4 s (slowed), and a puddle stays 7 s.

### Phase 2, "The cross-current" (65% to 30%)

- **New move, alone first:** `crossWave`: two waves at right angles, 0.5 s apart. Both draw at
  the start, numbered with pips like Gale's lanes. One quarter of the arena is touched by
  neither; a still, dry patch is drawn there.
- **Loop:** `crossWave`, `wave`. Rest 1.5 s.
- **Answer: step both.** **Open 3.0 s** after the second.

### Phase 3, "The cold wicks" (30% to 0)

- **New move, alone first:** `summonWick`. Sluice sets one cold wick on a post at the far side.
  While any wick burns, an answered move does **not** open the guard (strip: `Lit by a cold
  wick: put it out`). At most two wicks in the fight, as today.
- **Loop:** `summonWick` (skipped when a wick stands or both are spent), `wave`, `crossWave`,
  `wave`. Rest 1.4 s.
- **Answer: turn it, or break it.** A wave that rolls over a wick puts it out (water on a
  candle): stand so the wick is behind you, step the wave, and Sluice has drowned its own light:
  **open 3.5 s**. Or walk over and break the wick with a full combo (**open 2.5 s**), which costs
  a wave to the back.

**Signature and the blessing.** The wave that pushes and soaks is Tide Wall. Win plate:
`Tide Wall: now the water answers you`. **Blessing trick:** Root Snare holds Sluice's companion
in the wave's path; a companion hit by the wave is stilled, and that staggers Sluice (3 s, open).

| | Arena | Light | Music |
|---|---|---|---|
| Phase 1 | A stone lock floor between two high gates. Water stands behind the gates, far above head height, perfectly flat | Grey-blue, dim | `warden` mood |
| Phase 2 | The side gate cracks; a thin fall of water runs down it (picture). Shallow water films the floor: footsteps ring | Ripples of pale light move over the floor | A second bell line a fifth above, echo chance up |
| Phase 3 | Wick posts rise at the far side. The floor shows the traveller's reflection | Only the lantern, the wicks (frost) and the gold rim | Pulse drops to half time, bass louder |
| Freed | Both gates open a hand's width; the water goes out gently, reeds stand up | Gold | Home theme |

| Key | Line |
|---|---|
| `before` | I hold the water back. All of it. |
| `phase2` | Every Hollow was somebody's companion. Nobody told you? |
| `phase3` | I kept the water. Not who carried it. |
| `hit` | Float. It is easier than standing. |
| `opened` | My wick! It is dark in here. |
| `low` | The banks are going. I can feel it. |
| `after` | She watered anything thirsty. I miss that. |

`opened` in phases 1 and 2 (no wick yet) uses `warden.sluice.opened.dry`: `Empty. Give me a
moment to fill.`

**Taught first.** Low Fens 1: a lone cold wick lighting a Hollow, with the strip line, so the
wick is known before the Warden. Low Fens 2: a Hollow that throws a small wave down a narrow
plank, wide enough that only a sidestep through it works.

## 7. Warden Cairn, Shalefall

**Who.** A quarryman who lost his brother to a slide and decided stone was right: stone does not
grieve. The ring made him as hard as he asked. Grubble, who ate the hill to keep it steady, is
the Hollow beside him, and it is the first Hollow in the story that does not want to strike.

**Blessing won:** Stone Skin. **Signature:** the shell. **Target:** 75 to 105 s. **Phases:** 3.

### Phase 1, "The weight" (100% to 65%)

- **Pattern:** `slam` only: a circle of radius 230 around Cairn, 1.0 s. Rest 1.6 s. Cairn walks
  slowly toward the traveller between slams.
- **Telegraph picture:** both fists rise; the frost circle fills from the rim inward, so the
  safe ground is plainly outside; small stones hop.
- **Answer: step it, then come back.** After a slam that hit nobody, Cairn's fists are stuck in
  the ground: **open 2.5 s**. The player must walk out and back in: the fight's rhythm is out,
  in, strike.

### Phase 2, "The shell" (65% to 30%)

- **New move, alone first:** `shellUp`. Cairn pulls two layers of stone over himself. While the
  shell stands, an answered slam does not open him.
- **Loop:** `shellUp` (when no shell stands, at most every 9 s as today), `slam`, `slam`.
- **Answer: break it.** A full three-swing combo cracks one layer (as today); single swings do
  nothing and the strip says `Stone shell: land all three swings`. The layers can be cracked at
  any time, between slams. The second crack: **open 3.0 s** (today's 2.5 s stagger, lengthened).
- **Picture:** layer one cracks with a gold seam; layer two falls away in plates.

### Phase 3, "The slide" (30% to 0)

- **New move, alone first:** `boulders`: three circles of radius 115 lobbed to where the
  traveller stands, 1.0 s apart in landing.
- **Loop:** `shellUp`, `boulders`, `slam`.
- **Answer: turn it.** A boulder that lands on Cairn cracks a shell layer, or with no shell
  opens him: **open 3.0 s**. The player stands close and steps away. Combos still crack layers.
- **The companion.** At the start of this phase the Grubble Hollow steps between Cairn and the
  traveller, raises itself to strike, and does not. It stands there, shaking, for the rest of
  the fight; it never attacks again. It can be walked round. Stilling it is not needed and the
  strip says so: `It will not strike. Leave it be`. (Today it hesitates 0.5 s and then strikes.)

**Signature and the blessing.** The shell that takes the hit is Stone Skin. Win plate:
`Stone Skin: now it takes the blow for you`. **Blessing trick:** Tide Wall cracks one shell
layer (water finds the seam).

| | Arena | Light | Music |
|---|---|---|---|
| Phase 1 | A quarry floor, cut square. Stacked blocks at the edges | Hard noon grey | `warden` mood |
| Phase 2 | Each slam drops a stack: rubble narrows the floor (picture and wall) | Dust haze, lower contrast | The thump moves to every beat |
| Phase 3 | A slow fall of pebbles down the back wall for the whole phase | Dust lit warm by the lantern | The thump stops; one long low bell under the lead. Quiet on purpose |
| Freed | The pebbles stop. The Grubble Hollow sits down | Gold | Home theme |

| Key | Line |
|---|---|
| `before` | Stone does not grieve. Strike it and see. |
| `phase2` | Under the stone, more stone. Keep knocking. |
| `phase3` | Why does it wait? I said strike! |
| `hit` | That is what a mountain weighs. |
| `opened` | A crack. There was never a crack. |
| `low` | I am so tired of being heavy. |
| `after` | It flinched. It never wanted to hurt anyone. |

**Taught first.** Shalefall 1: a shelled Hollow alone, with the three-swing strip line.
Shalefall 2: a Hollow that lobs one stone, placed so its stone lands on a shelled Hollow and
cracks it if the player stands beside that Hollow.

## 8. Warden Ashmother, the Cinder Steps

**Who.** The village oven-keeper. She baked for every house on the Steps and Kilnback sat in
her oven and kept it. One hard winter the fire went out for a night. She took the ring so it
never would again. She is warm enough for both of them now, and the kiln on her back is a
Hollow that does not know her.

**Blessing won:** Kiln Breath. **Signature:** the turning breath. **Target:** 75 to 105 s.
**Phases:** 3. **Ending:** the ring goes back to Kilnback (`ringReturn`, as today).

Ashmother is the Warden who is answered by going **toward** her.

### Phase 1, "The oven door" (100% to 65%)

- **Pattern:** `cone` only: 90 degrees wide, reach 440, 0.9 s. It leaves burning ground for
  4.5 s. Rest 1.6 s.
- **Telegraph picture:** she draws breath, the kiln mouth on her back glows frost-white, and a
  frost cone fills from her outward. Behind her, where the kiln's back plate is, a small gold
  mark shows: the way in.
- **Answer: step it and stay near.** If the breath hit nobody **and** the traveller is within
  220 px of her when it ends, her back is open: **open 2.5 s**. If the traveller ran far away
  instead, she is open only **1.0 s**: not enough to walk back. The hint the first time:
  `Go round her, not away`.

### Phase 2, "The turning breath" (65% to 30%)

- **New move, alone first:** `sweep`: three cones, 0.4 s apart, each turned 60 degrees on from
  the last, always the same way round in one sweep (chevrons on the ground show which way). All
  three draw at the start, pipped one, two, three.
- **Loop:** `sweep`, `cone`. Rest 1.5 s.
- **Answer:** walk round behind the sweep, in the same direction, and be within 220 px at the
  end: **open 3.0 s**.

### Phase 3, "Cinders" (30% to 0)

- **New move, alone first:** `embers`: four lobbed circles of radius 100 that leave burning
  ground. They are pressure, not a question: there is no opening for stepping them.
- **Loop:** `embers`, `sweep`, `cone`. Rest 1.4 s.
- **Answer:** as before, but the way round her is now through gaps in burning ground. The
  embers never land within 150 px of Ashmother, so there is always a way in close.

**Signature and the blessing.** The sweep of flame is Kiln Breath. Win plate:
`Kiln Breath: now the fire is yours to give`. **Blessing trick:** Tide Wall puts out burning
ground it rolls over, and a Stone Skin shell lets the player stand in one breath and keep the
opening.

| | Arena | Light | Music |
|---|---|---|---|
| Phase 1 | A round bakehouse floor, cold ovens in the wall, grey ash everywhere | Dim, ash-grey. Her burning ground glows frost-pale, never orange (orange is home) | `warden` mood |
| Phase 2 | The wall ovens light one by one with the cold pale flame | Paler, flickering | A fast arp joins; bpm 92 to 100 |
| Phase 3 | Ash falls like snow. One wall oven, low down, shows a small true-orange glow: Kilnback's old place | The orange glow is the only warm thing but the lantern | The arp drops out; lead alone over bass |
| Freed, then ring returned | She kneels. The player carries the ring to the kiln (as today). All the ovens turn orange | Gold, the warmest screen in the game so far | Home theme, full |

| Key | Line |
|---|---|
| `before` | I am warm enough for both of us. |
| `phase2` | A ring never goes out. Never goes hungry. |
| `phase3` | Do not look at it. It forgot me. |
| `hit` | Too close to the oven, little one. |
| `opened` | My back is cold. Who opened the door? |
| `low` | I baked for everyone. Who bakes for me? |
| `after` | Give it the ring. I never could. |
| `returned` | Oh. There you are, old stove. |

**Taught first.** Cinder Steps 1: a Hollow that breathes a short cone and is soft only from
behind (the gold mark on its back). Cinder Steps 2: burning ground with a marked way through.

## 9. Warden Glass, Stormfield

**Who.** The lamplighter of the plain. Glimmoth came to the lamps by itself, every dusk, and
the field was lit. Glass wanted the light without the waiting, and took the ring. Now one
person lights a whole field alone and cannot stand a single dark corner.

**Blessing won:** Chain Spark. **Signature:** the chain. **Target:** 75 to 105 s.
**Phases:** 3. Glass is the quick Warden: short telegraphs, short openings, many of them.

### Phase 1, "The bolt" (100% to 65%)

- **Pattern:** `bolt` only: a narrow band 620 by 72 px, 0.7 s. Rest 1.2 s.
- **Telegraph picture:** Glass points; a thin frost line draws at once to full length and then
  thickens to its real width over the 0.7 s.
- **Answer: step it.** **Open 1.6 s**: about one and a half combos. Many small turns.

### Phase 2, "The chain" (65% to 30%)

- **New moves, together but shown alone first:** `summonFlits` sets two Flits out as lamps;
  then `chain`: lightning from Glass to the nearest Flit, to the next, to the traveller, 1.1 s.
  The path draws as a frost line through every link before it fires.
- **Loop:** `summonFlits` (when fewer than two stand; three sets at most, as today), `chain`,
  `bolt`. Rest 1.3 s.
- **Answer: break it.** Break any Flit on the path before it fires. A chain with a missing link
  jumps back to Glass: **open 3.0 s**. Stepping the last leg of the chain earns **1.2 s**.

### Phase 3, "The fork" (30% to 0)

- **New move, alone first:** `fork`: two bolts in a V, 30 degrees apart, the traveller in the
  middle. The safe place is between the two lines, straight toward Glass. 0.8 s.
- **Loop:** `summonFlits`, `fork`, `chain`, `bolt`. Rest 1.2 s.
- **Answer:** stand still or walk forward (step it, by not stepping): **open 2.0 s**. The one
  move in the game where the sidestep is the wrong answer, taught alone and drawn with the gold
  lane between the frost lines.

**Signature and the blessing.** The bolt that jumps from one to the next is Chain Spark. Win
plate: `Chain Spark: now it jumps for you`. **Blessing trick:** a soaked Glass (Tide Wall in an
opening) takes double from every strike for the rest of that opening, the same doubling Chain
Spark will have.

| | Arena | Light | Music |
|---|---|---|---|
| Phase 1 | A flat field of tall dark lamp posts, none lit | Night. The lantern's circle is small | `warden` mood |
| Phase 2 | Flits take posts as perches; the posts they sit on glow frost | Flashes of pale light on each bolt | Glass lead doubles in octaves; echo chance up |
| Phase 3 | Thunder without rain; the grass lies flat outward from Glass | Darker between flashes | Pulse on every half-beat, then silence for one bar at 10% guard |
| Freed | Every post lights warm, one after another, outward | Gold, the whole field | Home theme |

| Key | Line |
|---|---|
| `before` | I light a whole field alone. And you? |
| `phase2` | Stand in a line. It carries better. |
| `phase3` | It came to me once. Unasked. |
| `hit` | Bright, was it not? |
| `opened` | Dark. Why is it dark? |
| `low` | One lamp is failing. It is mine. |
| `after` | It never needed holding. It liked my light. |

**Taught first.** Stormfield 1: two Flits joined by a visible frost thread that hurts to cross;
breaking either ends it. Stormfield 2: a post that throws a single bolt on a slow beat.

## 10. The Ringwright, the Ringworks

**Who.** Once the best keeper anyone knew. Nine companions, one after another, and each one
grew old. The Ringwright made the first ring so the tenth would not. The others asked for
theirs. The Ringwright wears all six that the Wardens gave up, mended.

**Target:** 120 to 160 s. **Ending:** the choice, as today. Today's seven rounds are kept and
grouped into three acts so the strip reads `Act 1 of 3`, with six ring pips under it.

No new answers are asked for in acts 1 and 2. This fight is a recital: each ring is that
Warden's signature, and the answer the player already owns opens it.

| Act | Rings | The move | The answer | Opening |
|---|---|---|---|---|
| 1, "Borrowed" | Wind | The run-through (two lanes) | Step both | 3.0 s |
| | Leaf | Patches, then a lash | Turn the lash through a bramble | 3.0 s, +25% |
| | Water | A wave with one cold wick behind the traveller | Let the wave drown the wick | 3.5 s |
| 2, "Kept" | Stone | Shell of two layers, then a slam | Two full combos | 3.0 s |
| | Fire | The turning breath | Go round, stay within 220 px | 3.0 s |
| | Spark | Two Flits and a chain | Break a link | 3.0 s |
| 3, "All of it" | All six, in pairs | **New, alone first:** two rings at once. Wind with fire (lanes, then a breath down the last lane), leaf with spark (a chain whose links are bramble patches), water with stone (a wave while shelled). Each pair is shown once alone | The two answers the player knows, one after the other | 3.5 s |

- Each ring in acts 1 and 2 holds 250 guard: one good opening and a little, two for a learner.
  When it empties, that ring cracks and turns **warm**: the ring line shows
  (`The wind ring cracks and turns warm.`) and the matching blessing in the player's bar pulses
  gold once. Act 3 holds the last 900.
- A cracked ring's move does not come back in act 3 at full strength: its telegraph is 0.2 s
  longer. Freeing a ring is felt.
- **Blessing trick:** using a blessing in the opening of its own ring cracks that ring at once
  (Gale Step in the wind ring's opening, and so on). Six blessings against six stolen rings, as
  the teaching table promises. A player who carries only four still wins the other two by
  striking.

| | Arena | Light | Music |
|---|---|---|---|
| Act 1 | A round workshop. Six empty ring-stands in a circle, and the Ringwright wearing all six rings | Cold, even. No shadows | `warden` mood, slower (bpm 84) |
| Each ring cracked | The cracked ring flies to its stand and glows warm there. One sixth of the floor's edge turns gold | A little warmer each time | One instrument of the home theme joins per ring |
| Act 3 | The floor has six warm stands and a cold middle | Warm at the rim, cold at the centre | Home theme and `warden` lead together |
| Freed | The Ringwright sits down among nine small stone markers at the back wall | Gold | Silence, then the choice |

| Key | Line |
|---|---|
| `before` | Six lent you warmth. What when they die? |
| `phase2` (act 2) | I outlived nine companions. Count them with me. |
| `all` (act 3) | Then all of it. Everything I kept. |
| `hit` | That is how losing one feels. |
| `opened` | A warm ring. I had forgotten warm. |
| `low` | I only wanted none of them to end. |
| `after` | They were never mine to keep. Were they? |
| `ring.<element>` | The wind ring cracks and turns warm. (and so on, kept) |

## 11. What `boss.ts` needs, smallest first

| # | Change | Where | Unlocks | Size |
|---|---|---|---|---|
| 0 | **Nothing in the rules.** New lines and when they show (`hit` from the hurt event with a Warden source, `opened` and `low` from `wardenGuard` and guard share, both already readable); the plate's place and timing; new phase pictures, light and music hung on the `wardenPhase` event; the strip words; shorter rests; the proposed guards | Lines, scene, `content/wardens.ts` numbers | Voice and shape for all seven. Does **not** cure "run them down" | Small |
| 1 | **Closed guard.** A Warden has `openFor` seconds; damage to it is dropped when that is 0 and it is not staggered. `wardenGuard` gains `closed`; a dropped strike emits `wardenKnock`. Stagger (phase change, companion stilled, shell broken) counts as open | `boss.ts`, `core.ts` `damageHollow`, `facts.ts` | The duel. Standing and striking no longer works | Small |
| 2 | **Step answers.** Each `MOVE_RULES` entry gains `open` seconds. When a move ends, if no part of it hurt the traveller, set `openFor` and use the kneel state in place of `recover`; emit `wardenOpened` | `boss.ts` `runStep`, `content/wardens.ts` | Gale whole; phase 1 of Briar, Sluice, Cairn, Glass | Small |
| 3 | **It tires.** Count moves since the last opening; at 3, open 1.2 s | `boss.ts`, `WARDEN_RULES.tireAfter`, `.tireOpen` | Never a wall | Tiny |
| 4 | **Intro moves.** A phase gains `intro: MoveId[]`, played once before the loop with rest × 1.5; no move starts while the phase line shows | `boss.ts` phase start | "Introduced alone" for every phase 2 and 3 | Small |
| 5 | **Near answer.** A move may carry `near` px and `openFar` seconds: the full opening only if the traveller ends within `near` | `boss.ts` | Ashmother | Tiny |
| 6 | **Companion held back.** A phase may set `companion: 'held' | 'free' | 'refuses'` | `boss.ts`, companion step in `core.ts` | Gale phase 1, Cairn phase 3 | Small |
| 7 | **Turn answers**, one check each at the moment a move lands: a lash band crossing an own patch (snag, +25%); a wave band crossing a wick (wick out); a boulder circle over the Warden (crack a layer); a chain with a link broken during its windup (fizzle). Wick and shell already block; they now block `openFor` too | `boss.ts` | Briar 2 and 3, Sluice 3, Cairn 3, Glass 2 | Medium |
| 8 | **Three new moves:** `hedge` (ring of patches with a gap), `fork` (two bolts in a V; open if the traveller is hurt by neither), and the Ringwright's pairs (two existing moves started together) | `content/wardens.ts`, `boss.ts` | Briar 3, Glass 3, Ringwright act 3 | Medium |
| 9 | **Blessing tricks** (one line each in section 4 to 10) | `boss.ts`, blessing step | The "one thing no other has" seen from the player's side | Medium, can follow later |
| 10 | **Bot.** The profiles must answer: step, come back, strike in the opening, stop striking a closed guard. New floors in `wardens.test.ts` | `bot.ts`, tests | Measuring | Medium |

**With today's rules alone** (row 0) the build gets: every line, the plate that never covers the
fight, the phase pictures and music, a new move opening each phase if phase move lists are
reordered (not truly alone), and Cairn's shell fight nearly as written. It does not get an
earned opening, so the complaint stands. Rows 1 to 4 are the smallest set that answers the
complaint, and they are enough to ship Gale exactly as written.

## 12. Test floors this touches

`rules/combat/wardens.test.ts` today holds: careful bot 28 to 34 s on Gale and at most 50 s on
the others; careful and reflex bots eat nothing and lose at most 15% flame; the standard bot
never falls and keeps 2 of 4 berries on Gale, 1 on the others; the careless bot loses half its
flame or falls; no guard falls while closed.

| Floor | Today | Proposed |
|---|---|---|
| Careful bot, Gale | 28 to 34 s | 42 to 55 s |
| Standard bot, Gale | not held | 60 to 90 s (the brief's learning player) |
| Careful bot, others | at most 50 s | at most 75 s; the Ringwright at most 120 s |
| Standard bot, others | not held | at most 110 s; the Ringwright at most 160 s |
| Careful and reflex | eat 0, lose at most 15% | unchanged |
| Standard | never falls, keeps 2 of 4 on Gale | unchanged |
| Careless | loses half or falls | **falls, 8 of 8, on every Warden** (it can only hurt a tired Warden) |
| New | | every opening in a run was earned or tired; closed guard never loses guard; each phase's intro move is seen alone |

The first row reverses part of D-032, which cut Gale from 45 s to 30 s after "long and tiring".
The claim here is that 30 s of chasing felt long because nothing changed, and that 60 to 90 s
of five-second turns with a voice will not. That needs a PM decision and a played check, not
only a bot.
