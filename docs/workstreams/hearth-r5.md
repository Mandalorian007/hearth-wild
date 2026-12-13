# hearth-r5

Brief: `docs/workstreams/_round5.md`, "Common to every lane" and "hearth-r5". Branch `ws/hearth-r5b`,
cut from `ws/hearth-r5`, which held an earlier agent's unchecked WIP commit on this brief.

## Log

### Round 5 (ws/hearth-r5b)

Reviewed the inherited WIP (rules/hearth supper reserve). Kept: `supperNeed`, `spareBerries`,
`fillPack` and `topUpRoom` that leave supper in the store, the late-supper `ate` event. Dropped:
`gatherByHand` sending picks to the store first while supper is short. The chip says "Pick berries
for your pack", so a pick that skipped the pack told a lie (it also broke the gathering e2e).
Supper is now protected by the reserve, and by feeding a hungry keeper from the pack.

**1. Store, pack and supper.**
- The store keeps one supper. Pack one is disabled at the reserve, and Fill is disabled when
  nothing above the reserve is left. The panel says how much is kept and why.
- A keeper that went hungry can be fed from the pack at the store. The prompt is "Press E to give
  Twigjack supper from your pack" (`packToSupper`). The chip says so too (`feedPack` or
  `feedBush`).
- A late supper eats with a toast and a sound. A keeper going hungry gets a toast.
- Keepers at supper are drawn eating only if fed.

**2. The hearth Hollow fights like the road's.**
- Strike turns to a Hollow up to 520 px off and lunges in (`stepInToward`).
- A hit lands when the bodies touch, whatever the facing. Otherwise the reach and arc decide it,
  with slack for the Hollow's body (`swingLands`).
- "Too far" shows only past real reach (166 px, centre to centre), and anywhere on the page, not
  only near the Hollow.
- Held Strike repeats. A press begun on a panel never counts.

**3. Waiting.**
- At a site or a bench making gear, the line above the prompt now says one of three things:
  - "About N s left with your hands on it";
  - "Twigjack is on it: about N s left. It finishes without you";
  - "About N s of holding. No keeper is on it now".
  The numbers come from `siteSecondsLeft` and `craftSecondsLeft` in the rules, tested.
- The ring still shows progress.
- The traveller's craft rate went from 1 to 2, so a held staff (60 effort) takes ~30 s, not 60. Kept
  at 1, the staff took 45–50 s.
- The chip no longer asks for hands on a plan a keeper will raise. It names another errand first
  (haul, fill the pack, gather for the next plan), and only then "Lend a hand". A nest, or a plan
  no free keeper will raise, still asks for hands. Holding stays optional, and the site says how
  long it takes without you.

**4. Reach.** Building reach rose from 95 to 115 px (from the drawn box edge). Keeper reach rose
from 105 to 125 px (from the keeper's middle). The thing in reach is now published as
`data-reach="x,y"` (world px, empty if none) on the hearth HUD root, for touch to follow.

**5. Smaller items.**
- Greet hold: walking off a keeper mid-hold ends the greeting, and a held E needs re-pressing
  before it counts elsewhere.
- Chip flicker between "Help raise" and "Strike the Hollow": tonight's Hollow chip now holds 1.2 s
  past a blink of the Hollow. With the guide change above, a tended plan no longer asks for hands,
  so the chip has nothing to toggle with. My probe did not reproduce the flicker; the cause is
  inferred.
- Warmth bar: it now fills warmth ÷ next (60 of 150 is 40%), as its words say. It was filling
  (warmth − from) ÷ (next − from), which drew empty at "60 of 150".
- Mouse in placement: a click (the strike binding) sets the plan down where the ghost stands, as
  Enter does.
- Sawmill fit and the path:
  - the road south is kept clear (`ROAD_CELLS`, `no.road`: "Keep the road clear");
  - the warm circle at level 1 grew from 560 to 640 px;
  - a level-1 sawmill now has 16 lit spots (it had 11, 5 of them on the road), including spots
    east of the store.
- Road sign at 844×390: near the sign, the camera leans toward it (`signLean`, within 750 px), so
  the sign sits mid-page, clear of Plans and Ledger and the touch corners.
- E at the sawmill does one job at a time. While gear is being made there, the spot stays the gear
  spot even with goods waiting, and the chip does not ask to haul from it. The goods wait, or a
  keeper carries them.
- "Meadow" wording on the hearth: the hearth lines now say "around the hearth" (`plans.where`,
  `doing.gathering`, and `no.bounds` → "That is too far from the hearth"). The meadow is the road's
  word.
- A tap on a hold spot (a site) shows "Keep E held down" for 1.6 s.

**Tests added:**
- rules:
  - the supper reserve, the pack-to-supper feed, and picks going to the pack;
  - site and craft seconds left (hands, keeper, nobody).
- scenes:
  - the Hollow swing, lunge and reach;
  - keeper pose at supper;
  - the Warmth bar fill;
  - reach floors;
  - the sign lean;
  - one job per bench;
  - the guide asks for hands only when no keeper will raise.
- e2e (`hearth.spec.ts`):
  - the supper reserve and feeding from the pack;
  - held Strike turning and breaking the Hollow;
  - the waiting test now checks the time-left lines.

**Checks:**
- `pnpm check`: 979 unit tests pass.
- `pnpm build` passes.
- `E2E_SKIP_BUILD=1 pnpm exec playwright test tests/e2e/hearth.spec.ts --repeat-each=3`: 30 passed.
- `full-run.spec.ts` was not run (30+ min).

## Decisions proposed

- **Supper reserve (D-new):** the store keeps one supper; the pack fills from what is above it. A
  hungry keeper can be fed from the pack at the store, and eats late. Picked berries always go to
  the pack first.
- **Hearth strike:**
  - turn range 520 px;
  - held Strike repeats;
  - a touching hit always lands;
  - "Too far" only past real reach.
- **travellerCraftRate 1 → 2.** I also proposed travellerBuildRate 2 → 3 (a 60-effort sawmill held
  alone: 30 s → 20 s), but did not apply it. It fails `rules/campaign.test.ts` (stormfield lantern
  band) and `rules/combat/wardens.test.ts` (Warden ≤ 50 s), which are not this lane's.
- **Warm circle at level 1: 560 → 640 px. The road south is kept clear of buildings.**
- **The chip asks for hands only on a nest, or on a plan no keeper will raise.** Otherwise it
  offers errands first.

## Open issues

- I did not reproduce the chip flicker. The hold and the guide change are aimed at the likely
  causes.
- The tap nudge covers sites only. At a bench a tap opens the gear panel. A node tap already
  drains the ring visibly.
- Mouse placement confirms at the ghost. It does not place at the cursor: that needs a
  screen-to-world pointer, which the hearth does not have yet.
- Emulation is not a phone. The 844×390 sign shots are a desktop viewport with no touch
  controls drawn.

## Requests

- **touch:** the hearth publishes `data-reach="x,y"` (world px) on its HUD root for the thing now in
  reach. Reach is now building 115 px from the box edge, and keeper 125 px from the middle. The sign
  is kept mid-page by a camera lean near it, so it should stay clear of the
  `--hw-touch-left/right` corners. Please check this on a phone.
- **campaign/wardens test owners:** to let travellerBuildRate rise to 3, the stormfield lantern band
  and the Warden timing bound need retuning.
- **e2e play-steps owner (`tests/e2e/play-steps.ts`):** `followChip` has no case for `helpRaise`,
  `helpGear` or `feedPack`/`feedBush`, so it gives up there. The chip now shows `helpRaise` more
  often for a sawmill being raised by a keeper. Suggest: treat `helpRaise`/`helpGear` like
  `raisePlan` (walk to the goal and hold E), or as "take the road".
