# road-r5 log

Branch `ws/road-r5b`, cut from `ws/road-r5`. Scope: `_round5.md` → road-r5.

Screenshots are in `docs/design/screens/local/road-r5/`, which is git-ignored:
- `before-*`: the state before these changes
- `gw*`: Greenwake brambles
- `w4-*`, `w5-*`, `dash*`, `stand-*`: the Warden at 844×390
- `r6-*`: the gather prompt, framing a Hollow, and the touch keep-out

## What landed

### 1. Warden's ground

**Targeting.** This is in `rules/combat/traveller.ts`.
- Auto-target never picks a still or out-of-fight figure.
- It prefers a live, unshielded Warden within reach: `min(range, strike reach + step-in)` and less than 90° off the way you face.
- With no target and no input, the traveller faces the live Warden.
- The 90° limit matters. Without it, the "Ringworks not trivial" test fails: the careless player lost 0.48 of max flame against a 0.5 floor.

**One strip.** This is in `hud.ts` and `styles.ts`.
- There is one Warden card: the name, the round pips with "Round N of M", the guard bar, and the guard note inside the card.
- The objective chip hides while the card shows.
- At 844×390 the card spans 276–523 CSS px and the top-right chip starts at 543. At 667×375 the card spans 189–435 and the chip starts at 443.
- The Warden is drawn at 1.7× with a gold rim, and its gold name floats over it.
- The camera rises to keep its head clear of the HUD, as far as it can while the hero stays above the bottom bar.

**Round 2.**
- The bar shows `wardenRoundLeft`, so each round starts full.
- The round label flashes (`data-new`) for 3 s when a new round starts.
- e2e test: "a second round starts on a full bar".

**The 32-flame hit.** The "grey circle" is the Warden's pale ring hand, which moves with the blow. The 32 flame is not one hit: it is Gale's dash band hitting twice close together (`dash` then `dash2`, 16 flame each: 14 × power 1.15).
- The dash lane now draws four frost chevrons pointing down the lane. They light up in turn as the dash nears.
- The first Warden blow that lands teaches once:
  - "Its dash hit you. When a frost lane points at you, step out (Space)."
  - every other Warden blow: "A Warden hits hard. Step out of its frost before it lands."
- This is in `scenes/expedition/lessons.ts`, with tests.

**Balance:** measured, no numbers changed. See the measurements section below.

### 2. Hollows show damage, and the hero is never hidden

- Hollows show damage on a thicker hp bar under them.
- The hero is drawn in front of anything whose drawn body would cover them, using a reach of `tall × 0.55`. This covers the Twigjack companion, which used to hide the hero. Seen in `w5-phone-20000`.

### 3. The Greenwake reads

The "pale-blue disc" and the invisible brambles had one cause. Bramble stage hazards are band hazards, and they were drawn with `ground.telegraphLine`, which drew a large frost capsule.
- Brambles now draw as bark and cane thickets with thorn knots, in `brambleBand`. They are culled to the screen and laid out without randomness.
- They are never frost, because they only slow you.
- The new `isHarm(hazard)` in `rules/combat/facts.ts` decides what is frost: thorns, burning and gale are harm; brambles and puddles are not.
- Test: brambles and puddles are not harm and take no flame.

### 4. No silent no-ops

**HUD.** A dimmed blessing still casts: one tier lower, never below I.
- Dimmed is now its own `data-dimmed` attribute, with a greyed picture and the "Dimmed" tag.
- The slot keeps its real ready, cooling or active state, so the cooldown sweep shows on a dimmed slot.

**Presses.**
- A press on a cooling slot says "{Blessing} is not ready yet" and plays a soft "no".
- The first press of a dimmed blessing says "{Blessing} is dimmed: a tier lower (never below I) until {keeper} is cared for."
- This is in `blessingPressNote` in `lessons.ts`, with tests and an e2e test.

**Bramble hint.** "Gale Step clears them ({key})" now names a key only if Gale Step is carried. Otherwise it says "Brambles slow you to a crawl. Go round them, or bring Gale Step."
- Over a dimmed slot the hint is true: a dimmed Gale Step still clears brambles.

### 5. Smaller items

- **Gather prompt.**
  - It now draws the key as a keycap where the words name it: "Hold [E] to gather wood".
  - On main, the touch layer renames that glyph to its button's word ("Gather"), so the prompt no longer says "Use".
  - The blessing row has 22 px of room under the prompt, so its "Blessings" label is clear.
- **Loot looks lost.** The carry line now adds the run's banked loot and Light from earlier stages to this stage's (`bankedSoFar` in `run-seam.ts`, `lootLine` in `carry.ts`, with tests).
  - Exits still fire when you walk onto them. That is the rule, and nothing is lost now that the HUD keeps showing it.
- **Touch corners**, using the touch lane's CSS variables `--hw-touch-left/right-w/-h`. These are only on main; on this branch they read as 0.
  - The prompt and caption sit between the two corners and wrap to fit.
  - The scene reads the corners twice a second. A stage arrow or exit marker under a thumb counts as off the page, and the edge arrow is lifted above the controls.
  - Checked by setting the variables by hand at 667×375 (`r6-keep2`).
- **Eat badge.** On touch, the pack chip no longer shows a keyboard-style "Eat" badge.
- **First Hollow.** The camera now frames the nearest Hollow in the fight, within 640 px of the hero: its head stays clear of the top chips and its feet clear of the prompt stack, while the hero stays in the clear band (`r6-hd1q`).
- **Glowing rocks.** Boulders in the way used the gatherable stone sprite. They are now drawn greyed, so only stone on a gold mark with a warm glow reads as gatherable. Art is not road-owned: see Requests.
- **"Something is in the way" with nothing drawn.** This is hearth sawmill placement, not road. See Requests.

## Warden measurements

**Method.** A scratch Vitest file, since deleted, ran the rules headless:
- 8 seeds, steps of 1/30 s, timed from the Warden rising
- `DEST=<dest> pnpm exec vitest run <file> --silent=false`

Profiles, roughly. The exact rules lived in the scratch file.
- **careful:** steps out of telegraphs in time
- **standard:** steps out of most of them
- **careless:** dodges poorly
- **hold-stand:** holds Strike and stands
- **hold-chase:** holds Strike and walks at the Warden
- **-eat:** also eats when low

**High Draught (Gale, max flame 100).**

| Profile | Time | Flame lost (mean) | Falls | Notes |
|---|---|---|---|---|
| careful | 30.5 s | 0 | 0 | |
| standard | 26.7 s | 23 (max 40) | 0 | biggest single hit 16; worst 3.5 s window 24 |
| careless, 4 berries | 24.2 s | 110 (max 120) | 0 | ate 2.4; worst 0.6 s window 16, worst 3.5 s 32; the dash is ~102 of the loss |
| careless, no berries | 21.6 s | 88 | 0 | |
| hold-stand | 23.0 s | 104 | **8/8** | |
| hold-chase | 20.9 s | 88 | 0 | |
| hold-chase-eat | 23.2 s | 104 | 0 | ate 2 |

**Ringworks (max flame 160).**

| Profile | Time | Flame lost (mean) | Falls | Notes |
|---|---|---|---|---|
| careful | 45.5–47 s | 0 | 0 | |
| standard | ~46 s | 27–31 (max 56) | 0 | biggest hit 28; worst 3.5 s window 56 |
| careless | 39.5 s | 87.8 | 0 | |
| hold-stand | | 164 | 8/8 | |
| hold-chase | | 178 | 8/8 | biggest hit 30–32 |
| hold-chase-eat | | | 8/8 | |

## Proposed decisions (not applied)

- **P-1, Gale and Strike-holding.** Standing still and holding Strike always falls on Gale (8/8 seeds). Walking at the Warden while holding Strike never falls (0/8).
  - This is probably right: a fight you do not dodge should be lost.
  - But nearly all of the loss is the double dash (2 × 16 in about 0.6 s).
  - Proposal: keep the damage, but make the second band (`dash2`) half the damage, 8. Or give a 0.3 s gap between the two bands so a late Sidestep still saves the second.
- **P-2, Ringworks careless margin.** The careless player loses 0.48–0.55 of max flame, right at the test floor of 0.5.
  - Any targeting or auto-aim help pushes it under the floor.
  - Proposal: either accept 0.45 as "not trivial" or add one more Ringwright move in round 2.
- **P-3, Bramble colour.** Brambles are terrain, drawn as bark and cane. Proposal: add them to `docs/design/art-direction.md` as "slow terrain: bark brown, never frost".

## Requests

- **touch (`ui/touch.ts`):**
  - The HUD no longer sets `data-state="dimmed"` on blessing slots. It sets `data-state` to ready, cooling or active, plus a separate `data-dimmed`. Please mirror `data-dimmed` onto the touch blessing buttons (grey the picture) and let the cooldown sweep show.
  - At 844×390 the Sidestep word clipped to "ideste" on the bar. Main's act-slot CSS already fixes this for keys; check that the touch button text fits too.
- **map / journey:** the map's bare "dimmed" should say why and what it costs, for example "Dimmed: one tier lower until {keeper} is fed". The road now uses `ui.hud.blessingDimmed` only as a tag.
- **art (`art/painters/props.ts`):** a boulder sprite distinct from `looseStone`. Obstacles reuse the gatherable stone and are only greyed for now.
- **hearth:** "Something is in the way" shows during sawmill placement with nothing drawn where it overlaps. Draw the thing that blocks, or name it.

## Gates

- `pnpm check`: 44 files, 966 tests passed. The one lint warning is in `tests/e2e/play-steps.ts`, which is not road's.
- `pnpm build`: ok.
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/expedition.spec.ts --repeat-each=2`: 38 passed.
