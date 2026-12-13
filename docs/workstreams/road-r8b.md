# road-r8b: Shalefall and Cinder Steps (slice B)

Branch `ws/road-r8b`. Design: `docs/design/traversal.md`. Hand-over followed: `road-r8a.md`, "For slices B and C".
`pm/merge-hearth` (12799a0) is merged in.

## Each glade, in one line

- **Shalefall 1, the switchback** (2600×2000): three legs up a scree slope, stones falling on a 6 s beat in frost rings of true size (10 flame, once per stone); the first ring is met alone, off the path, before any pack.
- **Shalefall 2, the slide** (4400×1100, goal: reach): past x 720 the slope behind comes down the gully at 240 px/s behind a dashed frost line; four alcoves with gold sills let it pass; caught, it takes 12 and carries you 300 px on (three times at most), then settles as grey rubble.
- **Cinder Steps 1, the stair**: iron grates that burn in a band on a 5 s beat (0.9 s of frost first); the first is alone on the first tread, two guard the hot stair, one the last climb.
- **Cinder Steps 2, the turning kiln** (3400×1500): three yards, a kiln in each whose frost breath sweeps clockwise once in 8 s and burns Hollows too; holding Use at the lamp by its foot banks it for good and opens the lane to the next yard. The first yard has no Hollows.

## Measured (standard bot, seeds 1 to 8, rules level)

| | before | after |
| --- | --- | --- |
| Shalefall road | 164.5 s [160.4..172.1] | 165.6 s [158.2..178.9] |
| shalefall-1: clear, first fight, after last Hollow, Hollows | 39.7 s, 2.9 s, 23.6 % (max 27.3), 17 | 44.7 s, 9.7 s, 5.2 % (max 6.1), 19 |
| shalefall-2 | 38.0 s, 3.0 s, 11.0 % (max 15.0), 18 | 32.0 s, 4.7 s, 11.1 % (max 13.2), 13 |
| shalefall-3 (Warden, untouched) | 86.8 s | 88.9 s |
| Cinder Steps road | 198.4 s [184.4..210.3] | 203.1 s [189.9..209.8] |
| cinderSteps-1 | 47.7 s, 2.9 s, 20.8 % (max 25.2), 21 | 52.1 s, 4.2 s, 8.2 % (max 8.8), 18 |
| cinderSteps-2 | 47.2 s, 2.8 s, 7.7 % (max 18.9), 23 | 48.0 s, 11.7 s, 7.3 % (max 8.6), 20 |
| cinderSteps-3 (Warden, untouched) | 103.5 s | 103.1 s |

Pulse hits on the bot per run: stones 0.4 (max 1), slide catches 0.8, vents 0.1, kilns 0.
After the merge, same bot: Stormfield road 179.5 s [170.6..185.0]; Ringworks road 151.3 s, hall 70.6 s
(66.7..75.1), 38 Hollows, crossed 8 of 8.

Campaign walk (`playCampaign('ideal')`, seeds 1 to 8; what `campaign.test.ts` reads): Shalefall 161.5 s,
hurt 62 %; Cinder Steps 195.1 s, hurt 59 %; Stormfield 182.6 s (floor is Cinder Steps − 15 = 180.1);
Ringworks 148.1 s, hurt 35.8 % (floor 35 %). No test bound was moved.

## Shared files, each hunk

- `content/regions/kit.ts`: `PropKind` gains `cairn | cart | lintel | peel | ashHeap`.
- `rules/combat/traversal.test.ts`: my four ids in the never-stuck list (merged beside slice C's); harm line kept in slice C's form.
- `rules/combat/bot.test.ts`: `SHUT_IN` gains `cinderSteps-2`.
- `rules/combat/bot.ts`: `inWall` import, one line in the dodge and two helpers (`offGround`, `turnOut`): a dodge that would leave the ground turns along it instead (the bot was pinned in fire against a wall).
- `scenes/expedition/draw-traversal.ts`: import line; `scree` and `terrace` in `FILL` and `LIP`; one call `drawStoneFire(...)`; one grouped `case` for my five props.
- `scenes/expedition/index.ts`: one branch each in `pulseWarn` and `pulseLand` for stone, vent, kiln; a `case 'front'` (sound, the `front` fact, the slide lesson).
- `content/lines/expedition-scene.ts`: four lesson lines at the end.

## Changed expectations in older tests

- `expedition.spec.ts`, "a dimmed blessing looks dimmed…": the tail used to hold D until a pack woke and expect `hint.brute`. On the switchback it walks the first leg and the turn (`walkTo` 2340,1900 then 2340,1000), holds A, and accepts `hint.brute` or `twist.plated`, whichever lesson the pack owes first. The point of the test (a waiting lesson is still said) is unchanged.
- Hollow counts per glade changed (table above); `REGION_LIGHT` still holds in the content tests.

## Found on the merge

- With my skins live in the Ringworks hall, the campaign's "ringworks costs 35 to 70 %" fell to 34.6 % (it was 35.25 % on `pm/merge-hearth` alone, carried by one seed). The hall's kiln rests between breaths (`warn: 1, on: 3`) and showed nothing before breathing. `kiln.ts` now shows a frost cone where the breath will start for the length of `warn`: a real telegraph gap closed, and the number is 35.8 %. The margin is still thin and is not mine to widen.
- Gate walls of the kiln lanes are 120 px thick (were 80), as asked.

## Verified and assumed

Verified: `pnpm check` (1685 tests); `pnpm build` once; `expedition.spec.ts` by `-g`: 13 tests (four bot crossings, five by keys, one by touch at 667×375, the two older blessing tests on Shalefall, the Ringworks hall crossing), then the two I corrected and the two kiln tests again after the gate change, all green. Screenshots read cold in `docs/design/screens/local/road-r8b/`, the hall's stone and kiln rooms among them.
Assumed: the rest of the browser suite and `full-run.spec.ts` (not run, by the round-8 rules); frame rate on an integrated GPU (the drawing allocates nothing per frame, not profiled); sound levels (not listened to).

## Short of the design

- The slide glade runs about 30 s, not 45; goods lie only in the first alcove and the bottom room; a stand of Hollows was added at the bottom so the glade does not end on an empty walk.
- The kiln's plate is drawn as the plain lamp and the prompt says "light the lamp"; a banked kiln draws only its dome base (stopped pulses are skipped upstream).
- The slide's objective reads "Follow the gold marker", not "Reach the bottom".
- Wind streaks of the default edge are still drawn in the scree and terrace walls.
- A freed glade quiets its pulses.

## Requests

- `rules/combat/walls.ts` `pushOutOfWalls`: in a concave corner it can choose an exit face that leads into another wall. Worked around in the bot.
- An objective line for a `reach` glade ("Reach the bottom").
- A `kilnPlate` lamp skin and its own prompt ("Bank the kiln").
- Campaign margins: Stormfield sits 2.5 s over its floor; Ringworks hurt 0.8 points over its floor.
