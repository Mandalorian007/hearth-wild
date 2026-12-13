# Round 7 briefs

Source: the player's third playtest. Verbatim:

> crafting feels awkward. It takes a while where all you can do is wait in base. There is no animation or hell yeah effect when you get something. Can't easily see and understand your gear. There needs to be some improvement made here. I also think some more thematic stuff to the bigger boss battles where they have some lines in a fight or maybe phases or something. Right now it feels very "run them down". These are items worth addressing. Also the home base even after the second pet is starting to feel cramped and it's not obvious how to make the lit area bigger so you have options. Gameplay experience on short little games like this needs to be nice and polished. Controls are better, but a bit odd. since the combat abilities still aren't available in the home area. I thinkt he interaction items shouldn't be on the inner most button wheel since they are not always available options, but the design and overall layout is much better just think through usuability over various situations.

The controls part went to hearth-r6 (fighting kit at the hearth; the contextual verb leaves the inner ring). The rest is round 7. These lanes start once `ws/hearth-r6` and `ws/road-r6` are merged, because they edit the same files. The "Common to every lane" section of `_round6.md` applies.

## craft-r7: making gear is quick to start, never a wait, and a moment when it lands

Owns `rules/hearth/**` (gear and crafting parts), `content/gear.ts`, `scenes/hearth/panels.ts` (gear and bench panels), the gear lines, new files under `scenes/hearth/gear/`, `tests/e2e/gear.spec.ts`.

1. **No standing and waiting.** Decide and build: the traveller starts a piece at the bench in one short act (a hold of a second or two at most), and the bench then works on its own (faster with a keeper on it); it carries on while the traveller is on the road. The traveller is never asked to stand and hold for tens of seconds. The hearth always shows what is being made and how long is left, and the chip points at something worth doing meanwhile. Rebalance costs and times so the first staff upgrade is ready by the first homecoming; measure with the hearth story sim and keep its test floors (report numbers before changing any).
2. **A moment when it lands.** Finished gear waits at the bench glowing gold; taking it plays a reveal: the piece drawn large, its name, what changed in plain numbers (before → after), a fanfare (use the `event` class sounds; request a new one from audio if needed), a burst of warm light, the traveller's sprite showing it. The same for a new blessing, a new keeper home, a hearth level and a building finished: one shared "you got something" moment, sized to the thing, skippable after a beat, never blocking a fight.
3. **Gear you can read at a glance.** The gear panel shows the traveller wearing each piece, each slot with its picture, level and one plain line of what it does in a fight ("Strike hits for 14, was 10"), what the next level costs and gives, and what is missing to make it (with where to get it). The road HUD and the map's "You carry" say the same in the same words. No stat is shown that the player cannot feel.
4. Read it cold at 667×375 and 1280×720 from a fresh save through the first two upgrades.

## space-r7: the hearth has room, and growing the light is something you do

Owns `rules/hearth/**` (warmth, level, placement), `content/hearth.ts`, `content/buildings.ts`, `scenes/hearth/world.ts`, `scenes/hearth/guide.ts`, the hearth lines. Coordinate with craft-r7 through requests; do not edit the gear panels.

1. **It is obvious how the lit area grows.** The edge of the warm light is drawn as an edge; the hearthstone and the chip say what raises Warmth, how much more is needed and what the next level gives ("The light reaches further: room for 3 more buildings"). When a plan does not fit, the hint says the way out ("Not enough light here. Raise the hearth to level 3, or put it there").
2. **It is not cramped after the second keeper.** Measure: at each hearth level, how many free lit cells are left after the buildings a player has by then (use the story sim). Decide and build the cure, cheapest first: a larger circle per level, earlier levels, a lamp post building that lights a small circle of its own, smaller footprints, moving a building after it is built. A player must have real choices of where to put the next two buildings at every point in the story.
3. Buildings can be moved (pick up, set down, no cost) if they cannot today.
4. Level-up is a moment: the circle visibly grows, with the shared "you got something" moment from craft-r7 if it has landed, else a simple one.

## wardens-r7: the big fights have a voice and a shape

Owns `rules/combat/boss.ts`, `content/wardens.ts`, the Warden lines, the Warden parts of `scenes/expedition/**`, `rules/combat/wardens.test.ts`.

1. **Each Warden is a character.** Lines at the start, at each phase change, when it lands a blow, when it is opened, at low guard and when freed: short, in the picture-book voice, specific to that Warden and its region, shown in a speech plate that never covers the fight and never pauses it (attacks wait while a phase line shows, per road-r6).
2. **Phases that change the fight, not just a second bar.** Each Warden has two or three phases with a different pattern and a clear picture and sound for the change (the arena shifts, a new attack is introduced alone before it is mixed in, the music lifts). The fight alternates pressure and a clear opening, so it reads as a duel and not as "run them down": the Warden is only hurt in its open moments, which the player earns by answering its move (step the dash, break its guard, turn its own attack).
3. **Length and fairness.** First Warden 60 to 90 s for a learning player, never a wall; later Wardens build on moves already taught. Measure with the bot profiles; keep or report test floors.
4. Each Warden gets one thing no other has (a signature move tied to its blessing, which the player then wins).
5. Read each fight cold from screenshots and a recorded run; fix what is unclear.

## Added from late-game-r6 (for craft-r7 and space-r7)

- **H-5 (do first):** when plans wait on goods, the chip names the good and where it is found, including "walk a freed road again" after the ending.
- **H-7:** when the last upgrade is built, say so in one warm line and stop asking for rest.
- **H-1:** the practice figure wears the next road's rule (straw plating before Shalefall, a warm wick before the Fens), always gold or straw, never frost.
- **H-2:** trying blessings at home is free (cooldowns only), with the loadout the hearthstone will send on the road.
- The chip's `helpGear` marker stood on the store shelf, whose prompt is `store`, never `craft`: the marker and the prompt must agree.
- The practice figure gets its own `data-prompt` kind (`practice`).
- Not taken now: H-3 (striking a site counts as help), H-4 (spending Light to hurry work), H-6 (more wood at home): revisit after the bench change is played.

## perf-r7 (after the hearth, Warden, craft and space lanes merge)

From `perf-r6.md` requests 1–9: every sprite caller builds its options with `spriteOpts()` / `resetSpriteOpts()` (hearth, expedition draw and effects, befriend, cover); no per-frame strings (`spriteOf`, `${region}:gold`); sounds built off the boot path in slices so no long task exceeds 50 ms; `boot.spec.ts` waits on a fact, not a global read; `docs/testing.md` names `perf.spec.ts` and says an integrated GPU is unmeasured. Target: the hearth after a journey under 9 KB a frame, measured the same way.
