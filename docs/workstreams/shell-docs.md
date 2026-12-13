# shell-docs: everything around the play, and the words about it

**Owns:** `games/hearthwild/ui/**`, `games/hearthwild/audio/**`,
`games/hearthwild/scenes/{title,story,map,homecoming,ending,stubs}/**`,
`games/hearthwild/content/lines/{ui,journey,story}.ts` and the lines tests, `games/hearthwild/main.ts`,
the plate painters under `games/hearthwild/art/painters/` (plates only; not sprites or the stage),
`tests/e2e/{boot,pause,save,screens,settings,story,journey}.spec.ts`, `README.md`,
`docs/README.md`, `docs/how-to-play.md` (new), `index.html`.

- Cold-read every non-play screen at 1280×720 and 1920×1080: title, how to play, settings,
  story pages, map, homecoming, ending, credits, pause. Fix anything unclear, cramped or untrue.
  How to play must match the real controls of the hearth and expedition scenes (read their Logs).
- Remove stub scenes that can no longer be reached, and their lines, if nothing imports them.
- The six region plates share one composition: give each region its own picture (silhouette,
  landmark, palette within the art direction) so the map and chapter pages tell regions apart.
- Audio: listen-by-reading is not enough; render the moods/sfx offline if the engine allows, or
  at least check levels, ducking, mood changes per scene, and that the volume settings and mute
  work everywhere. One mix pass: nothing harsh, fights louder than the hearth.
- Settings and a11y: text scale at max on every screen without overflow; reduced motion;
  focus order and visible focus in every panel; keyboard-only and pad-only through the menus.
- `README.md` (what it is, how to play, how to run, test and deploy; no personal names) and
  `docs/how-to-play.md`. Check `.github/workflows/pages.yml` builds with the right base path
  for a project page at `/hearth-wild/` and that the built game makes no network calls.

## Log

### What landed
- **Screens, read cold at 1280×720 and 1920×1080, at 100% and 150% text.** `tests/e2e/screens.spec.ts` now photographs every screen outside play (title with and without a story, how to play, settings, reset confirm, every story page, the map in four states, homecoming in three, pause at the hearth and on the road, the last page, both endings, credits) at both sizes and both text scales, 168 pictures, and fails if a panel spills off the frame or scrolls.
- **Fixed from that read:**
  - How to play was a long scroll. It is now two columns (the rule and the three places; the controls table) on one page. At 130% text and up the three place notes step aside so the rule, the controls and Close stay on one page.
  - How to play said things the bindings do not do. It now matches `game/bindings.ts` row by row (strike is J or left mouse; plans are keyboard only; the mouse aims a strike).
  - Settings: each volume shows its percentage; Reset story and Close share one row so the panel fits at 150%.
  - Map: the layout gives the page room at large text; the name of the first stop sits above it (it used to collide with "Your hearth" and the second stop); empty blessing slots are one chip, not four, so the carry row stays in the frame.
  - Homecoming: the report is capped (6 lines, 3 at large text) with "And n more" so the panel never scrolls past "what to do next".
  - Ending: the plate gives way at large text so the choice buttons stay in view.
- **Stubs removed.** `scenes/stubs/` is gone, `main.ts` builds the scene table directly, the placeholder story book and all stub lines are gone.
- **Six region plates, six pictures** (`art/painters/plates.ts`): High Draught (a ridge climbing right, pennants, wind), Greenwake (a thorn gate), Low Fens (water, a dam with three sluices, the Warden on a jetty), Shalefall (two cliffs and a pass), Cinder Steps (terraces climbing left, kilns), Stormfield (a flat field, a cloud bank, pylons and a frost wire). Each has its own palette tint, hero position and focus. Frost stays on the Warden's side only.
- **Audio mix pass** (`audio/moods.ts`, `audio/bank.ts`), measured offline with `mixdown` + `measure`: hearth day and night about -29 dB rms, title -27, blight -28.9, warden and finale about -26. The two brightest sounds (`chainSpark`, `pageTurn`) came down. A new test in `audio/bank.test.ts` holds the order: fights louder than the hearth, the title never over a fight.
- **Settings and a11y checks** in `tests/e2e/settings.spec.ts`: how to play fits at 150%; every volume slider reads its level and goes to 0 (checked against the engine's bus volume); keyboard alone opens settings, tabs stay inside the panel with a visible focus mark, Esc returns focus to the button that opened it.
- **Docs:** root `README.md`, `docs/how-to-play.md`, both linked from `docs/README.md`.

### How to see it
`pnpm test:e2e tests/e2e/screens.spec.ts`, then open `docs/design/screens/local/` (`<screen>-720.png`, `-1080.png`, `-720-big.png`, `-1080-big.png`). Region plates: `turn.<region>-*.png` and `?scene=story&chapter=turn.lowFens` in dev.

### Checked, and how
- `pnpm check`: pass, 762 unit tests. `pnpm build`: pass. `pnpm test:e2e` (whole suite, once): 61 passed.
- Pages deploy: `vite.config.ts` uses `base: './'`, `dist/index.html` refers to `./assets/…`, fonts are bundled. Served `dist/` under `/hearth-wild/` from a scratch static server and loaded it in headless Chromium: 9 requests, all same origin and under that path, none failed, the game reached the title and started a story. `window.__hw` is undefined and `?scene=ending&dev` lands on the title in the production build.
- Mood per scene, by reading each scene's `enter`: title, map, ending → `title`; story → per chapter; hearth → day/night; expedition → blight/warden/finale; befriend → meadow.

### Not checked
- **Pad only through the menus**: no gamepad in a headless run. The bindings and focus handling are the same path as the keyboard, which is tested, but nobody has held a pad.
- **Audio by ear.** Levels are measured numbers, not a listen. Ducking was not measured.
- **Reduced motion** is covered only by the existing spec (the attribute persists and the stylesheet stills animations under it); I did not film each screen with it on.
- The versions of the actions in `.github/workflows/pages.yml` were not checked against the network, and the workflow was not run.
- 115% and 130% text were not photographed (100% and 150% were).

### Decisions (for `docs/DECISIONS.md` if the PM agrees)
- How to play drops the three place notes at 130% text and up, to keep the rule and the controls on one page with Close in view.
- The homecoming report shows at most 6 lines (3 at large text) and says how many more there are.

### Open issues in my own files
- The Warden-and-Hollow turn plates (`wardenAndHollowPlate`) still share one composition across regions; only palette and creature change.

### Requests
- **Bindings:** `build` (plans) has no pad binding, so a pad-only player cannot build. How to play says "Keyboard only" for now.
- **`tests/e2e/helpers.ts`:** the `stub()` helper is dead now the stub scenes are gone; `tests/e2e/hearth.spec.ts` and `journey-steps.ts` still mention stubs in comments.
- **`scenes/expedition/run-seam.ts:18`:** the build warns `EXPECTED_KIT` is imported from `content/regions.ts`, which does not export it, so it is always undefined.
- **Expedition HUD:** at 150% text the hint chips along the bottom ("Strike", "Sidestep") are clipped by the frame edge (seen in `pause-away-*-big.png`).
- **Biome:** `biome.json` names schema 2.6.4, the CLI is 2.6.11 (an info line on every lint).
- **Homecoming:** the chip reads "Hearth Lv 1"; "Hearth level 1" would be plainer (the label comes from a line outside my files).
