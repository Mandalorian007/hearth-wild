# docs-sync: the documents made true to the code (round 2)

Branch `ws/docs-sync`, from `main` at `b0ab747`. Documentation only: no code, test or config file
was touched.

## What changed

- `docs/DECISIONS.md`: one format for every entry (heading with ID and title, Date, Status,
  Decision, Why, Source). D-001 to D-018 keep their IDs, dates and wording; D-001 to D-013 gained
  a short title, D-014 to D-018 gained the date of the commit that added them. Status lines mark
  what is superseded or amended (D-005 by D-018; D-014 by D-027; the aim-by-facing strike by
  D-016). Thirteen entries added from the workstream logs, D-019 to D-031, each with its source
  log. A note at the top names the two decisions in flight that the PM will record.
- `docs/design/game-design.md`: every number and rule checked against `content/` and `rules/`
  and corrected (list below). New §10 "Mismatches for the PM".
- `docs/architecture.md`: rewritten against the tree: folders, what the boundary check really
  enforces, C2/C3/C6 as built, new C9 (the flow API), input sources including touch, the save
  shape, the scene map, dev routes.
- `docs/testing.md`: new.
- `README.md`, `docs/README.md`: the live URL, touch controls, Y for plans on a pad, the strike
  no longer "aimed by the mouse", pointers to the design and to testing.md.

## Decisions

None of my own. Recorded from the logs, with their numbers:

| ID | What | Source log |
|---|---|---|
| D-019 | The flow seats a keeper | playtest |
| D-020 | A keeper waits in the meadow after a walk home | playtest, expedition-polish |
| D-021 | Meadow berries: pack first, then the bush for free | playtest |
| D-022 | Target scores (−45, −170, +90, +220), guards 900 to 3000, summon caps (Wicks 2; Flits 3 calls of 2), companion down 3 s | combat-feel |
| D-023 | Gentle first glade, respite, gusts are not frost, stage gathering reach 125 | combat-feel |
| D-024 | Days away: 2 for a road, 1 after a fall | playtest, journey-truth |
| D-025 | Nest first, blessing second; pick 0.45 s, reach 150, light pack under 3 | hearth-loop |
| D-026 | Flow API is contract C9; the save carries `run`, version 1 | journey |
| D-027 | Map never sets out on a pick; third way out of the last page; Backspace/B goes back; five homecoming lines | journey, journey-truth, hearth-scene |
| D-028 | Combat departures: +3 flame, 0 to 2 light, waves, Ringworks two stages, four nodes a stage, hunt after 22 s | rules-combat |
| D-029 | Warmth formula, level thresholds, skill at 4 and 10 days, store 80, Hollow 65% of nights | rules-hearth |
| D-030 | One save slot; e2e ports 5300 to 5399 | shell |
| D-031 | Touch: Use is confirm, buttons mirror slots, panel scale | touch |

Numbering: I took D-019 to D-031. The two in-flight decisions take the next free IDs when the PM
records them.

## What was corrected in game-design.md

Platform (touch is in); controls table (touch column, Y for plans, confirm and back keys); the
strike (auto-target within 250 px, step-in 130, reach 140, arc 150°, not "toward the cursor");
staff multipliers; +3 flame and 0 to 2 light per Hollow (was +4 and 1 to 3); Stone Skin's
cooldown start; region twists by name; stage sizes, waves, nodes, the 22 s hunt, Ringworks two
stages; Warden guards, companion, summon caps; ring return 1.2 s; befriend range, grace and how
berries are charged; the keeper who waits; hearth size and day length; hand gathering numbers;
the road sign's light pack; the objective chip's order; hunger by keeper; first nest free;
mastery at 4 and 10 days; a full plan cost table and daily outputs; Hollow 65% of nights; days
away; the homecoming line count; the warmth formula and thresholds; "Hearth level"; gear costs
and who makes each; the third way out of the last page; HUD; touch removed from "out of scope".

## Verified, and how

- Numbers: read from `content/blessings.ts`, `enemies.ts`, `wardens.ts`, `regions.ts`,
  `befriend.ts`, `hearth.ts`, `buildings.ts`, `gear.ts`, `keepers.ts`, and from `rules/hearth`,
  `rules/combat`, `game/run.ts`, `game/flow.ts`, `game/actions.ts`, `game/save.ts`,
  `scenes/homecoming/index.ts`. By reading, not by running the game.
- Flow API, dev routes, touch buttons, save shape: read from `game/flow.ts`, `main.ts`,
  `ui/touch.ts`, `game/save.ts`, `scenes/expedition/run-seam.ts`.
- Spec coverage: from each spec's test titles and which server URL it uses.
- `pnpm check`: 34 test files, 811 tests passed; typecheck, lint and boundaries clean.
  `pnpm build`: passed. (Counts in the report.)

## Not verified

- No e2e spec was run (the brief names none), so nothing in testing.md about run times, the
  12-minute whole story, or the timing traps was re-measured: those are taken from the logs and
  from the specs' own comments.
- The game was not opened. No screenshot was taken. Every statement about what a screen shows
  comes from code, copy and test titles.
- The bot's Warden times (42 s, 60 s), the 200 MB atlas figure and the 1-in-49 hearth failure
  are quoted from logs.
- Whether the live URL serves the current build was not checked (no network calls from here).
- Wording of the titles I gave D-001 to D-013 is mine; the decision text is untouched.

## Requests

- **`docs/how-to-play.md`** (not mine): "On the road the mouse aims your strike. With a gamepad,
  the keyboard alone or touch you strike the way you face." is out of date since D-016. Suggested:
  "You do not have to aim: a strike turns to a Hollow in reach. The mouse or stick only leans
  the choice." The in-game How to play copy should be read against the same rule.
- **`docs/engineering.md`** (not mine): its Testing section can now point at `testing.md`.
- **`games/hearthwild/content/blessings.ts`**: `TRAVELLER.gather { hold, reach }` says "the hearth
  scene reads it"; only `rules/combat/bot.ts` does. Dead for play; remove or re-comment with the
  hold-to-gather work.
- **`games/hearthwild/content/regions.ts`** header says "three stages per region"; the Ringworks
  has two.
- **`game/run.ts` `suggest()`**: offers the blessing slot before the nest (Mismatch 1).
- **`docs/STATUS.md` / `PLAN.md`**: the PM may want to note D-019 to D-031 exist, so the
  in-flight decisions are not numbered into them.
