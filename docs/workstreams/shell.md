# Workstream: shell (wave 1)

**Branch:** `ws/shell` · **Owns:** `games/hearthwild/main.ts`, `index.html`, `games/hearthwild/game/**`, `games/hearthwild/ui/**`, `games/hearthwild/scenes/title/**`, `games/hearthwild/scenes/story/**`, `games/hearthwild/scenes/stubs/**`, `games/hearthwild/rules/progress.ts` (+ test), `tests/e2e/**`, `playwright.config.ts`, `.github/workflows/e2e.yml`.
**Contracts:** C4, C6 (and the `line()` helper shape in C7: put the generic `line(id, params)` lookup + registry in `content/lines/index.ts`, which you own; other owners add modules to it).

## Goal
The book's cover and spine: boot, game ctx, input actions, save, flow between scenes, the parchment UI kit and the standard panels, the title, a story-page reader, and the e2e harness. Wave-2 scenes plug into your `SCENES` table and your UI kit; make that easy and documented.

## Deliver
1. **Boot** (`main.ts`): `createGame` with the design's bindings (keyboard, mouse, gamepad) from `game/actions.ts`, crash screen, unsupported-WebGPU screen via the engine, dev routes (`?scene=<name>` DEV-only; route `gallery` to `@game/scenes/_dev/gallery` via a guarded dynamic import that tolerates the module not existing yet), DEV handle `window.__hw`, and the layout-overflow handle for e2e (see last-rune `main.ts` / `tests/e2e/fixtures.ts`).
2. **Ctx + flow + save** (`game/`): `GameCtx`, save schema v1 (`{ progress, hearth, settings }` + migrations scaffold + repair of bad data; "storage unavailable" toast), `flow` owning every transition and save write with a `SCENES` factory table and stub scenes (`scenes/stubs/`) for hearth, map, expedition, befriend, homecoming, ending so the whole chain title → prologue → hearth stub → … → ending stub can be clicked through today. Unit-test the flow against a fake stack.
3. **Progress rules** (`rules/progress.ts`, pure): C4.
4. **UI kit** (`ui/`): the parchment theme as CSS (art-direction "UI"; fonts per D-004: bundle the two OFL fonts as local files under `games/hearthwild/ui/fonts/` only if you can obtain them without adding a runtime network call, and include their licence files; otherwise use the fallback stacks and note it); widgets `chip`, `note`, `panel` (modal on the engine's `ui.stack`, keyboard/pad navigable, Esc closes), `button`, `keyGlyph` (keyboard and pad glyphs following the last-used device), `objectiveChip`, `promptChip`, `meter` (lantern flame), toasts; panels: pause, settings (volumes, text scale, reduced motion, screen shake, reset story with confirm), how to play (controls table + the one rule). A dev route `?scene=ui` showing every widget.
5. **Title scene:** the book's cover: title in the display face, tagline, New story / Continue / How to play / Settings, release label from `VITE_RELEASE_LABEL`. Painted cover art comes from the art workstream later: leave a clear seam (`ctx.art?`), and make the fallback (CSS/DOM on the dusk background with a warm glow) handsome on its own.
6. **Story reader** (`scenes/story/`): shows a sequence of pages (plate area + a few lines of text + "turn the page" prompt; skippable; pad/keyboard/mouse), page data shape `{ id, plate?: string, title?: string, body: lineId[] }` consumed from `content/lines/story.ts` (story-audio writes the copy; define the shape and a two-page placeholder so you can build and test).
7. **e2e harness:** Playwright config with headless WebGPU flags (mirror last-rune's), fixtures (fail on console errors and layout overflow), specs: boot + title, new story → prologue → hearth stub, save/continue across reload, settings persist, pause, `?scene=ui`. Screenshot helper writing to `docs/design/screens/local/`. `pnpm test:e2e` green locally.

## Done when
A new player can open the build, see a handsome cover, start a story, read the prologue and land in the hearth stub; reload and Continue; open pause/settings/how-to; all by keyboard, mouse or pad. `pnpm check`, `pnpm build`, `pnpm test:e2e` pass. The log documents how a wave-2 scene plugs in (factory signature, flow calls it may make, UI kit usage).

## Log

### What landed
- **Boot** `games/hearthwild/main.ts`: `createGame` (bindings, crash card, engine unsupported-WebGPU screen), the `SCENES` table, optional art/audio pickup, dev routes, `window.__hw` (DEV), `window.__hwOverflows()` (every build, for e2e), `#app[data-ready="true"]` once boot is done.
- **Game** `game/`: `actions.ts` (actions + bindings), `save.ts` (schema v1 `{ progress, hearth, settings }`, migrations scaffold, repair), `settings.ts`, `flow.ts` (every transition and save write), `ctx.ts` (`GameCtx`).
- **Rules** `rules/progress.ts` (C4, pure) + tests.
- **UI** `ui/`: `theme.ts`, `styles.ts` (parchment CSS in design px), `kit.ts` (widgets), `panels.ts` (pause, settings, how to play), `lines.ts` (shell copy, `shell.*` ids).
- **Scenes**: `scenes/title/`, `scenes/story/` (reader + page shape + placeholder book), `scenes/stubs/` (hearth, map, expedition, befriend, homecoming, ending: the whole chain clicks through to an ending), `scenes/dev/ui-kit-scene.ts` (`?scene=ui`; not in the brief's owned list, created for deliverable 4).
- **Lines** `content/lines/index.ts` (+ `index.test.ts`).
- **e2e** `playwright.config.ts`, `tests/e2e/` (ports, fixtures, helpers, 7 specs, 29 tests), `.github/workflows/e2e.yml` (manual trigger).

### How to see it
- `pnpm dev`, then the title. Dev routes: `?scene=ui`, `?scene=story&chapter=prologue|mend|keep`, `?scene=hearth`, `?scene=map`, `?scene=expedition&dest=<id>&stage=<n>`, `?scene=befriend&region=<id>`, `?scene=homecoming&region=<id>`, `?scene=ending`, `?scene=gallery` (art), `?scene=audio` (story-audio), `?nogpu`.
- `pnpm test:e2e` writes screenshots to `docs/design/screens/local/` (`title`, `story-page`, `pause`, `settings`, `how-to-play`, `ui-kit`, `stub-hearth`).
- If your shell exports `NODE_ENV=production`, plain `pnpm dev` serves with `import.meta.env.DEV` false and the dev routes are inert; run `NODE_ENV=development pnpm dev`. The e2e config already does this for its dev server.

### How a wave-2 scene plugs in
1. Write a factory with this signature and put it in `SCENES` in `main.ts`, replacing the stub of the same name:
   ```ts
   // game/flow.ts
   type SceneFactories<S, C> = { [K in SceneName]: (ctx: C, params: SceneParams[K]) => S };
   // game/ctx.ts
   type GameScene = Scene<GameCtx, Frame>;          // engine Scene: enter(ctx), exit, pause, resume, update(dt), render(frame, camera, alpha)
   type Scenes = SceneFactories<GameScene, GameCtx>;
   ```
   `SceneParams`: `title: {}`, `story: { chapter: string }`, `hearth: { tutorial: boolean; woke: boolean }`, `map: {}`, `expedition: { destination: DestinationId; stage: number }`, `befriend: { region: RegionId; keeper: KeeperId }`, `homecoming: { region: RegionId; keeper: KeeperId }`, `ending: {}`.
2. A scene never pushes or pops the stack and never writes the save. It calls `ctx.flow`:
   - hearth: `completeTutorial()`, `hearthState(): unknown`, `saveHearth(state)`, `openMap()`, `turnBackPage()` (after an ending), `showStory(chapter)` / `storyDone()`.
   - map (pushed over the hearth): `canEmbark(dest)`, `embark(dest)`, `closeMap()`.
   - expedition: `stageCleared()` (next stage; after stage 3 a region goes to `befriend`, the ringworks to `ending`), `fall()` (records it, hearth with `woke: true`), `retreat()`, `expeditionParams`.
   - befriend: `finishBefriend()` (frees the region, goes to the hearth and pushes `homecoming` over it).
   - homecoming (transparent, over the hearth): `closeHomecoming()`.
   - ending: `chooseEnding('mend' | 'keep')` (plays story chapter `mend`/`keep`, then the hearth).
   - anywhere: `toTitle()`, `toHearth(woke?)`, `state`, `canContinue`, `commit()`, `onChange(fn)`. `jump(name, params)` is for dev routes.
   - Progress is read with `ctx.save.get().progress` and the pure helpers in `rules/progress.ts`.
3. Pause is global: the `pause` action (Esc / Start) opens the pause panel in every scene but the title. While a panel is open `ctx.ui.stack.hasModal` is true and a transparent `pause` scene sits on top, so the engine calls your `pause()`/`resume()`; do not read gameplay input while `hasModal`.
4. UI kit (`ui/kit.ts`), all DOM in design px on the engine overlay:
   - `mountScreen(ctx, name, { backdrop? }) → { element, dispose }`: a full-frame root in the HUD layer; call `dispose()` in `exit`.
   - `button(ctx, label, onClick, { variant?: 'primary' | 'default' | 'ghost', disabled?, id?, ariaLabel? })`
   - `chip(text, tone?: 'parchment' | 'dusk' | 'lantern' | 'sage')`, `note(title | null, ...body)`
   - `keyGlyph(ctx, action)`, `glyphPair(keys, pad)`, `keyLabel(ctx, action)`, `padLabel(ctx, action)`, `promptChip(ctx, action, text, tone?)`: glyphs switch between keyboard and pad by CSS, nothing to dispose.
   - `objectiveChip(text) → { element, set(text), complete() }`, `lanternMeter(label, value 0..1) → { element, set(value) }`, `flame()`
   - `toast(ctx, message, tone?: 'info' | 'success' | 'warn' | 'danger', durationMs?)`
   - `openPanel(ctx, { title, content, onClose?, initialFocus?, className? }) → PanelHandle`, `confirmPanel(ctx, { title, body, yes, no, onYes }) → PanelHandle`: modal, Esc closes, arrows/Tab/pad move between controls.
   - `ctx.panels.pause()`, `.settings()`, `.howToPlay()`.
   - For a vertical menu in a scene, call the engine's `menuNav(ctx.input, root, { up: 'menuUp', down: 'menuDown', confirm: 'confirm' })` in `update` while `!ctx.ui.stack.hasModal` (see `scenes/title/title-scene.ts`).
   - Settings a scene should honour: `ctx.settings.reducedMotion`, `ctx.settings.screenShake`, `ctx.settings.textScale`.
5. Copy: `line(id, params?)` from `content/lines`. Add a module `content/lines/<name>.ts` exporting `LINES` (or a default) `Record<string, string>`; it is picked up by file glob, no edit to `index.ts`. `{name}` placeholders are filled from `params`. An unknown id renders as the id, so a missing line is visible.
6. Story pages: `content/lines/story.ts` may export `STORY_PAGES: Record<chapter, StoryPage[]>` with `StoryPage = { id: string; plate?: string; title?: lineId; body: lineId[] }`. Chapters used by the flow: `prologue`, `mend`, `keep`. Until it exists the reader shows `PLACEHOLDER_BOOK` (`scenes/story/pages.ts`).
7. Art and audio (both optional at runtime; found by glob, so absent modules are fine):
   - `games/hearthwild/art/index.ts` exporting `createArt(ctx)` (may be async) → stored on `ctx.art`. Seams read today: `ctx.art.titleCover()` and `ctx.art.storyPlate(plateId)` (see the comments above each in the title and story scenes for the return shape).
   - `games/hearthwild/audio/index.ts` exporting `createGameAudio(ctx)` → `ctx.sound` (`{ sfx(name, opts?), music(mood) }`; the name `ctx.audio` is the engine's mixer). Scenes call `ctx.sfx(name)` / `ctx.music(mood)`, which are no-ops without it. Names the shell calls: sfx `uiConfirm`, `uiChip`, `pageTurn`; music `title`, `endingWarm`, `endingCold`, and the story mood in `story-scene.ts`.
   - `?scene=gallery` looks for `scenes/_dev/gallery.ts` or `scenes/_dev/gallery/index.ts` exporting `createGalleryScene(ctx)` (or `createGallery`, or default); `?scene=audio` for `createAudioScene(ctx)` in `audio/index.ts`.

### Decisions
- **Fonts:** no font files bundled. The two OFL fonts could not be obtained without a network fetch outside the package registry, so `ui/theme.ts` uses fallback stacks (`FONT_DISPLAY`, `FONT_BODY`). What a player sees depends on their installed fonts.
- Save: one slot (`hearthwild` / `main`), mixer volumes in the engine's own slot (`mixerKey: 'hearthwild'`). Bad or partial data is repaired field by field; an unreadable save falls back to defaults with a toast (the engine keeps a `:backup` copy).
- Reset story erases progress and hearth state and keeps settings.
- Pause is a transparent scene plus a panel, with a 0.25 s cooldown so the Esc that closes it does not reopen it.
- e2e ports: preview `5300 + offset`, dev `5301 + offset`, offset even, 0..98, hashed from the worktree path and moved to the first free pair; `E2E_PORT_OFFSET` overrides. Both servers use `--strictPort` and are never reused.
- Gamepad buttons are named by standard layout (A/B/X/Y, LB/RB/LT/RT, Select/Start) rather than the engine's "Button N".

### Open issues
- Gamepad paths (engine pad navigation in panels, `menuNav` confirm, glyph switching) are not covered by e2e and were not tried with a physical pad.
- e2e ran only on macOS (Metal). The Linux/SwiftShader flags and `.github/workflows/e2e.yml` are copied from last-rune's setup and unverified here; the workflow is manual-trigger only.
- The installed Playwright is 1.66.0 (`package.json` says `^1.64.1`); a fresh machine needs `pnpm exec playwright install chromium`.
- At 150% text the settings and how-to-play panels are taller than the frame and scroll inside the panel.
- Volume sliders show no percentage readout.
- The stubs are placeholders with plain "blank page" copy; the title cover and story plates are CSS fallbacks until art lands.

### Requests
- **art:** export `createArt(ctx)` from `art/index.ts`; say what `titleCover()` and `storyPlate(id)` return if the shapes in the title/story scenes do not suit.
- **story-audio:** export `LINES` and `STORY_PAGES` from `content/lines/story.ts`, and `createGameAudio(ctx)` from `audio/index.ts`; map or rename the sfx/music names listed above.
- **PM:** `tests/e2e/**` is typechecked by `tsconfig.node.json`; no config outside my lane was changed.

### PM follow-up (after merge)
- Fonts are now bundled (D-011, `ui/fonts.ts`); the "no font files" decision and open issue above are closed.
- All agents: this machine exports `NODE_ENV=production`; use `NODE_ENV=development pnpm dev` for dev routes.
