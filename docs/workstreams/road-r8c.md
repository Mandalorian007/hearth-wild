# road-r8c: Stormfield and the Ringworks (slice C of `docs/design/traversal.md`)

Branch `ws/road-r8c`, cut from `pm/merge-hearth` at "Merge ws/road-r8a".

## What each glade is now

- **Stormfield 1, the dark lamps.** The whole glade is murk. Eight field lamps zigzag across it, the first already lit, and a moth sits on it: it takes wing after the traveller over lit ground and settles on the last lamp. Lighting lamps is how you cross without the cold biting.
- **Stormfield 2, the rods.** An open plain with five pairs of iron rods. A bolt cracks between each pair on a 4 s beat (0.7 s gathering, 0.25 s crack): a frost strip of the true width lies on the ground at all times and thickens before the crack. It takes 12 flame from the traveller, at most 30 a stage, and stops a Hollow for half a second. A lamp at each rod earths that pair for good (the wire turns gold). The first pair stands before any pack.
- **Ringworks 1, six rooms.** A walled hall of six rooms, each recalling one region: a wind passage, three ring stones that must be lit in the order of their pips (wrong order puts them out and the page says the rule), a dark room with two lamps, a falling-stone room, a kiln room with a plate, and a yard with rod pairs. Three doors open on their lamps.

## Measured (standard bot, seeds 1 to 8, rules-level)

| Glade | Before: time s | tail | Hollows | After: time s (min to max) | first fight s | tail (max) | Hollows | light |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| stormfield-1 | 41.0 | 14 % | 25 | 45.4 (40.5 to 48.5) | 4.0 | 2 % (4 %) | 27 | 24.9 |
| stormfield-2 | 47.8 | 10 % | 27 | 46.5 (42.5 to 54.2) | 5.8 | 6 % (10 %) | 30 | 24.3 |
| ringworks-1 | 45.3 | 5 % | 34 | 71.0 (67.7 to 73.5) | 2.6 | 1 % (2 %) | 38 | 33.8 |

| Road | Before s | After s (campaign test figures) | Light per seed after |
| --- | --- | --- | --- |
| Stormfield | 187.0 | 184.3 (floor 182.1 from Cinder Steps 197.1 minus 15) | 60 to 66 (bound 42 to 70) |
| Ringworks | 128.3 | 155.7 | 44 to 51 (bound 32.25 to 53.75) |

All 8 seeds win every glade. The moth reaches home on 8 of 8. Bolt hits on the bot: 0,1,0,1,2,0,0,0.

What moved for the Ringworks' 150 s: Hollows 34 to 38, six walled rooms with three lamp doors, the ordered stones set in a zigzag. No `REGION_LIGHT` or campaign bound changed.

## Shared hunks (files this lane does not own)

- `rules/combat/traversal.ts`: import of `beforeLight`, `stoneInTurn`; one guard in `lightStone`; one `continue` in `wayMarker`.
- `rules/combat/bot.ts`: import of `stoneInTurn`; one condition in `spotOnTheWay`.
- `rules/combat/traversal.test.ts`: three ids added to the never-stuck list; the harmless-pulse line reads `p.kind !== 'wind' && p.kind !== 'wave'` (slice B touches the same line: expect a conflict, keep both kinds).
- `rules/combat/bot.test.ts`: per-stage light cap is 40 for `ringworks-1` only (35 elsewhere, as before).
- `scenes/expedition/draw-traversal.ts`: import of `drawStorm`, `STORM_DRAW`; one call at the end of `draw`.
- `scenes/expedition/index.ts`: bolt sound in `pulseWarn`; bolt sound and lesson in `pulseLand`; new `case 'stray'`; the gate prompt says "door" on a `works` stage; one `break` so the order line stands before the "light" offer.
- `content/lines/expedition-scene.ts`: four lines at the end.

## Changed expectations

- `bot.test.ts` light cap, above. Per-seed light in the hall is 30 to 39: light follows fighting time and the hall carries the Ringworks road alone.
- No older e2e test changed. The three that boot `stormfield&stage=1&seed=5` pass as written.

## Verified and assumed

Verified: unit tests for bolt, gates, stray and the road (never stuck, no pack within 600 px of the start, a harmless first meeting, 600 seeded dashes at shut doors); bot figures above; in the browser by keys the bolt, earthing, the moth, the ordered stones and door, and all three glades crossed by the bot; by touch the rod lamp at 667 by 375.

Assumed, not seen: rooms 4 and 5 of the hall use slice B's stone and kiln skins, which are not on this branch, so those rooms are inert and undrawn here. The moth's settling at home and the lit hall doors' rings were not read in a screenshot. Touch was played on the rods glade only; the other two were opened on a phone and looked at.

## Short of the design

- Hollow counts did not fall (design 18 / 20 / 22; built 27 / 30 / 38). The bot crosses traversal in seconds, Stormfield is tied to Cinder Steps by the "previous minus 15 s" rule (2 s of margin), and the hall had to reach 150 s. Glade times are 45 s and 46 s against the design's 54 to 62 s.
- Stormfield 2 has five rod pairs (design four). Bolts take at most 30 flame a stage and go quiet when the glade is cleared.
- In Stormfield 2 two loot spots stand within reach of the first rod's upper lamp, so "gather" is offered before "light" there.

## Requests

1. **Gale Step passes thin walls** (`traveller.ts` `stepDash` moves about 64 px a step with no clip; `walls.ts` `pushOutOfWalls` works rectangle by rectangle). On merged Greenwake glade 1, 85 of 125 dashes pass the shut `laneHedge`. In the hall this stranded the bot past a shut door; worked round by geometry only (120 px walls, each gate rectangle is the whole dividing wall). The core fix belongs to the walls' owner.
2. After slice B merges: re-measure the Stormfield and Ringworks roads (rooms 4 and 5 come alive, Cinder Steps' time moves Stormfield's floor).
3. The hall's gate walls are drawn by slice A's hedge drawing over the whole wall: it reads, but a `works` door skin would be truer.
