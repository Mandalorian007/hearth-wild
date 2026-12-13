# followups-r5 log

Branch `ws/followups-r5`, cut from main at `b386716`. Scope: five PM follow-ups from round 5
(road P-1, touch dimmed slots, play-steps chip cases, the meadow's curious chirp, how-to-play).

## 1. Warden double dash (road P-1): not landed, numbers below

The PM decision was that the second dash of Gale's `dash2` pair does half damage. I implemented it:
`MOVE_RULES.dash2.secondDamage: 7`, `dashTelegraph` takes a damage, and step 1 of `dash2` uses
`secondDamage`. I also added a unit test showing the pair lands 16 then 8. Then I ran the balance
suites. A floor failed, so I took the change out of the branch, as the brief says. No test floor was
changed.

**What failed.** `rules/campaign.test.ts` › "highDraught costs 35–70% of the lantern before
eating" (standard bot, seeds 1–8, the kit the hearth made). It got **0.325** against the 0.35
floor. The Warden suites (`rules/combat/*.test.ts`) all passed with the change.

**Measured.** I used a scratch Vitest file, since deleted. It used the same `playCampaign('ideal')`
as the campaign test. The hold-stand bot plays the High Draught Warden stage with the
`campaignKits()` kit and 4 berries. From the Warden rising it stands still, holds Strike and never
eats.

| `dash2` second dash (base damage) | Gale hit | High Draught lantern lost (mean, floor 0.35) | hold-stand falls |
|---|---|---|---|
| 14 (today) | 16 | 0.355 | 8/8 |
| 10 | 12 | 0.340 | 8/8 |
| 9 | 10 | 0.333 | 8/8 |
| 8 | 9 | 0.329 | 8/8 |
| 7 (half) | 8 | 0.325 | 8/8 |

**Why half does not fix P-1.** For seed 1, the hold-stand bot's hits after the Warden rose were:
lunge 8 at 1.5 s, dash 16 at 2.2 s, lunge 8 at 4.4 s, then dashes at 9.0, 12.9, 17.2, 18.4 and
22.0 s. The bot falls at about 22 s with the guard at 0.14. Only one pair (17.2 and 18.4 s, 1.2 s
apart) is a `dash2` double. The rest of the loss is a single dash every 4 s or so. Halving the
second dash saves 8 flame per pair. That pushes the fall back by up to 4.6 s on some seeds, but
it never turns one into a win. Today about six dashes cost 88 to 96 of 100 flame, and nothing
else comes close.

**Options for the PM:**
- (a) Keep half, and lower the High Draught floor to 0.30. The brief rules this out without a
  decision.
- (b) Accept P-1 as designed: a fight you neither dodge nor eat in is lost. The hold-chase bot
  (holds Strike and walks at the Warden) never falls.
- (c) If standing and holding should survive, the lever is the single dash: its damage or how often
  it comes. Halving the second dash is not enough.

The patch for (a) is saved outside the repo. It is about 20 lines: `content/wardens.ts`,
`rules/combat/boss.ts`, plus the test in `rules/combat/mechanics.test.ts`.

## 2. Touch mirrors dimmed slots (`ui/touch.ts`)

- The blessing buttons now copy the HUD slot's `data-dimmed` attribute. A dimmed button greys its
  picture (opacity 0.4, greyscale), which replaces the old `[data-state="dimmed"]` rule.
- `data-state` stays ready, cooling or active, so the cooldown sweep (`--cd`) shows on a dimmed
  button too.
- e2e (`touch.spec.ts`, "carried blessings are buttons…"): this sets `data-dimmed` on the HUD slot
  while it cools. It checks that the button gets `data-dimmed`, keeps `data-state="cooling"`, greys
  its picture and keeps a `--cd` above 0. Removing the attribute clears it.
- The unit tests did not assert the old attribute, so nothing there changed.
- Not done: the road's note that the Sidestep word clipped at 844×390. I did not check it.

## 3. play-steps `followChip`

- **`helpRaise` and `helpGear`:** walk to the gold marker until the prompt is `site` or `craft`.
  Then hold E until the chip moves on, for up to 90 s, through the new `holdWhile` helper.
  `helpRaise` counts as built.
- **`feed`:** the hearth publishes `data-step="feed"`. The chip text is feedPack or feedBush. The
  helper walks to the marker until the prompt is `store-feed` (tap E: pack to supper) or `node`
  (hold E 1.3 s to pick).
- **Biome:** `useOptionalChain` at the meadow offer poll is fixed. `pnpm check` is now free of
  warnings.
- Still unhandled, as before: `buildWork`, `makeGear`, `gatherForGear`, `haul`, `rest`. The full
  run covers those with `setDownWork`, `askForGear` and rest.

## 4. Curious chirp (`audio/bank.ts`, `scenes/befriend/index.ts`)

- New `curious` on the `sfx` bus, at level 0.2: two rising sine chirps (C6 to F6, then D6 to B♭6
  and back to G6) with a faint overtone, in the small room. It plays once when the mood turns
  curious, in place of the reused `berryTimed`.
- Unit test: shorter than 0.8 s, higher than the trust step, no louder than it.
- Not listened to on speakers. It is checked only by the bank tests: peak, length, crossings.

## 5. `docs/how-to-play.md`

- Tap to walk: tap a thing to walk to it, then hold **Use** to gather. The store and sign open on
  arrival.
- At the hearth: seconds left at a site or bench, and whether a keeper finishes the job alone.
- The store keeps one supper, and a hungry keeper is fed from the pack at the store.

## Gates

- `pnpm check`: 49 files, 1035 tests passed, no lint warnings.
- `pnpm build`: ok (check-dist ok).
- `E2E_SKIP_BUILD=1 pnpm exec playwright test` on expedition, touch, befriend and hearth: 65 tests.
  - Run 1: 63 passed and 2 failed, the hearth `raiseNest` flake (see Requests).
  - Run 2: all passed.
  - Run 3: 63 passed and 2 flaky (hearth "while work is under way", touch "a tap on a Hollow
    strikes it (stick)"). Both passed on retry. Other agents' runs were loading the machine.
- `full-run.spec.ts`: 1 passed (16.8 min).
  - The chip was followed through `helpRaise` (visit 1) and `feed` (visit 1 once, visit 2 twice).
  - Every give-up is now at `buildWork` or `makeGear`. These are not chip cases: `setDownWork` and
    `askForGear` cover them.

## Requests

- **PM:** decide P-1 (see section 1).
- **hearth e2e owner:** in one run of the four-spec gate, `hearth.spec.ts` › "a day at home…" and
  › "while work is under way…" failed at `raiseNest`. After Enter, `data-step` stayed
  `placePlan`, `data-placing="nest"` and `data-prompt="put-away"`. Both passed on rerun (3/3 each)
  and in a second full run. This branch does not touch the hearth, so it looks like a flake under
  load. I did not check it on main.
