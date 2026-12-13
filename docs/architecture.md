# Architecture

## Folders
```
games/hearthwild/
  main.ts            boot: createGame → game ctx → first scene; dev routes          (shell)
  rules/             PURE TypeScript. No DOM/GPU/engine. Deterministic. Runs in Node.
    types.ts         vocabulary shared by everyone                                  (PM-owned)
    rng.ts           seeded RNG                                                     (PM-owned)
    hearth/          the hearth sim: keepers, jobs, needs, buildings, days, away    (rules-hearth)
    combat/          the blight sim: traveller, Hollows, Wardens, blessings         (rules-combat)
    befriend.ts      the trust-ring minigame                                        (rules-combat)
    progress.ts      story position: beats, regions freed, checkpoints, ending      (shell)
  content/           data tables + player-facing copy. May import rules *types* only.
    keepers.ts buildings.ts gear.ts …                                               (rules-hearth)
    blessings.ts enemies.ts regions.ts wardens.ts …                                 (rules-combat)
    lines/           all player-facing text: hearth.ts (rules-hearth), combat.ts
                     (rules-combat), story.ts / tutorial.ts / ui.ts (story-audio)
  art/               procedural painters, atlas baking, the Stage renderer, light   (art)
  audio/             synthesised sfx and music                                      (story-audio)
  game/              ctx, actions (input bindings), save, flow, settings            (shell)
  ui/                parchment theme, shared widgets, panels                        (shell; scene panels by scene owners)
  scenes/            title, story, hearth, map, expedition, befriend, homecoming, ending, _dev
tests/e2e/           Playwright specs + fixtures                                    (shell, then everyone adds specs)
```

## Layering rules (enforced by review; rule 1 by `pnpm check:boundaries`)
1. `rules/` imports nothing from the engine, DOM, `art/`, `scenes/`, `ui/`, `game/`, `audio/`. It may import `content/` **data** (content files must stay engine-free too).
2. `content/` imports only `rules/types.ts` (types and constants).
3. Scenes own no rules: they feed input into a rules sim, step it, and draw its state and events. If a number matters to play, it lives in `content/` and is applied in `rules/`.
4. Rules sims are deterministic: `(state, input, dt)` → mutated state + a drained **event list**; all randomness from a seeded `Rng` stored in the state. State is plain JSON-serialisable data (no classes, Maps, functions) wherever it is saved.
5. All player-facing copy comes from `content/lines/` via ids. Rules emit ids + params, never sentences.

## Contracts between workstreams
Owners publish the exact signatures in their workstream log when they land; the shapes below are the agreement to build toward. If you must deviate, log why.

### C1 — vocabulary (`rules/types.ts`, PM-owned)
Ids for elements, keepers, blessings, regions, resources, buildings, jobs; `Tier`; `Stock`; `ExpeditionKit` (what the hearth hands to combat); `Rng`. Ask the PM for additions (log a Request); do not fork local copies.

### C2 — hearth sim (`rules/hearth/index.ts`, rules-hearth)
- `HearthState` (serialisable): time of day and day count, stock, keepers (hunger, rest, skill, job, pin, position hint), buildings (kind, x, y, level, build progress, waiting goods), plans unlocked, loadout, gear + queued upgrades, light/warmth, rng.
- `createHearth(seed)`, `stepHearth(state, dtSeconds)` → events; `restUntilMorning(state)`; `simulateAway(state, days)` → `HomecomingReport` (structured lines: `{ id, params, tone: 'good' | 'care' | 'neutral' }`).
- Player actions (each returns ok or a reason id): `addKeeper`, `placePlan`, `helpBuild`, `gatherByHand`, `haulByHand`, `setPin`, `setLoadout`, `queueUpgrade`, `fillPack`, `addLight`, `addLoot`.
- Selectors: `hearthRank`, `openSlots`, `blessingStatus(state, keeper)` → `{ tier, dimmed, reason }`, `ledgerRows`, `availablePlans`, `canPlace`, `warmRadius`, `expeditionKit(state)` → `ExpeditionKit`.

### C3 — combat sim (`rules/combat/index.ts`, rules-combat) and befriending (`rules/befriend.ts`)
- `createCombat(stageDef, kit: ExpeditionKit, seed)` → `CombatState`; `stepCombat(state, input: CombatInput, dt)` → events (hit, broken, telegraph start/land, blessing cast, light returned, hurt, stage cleared, fell, warden phase, line to say).
- `CombatInput`: move vector, aim vector or null, strike, sidestep, blessing slot pressed (0–3 or -1), eat.
- State exposes everything a scene must draw truthfully: actors (kind, x, y, facing, hp, state, timers), telegraphs (shape, progress), projectiles, the traveller (flame, max, cooldowns, shield, pack), arena bounds/obstacles, objective.
- `content/regions.ts`: each region's three stage definitions; `content/enemies.ts`, `content/wardens.ts`, `content/blessings.ts`.
- `createBefriend(keeper, seed)`, `stepBefriend(state, holding: boolean, dt)` → events; state exposes trust 0..1, calm/startled, creature distance, done.
- A headless bot (`rules/combat/bot.ts`) used by tests and later by e2e/balance.

### C4 — progress (`rules/progress.ts`, shell)
`ProgressState`: tutorial/beat flags, regions freed, per-region stage checkpoint, keepers befriended, ending chosen, stats (time, falls). Pure functions for transitions (`nextDestination`, `completeStage`, `freeRegion`, …).

### C5 — art and the Stage (`art/index.ts`, art)
- `createArt(ctx)` (async bake) → `Art`: named sprites for every character/prop with poses and 3 boil variants; backdrops per palette/region; icons for UI (as data URLs or canvases so DOM panels can show keepers, blessings, resources, buildings).
- `Stage`: the one way scenes draw the world. Per frame: `stage.begin(camera, ambient)`, `stage.sprite(id, x, y, opts)` (feet-anchored, y-sorted, flip, scale, pose, alpha, tint), `stage.ground…` decals (rings, telegraphs, shadows, blessing bands, trust ring), `stage.light(x, y, radius, kind, intensity)` with `kind: 'warm' | 'cold' | ElementId`, `stage.end(frame)`. Particles/effects helpers for hearts, zz, smoke, fireflies, motes, sparks.
- A dev gallery scene (`?scene=gallery`) showing every sprite, pose, backdrop and light preset.

### C6 — game shell (`game/`, shell)
- `GameCtx` = engine ctx + `{ save, flow, settings, art?, audio? , ui helpers }`.
- Save schema v1 with migrations scaffold: `{ progress: ProgressState, hearth: HearthState | null, settings }` (wave 1 may type `hearth` loosely; tightened at integration).
- `flow`: owns every scene transition and every save write. Scenes are created through a `SCENES` factory table in `main.ts` so wave-2 scenes plug in.
- `game/actions.ts`: the action names and default bindings from the design's control table.
- Dev handle `window.__hw` (DEV only) and dev routes `?scene=<name>`.
- UI kit (`ui/`): parchment theme CSS, `chip`, `note`, `panel`, `keyGlyph`, `objectiveChip`, `promptChip`, toasts, pause/settings/how-to-play panels.

### C7 — copy (`content/lines/`)
`line(id, params?)` → string. One module per owner (see folders). A test asserts every id used by rules/content has copy.

### C8 — audio (`audio/index.ts`, story-audio)
`createGameAudio(ctx)` → `{ sfx(name, opts?), music(mood), setMood… }` with a typed list of names: strikes, hits, broken, light returned, each blessing, telegraph, hurt, fall, eat, UI (page turn, chip, confirm, deny), hearth (build knock, gather, haul drop, supper, lamps on), befriend (trust hum up/down, startle, success), moods: `title | hearthDay | hearthNight | blight | warden | meadow | finale | endingWarm | endingCold`.

## Scene map (wave 2+)
`title → story(prologue) → hearth(tutorial) → map → expedition(region, stage 1..3) → befriend → hearth(+homecoming report) → … → expedition(ringworks) → ending → hearth`.
