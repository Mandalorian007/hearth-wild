# late-game-r6 log

Branch `ws/late-game-r6`, cut from main at `8826ef4`. Lane: review and measure the game from the
first Warden to the ending. Files changed: `tests/e2e/play-steps.ts`, `tests/e2e/full-run.spec.ts`,
`games/hearthwild/rules/campaign.test.ts`, this log. Nothing else was edited; every number outside
those files is a proposal below.

## 1. The road, region by region

Three sources, and what each can and cannot say:

- **Headless campaign** (`playCampaign('ideal' | 'neglectful')`, seeds 1 to 8, the standard combat
  bot with the kit the hearth really made). Exact and repeatable. Time is fighting time only.
- **Full run** (`full-run.spec.ts`, seed 11, pace 8): the real scenes in headless Chromium, the
  road fought by the in-game bot, the meadow and hearth played by real keys. Its "game seconds"
  are wall seconds times the pace, so they include walking and gathering and are rough.
- **By hand through the dev routes** (`?scene=expedition&dest=…&stage=…&bot=1&seed=1`, a dev
  server on this worktree's own port): every late stage opened, screenshots taken at nine moments
  and every line the HUD showed written down, then read cold. The bot's hands, my eyes: nobody
  held a controller, so nothing here says how hard a stage feels to a person.

### Table (attentive player, seeds 1 to 8, first try)

| Region | Fight time, mean (range) | Flame lost, mean (range) | Lantern | Share lost | Falls | Berries or tonics eaten |
|---|---|---|---|---|---|---|
| High Draught | 121 s (113–128) | 36 (16–64) | 100 | 36% | 0 | 0.3 |
| Greenwake | 139 s (131–147) | 36 (7–52) | 100 | 36% | 0 | 0.0 |
| Low Fens | 139 s (132–147) | 64 (36–93) | 120 | 53% | 0 | 0.1 |
| Shalefall | 147 s (141–153) | 75 (0–153) | 140 | 53% | 0 | 0.1 |
| Cinder Steps | 181 s (174–196) | 88 (27–145) | 140 | 63% | 0 | 0.4 |
| Stormfield | 180 s (172–188) | 81 (50–125) | 160 | 51% | 0 | 0.0 |
| Ringworks | 91 s (87–94) | 66 (0–100) | 160 | 41% | 0 | 0.0 |

The same road for a player who never tends the hearth (lantern 100 throughout, seeds 1 to 8):
121, 145, 153, 168, 206, 218 and 121 s; 36, 50, 61, 68, 71, 71 and 101% of the lantern lost;
no falls; the Ringwright is beaten with 35 to 77 flame left after about one meal. Both kinds of
player end on day 15.

### The full run (seed 11, pace 8, real scenes)

Five plays in all (one alone, then two pairs side by side; the last pair with the final test
code). Every one: 7 trips, 0 falls, the
ending reached, 25 to 26 minutes of wall time. Two typical plays:

| Road | Tries | Falls | Flame lost | About, game s (with walking and gathering) |
|---|---|---|---|---|
| High Draught | 1 | 0 | 12 | 361 / 371 |
| Greenwake | 1 | 0 | 1 | 288 / 276 |
| Low Fens | 1 | 0 | 16 / 19 | 403 / 355 |
| Shalefall | 1 | 0 | 8 / 0 (stage 1 not counted, see below) | 423 / 444 |
| Cinder Steps | 1 | 0 | 25 | 369 / 393 |
| Stormfield | 1 | 0 | 27 / 10 | 571 / 566 |
| Ringworks | 1 | 0 | 13 | 321 / 369 |

These figures are far below the headless ones (12 against 36 on the High Draught) because they
are the net change in flame over each stage, and flame comes back during a stage (seen in the
dev-route plays: 128, 131, 134, 137 of 140 with no berry eaten), while the headless figure is
every point of damage taken; treat the headless table as the measure of harm and this one as proof that the whole
story plays. The game seconds are wall time times 8 on a machine nine other lanes were using:
good to within a minute, no better.

Known gap, not fixed: **the first Shalefall stage is never noted** (all five plays list stages 2
and 3 only). The stage is played and cleared (the road is won); the watcher starts after it has
ended. At pace 8 a stage lasts about six wall seconds, and something before the watch on that
road takes longer than that. I did not find what. The Shalefall "flame lost" above is therefore
for two stages of three.

### What each region asks the player to learn, and whether the game says so

Read from the screens and the HUD lines of the dev-route plays. "Taught" means a plain line was on
screen at the moment the thing first appeared.

| Region | New thing | The line shown | Taught? |
|---|---|---|---|
| High Draught (the first Warden) | A Warden has a frost bar and rounds; its companion is not a shield | "The Warden wears the gold name. Every hit chips its frost bar…", then "Your hits count. The Hollow beside it is no shield" under the bar | Yes |
| Greenwake | Brambles; Spitters; Briar's root patches | "Brambles slow you to a crawl. Gale Step clears them", "Spitters aim at where you stand. Keep moving.", "Frost patches hold you where you stand. Step off before the lash." | Yes |
| Low Fens | The Wick; cold water left by strikes; Sluice's waves | "Frost-lit Hollows cannot be hurt. Snuff the cold wick first." with the chip changing to "Snuff the cold wick"; "Where they strike, cold water stays and slows you."; "Waves roll out and push you back. Sidestep through them." | Yes |
| Shalefall | The Brute; shale plating; Cairn's shell | "Step out of the slam, then land all three swings to make it reel."; "Shale plating dulls your strikes until a heavy blow cracks it."; "A stone shell. A full combo cracks a layer; a wave breaks it." and "Stone shell: land all three swings" under the bar | Yes, with one gap (below) |
| Cinder Steps | Burning ground; Ashmother's cones; giving a ring back | "Where they strike, the ground burns for a while."; "Her flame leaves the ground burning. Keep off it."; chip "Give the cracked ring back to the Hollow (hold E)" with a gold hold prompt | Yes |
| Stormfield | Broken Hollows burst; Glass's chain | "A broken Hollow crackles, then bursts. Step away."; "Frost lines join her Hollows. Break one to break the chain." | Yes, but crowded (below) |
| Ringworks | Seven rounds, one ring a round | "All six rings. Empty the frost bar to crack them one by one."; the round pips turn gold one by one | Yes |

What I found reading the screens cold:

1. **Every new rule has a line, on time.** Nothing in the late game appears without one. The
   status words ("Slowed", "Burning", "Stone skin", "Shield up") say why the traveller is slow or
   safe. The first heavy hit from a Warden explains itself ("A Warden hits hard. Step out of its
   frost before it lands (Space)").
2. **Shalefall's shell line names a blessing by its effect, not its name.** "A wave breaks it"
   means Tide Wall (or Kiln Breath, which the line does not mention and the player does not have
   yet). A player who left Tide Wall at home has no way to tell from the line that it was an
   option. Proposal R-1.
3. **Stormfield's Warden opens with two boxes at once**: Glass's speech and the chain lesson,
   stacked, while the traveller, the Warden and three Hollows stand in one heap. The lesson is the
   one to keep, and a reader takes the speech first. I did not time how long the lesson outlasts
   the speech. Proposal R-2.
4. **The wick line comes back in every region after the Fens** (seen again in Shalefall, Cinder
   Steps, Stormfield and the Ringworks hall). Once is a lesson, five times is noise; the chip already says
   "Snuff the cold wick". Proposal R-3.
5. **The last road is the shortest.** One hall and the Ringwright: 91 s of fighting against 180 s
   for each of the two regions before it, and it costs less of the lantern than they do (41%
   against 51 to 63%). The Ringwright himself reads well (seven pips, the rings turning gold),
   but the book's last page is over sooner than its fifth. Proposal R-4.
6. **Flame lost swings widely within a region** (Shalefall 0 to 153 on a lantern of 140, Cinder
   Steps 27 to 145) while the means sit inside the 35–70% band the campaign test holds. The bot
   never falls, so this is not a wall, but a person will meet the high end. Light returned at
   each ring is what keeps the high end survivable. No change proposed; noted for whoever tunes
   next.

## 2. `followChip` no longer gives up at `buildWork` or `makeGear`

`tests/e2e/play-steps.ts`:

- `buildWork`: opens Plans (B), chooses an enabled plan that is not a nest, preferring a kind not
  built yet (`chooseWorkPlan`, shared with `setDownWork`); the loop then follows the chip's own
  `placePlan` and `raisePlan`.
- `makeGear`: walks to the chip's marker; a tap at the bench opens the gear panel; at any other
  spot it opens the hearthstone and its gear button; it orders the first gear the panel offers.
- `haul` (the chip sends the player to carry goods a keeper has ready): walk there, tap.
- `gatherForGear` is followed like `gatherFor`; `rest` ends the loop like `takeRoad` and `stay`.
- `setDownHere` used to wait for "fits" and press Enter. A cold spot fits, and Enter there only
  asks. It now waits for the plain `place` prompt (fits and warm) and then for the plan to leave
  the hand: state, not time.
- `Chores` reports `work` and `gear`, and the full run prints them per visit, with a line per road
  (`tries, falls, flame lost, about N game s`).

Test: the full run itself plays these cases (see the gates). Across the first three plays (18 hearth
visits) the chip was followed through `buildWork` 21 times (sawmill, garden bed, trough, still,
quarry, forge, dynamo) and `makeGear` 20 times (staff, cloak, pack), with no stop at `buildWork`.

Two stops did happen, both in a visit that still ended on the road:

- `helpRaise`, once (after Shalefall, the third pass of the chip). Not diagnosed. The stop now
  says which of its two causes it was (never reached the site, with the prompt it saw; or still
  under way after 90 s of helping).
- `helpGear`, once in the last pair of plays, and this one is diagnosed by the new message:
  `never reached it (prompt "store")`. The chip said "help with the gear" and put its marker on
  the store shelf, where the spot's prompt is always `store` and never `craft`. So either the
  player cannot lend a hand to gear made at the shelf while the chip tells them to, or they can
  and the prompt does not say so. Either way the screen and the rule disagree: a request for the
  hearth lane below. I left the helper as it is, so the full run keeps reporting it.
- `makeGear`, once in 20 (after Stormfield). Not reproduced on demand. The case had one avoidable
  stop: if the bench was not reached with a bench prompt in 25 s it gave up. It now asks at the
  hearthstone in that case, as it already did at the store shelf, and a stop because the gear
  page offers nothing says so. The last pair of plays ran with this change (see the gates).

Also in `readOpenChapter` (PM request): the reader's last page is found by `data-last="true"`
or, on a build that does not set it yet, by the button saying "Begin".

`rules/campaign.test.ts` gained one test: a road takes 80 to 210 s of fighting on average and no
region is shorter than the one before it (5 s of slack). It holds the measured shape so a later
tuning pass cannot quietly halve or double a road.

## 3. Does the hearth keep giving the player something worth doing?

Measured with a scratch probe over `playStory` (seed 1; seed 4 gave the same lines), at every
homecoming: an attentive player sets down every plan, upgrade and gear they can afford, then
either holds E at the work (**help**) or only watches (**watch**). "Done" is when no site and no
gear is under way.

| Home from | Help: done after | Watch: done after | Picks to empty the wild nodes | Hauls | Ordered | Still wanted, and short of |
|---|---|---|---|---|---|---|
| High Draught | 27 s | 80 s | 20 | 0 | nest, sawmill | nothing |
| Greenwake | 58 s | 300 s | 18 | 1 | nest, 2 garden beds, cloak, trough | stone 4 |
| Low Fens | 60 s | 115 s | 18 | 3 | nest, still, 2 upgrades, pack | fibre 6, stone 12 |
| Shalefall | 91 s | 359 s | 21 | 17 | nest, quarry, upgrade, cloak 3 | wood 7, fibre 6, stone 4 |
| Cinder Steps | 59 s | 110 s | 17 | 8 | nest, forge, pack 2, staff 2 | wood 15, fibre 6, stone 11, ingots 6 |
| Stormfield | 63 s | 249 s | 16 | 14 | nest, dynamo, staff 3 | wood 11, stone 5, ingots 2 (mending bench and 8 upgrades wait) |
| The ending | 23 s | 31 s | n/a | n/a | mending bench, forge upgrade | wood 15, stone 3, ingots 11 (7 upgrades wait) |

A day is 300 s. So, per visit, the hearth offers the player:

- about **20 picks** (10 s of holding, plus the walking), and from Shalefall on **8 to 17 hauls**;
- about **one minute of standing still holding E** at a site or the bench;
- then nothing. Everything still wanted is short of goods, and from Shalefall on the short good
  is chiefly **wood**, which the wild nodes (regrowing 1 to 2 a day) and the keepers' work cannot
  supply in a visit. The chip, truthfully, says take the road.

Where it runs dry:

1. **While work is under way** (the user's question). The only verb is hold E, standing still.
   For a watcher the wait is 2 to 6 minutes with nothing asked of them; for a helper it is a
   minute of holding one key. Nothing else at the hearth is changed by the player's hands in
   that time.
2. **After the wild nodes are empty**, about a minute into each visit. The goods that matter are
   not on the ground; they are on the road.
3. **Light has no use the player chooses.** It only feeds warmth, by itself. A player comes home
   with 40 to 56 Light and no decision to make with it.
4. **Gear is finished by Stormfield** (staff 3, cloak 3, pack 2). The bench has nothing more to
   ask for in the last two visits.
5. **After the ending.** The chip says "Rest at the hearthstone until morning". Resting on, all
   that is left gets built in about seven more days (rank 8), and then there is nothing at all.
   Meanwhile the map already lets a freed region be walked again ("Walk it again to gather goods
   and Light.") and that is exactly what the seven waiting upgrades are short of, but the hearth's
   chip never says so.

### Proposals, and how they sit with the hearth lane's fighting kit and practice figure

The hearth lane is giving the hearth Strike, Sidestep, blessings and Eat, and a warm straw
Hollow to practise on. That answers "something to do with my hands while I wait" directly, and
it is the right first answer. These proposals build on it and do not compete with it; none of
them is in this branch.

- **H-1. Let the practice figure rehearse the next road.** The table in section 1 lists one new
  rule per region (plating, the shell, the wick, the chain). The straw Hollow could wear the next
  region's rule once that road is open: straw plating that a full combo cracks before Shalefall,
  a warm wick to snuff before the Fens. It must stay gold or straw, never frost: it is yours and
  it does no harm (non-negotiable 1). This turns the wait into the lesson, and it would let the
  road drop its repeated lines (R-3).
- **H-2. Trying a blessing at home should cost nothing and say so.** The brief says free or cost
  stated. From this lane's view it must be free: Light has no spend today, flame at home is full,
  and a cost would teach the player not to practise. Cooldowns alone are enough. The loadout the
  player tries at home should be the one the hearthstone will send on the road, so that practice
  is also the check that the right blessings are slotted (it would have caught R-1's "a wave
  breaks it" for a player with Tide Wall left out).
- **H-3. Make helping a thing you do, not a thing you hold.** With Strike at home, a swing at a
  site or the bench could count as help (the same effort a second of holding gives, per landed
  swing, with the three-swing combo paying a little more). The minute of holding becomes a minute
  of the game's main verb, and the watcher's 2 to 6 minutes become optional play. If the hearth
  lane judges that swinging at your own building reads as harm, keep hold E and skip this; the
  figure (H-1) still covers the wait.
- **H-4. Give Light one choice.** For example: at the hearthstone, spend Light to hurry the work
  under way (10 Light for 20 effort, the same as 10 s of helping). It is a decision between warmth
  (rank, slots) and gear now. This is a rules and numbers change outside my files: a proposal
  for a DECISIONS entry, not a request to land it this round.
- **H-5. Say where the short goods are.** When the chip falls through to "take the road" or
  "rest" while plans wait on goods, name the good and where it is, for example "Short of wood.
  Walk a freed road again for more" on the `rest` step after the ending. The map
  already supports walking again; only the hearth's chip is silent. This is the cheapest fix for
  the post-ending tail and for the late wood shortage.
- **H-6. The wood shortage from Shalefall on** (numbers, proposal only): raise the home supply
  of wood by about half, through the sawmill's output or the wood nodes' regrowth. Today 7 to 15 wood is missing at every late homecoming while fibre and berries pile up.
  H-5 alone may be enough; try it first.
- **H-7. An end to the hearth.** When the last upgrade is built (about day 22), the chip should
  say so in one warm line and stop asking the player to rest. Today it asks for rest for ever.

## 4. Proposals for numbers and lines outside my files

- **R-1** (lines): Shalefall's shell hint names the blessing: "A stone shell. A full combo cracks
  a layer; Tide Wall breaks it."
- **R-2** (scene): hold a Warden's lesson line until the Warden's opening speech has cleared, so
  the two never share the screen.
- **R-3** (scene): show `hint.wick` once per save, not again in each later region; the chip
  carries the reminder afterwards.
- **R-4** (content, numbers): give the Ringworks a second hall before the Ringwright (three
  stages, like every region), or lengthen the Ringwright's rounds, so the last road takes at
  least as long as Stormfield (about 180 s of fighting). If it lands, raise the lower bound in
  the new campaign test from 80 to 110 s.
- **H-4, H-6** above are numbers too.

## Requests for other lanes

- hearth-r6: H-1, H-2, H-3, H-5, H-7 (the chip lines live in `content/lines/`).
- road or combat lane: R-1 to R-4.
- PM: a DECISIONS entry if H-4 (a spend for Light) is wanted.
- hearth-r6: `helpGear` at the store shelf (section 2): the chip's marker stands on a spot whose
  prompt is `store`. Make the shelf show the `craft` prompt while gear is made there, or send
  the chip's marker to where a hand can be lent.
- The straw Hollow, when it lands, should publish a `data-prompt` kind of its own (for example
  `practice`) so `followChip` and the full run can tell it from a site.

## Verified and assumed

Verified:

- The headless tables: run by me, seeds 1 to 8, deterministic.
- The full run: five complete plays in headless Chromium with WebGPU, all to the ending, 0 falls.
- The teaching table: each line quoted was on screen in a dev-route play of that stage, and I
  read the screenshots (kept, git-ignored, in `docs/design/screens/local/late-game-r6/`).
- `buildWork` and `makeGear` followed by real keys in every hearth visit of the full runs.
- The hearth probe: `playStory` with a scripted attentive player, seeds 1 and 4.

Assumed, or not done:

- **No person played.** The road was fought by bots in every source. "Taught" means the line was
  shown at the right moment, not that a new player reads and follows it in a fight.
- Keyboard at 1280 by 720 only. No touch, no phone, no emulation of one.
- The hearth probe plays the rules, not the scene: its seconds leave out walking between spots.
- The full run was not played against the hearth lane's fighting kit or practice figure: they are
  not in this branch. The proposals in section 3 are written against the brief's description.
- The `data-last` path of `readOpenChapter` cannot run on this branch (the game here never sets
  it); only the "Begin" path was exercised.
- Not diagnosed: the unnoted first Shalefall stage, and the single `helpRaise` stop.

## Gates

- `pnpm check`: passed. Typecheck, Biome, boundaries (194 files), public check (274 text
  files), Vitest **49 files, 1036 tests passed**, 0 skipped. (Run before the last edit to
  `play-steps.ts`, which is outside Vitest; typecheck and Biome were run again after it.)
- `pnpm build`: passed (`check-dist: ok`, 17 files, 5 scripts).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test full-run.spec.ts --project=full-run
  --repeat-each=2`: **2 passed** (28.2 min) with the final code; before the last edit, 1 passed
  (26.1 min) and 2 passed (26.2 min). No retries, none flaky.
- No other e2e spec was run: the helpers this lane changed are used by `full-run.spec.ts` only.
