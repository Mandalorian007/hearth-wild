# road-r6: the road, read cold

Branch `ws/road-r6`. Lane: `scenes/expedition/**`, `rules/combat/**`, the combat line files,
`art/effects.ts`, `art/sprites.ts`, `art/painters/**`, `tests/e2e/expedition.spec.ts`.

Files touched outside the lane, on the PM's item 8 and (a)/(c) instructions (numbers and stage
data only): `content/enemies.ts` (the charger), `content/regions.ts` (charger wave, Gale's guards,
Greenwake stage 1), `content/wardens.ts` (quiet times, the companion's step aside).

## Items 1 to 5 (first commit, 25579ac)

1. Boulder sprite is its own drawing, distinct from gatherable stone (`art/painters/props.ts`,
   `art/sprites.ts`, test in `art/sprites.test.ts`).
2. A hit Hollow shows it (flash and recoil in `scenes/expedition/draw.ts`, test in `draw.test.ts`).
3. Touch corners at 667x375 and 844x390: the way-on arrow never sits under pause or a button
   (e2e "expedition on a small phone").
4. Dimmed blessing: `?dim=` dev route, the slot says "Dimmed", the first press says why (e2e).
5. "Sidestep" label fits at 844x390 (`hud.ts`, `styles.ts`).

## Item 7: music and deny gain

- `regionMood` does not exist in `@game/audio` on this base. Not shimmed. See Requests.
- `deny` gains of 0.3 raised to 0.4 in the expedition scene.

## Item 8: the first Warden, made fair and readable

1. **The road teaches before it tests.** The last wave of High Draught stage 2 is one "charger":
   a big Hollow that winds up 1.3 s over a long, bold frost lane with arrowheads, then runs it.
   The first lane shows "This one charges down the long frost lane. Step out sideways (Space)
   before it comes." Its hp is 170 so that holding Strike cannot break it before the first charge:
   a stand-and-strike player is hit by it (12 flame) in 8 of 8 seeds, the careful bot in 0 of 8.
   Tests: `rules/combat/road-lessons.test.ts`; e2e "the glade before the first Warden teaches the
   sidestep with a charging Hollow".
2. **Every Warden attack is bold and named.** `boldFrost(attack)` in `draw.ts` gives every Warden
   and charger telegraph the dash lane's heavy edge and wash (lunge, peck, shard, slam and gust
   keep the light one). Each Warden blow has its own first-hit line
   (`expedition.hurt.<attack>`, each naming the shape and the way out). No Warden move starts
   while its opening line (2 s quiet) or a round-change line (4.2 s quiet; 2 s in the Ringworks)
   is up; the round-change burst of frost is gone (it is a warm flash now). Tests: road-lessons
   (per Warden, all 7), `lessons.test.ts`, `draw.test.ts`.
3. **The safe window is shown.** `wardenTired(s)` (new export of `rules/combat`): guard open, no
   move, no telegraph of its own. While true the Warden stands on a pulsing gold ring with its
   cold heart dimmed, and the strip says "It is tired: strike now"; otherwise "It is winding up:
   step clear of the frost". Tests: road-lessons (truthfulness), e2e "the Warden strip says when
   to step clear and when to strike".
4. **32 versus 16.** Every Gale dash costs exactly 16 (14 x power 1.15; locked by a test). There
   is no double hit: across all 7 Wardens and 8 seeds no telegraph lands twice and no two blows
   land inside `hurtMercy` (0.45 s). The "32" was two blows read as one: the two lanes of Gale's
   double dash about 1.2 s apart, or a dash and the companion's lunge. No rule change; the test
   now guards it.
5. **Berries.** Eating was swallowed by a sidestep in progress (the cause of "Q did nothing"):
   it now works mid-sidestep. Eating shows "Eating: the flame is rising" for as long as it works
   and dims the Eat key (`data-busy`, fact `data-eating`); a second press says "Still eating: the
   last one is still working". The low-flame hint fires at 40% (`flameLow` in `lessons.ts`).
   Tests: road-lessons, lessons.test, e2e "eating is never silent".
6. **Strike reach matches the arc.** Tested at gaps of 40, 70, 91.5 and 121.5 px: a strike whose
   arc touches the Hollow hits. The words "Too far" are the hearth scene's
   (`hearthScene.hint.miss`), not the road's. See Requests.
7. **Camera.** A Warden above the traveller already kept head-room under the strip; one below is
   now kept clear of the hands and the prompt too. "Hold E to gather" is not offered while a
   Warden stands (`gatherOffered`, unit test).
8. **Hints.** A stage hint whose subject is not on the page waits for it (no ground-frost hint
   before there is frost); a shown hint whose subject has gone comes down in 0.4 s
   (`hintStale`). "The Hollow beside it is no shield" only when `hollowBesideWarden(s)`. The
   stilled companion's label says "<name>: out of the fight".
9. **The fall.** The road's own fall page can no longer be skipped by fight keys (it runs its
   2.8 s). The "lantern gutters" overlay with a button is the homecoming page: not this lane.
   See Requests. e2e "a fall is not skipped by the keys you were fighting with".

## Touch review additions

- (a) Gale stands with two Hollows, not three. The stilled companion walks 520 px aside and then
  keeps 380 px from the traveller and the Warden for the rest of the fight (test: inside 200 px
  of the traveller for under 15% of the remaining fight).
- (b) A cleared stage with nothing else to say shows "The way is open. Walk on through the gold
  marker." or, after a Warden, "The region is free. Walk through the gold marker to the meadow."
  (e2e "a won glade says what to do next"; the Warden wording is not e2e-tested).
- (c) Greenwake stage 1: 19 Hollows down to 14, the first Spitter alone with its named hint.
  Flame lost there, 8 seeds: standard bot 0 to 22, careless 20 to 66.
- (d) After the eat lesson in High Draught: "Berries are also what you offer a creature. Keep one
  or two."
- (e) The road's HUD says "Sidestep". The touch button label is in `ui/touch.ts`. See Requests.

## Measured (8 seeds, campaign kit, 4 berries; flame lost as a share of max)

| Warden | careful: seconds, lost | careless: lost, falls |
| --- | --- | --- |
| High Draught (Gale) | 29.4 s, 0 | 0.68 (max 1.04, eats 1 berry), 0 falls |
| Greenwake | 31.1 s | 1.14, 0 falls |
| Shalefall | 35.1 s | 0.78, 0 falls |
| Low Fens | 32.6 s | 0.85, 0 falls |
| Cinder Steps | 41.8 s | 1.68, 1 fall in 8 |
| Stormfield | 42.2 s | 0.61, 0 falls |
| Ringworks | about 45 s | 0.51, 0 falls |

Gale, standard bot: 29.1 s, lost 0.18 (max 0.40), 0 falls. High Draught road, standard bot: stage
1 loses 0, stage 2 0 to 16, stage 3 0 to 40; careless: stage 2 12 to 36, stage 3 48 to 88, never
falls. No Warden damage, hp or timing number was changed besides the quiet times; no test floor
was lowered.

## Not done, and why

- Item 6 by hand for the regions after High Draught: measured with the bots (table above), not
  played and read cold stage by stage. The PM bounded Warden work this round (duel rebuild next
  round), so Cinder Steps (1 careless fall in 8) is reported, not tuned.
- Camera at 844x390: the Warden's head can pass under the strip for a moment while the camera
  catches up. Seen in a screenshot, not fixed.
- The freed creature after the ring breaks can stand under the action bar at 844x390.
- `expedition.warden.open` is no longer used; `expedition.warden.hits` shows only while a Warden
  rises.

## Verified versus assumed

- Verified in headless Chromium (WebGPU) screenshots read cold at 1280x720 and 844x390: the
  charger lane and its hint, Gale's bold lanes, the gold ring under a tired Warden, strip notes,
  line timing, the "next" prompt. Emulation is not a phone: nothing was checked on a real device
  or with real touch.
- Assumed, from the rules tests only: the other six Wardens' telegraphs read as boldly as Gale's
  (same draw path, not looked at one by one); the companion keeping aside looks right in motion.

## Proposed decisions

- A tired Warden stands on a gold ring: gold here means "yours to strike now". It is the first
  gold mark on an enemy; if that muddies "gold = yours/safe", the alternative is to only dim its
  frost.
- The charger is a new road Hollow (a Stalker-sized variant, `Hollow.charger`), used once.
- Quiet times in `WARDEN_RULES`: opening 2 s, round change 4.2 s, Ringworks 2 s.

## rules/combat public surface

Added only: `wardenTired`, `hollowBesideWarden`; `AttackId` gains `'charge'`; optional
`Hollow.charger`, `BossState.quiet`. Nothing renamed or removed.

## Requests

- `ui/touch.ts` (hearth lane): the base move's button should read "Sidestep", not "Step".
- `ui/touch.ts`: the touch Eat button should dim while a berry works (the scene publishes
  `data-eating="1"` on the expedition root).
- `ui/touch.ts`: the fourth blessing button overlaps Pause at 667x375 and 740x360, right-handed.
- Audio: wire `regionMood(destination)` on the road at merge (it is absent on this base).
- Homecoming page: its overlay should ignore fight keys for about 1 s and close only on
  Enter/click/tap of its button.
- Hearth scene: "Too far" (`hearthScene.hint.miss`) should never show while the drawn arc touches
  the target; the road's reach is tested, the hearth's is not mine.

## Gates (final)

- `pnpm check`: pass. Typecheck, Biome, boundaries, public check; Vitest 52 files, 1086 tests.
- `pnpm build`: pass (`check-dist: ok`, 17 files).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/expedition.spec.ts --repeat-each=2`:
  52 passed (26 tests, twice), 0 failed, 0 flaky.
