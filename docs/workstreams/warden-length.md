# Warden length

Branch `ws/warden-length`. Rules and content only: no scene, UI, art, line or e2e file was
touched. Tables and reasons are in `docs/design/balance.md` under "Warden length".

## What changed

- `content/wardens.ts`: lower guards, longer rests after each move, a new `power` factor per
  Warden, shorter dash, fewer and shorter thorn patches. Phase counts and move lists are
  unchanged.
- `rules/combat/boss.ts`: a Warden's telegraphs deal `MOVE_RULES` damage × `WardenDef.power`,
  rounded (`blow`).
- `rules/combat/traveller.ts`: the strike's step-in never carries the traveller onto thorns or
  burning ground; a sidestep now works while rooted and tears free.
- `rules/combat/facts.ts` (new, exported from `rules/combat`): `hollowsLeft(state)`,
  `wardenGuard(state)`, `wardenPhase(state)`, `wardenPhases(state)`. Pure, no allocation.
- `rules/combat/bot.ts`: `heedGround` option; named `BOT_PROFILES` (standard, careful, reflex,
  careless). The bot now sidesteps out of thorns when a telegraph is about to land.
- `rules/combat/wardens.test.ts` (new): 51 tests holding the targets below.
- `docs/design/balance.md`: the before and after tables.

## Decisions, with numbers

| Warden | Guard | Rests (s) | Power | Careful bot, before → after |
|---|---|---|---|---|
| Gale | 900 → 720 | 1.7/1.4 → 2.3/2.0 | 1.15 | 44.8 → 30.5 s |
| Briar | 1050 → 980 | 1.8/1.5/1.2 → 2.2/1.9/1.6 | 1.15 | 41.8 → 34.9 s |
| Sluice | 1400 → 1080 | 1.8/1.6/1.4 → 2.2/2.0/1.8 | 1.5 | 51.1 → 36.1 s |
| Cairn | 1450 → 1250 | 1.8/1.5 → 2.1/1.8 | 1.2 | 46.3 → 36.8 s |
| Ashmother | 1700 → 1500 | 1.7/1.5/1.3 → 2.0/1.8/1.6 | 1 | 47.4 → 40.7 s |
| Glass | 2200 → 2000 | 1.6/1.4/1.2 → 1.9/1.7/1.5 | 1 | 49.2 → 44.7 s |
| Ringwright | 3000 → 2400 | 1.5/1.4 → 1.8/1.7 (last phase 1.2 kept) | 2 | 61.6 → 45.7 s |

- `MOVE_RULES.dash.length` and `dash2.length` 640 → 480.
- `MOVE_RULES.rootPatches`: `count` [3, 4, 5] → [2, 3, 3], `stay` 3.5 → 2.5, `hold` 1.5 → 1.0.
- Why longer rests and not only smaller bars: the careful bot was hitting the Warden about 55%
  of the fight. The rest after a move is the window to hit back.
- Why `power`: with shorter fights the standard bot's road cost fell under the 35% floor in
  `rules/campaign.test.ts` on three roads. Rather than move the floor, each mistake costs a
  little more. No bound in `campaign.test.ts` or `bot.test.ts` was changed.
- Briar's berry drain: one touch of a thorn patch held the traveller 1.5 s with no sidestep,
  and the lash lands in 0.7 s, so the hit was sure. The strike's step-in also walked the
  traveller onto patches. Fixed by the three traveller and patch changes above. The reflex
  profile went from 20.3 lost (max 70 of 100) to 0 on Briar.

## Facts for the HUD (not wired)

- **Countdown:** `hollowsLeft(state)`: Hollows standing plus every wave not yet risen, over the
  whole stage. Wardens, companions and anything a Warden calls are not counted. Tested on all
  stages, three seeds each: starts at the stage total, never rises, ends at 0.
- **Phase:** `wardenPhase(state)` (from 1) and `wardenPhases(state)`; 0 when no Warden stands.
  The same numbers are `hollow.boss.phase` (from 0) and `hollow.boss.phases`.
- **Guard:** `wardenGuard(state)` returns one of:
  - `absent`: no Warden has risen.
  - `open`: full damage.
  - `shell`: no damage. Cairn (both phases) and the Ringwright in its stone ring phase
    (phase 4 of 7), after the `shellUp` move, while `boss.shell > 0`. A full three-swing combo cracks one of
    two layers; Tide Wall or Kiln Breath break it outright. It cannot be raised again for 9 s.
  - `wick`: no damage, while a cold wick stands within its radius (`hollow.shielded`). Only
    Sluice calls wicks, in its last phase (at most 2 a fight).
  - `down`: the ring is broken.
- A Warden is **never** on reduced damage. The companion standing does not protect it. Rising,
  resting, winding up, reeling and the phase-change stagger (1.5 s) do not protect it. The
  only other limit is the phase floor: the hit that ends a phase is clipped to the floor, so
  one big hit cannot skip a phase.
- The test plays every Warden and checks the guard never falls while `shell` or `wick` holds.

## Verified, and how

- `pnpm check`: 39 test files, 943 tests pass (was 38 files, 892). `pnpm build` passes.
- Bot tables: scratch script over the same code path as `wardens.test.ts`, seeds 1–8,
  `campaignKits()` kit, 4 berries, 0 tonics.
- Targets held in `wardens.test.ts`, per Warden: careful mean 28–34 s for Gale and 28–50 s for
  the rest (single seeds 24–36 and 24–54); careful and reflex eat 0 berries and lose at most
  15% of the lantern; standard never falls and keeps at least 2 of 4 berries on Gale and 1 on
  the others; careless falls on every seed or loses at least half the lantern.

## Not verified

- No person played this. Every time is a bot's; a person will be slower.
- No e2e was run (by brief). No screenshot was taken: nothing on screen was changed by this
  branch, but two things on screen are now untrue until the Requests land (see 1 and 4).
- The careless bot falls only to the Ashmother (8 of 8). On the others it lives on berries:
  Briar 138% of the lantern lost, Glass 108%, Cairn 80%, Sluice 79%, Ringwright 55%.
- The careful bot still loses a mean of 4.9 (max 15 of 140) to the Ashmother by fleeing an
  ember across burning ground. Avoidable by eye; the bot's flight does not look. Not changed.
- `updateObjective` in `rules/combat/sim.ts` allocates a `pathMarker` object on some steps.
  That was there before and is not changed here.
- How the shorter dash and longer rests look and sound in the scene.

## Requests

1. **Expedition HUD, countdown** (`games/hearthwild/scenes/expedition/hud.ts`, the objective
   block near line 324). Import `hollowsLeft` from `'../../rules/combat'` and replace the
   three uses of `o.left`:
   ```ts
   const left = o.id === 'breakHollows' ? hollowsLeft(s) : 0;
   if (o.id !== this.objectiveShown || left !== this.leftShown || device !== this.deviceShown) {
     this.objectiveShown = o.id;
     this.leftShown = left;
     ...
     if (left > 0) text = line('expedition.objective.left', { objective: text, left });
   ```
2. **Expedition HUD, Warden bar.** Show `wardenPhase(s)` of `wardenPhases(s)` (pips or
   "2 of 3"), and say why hits do nothing when `wardenGuard(s)` is `shell` or `wick`. Needs
   two lines in `content/lines/expedition-scene.ts`, for example
   `'expedition.warden.shell': 'Stone shell: land all three swings'` and
   `'expedition.warden.wick': 'Lit by a cold wick: snuff it'`. Frost colour is right for both
   (they are harm-side facts).
3. **`docs/DECISIONS.md`**, new entry (amends the guard numbers of D-022):
   > ## D-032 Shorter Wardens, fair thorns
   > - **Status:** Stands. Amends the guards in D-022.
   > - **Decision:** Guards are Gale 720, Briar 980, Sluice 1080, Cairn 1250, Ashmother 1500, Glass 2000, the Ringwright 2400. Each Warden rests longer after a move (the window to hit back) and has a `power` factor on its own moves (1.15, 1.15, 1.5, 1.2, 1, 1, 2). A careful bot breaks Gale in about 30 s and no Warden in more than about 46 s. Thorns hold for 1 s; a sidestep tears free; a strike never steps onto thorns or burning ground. The HUD countdown is `hollowsLeft` (waves not yet risen are counted) and only falls.
   > - **Why:** The owner found the first Warden long and tiring; a script that dodged everything still ate four berries on Briar, because a held traveller could not avoid the next lash.
   > - **Source:** `docs/workstreams/warden-length.md`, `docs/design/balance.md`.
4. **`docs/design/game-design.md` line 95**, last sentence, replace with: "Guards: Gale 720,
   Briar 980, Sluice 1080, Cairn 1250, Ashmother 1500, Glass 2000, the Ringwright 2400; a
   careful headless bot breaks Gale in about 30 s and the Ringwright in about 46 s (D-032)."
5. **Lines** (`content/lines/combat.ts` line 22), optional: `'twist.thorns': 'A broken Hollow
   leaves thorns that hold you if you step in. A sidestep tears free.'` Nothing on screen
   says a sidestep frees you yet.
6. **e2e:** no line in `tests/e2e` names a Warden guard, a phase count, a dash length or a
   thorn number (searched for 900, 1050, 1400, 1450, 1700, 2200, 3000, 640, guard, phases,
   rooted). Nothing has to follow. Any spec that waits on a Warden fight will only finish
   sooner. If Request 1 lands, a spec that reads "· N left" would see the larger whole-stage
   count; none does today.
