# Architecture

Checked against the tree on 2026-12-13 (`main` at `8826ef4`: round 5 merged, D-001 to D-044). The contracts below (C1 to C9) are the agreements between
workstreams; the exact signatures are in the code and in each workstream log.

## Folders
```
games/hearthwild/
  main.ts            boot: createGame → game ctx → art and audio → flow.start(); dev routes
  rules/             PURE TypeScript. No DOM/GPU/engine. Deterministic. Runs in Node.
    types.ts         vocabulary shared by everyone (C1)
    rng.ts           seeded RNG
    hearth/          the hearth sim: keepers, jobs, needs, buildings, days, away, report (C2)
    combat/          the blight sim: traveller, Hollows, Wardens, blessings, the bot (C3)
    befriend.ts      the meadow: read the creature, offer on the curious look (C3, D-036, D-040)
    gather-hold.ts   the one gather hold, shared by the hearth and the road (D-033)
    progress.ts      story position: regions freed, checkpoints, keepers, ending (C4)
    kit.ts           kitFromHearth: what the hearth hands to the road (D-012)
    campaign.ts      the whole book played headless: bot loot → hearth → next kit (D-012)
  content/           data tables + player-facing copy
    keepers.ts buildings.ts gear.ts hearth.ts            the hearth's numbers
    blessings.ts enemies.ts regions.ts wardens.ts        the road's numbers
    befriend.ts                                          each keeper's rhythm in the meadow
    gather.ts                                            the gather hold's times (D-033)
    lines/           all player-facing text (C7): index.ts (the registry), hearth.ts,
                     combat.ts, befriend.ts, story.ts, tutorial.ts, ui.ts, journey.ts,
                     hearth-scene.ts, expedition-scene.ts
  art/               procedural painters (painters/), atlas baking, the Stage renderer, light (C5)
  audio/             synthesised sounds and music: synth, bank, moods, music, mixdown (C8)
  game/              ctx.ts, actions.ts (input bindings), save.ts, settings.ts,
                     flow.ts (C9: every scene change and save write), run.ts (the run bank and
                     homecoming), kit.ts, scene-css.ts, pause-audio.ts (game sounds hold
                     under the pause menu; music and UI sounds go on) (C6)
  ui/                parchment theme, fonts, kit (chips, notes, glyphs, openPanel), panels
                     (pause, settings, how to play), toast-place.ts (toasts sit below the
                     chips), lines.ts (the shell's own copy), touch.ts (and its own copy),
                     moment.ts (the one "you got something" moment, D-050),
                     press-guard.ts (a press that began before a page opened does not count)
  scenes/            title, story, hearth, map, expedition, befriend, homecoming, ending;
                     hold-ring.ts (the gold hold ring both play scenes draw);
                     combat-kit/ (the fighting kit for any scene that runs rules/combat:
                     action bar, pictures, sounds; the hearth uses it for practice at home);
                     dev/ (the UI kit page) and _dev/ (gallery, audio bench): dev routes only
scripts/             check-boundaries.mjs (layering), check-public.mjs (no personal data or
                     secrets), check-dist.mjs (no dev code in dist/)
tests/e2e/           Playwright specs, fixtures and shared steps (see testing.md)
```
Unit tests sit beside the code as `*.test.ts`.

Three shared pieces arrived in round 6:

- **`scenes/combat-kit/`** (`ActionBar`, `KitDraw`, `playEvents`): the action bar, the Hollow
  and strike pictures and the fight sounds, for any scene that runs `rules/combat`. The hearth
  uses it so the whole fighting kit works at home (D-046). The road still draws with its own
  copies; moving it onto the kit is an open request in `workstreams/hearth-r6.md`.
- **`ui/moment.ts`** (`showMoment(ctx, {...})`): the one reward beat for gear, a blessing, a
  keeper, a hearth level or a building (D-050). Three sizes; medium and large take no input
  until their guard is down. Its dev room is `?scene=moment`.
- **`ui/press-guard.ts`**: the rule `openPanel` applies to every page. A key or pointer that
  was down when the page opened does nothing until it is let go. A page opened with
  `afterFight: true` (the homecoming report) also ignores every press for its first second
  and afterwards reads only Enter, Tab and the scrolling keys: Escape and a tap outside never
  close it, only its own button.

## Layering rules
1. `rules/` imports nothing from the engine, DOM, `art/`, `scenes/`, `ui/`, `game/`, `audio/`. It may import `content/` **data** and line-id types.
2. `content/` data files import only `rules/types.ts` (types and constants) and each other. One exception: `content/lines/index.ts` registers the shell's copy from `ui/lines.ts`, which is plain data.
3. Scenes own no rules: they feed input into a rules sim, step it, and draw its state and events. If a number matters to play, it lives in `content/` and is applied in `rules/`.
4. Rules sims are deterministic: `(state, input, dt)` → mutated state + a drained **event list**; all randomness from a seeded `Rng` stored in the state. State is plain JSON-serialisable data (no classes, Maps, functions) wherever it is saved.
5. All player-facing copy comes from `content/lines/` via ids. Rules emit ids + params, never sentences.

**What the machine checks.** `pnpm check:boundaries` (`scripts/check-boundaries.mjs`) enforces: every code file imports the engine only through its public entry points; `rules/` reaches the engine neither directly nor through anything it imports, and imports no `art/`, `scenes/`, `ui/`, `game/` or `audio/`; `rules/` uses no `Math.random`, wall clock, timer or browser global (tests and `*-print.ts` reports excepted); `content/` imports only content and `rules/types.ts` (plus the one `ui/lines.ts` exception); no game code touches `localStorage` or `sessionStorage` itself. Rule 3 (scenes own no rules) and rule 5 (copy by id) are held by review. The engine conventions the game follows, each with its source, are in [engine-conventions.md](engine-conventions.md).

## Contracts between workstreams

### C1 — vocabulary (`rules/types.ts`)
Ids for elements, keepers, blessings, regions, resources, buildings, jobs; `Tier`; `Stock`; `ExpeditionKit` (what the hearth hands to combat); `Rng`. Additions go through the PM; do not fork local copies.

### C2 — hearth sim (`rules/hearth/index.ts`)
- `HearthState` (serialisable): time of day and day count, stock, pack, keepers (hunger, rest, skill, job, pin, position hint), buildings (kind, x, y, level, build progress, waiting goods), plans unlocked, loadout and open slots, gear + queued upgrades, light, warmth and rank, rng.
- `createHearth(seed)`, `stepHearth(state, dtSeconds)`, `restUntilMorning(state)`, `simulateAway(state, days)` → `HomecomingReport` (structured lines: `{ id, params, tone: 'good' | 'care' | 'neutral' }`). Events are drained with `drainEvents(state)`.
- Player actions (each returns ok or a reason id): `addKeeper`, `placePlan`, `cancelPlan`, `helpBuild`, `helpCraft`, `craftAt`, `upgradeBuilding`, `gatherByHand` (returns `{ res, n, packed, stored }`), `haulByHand`, `setPin`, `setLoadout`, `queueUpgrade`, `fillPack`, `topUpPack`, `setPack`, `unpack`, `addLight`, `addLoot`, `markSeen`.
- Selectors: `hearthRank`, `openSlots`, `warmthProgress`, `blessingStatus(state, keeper)` → `{ tier, dimmed, reason }`, `ledgerRows`, `gearRows`, `stockChips`, `whatsNew`, `availablePlans`, `planCost`, `planLock`, `upgradeLock`, `gearLock`, `hasNest`, `canPlace`, `suggestSpot`, `warmRadius`, `buildingsOutsideLight`, `keeperTargetPos`, `packCapacity`, `packRoom`, `expeditionKit(state)` → `ExpeditionKit`.

### C3 — combat sim (`rules/combat/index.ts`) and befriending (`rules/befriend.ts`)
- `createCombat(stageDef, kit: ExpeditionKit, seed, options?)` → `CombatState`; `stepCombat(state, input: CombatInput, dt)` → events (hit, whiff, shielded, broken, telegraph start/land, blessing cast, light returned, hurt, stage cleared, fell, warden phase, line to say).
- `CombatInput`: move vector, aim vector or null (it only leans the strike's choice of target, D-016), strike (held keeps swinging), sidestep, blessing slot pressed (0–3 or -1), eat, interact (held: the gather hold).
- Frost is decided by one rule, `isHarm` (D-043): scenes ask it and never choose the colour themselves. A dimmed blessing casts one tier lower, never below I.
- State exposes everything a scene must draw truthfully: actors (kind, x, y, facing, hp, state, timers), telegraphs (shape, progress), projectiles, the traveller (flame, max, cooldowns, shield, pack, current target), arena bounds/obstacles, objective.
- `content/regions.ts`: three stage definitions per region and two for the Ringworks, plus `REGION_NODES` and `REGION_LIGHT`; `content/enemies.ts`, `content/wardens.ts`, `content/blessings.ts` (which also holds `TRAVELLER`).
- `createBefriend(…)`, `stepBefriend(state, input: BefriendInput, dt)` → events; `viewBefriend(state, out)` is the one view of the creature's look that drives pose, bubble, chip, ring and the offer window in the same step (D-040). State exposes trust, mood (`curious | wary | startled | glad`), distance, done. Rhythms in `content/befriend.ts`. `runBefriend` with a `BefriendPolicy` plays it headless for tests.
- `rules/gather-hold.ts`: `newGatherHold`, `stepGatherHold(h, held, node, dt)`, `dropGatherHold`: the same hold at home and on the road (D-033), timed by `content/gather.ts`.
- A headless bot (`rules/combat/bot.ts`) used by unit tests, by `rules/campaign.ts`, and by the expedition scene's dev-only `?bot=1` (which the whole-story e2e uses).

### C4 — progress (`rules/progress.ts`)
`ProgressState`: tutorial and story flags, regions freed, per-region stage checkpoint, keepers befriended, ending chosen, stats (time, falls). Pure functions for transitions (`nextDestination`, `completeStage`, `freeRegion`, …).

### C5 — art and the Stage (`art/index.ts`)
- `createArt(ctx)` (async bake) → `Art`: named sprites for every character/prop with poses and 3 boil variants; backdrops per palette/region; icons for UI (as data URLs or canvases so DOM panels can show keepers, blessings, resources, buildings). Large figures are baked lazily: a scene calls `stage.prepare` for what it will draw.
- `Stage`: the one way scenes draw the world. Per frame: `stage.begin(camera, ambient)`, `stage.sprite(id, x, y, opts)` (feet-anchored, y-sorted, flip, scale, pose, alpha, tint), `stage.ground…` decals (rings, telegraphs, shadows, blessing bands, trust ring), `stage.light(x, y, radius, kind, intensity)` with `kind: 'warm' | 'cold' | ElementId`, `stage.end(frame)`. Particles/effects helpers for hearts, zz, smoke, fireflies, motes, sparks.
- A dev gallery scene (`?scene=gallery`) showing every sprite, pose, backdrop and light preset.

### C6 — game shell (`game/`, `ui/`, `main.ts`)
- `GameCtx` = engine ctx + `{ flow, settings, panels, art | null, sound | null, sfx(), music() }`. `art` and `sound` are null when WebGPU or audio is not there; scenes must cope.
- Save (`game/save.ts`), version 1, game id `hearthwild`, slot `main`, through the engine save store (`localStorage`): `{ progress: ProgressState, hearth: HearthState | null, run, settings }`. `run` is what the traveller carries and has banked on the road (D-026). `repairSave` fills or mends anything an older or damaged save lacks, and the player is told when it had to.
- Settings: volumes, `textScale` (100, 115, 130, 150), `reducedMotion` (null follows the system), `screenShake`, `effects` (`full` or `light`, D-039), and the touch settings (`touchMove`: `float | fixed | tap`, `touchLeft`, `touchOpacity`, `touchHaptics`; D-034). Reset story keeps settings.
- Scenes are made through a `SCENES` factory table in `main.ts`, keyed by `SCENE_NAMES`.
- `game/actions.ts`: 21 action names and their default key and pad bindings. Pause is handled once, in the game's update hook, and the press that closed a panel is swallowed until it is released.
- UI kit (`ui/`): parchment theme CSS, `chip`, `note`, `button`, `keyGlyph`, `objectiveChip`, `promptChip`, `lanternMeter`, `toast`, `openPanel`, `confirmPanel`, `mountScreen`, and the pause, settings and how-to-play panels.
- Every panel goes through `openPanel` and has one shape (D-044): title, one scrolling body, the last button row pinned, a "More below" cue; nothing pressable under 44 px under touch or a coarse pointer; a panel with exactly two buttons is a question and Left and Right move between them. Escape closes one layer (D-039).
- The hearth autosaves 10 s after a change, otherwise every 60 s (D-039).

### C7 — copy (`content/lines/`)
`line(id, params?)` → string. One module per owner, picked up by file glob; an unknown id returns the id itself so a missing line shows on screen and in tests. Tests assert every id used by rules and content has copy.

### C8 — audio (`audio/index.ts`)
`createGameAudio(ctx)` → `{ sfx(name, opts?), music(mood), … }` with a typed list of names: strikes, hits, broken, light returned, each blessing, telegraph, hurt, fall, eat, UI (page turn, chip, confirm, deny), hearth (build knock, gather, haul drop, supper, lamps on), befriend (trust hum up/down, startle, success), moods: `title | hearthDay | hearthNight | blight | warden | meadow | finale | endingWarm | endingCold`. Sounds are rendered and measured in unit tests (`audio/*.test.ts`).

### C9 — the flow (`game/flow.ts`, class `GameFlow`)
The flow owns every scene change and every save write (D-026). Scenes call it; they never call the scene manager or the save store.

| Group | Members |
|---|---|
| State | `state`, `canContinue`, `expeditionParams`, `onChange` |
| Title and story | `start()`, `toTitle()`, `newStory()`, `resetStory()`, `continueStory()`, `showStory(chapter)`, `storyDone()` |
| Hearth | `toHearth(woke = false)` (also seats any befriended keeper the hearth lacks, D-019), `completeTutorial()`, `hearthState()`, `hearth()`, `saveHearth(h)` |
| Map | `openMap()`, `closeMap()`, `canEmbark(dest)`, `embark(dest)` |
| Road | `expeditionRun()` → `{ kit, carry }`, `stageCleared(result?)`, `fall(result?)`, `retreat(result?)` |
| Meadow | `chargesMeadowBerries`, `berries()`, `finishBefriend({ berriesSpent }?)` (D-021) |
| Homecoming | `homecoming()`, `closeHomecoming()` |
| Ending | `chooseEnding(choice)`, `leaveEnding()`, `turnBackPage()` |
| Saving | `tick(dt)`, `commit()` (also every 10 s) |
| Dev | `jump(name, params)` |

`game/run.ts` holds what a road hands back: `StageResult { flame, berries, tonics, loot, light }`, the run bank, `HomecomingKind = 'keeper' | 'home' | 'fell' | 'retreat'`, `awayDays(kind)` (D-024) and `applyHomecoming`, which in order sets the pack, adds light and loot, simulates the days away, writes the report, then seats the keeper.

## Input
One set of actions (`game/actions.ts`), three sources, all through the engine's input:

- **Keys and mouse**, **gamepad**: bindings in `game/actions.ts`. Pad buttons are named by the standard layout. Pad Y is `eat` everywhere and `build` (Plans, at the hearth) is R3, the right stick's click, so the fighting buttons mean the same at home and on the road (D-046). Prompts and the How to play page name the pad in hand: Xbox, PlayStation or Nintendo names (`ui/kit.ts`, D-047); an action with no button on the device in hand reads "Not in this place".
- **Touch** (`ui/touch.ts`, installed by `installTouch(ctx)` in `main.ts`): movement on one side and buttons on the other (Strike, Sidestep, Eat, one per carried blessing, Plans and Ledger at the hearth, and the gold Use button in its own place above them, named by the prompt's verb: Gather, Light, Open, Offer) plus pause, drawn as DOM over the canvas and fed in as an engine action source, so no scene reads touches. Three ways to walk (D-034): a free stick, a fixed stick, or tap to walk; left-handed swaps the sides. There is no aim stick (D-018). The controls show only at the hearth, on the road and in the meadow while no panel is open; portrait shows "Turn your device".
- **The touch contract with scenes** (D-041): the touch layer owns the bottom corners and publishes them (`touchKeepOut(root)`, `touchCovers(root, x, y, margin)`, CSS variables `--hw-touch-left-w/-h` and `--hw-touch-right-w/-h`); scenes keep signs, exits, arrows and prompts out of them. Scenes publish what the touch layer needs as `data-` attributes (the hearth's `data-reach="x,y"` for the thing in reach, D-042; `data-placing` while a plan is in hand; the road's `data-dimmed` on a blessing slot). A scene change drops held movement and presses until the finger lifts. The touch layer takes no touch that starts on an open panel.
- The page root carries `data-input="touch|pad|keys"` for the device last used; glyphs and the How to play table follow it.

## Scene map
`title → story(prologue) → hearth(tutorial) → map → story(chapter.<region>, once) → expedition(dest, stage 1..n) → befriend → hearth + homecoming → story(turn.<region>, once) → … → story(ringworks, once) → expedition(ringworks, stage 1..2) → ending → story(mend | keep) → story(credits, once) → hearth + homecoming`.

A fall or a walk home goes `expedition → hearth + homecoming`. The befriending is a phase of the expedition scene on the Warden's ground, not a scene of its own (D-064): `flow.wardenFell()` banks the stage and sets the flow's state to `befriend` while the same scene stays on the stack. A walk home from there leaves the keeper waiting, and the next trip opens the same scene already mended (`SceneParams.expedition.mended`; the flow's `befriend` scene name builds it) (D-020).

## Dev routes (inert in production builds)
Read in `main.ts` only when `import.meta.env.DEV`:

- `?scene=title | story (&chapter=) | hearth (&woke) | map | expedition (&dest= &stage=) | befriend (&region=) | homecoming (&region=) | ending`
- workbenches: `?scene=ui`, `?scene=gallery`, `?scene=audio`
- on the expedition route: `&bot=1` (the rules bot plays), `&seed=`, `&kit=save`
- on the befriend route: `&bot=1`, `&seed=`, `&berries=`, `&kit=save`
- `?nogpu` shows the no-WebGPU message
- handles: `window.__hw` (the ctx), `window.__hwHearth` and, on the audio bench, `window.__hwAudio`, DEV only. `window.__hwOverflows()` exists in every build: it lists elements that spill off the frame, and the e2e fixture fails a test when it is not empty.

`tests/e2e/boot.spec.ts`, `befriend.spec.ts` and `expedition.spec.ts` each prove the routes, the bot and the handles do nothing in a production build.
