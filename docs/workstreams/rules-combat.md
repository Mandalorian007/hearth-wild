# Workstream: rules-combat (wave 1)

**Branch:** `ws/rules-combat` · **Owns:** `games/hearthwild/rules/combat/**`, `games/hearthwild/rules/befriend.ts` (+ its test), `games/hearthwild/content/{blessings,enemies,wardens,regions,befriend}.ts`, `games/hearthwild/content/lines/combat.ts`.
**Contract:** C3 (consumes C1's `ExpeditionKit`). Design: game-design §3–4, pitch ch. 3, 9, 10.

## Goal
The blight as a pure, deterministic simulation a scene can draw truthfully: the traveller (strike combo, sidestep, flame, pack), six blessings at three tiers, five Hollow kinds with telegraphed attacks and regional twists, six Wardens with their companion Hollows, the Ringwright finale, stage definitions for all six regions + Ringworks, and the trust-ring befriending minigame. No engine, no DOM. Proven fair and winnable by a headless bot.

## Deliver
1. `createCombat(stageDef, kit, seed)`, `stepCombat(state, input, dt)` (fixed 60 Hz friendly; events drained per step), with the state shape from C3: everything needed to draw exactly what is true (telegraph shapes = hit areas; cooldowns; shield hits left; statuses rooted/soaked/burning/slowed; objective; path marker to the next encounter).
2. The traveller: movement with collision against arena bounds/obstacles, 3-swing combo with soft aim (or explicit aim vector), sidestep with i-frames, eating (berries/tonics), light returned on breaks, falling at 0 flame.
3. Blessings per the design table (tiers, cooldowns, dimmed handled by the kit), including combos (soaked ×2 for Chain Spark, rooted +25%).
4. Hollows: Stalker, Flit, Spitter, Brute, Wick; simple readable AI (approach/circle/wind-up/attack/recover), every attack telegraphed (≥ 0.5 s basic, ≥ 0.9 s heavy); regional twists small and telegraphed.
5. Wardens (Gale, Briar, Sluice, Cairn, Ashmother, Glass): 2–3 phases each, the cold mirror of their region's blessing, fighting beside their companion Hollow; guard bar; ends with the ring breaking (nobody dies, D-007). Story hooks as events (`say` line ids before/after; region 4's Hollow hesitation; region 5's "return the ring" interaction state after the fight). The Ringwright: cycles six rings then all; ends in the choice state (the ending itself is the journey workstream's scene).
6. Stage data (`content/regions.ts`): three stages per region (two glades + Warden ground) with arena size, obstacles, encounters/waves, gatherable nodes (the material the next hearth building needs, ≈ 6–10 per stage) and light rewards (≈ 10 per stage), difficulty ramp per the design. The second region must include a moment that teaches using a blessing.
7. Befriending (`rules/befriend.ts`, `content/befriend.ts`): the trust ring per game-design §4 with a personality rhythm per keeper; cannot be failed permanently; 30–50 s typical.
8. Copy (`content/lines/combat.ts`): names and one-line descriptions of Hollows, Wardens' before/after lines (short, in the pitch's voice; they are people who took a ring, not monsters), objective strings, befriend prompts and naming plates.
9. **Bot + tests (thorough):** `rules/combat/bot.ts`: a competent-novice bot (reacts to telegraphs with a human delay, uses blessings sensibly). Tests: every stage of every region won by the bot with the expected kit for that point in the story (state the assumed kit per region in a table), flame remaining within a target band (not trivial, not brutal); a passive bot (stands still) loses every stage; determinism; unit tests per mechanic (each blessing at each tier, statuses, telegraph timing, i-frames, shield); befriending succeeds for a patient policy within the time band and never for "hold forever".

## Done when
`pnpm check` passes with the bot suite; the log lists the public API with signatures, the kit-per-region table and the bot's results table (win, time, flame left) for every stage.
