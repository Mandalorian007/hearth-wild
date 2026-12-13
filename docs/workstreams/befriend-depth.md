# Befriend depth

Branch `ws/befriend-depth`. Answers the owner's note: *"capturing pets with berries is too
one dimensional, needs signals or timing or something to the game"*.

## The game as built

Making a friend is now a small game of reading the creature. The old scene (hold Use inside a
ring until the bar fills, let go on a startle) is gone.

One stick and one button. The stick walks; Use (E, pad A, the touch Use button) is a **tap**
that offers a berry. Sticks are digital in this engine, so "approach" is moving or standing
still, never speed.

### The looks (the signal)

The creature turns between looks on a seeded clock (`rules/befriend.ts`, deterministic per seed):

| Look | What is drawn | What to do |
| --- | --- | --- |
| Curious | Faces you, bobs. Gold thought bubble with a berry. Gold dashed ring turns on the ground. Gold arc at its feet runs down with the look. Mood chip gold. | Tap Use inside the ring. |
| Looking away (wary) | Faces away. Paper bubble, ink edge, three ink dots that count down. Faint paper ring and arc. | Stand still. Trust grows a little. |
| The tell | In the last moments of a look it glances the other way and back; the berry in the bubble blinks (curious) or a faint berry appears (wary). Prompt: "It is turning back to you. Get ready." | Get ready, or stop. |
| Startled | Hops back, startled pose, ink "!" in a paper bubble, ink arc. Hum drops out. | Stand still; it settles by itself. |
| Glad | Eats, squashes, gold bubble with a heart, warm motes (more with a streak), chime that climbs with the streak. | Let it chew. |

Wary and startled are drawn in paper and ink only. Frost is not used anywhere in the scene.

### What an action is worth (the timing)

- Berry while curious: trust +`good`, plus `streak` for each well-timed offer in a row (cap 3
  steps). Three pips beside the bar count the streak.
- Berry while it looks away: the berry is spent for `grudging` trust and the streak breaks.
  A second push in the same look startles it (trust −`slip`, no berry taken).
- Offering while startled: trust −3, it stays startled a little longer, no berry taken.
- Walking while it looks away: after `nerve` seconds of footsteps it startles (trust −`slip`).
  An ink "!" fades into its bubble as the nerve runs out, and the line under the bar says
  "It hears your steps. Stand still." Walking while it is curious is free.
- Standing still while it looks away: trust +`patience` per second.
- Empty pack: an open hand at the right moment is worth half a berry and costs nothing.
- It cannot be failed. Trust never falls below zero, and from 20 s a floor rises to full at
  100 s ("It is getting used to you"), so every meadow ends inside two minutes.
- The press is read before the look turns, so an offer on the last beat still lands.

### Each creature (data in `content/befriend.ts`)

| Keeper | Quirk | Curious s | Wary s | Tell s | Nerve s | Reach | Good | Grudging | Patience /s | Slip |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Twigjack | Plain. Long looks, long tell, forgiving. | 4.5–6 | 4–5 | 1.0 | 0.9 | 260 | .14 | .04 | .0125 | .05 |
| Tumblemoss | Close: only eats when you are right beside it. | 4.6–5.8 | 4.6–5.8 | 1.1 | 1.2 | 200 | .15 | .05 | .012 | .05 |
| Pailican | Steady: the same beat every time; count it. | 2.6 | 3.8 | 0.7 | 0.6 | 260 | .11 | .03 | .012 | .06 |
| Grubble | Will not eat from the hand: set the berry down, step back out of the ring. | 3.2–4.2 | 3.6–4.8 | 0.8 | 0.5 | 260 | .16 | .04 | .012 | .06 |
| Kilnback | Slow: long looks away, patience pays more. | 2.8–3.4 | 6–7.4 | 0.9 | 0.4 | 260 | .15 | .03 | .018 | .06 |
| Glimmoth | Drawn: drifts to a lantern held still (90 px/s), goes back at a footstep. Short looks. | 1.7–2.2 | 2.6–3.4 | 0.5 | 0.3 | 260 | .10 | .03 | .014 | .06 |

Shared (`BEFRIEND_RULES`): streak bonus +.03 a step (pailican +.04); open hand ×0.5; chew 1.5 s;
every meadow opens on a short look away (≤ 2.2 s); the traveller cannot step closer than 150.

### The page

- One prompt chip at the top that changes with the look (`befriend.prompt.*`), with the key
  glyph from `keyGlyph` where a press is wanted. On touch the Use button lights only when the
  prompt asks for it.
- Trust bar, percent, streak pips, mood chip. The bar jumps (gain) or shakes (loss) on every
  beat and the line under it says why, with the number ("Well timed. Trust +14", "You walked
  while it looked away. Trust −5").
- The percent is `trustPercent`: at most 99 until the friends beat, then 100. This fixes the
  bug noted in `playtest.md` (bar read 100 before "friends").
- "Berries to offer" is `flow.berries()`: the real pack. Each berry given leaves it; the flow
  is told the number spent on the way home.
- Under the picture: the creature's own way in one line (`befriend.hint.<keeper>`), replaced by
  its plate once friends. The banner then says how it went ("You read it well. Not one startle.
  4 berries given.").
- Root facts for tests: `data-mood` (curious, wary, startled, glad, friends), `data-near`,
  `data-turning`, `data-laid`, `data-trust`, `data-streak`, `data-startles`, `data-berries`,
  `data-spent`, `data-why`, `data-prompt`.

## Decisions

- **Tap, not hold.** The offer is one press at the right moment. (Changes the contract of
  `stepBefriend`: see Requests.)
- **No economy gate, no bonus.** Reading well is rewarded only by what it visibly saves: fewer
  berries leave the pack, the streak pips fill, the banner and the hearts are warmer. Nothing
  at the hearth depends on how the meadow went.
- **The floor.** Patience alone always gets there, and so does doing everything wrong. The
  cost of doing it badly is time and berries, never the friend.
- **Own trust bar** instead of the kit's `lanternMeter`, whose low state turns red: an empty
  trust bar is not a warning.
- **Dev only:** `?berries=N` fills the pack shown (for screenshots and tests); `?bot=1` plays
  attentively; `?seed=N` fixes the looks.
- Befriend copy moved to `content/lines/befriend.ts`; the old befriend lines were removed from
  `combat.ts` and `expedition-scene.ts`.

## Verified, and how

- `pnpm check`, `pnpm build`, `pnpm test:e2e`: results are in the hand-back report for the
  commit.
- Unit (`rules/befriend.test.ts`, 36 tests): looks deterministic per seed; a tell before each
  turn; well-timed beats ill-timed; streak; pushing and walking cost trust; patience alone
  makes a friend; trust never shows full before friends; never below zero; pack never
  overspent; every temperament inside its time bounds for the attentive, clumsy, patient and
  button-hammering scripts over many seeds.
- Lines (`content/lines/befriend.test.ts`, 3 tests): every line short and registered; a hint
  and plate per keeper; key prompts read "to <verb>" (what the touch Use button shows).
- E2E (`tests/e2e/befriend.spec.ts`, 7 tests, driven by the root facts, not the clock): a
  friend made by reading it (keys); a mistimed berry and footsteps cost; berries are the pack
  and an open hand works; grubble's set-down; walking home asks first; production ignores the
  dev route; by touch on 844×390 (thumb stick, Use button lights only when curious, HUD on
  screen). Ran the file three times over without a failure.
- Played in a headless browser with real key events through the dev route for all six
  creatures, read the screenshots of each look cold, and fixed what did not read (bubble hid
  the head; the wary bubble was a dark blob; kilnback's picture faces the other way; the reason
  line had no backing; the berry set down lay under the traveller's feet).

Times to friends, simulated over 60 seeds (min/median/max seconds):

| Keeper | Attentive | Attentive, 2 berries | Open hand only | Clumsy | Clumsy, 3 berries | Never offers |
| --- | --- | --- | --- | --- | --- | --- |
| Twigjack | 28/30/30 | 35/36/38 | 41/43/45 | 39/40/41 | 76/76/78 | 100 |
| Tumblemoss | 26/28/28 | 38/38/39 | 44 | 36/37/37 | 75/76/76 | 100 |
| Pailican | 27 | 38 | 41 | 56 | 99 | 100 |
| Grubble | 25/26/26 | 36/38/38 | 42/44/45 | 48/48/49 | 95/95/100 | 100 |
| Kilnback | 28/30/31 | 34 | 37/38/40 | 51/52/53 | 77/77/82 | 79/81/84 |
| Glimmoth | 27/27/29 | 37/37/39 | 39/40/44 | 55/56/57 | 96/97/98 | 100 |

Attentive spends 4–6 berries with no startle; clumsy with an endless pack spends 11–20 and
startles it 3–10 times. In the browser, the attentive key script with a 4-berry pack took
30 s (twigjack), 32 s (tumblemoss), 37 s (pailican), 28 s (grubble), 30 s (kilnback) and
35 s (glimmoth); a script pressing every 1.5 s whatever the look took 102 s on tumblemoss.

## Not verified

- No person has played it. The "clumsy" numbers are scripts, not first-time players.
- A gamepad was not used (the pad maps to the same actions the keys do).
- Touch was tested in Chromium's phone emulation, not on a device.
- Audio was not listened to (the chime, the hum dropping out on a startle).
- Frame rate was not measured on an integrated GPU. The scene allocates nothing per frame in
  `update` or `render` by construction, and that is by reading the code, not by a profile.
- Reduced motion was coded for (no hop, bob, squash or ring turning) and not looked at.
- Glimmoth and tumblemoss are drawn front-on, so "faces you / faces away" does not show on
  them; they rely on the bubble, ring, arc and chip.

## Requests

- `games/hearthwild/ui/lines.ts` `shell.how.meadowBody` and `docs/how-to-play.md` "In a
  meadow" still describe holding Use in the ring. Suggested: "Watch it. Offer a berry when it
  looks at you. Stand still when it looks away."
- `docs/design/game-design.md` §4 and the tutorial table row, and `docs/architecture.md` C3
  (`stepBefriend` now takes `{ offer, moving, gap }` and returns events), describe the old game.
- `docs/DECISIONS.md`: add the decisions above (tap to offer; no economy bonus; the floor).
- `content/lines/ui.ts`: `ui.befriend.calm`, `ui.befriend.startled`, `ui.befriend.walkHome`
  are no longer used.
- `docs/workstreams/playtest.md`: the "trust reads 100 before friends" note is fixed here.
- The dev route starts with whatever `flow.berries()` holds outside a run (0), so the first
  thing seen there is the open hand; use `&berries=4`.

### Blocking: `followChip`'s `fillPack` branch in `tests/e2e/play-steps.ts` (not this lane)

`pnpm test:e2e` on this branch: 82 passed, 1 failed. The failure is `full-run.spec.ts`
("the whole story"), twice in a row, at `play-steps.ts:508`. The same spec passes on `main`.

Cause: the new meadow spends more of the pack's berries, so the pack can have room the morning
after a rest while the store has food, and the chip then says `fillPack`. That branch of
`followChip` taps E and expects the store panel. Outside the tutorial the hearth tops the pack
up in one press instead (`scenes/hearth/index.ts`, `case 'store'`), so no panel opens. The
failure page shows "Pack 6 of 6": the top-up worked, the helper is out of date.
`fillPackAtStore` in the same file already handles the one press.

Fix asked for (tried in a scratch copy of this branch, not committed here: the spec then
passes, 1 passed in 17.5 min, with the chip going through `fillPack` after cinderSteps):

```ts
      await tap(page, 'e');
      await page.waitForTimeout(300);
      // One press tops the pack up when it has room and the store has food; otherwise it opens.
      if ((await panel(page, 'hw-store-panel').count()) === 0) {
        out.packed = true;
      } else {
        const fill = action(page, 'pack-fill');
        if ((await fill.count()) > 0 && (await fill.isEnabled())) {
          await fill.click();
          out.packed = true;
        }
        await closePanel(page);
      }
```

This replaces the lines from `await tap(page, 'e');` to `await closePanel(page);` in the
`step === 'fillPack'` branch.
