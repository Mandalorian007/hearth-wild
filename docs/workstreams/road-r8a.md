# road-r8a: the road has a shape (slice A)

Branch `ws/road-r8a`, from `pm/merge-hearth` at `544da97`. Builds slice A of
`docs/design/traversal.md` (section 4): regions 1 to 3, six glades, and the ground the next two
slices stand on.

Commits: `2646a25` (one file per region, the three plain fixes), `71ea126` (rules, tests, data),
`0d4b992` (drawing, HUD, sounds), `9f48b39` (e2e by keys and by thumb), then this log.

## What each glade is now

| glade | size | what is new in its first ten seconds |
|---|---|---|
| High Draught 1 | 3000×1700 | a cliff edge, and a wind lane across the path before any Hollow: it pushes, never hurts |
| High Draught 2 | 3400×1500 | a fork with a signpost: a windy ledge over the drop (no pack) or the low room (an optional pack) |
| Greenwake 1 | 3000×1700 | shut in by a hedge; one lamp beside the start, lit by a hold, opens it; a second lamp gates the way on |
| Greenwake 2 | 2400×2400 | starts in the middle of a square garden; three lamps (north, east, south) open the west hedge |
| Low Fens 1 | 3200×1600 | the cold dark from x 660, lit lamps as islands of warm light, boards over water |
| Low Fens 2 | 3600×1300 | a wave down the causeway on a beat of 8 s that pushes and soaks; murk at the far end |

## Rules (all in `rules/combat/`, pure and seeded)

- `traversal.ts`: `TRAVERSAL` numbers, stones (lamps), gates, murk, the route marker
  (`wayMarker`), when a pack wakes or may hunt (`packWakes`, `packCanHunt`).
- `walls.ts`: walls and edges stop the traveller and walking Hollows; Flits fly over a drop or
  water, not over a hedge; `clipMove`, `pushOutOfWalls`, `clearLine`.
- `nav.ts`: a 40 px grid built once per stage (and again when a gate opens); `wayToward`,
  `walkDistance`. Hollows and the bot use it only when a wall is in the way.
- `pulses/`: ground on a beat. `pulseClock(def, time)` is a pure function of the stage clock.
  `wind.ts` and `wave.ts` are built; `stone.ts`, `vent.ts`, `kiln.ts`, `bolt.ts` are stubs.
- `front.ts`, `stray.ts`: empty slots the sim already calls, for slices B and C.
- Hollows are pushed by wind as the traveller is (walking ones at 200 px/s, Flits at 320), and
  a wave puts out a cold wick for 6 s. Murk chills only the traveller.
- Unit tests in `traversal.test.ts` (walls, the marker, lamps and gates, murk, the beat, wind,
  the wave, the bot on each glade, never stuck) and one in `content/combat-content.test.ts`.

Numbers: route point reach 160 px; lamp light 240 px; gate opens in 0.6 s; murk bites after 4 s,
is gone 1 s after reaching light, takes 2 flame a second and never takes the flame under a
quarter of the full lantern; lantern reach in murk 150 px; wind carries the traveller at 260 px/s
(a Hollow 200, a Flit 320) on a beat of 4.5 s (0.8 s warning, 2.0 s blowing); the wave pushes at
260 px/s and soaks for 4 s on a beat of 8 s (1 s warning).

## Never stuck

Checked by unit test for each of the six shaped glades (`traversal.test.ts`, "nobody is ever
stuck"): nothing is authored inside a wall; lighting every lamp that can be walked to, in the
order a player could, opens every gate; then the exit, every gather spot and every pack can be
walked to; the main way is clear leg by leg; in murk from every lamp another is within 900 px;
and a traveller who walks straight at a wall, a gate or a drop for 4 s in six directions ends
beside it, not in it, and can still walk back to the start. For every glade on the road
(`combat-content.test.ts`): no pack wakes within 600 px of the start.
Checked by e2e: walking straight into a headwind still arrives; standing at a shut hedge says
"The hedge opens when its lamps are lit"; a tap on Use at a lamp lights nothing and a hold does;
the dark's cold ends at a lit lamp; the wave takes no flame. Murk at low flame: the bite stops
at a quarter of the lantern (unit test; see "Not done" for the e2e).

A fork cannot strand anyone: both ways of High Draught 2 join again before the last pack, and
the marker follows whichever way the traveller is on. The arrow beside the traveller points
along `wayToward`, so it leads round a wall, never into it.

## The camera (tall and wide stages)

Nothing in the camera had to change. It already clamps to the stage rectangle on both axes, so
Greenwake 2 (2400×2400, start in the middle) scrolls up, down and both ways. One thing was
needed in drawing: where a stage has an edge, the ground past the stage rectangle is filled
(`BEYOND = 700` px) so that a camera held at a corner shows drop, hedge or water and not bare
clear colour. Read by screenshot at 1280×720 on all six glades, and at 667×375 on High Draught
2 and Greenwake 1.

## Measures

Standard bot, seeds 1 to 8, `campaignKits(1)`, 30 steps a second. All 8 of 8 won on every
stage, before and after. "After last Hollow" is the share of the stage's time spent walking out
once it is cleared.

| stage | before s | after s | min–max after | first fight s (before → after) | after last Hollow % (before → after) | Hollows | flame lost (before → after) |
|---|---|---|---|---|---|---|---|
| highDraught-1 | 33.4 | 33.9 | 33–35 | 0.7 → 3.9 | 55 → 2 | 8 | 0 → 0 |
| highDraught-2 | 40.8 | 32.1 | 29–34 | 0.6 → 2.9 | 47 → 10 | 17 | 9 → 6 |
| greenwake-1 | 40.9 | 42.8 | 40–45 | 0.2 → 4.4 | 44 → 14 | 16 | 12 → 8 |
| greenwake-2 | 49.3 | 50.7 | 46–58 | 0.5 → 10.1 | 41 → 18 | 21 | 11 → 11 |
| lowFens-1 | 38.5 | 39.4 | 37–41 | 0.7 → 3.4 | 46 → 1 | 20 | 10 → 9 |
| lowFens-2 | 39.8 | 34.9 | 32–44 | 0.6 → 2.9 | 34 → 10 | 23 | 9 → 3 |
| shalefall-1 | 46.2 | 39.7 | 32–42 | 0.7 → 2.9 | 45 → 24 | 17 | 10 → 9 |
| shalefall-2 | 48.5 | 36.9 | 35–38 | 0.6 → 3.0 | 38 → 8 | 18 | 15 → 8 |
| cinderSteps-1 | 50.4 | 47.7 | 42–51 | 0.7 → 2.9 | 28 → 21 | 21 | 8 → 14 |
| cinderSteps-2 | 60.2 | 46.8 | 38–56 | 0.6 → 2.8 | 32 → 12 | 23 | 28 → 13 |
| stormfield-1 | 53.3 | 41.0 | 37–47 | 0.7 → 2.9 | 41 → 14 | 25 | 32 → 28 |
| stormfield-2 | 62.6 | 47.8 | 43–52 | 0.6 → 3.0 | 37 → 10 | 27 | 29 → 35 |
| ringworks-1 | 46.1 | 45.3 | 42–50 | 0.7 → 1.9 | 4 → 5 | 34 | 27 → 24 |

Warden stages are untouched (same seconds to the tenth). The later regions (4 to 7) moved only
by the plain fixes: packs start further on and the exit is where the last pack is, so the long
walk out is gone.

Whole roads (`runExpedition`, seeds 1 to 8, the flame carried from glade to glade):

| road | before s (sum of the stage means) | after s | light | flame spent |
|---|---|---|---|---|
| highDraught | 142.5 | 136.3 | 26.8 | 35% |
| greenwake | 185.2 | 184.5 | 33.9 | 54% |
| lowFens | 177.6 | 172.9 | 43.4 | 60% |
| shalefall | 180.2 | 164.5 | 38.3 | 66% |
| cinderSteps | 213.3 | 198.4 | 44.5 | 80% |
| stormfield | 214.2 | 187.0 | 56.6 | 80% |
| ringworks | 130.1 | 128.3 | 43.4 | 49% |

All roads are inside the campaign bounds of 110 to 240 s. **No campaign floor or bound was
moved**, and `rules/campaign*` is unchanged. Hollow counts per stage did not move, so
`REGION_LIGHT` is unchanged.

Two expectations in other tests did change, because the rule they checked changed:

- `rules/combat/bot.test.ts`: "a traveller who stands still at the start is reached" now also
  leaves out `greenwake-1` (`SHUT_IN`): it starts behind a shut hedge and walls stop Hollows.
- `rules/combat/mechanics.test.ts`: the path marker of High Draught 2 stands at the first bend
  of the route, not on the first pack; and the restless pack that comes for a dawdler is the
  first one on the main way, not the optional one in the low room.

Short of the design's targets, said plainly:

- The bot's seconds per glade (32 to 51) are a bot's, at a pace no person keeps; the design's
  per-glade times for a person were not measured by play.
- Greenwake 2 spends 18 % of its time after the last Hollow: the third lamp and the west hedge
  come after the fighting. The design asks for under 15 %.
- Hollows find their way round walls by the nav grid at once. The design's "blocked for 2 s,
  then walks to the route" is not built as written.
- Wind lanes are authored by hand per glade and are wider than the design's 520×120 default.

## Drawing, HUD, sound, lines

- `scenes/expedition/draw-traversal.ts` (one call from `draw.ts`): edges by kind, route
  breadcrumbs, signposts, lamps and their warm rings, hedge gates, murk with a frost rim only
  where it bites, boards, wind chevrons and kite posts, the wave. Pale for what only pushes,
  frost only for what takes flame, gold for lamps and the way.
- `art/shaders.ts`, `art/stage.ts`: one new decal kind (a rectangle) on the ground and fx
  layers. No per-frame allocation: scratch objects are made once.
- HUD: objective "Light the way" with one pip per lamp of the gate in front of you; a frost
  inset at the screen edge and a "Cold dark: reach a lit lamp" chip while chilled; prompt
  "Hold E to light the lamp"; "The hedge opens when its lamps are lit" at a shut hedge. Facts
  for tests: `data-stones` ("lit/of"), `data-chill` (0 to 100), `data-goal` ("x,y").
- One line the first time each thing happens (`expedition.lesson.wind|murk|wave`), after the
  thing itself has been felt.
- Sounds: no new audio file. Existing cues are played at other rates (lamp `lampsOn`, hedge
  `buildKnock` then `buildDone`, gust `sidestep` slowed, wave `gather` then `tideWall`, chill
  `flameLow`). They read, but they are borrowed. See Requests.

## The arrow under the thumb (667×375)

"the arrow to the way on never hides under pause or a blessing" failed on the base and passes
now. What changed, all in `scenes/expedition/`: `hud.ts` copies the touch layer's published
keep-out boxes (`buttons`, `use`, `stick`, `pause`) into `keep.boxes` once a frame;
`index.ts` replaces `overThumb`/`besideThumb` with `clearOfThumbs`, which steps the arrow
toward the middle of the page in 24 px steps until it is 64 px clear of every box. The test
itself was not edited. If another lane has patched that test, keep theirs: mine needs no change
to it.

## End to end

Four older tests in `expedition.spec.ts` leaned on the old flat field and were changed with it:

- "a warm glow in a glade is gathered by holding": the nearest glow as the crow flies is now
  across a drop. The test walks the first straight to the glow on it; and one glow of High
  Draught 1 was moved from the middle stretch to (1060, 1300), beside the first, so that "hold
  and walk on to the next" can be done before anything wakes.
- "a dimmed blessing looks dimmed": packs stand further from the start, so the step no longer
  wakes the brute. The test walks on until it wakes; the lesson is still said after the note.
- "a won glade says what to do next": the way on is beside the last pack, and the bot is
  through it inside a second. The page records the prompt the moment it is said.
- (New this lane, then corrected) the headwind test stops at 980, short of the first pack's
  wake at 1090.


`tests/e2e/expedition.spec.ts`, describe "the shape of the road": the bot crosses each of the
six glades (lamps lit, chill felt, goals stepped through, all read from the scene's facts by
`watchRoute` in `play-steps.ts`); by keys: the headwind, the hedge and its lamp, the cold dark
and its relief, the wave. In "expedition on a small phone" (667×375, touch): the lamp lit by
holding the Use button, and the windy ledge of High Draught 2 crossed by the free stick with a
full flame and the arrow clear of every control.

## Gates (at `ca8fee5`)

- `pnpm check`: typecheck, lint, boundaries, public check, 64 test files, 1512 tests passed.
- `pnpm build`: passed (`check-dist: ok`).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/expedition.spec.ts --repeat-each=2`:
  92 passed, 0 failed (10.5 min; the machine was shared with other lanes' runs).
- `tests/e2e/full-run.spec.ts`, once: **failed at 2.6 min, at the hearth, not on the road.**
  After the first road (High Draught, all three stages, played by the rules bot and won) the
  homecoming chores walk to the hearthstone and stall: "walked to 0,100 in 25s (hero -97,287,
  prompt "site")". The same test on a clean copy of the base commit `544da97` fails at the
  same step ("hero -86,276, prompt "practice""), so it is not from this lane; it is the hearth
  lane's walk or the hearth steps of `play-steps.ts`. Because of it, **roads 2 to 7 were not
  played through the real scenes by the full run**; they are covered by the bot unit tests, the
  campaign sim and the six bot e2e above.

## Not done, or done another way

- **Murk's quarter floor by hand in e2e.** A traveller who stands 45 s in the dark is hunted by
  the next pack (the restless rule), so the flame goes under a quarter for another reason. The
  floor is a unit test; the e2e checks that the bite starts and that a lit lamp ends it.
- **The bot does not take the ledge** of High Draught 2 (it takes the low room and its pack);
  the ledge is crossed by thumb in e2e and by the unit tests' walker.
- **Tap-to-walk into a wall.** The touch layer's walk target is not reachable from the scene,
  so a tap beyond a hedge walks the traveller to the hedge and stops there. Nothing breaks and
  the arrow still points round, but it does not path round. See Requests.
- **`objective.lightWay`** is written in `hud.ts` from `expedition.objective.lightWay`, because
  the other objective lines live in `content/lines/combat.ts`, which is not this lane's.
- **Read cold at 667×375**: by screenshot of the first seconds of all six glades and of the lamp
  and the ledge through e2e. Not played through by a hand on glass.

## Requests

1. `ui/touch.ts`: let a scene give the walk target a path (or expose `moveTarget()` through
   ctx), so tap-to-walk goes round walls with `wayToward`.
2. `content/lines/combat.ts`: add `objective.lightWay` ("Light the way") and drop the special
   case in `scenes/expedition/hud.ts`.
3. Audio: own cues for lamp lit, hedge opening, gust, wave, chill (now borrowed at other rates).
4. Warden grounds: the guard pack of a Warden stage still stands within 600 px of the start on
   some stages. Not this lane's to move.

## For slices B and C

You share no file with each other if you keep to this.

**Slice B (stone and fire) owns:** `content/regions/shalefall.ts`, `content/regions/cinder-steps.ts`,
`rules/combat/pulses/stone.ts`, `vent.ts`, `kiln.ts`, `rules/combat/front.ts` (+ tests beside
them), `scenes/expedition/draw-stone-fire.ts`.
**Slice C (storm and the hall) owns:** `content/regions/stormfield.ts`,
`content/regions/ringworks.ts`, `rules/combat/pulses/bolt.ts`, `rules/combat/stray.ts`
(+ tests), `scenes/expedition/draw-storm.ts`.

To re-author a stage: edit only your region's file. `stage(destination, index, spec)` in
`content/regions/kit.ts` takes the optional fields `width`, `height`, `start`, `exit`, `edge`, `open`
(the walkable ground as `box(x0,y0,x1,y1)` rectangles; the walls are everything else),
`route`, `forks`, `stones`, `gates`, `murk`, `pulses`, `boards`, `props`, `front`, `stray`.
Read `high-draught.ts`, `greenwake.ts` and `low-fens.ts` as worked examples. Then run
`pnpm vitest run games/hearthwild/content/combat-content.test.ts`: it tells you if a pack
wakes within 600 px of the start, a spot or lamp sits in a wall, a gate cannot be opened, or
the exit cannot be reached.

To add a pulse skin (the kinds `stone`, `vent`, `kiln`, `bolt` are already in `PulseKind` and
in `PULSE_KINDS`, so you do not touch `kit.ts`, `pulses/index.ts` or `types.ts`):

1. Rules: replace `NOT_BUILT` in your `rules/combat/pulses/<skin>.ts` with a `PulseHooks`
   (`harm`, `onWarn`, `onLand`, `whileOn`; see `pulses/kinds.ts`, and `wind.ts`/`wave.ts` as
   examples). Keep state only in `PulseState` (`a`, `b` are yours). A harmful skin calls
   `addTelegraph` in `onWarn` so the frost shape and the bot's dodge come for free.
2. Data: put `{ kind, shape, period, warn, on, offset? }` in a stage's `pulses`. A helper like
   `lane()` or `swell()` belongs in your region file, not in `kit.ts`.
3. Drawing: add a `PulseDraw` under your key in `draw-stone-fire.ts` (`STONE_FIRE_DRAW`) or
   `draw-storm.ts` (`STORM_DRAW`); `draw-traversal.ts` picks it up. Frost only if `harm`.
4. Sound and lines: the scene gets `pulseWarn` and `pulseLand` with `kind`. The `switch` on
   `kind` for sounds is in `scenes/expedition/index.ts`, which you both would touch: instead,
   export a `sounds` entry beside your `PulseDraw` and ask the PM to wire one line, or agree
   who edits it first. Lines go in `content/lines/expedition-scene.ts` (also shared: add at the
   end of the file, one block each).
5. The bot: a harmful pulse with a telegraph is dodged already. For anything else, say so in
   your log; `rules/combat/bot.ts` is shared.

The front (B) and the stray (C): `createFront`/`stepFront` and `createStray`/`stepStray` are
already called by the sim (after the traveller moves, before the Hollows). Fill them in your
file; their state is plain data on `s.front` / `s.stray`; send events as
`{ type: 'front' | 'stray', what, x, y }`.

The edge kinds `scree`, `terrace`, `open`, `works` and the lamp skins `field`, `ring`,
`kilnPlate`, `rod` are in the types, but only `drop`, `hedge` and `water` have their own
drawing in `draw-traversal.ts`; the others fall back to the plain lip and the plain lamp. That
file is shared: if you need a new look there, keep the change to one `case` each and say so in
your log. A new `PropKind` needs a line in `kit.ts` (the union) and a `case` in
`draw-traversal.ts`: also shared, also one line each.

After any stage change, re-measure (a 30-line script over `createCombat`, `createBot`,
`stepCombat`, or `runExpedition`) and keep each road in 110 to 240 s.
