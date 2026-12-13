# Hearthwild

A solo action RPG with a creature-run hearth, told as a picture book. You carry a lantern down a
blighted road, bring six keepers home one by one, and build the hearth they keep while you are
away. It runs in the browser on WebGPU, is free, and needs no account and no download.

**Warm light is home, cold light is harm.** Gold is yours, safe, or something you can use. The
pale frost colour is harm and nothing else, in the world and in the menus.

Every picture and every sound is made by code. There are no image or audio files in this
repository, and the built game makes no network calls after it has loaded.

## Play

**Play it here: <https://mandalorian007.github.io/hearth-wild/>**

You need a browser with WebGPU: a current Chrome, Edge, Safari or Firefox. Play with keyboard and
mouse, a gamepad, or touch on a phone or tablet held sideways. The game shows the buttons of
whatever you used last.

| To do this | Keys and mouse | Gamepad | Touch |
|---|---|---|---|
| Move | W A S D or arrows | Left stick or d-pad | Drag a thumb on the left, or tap the ground (Settings) |
| Use what is at hand (hold to work) | E | A | The gold button. It names what it does here: **Gather**, **Light**, **Open**, **Offer** |
| Lantern strike | J or left mouse | X | **Strike** |
| Sidestep | Space | B | **Sidestep** |
| Blessings | 1 2 3 4 | LB RB LT RT | Tap its picture |
| Eat a berry | Q | Y | **Eat** |
| Plans, at the hearth | B | R3 (press the right stick) | **Plans** |
| Keeper ledger | Tab | Select | **Ledger** |
| Pause | Esc | Start | The round pause button |
| In menus | Arrows, then Enter. Esc goes back. | D-pad or stick to move. A chooses, B goes back. | Tap what you want. Tap outside a page to close it. A page after a fight closes only by its button. |

You do not have to aim: a strike turns to a Hollow in reach. The buttons are the same at the
hearth and on the road, and the game names a PlayStation or Nintendo pad's buttons as that pad
does.

The same table is in the game under **How to play** (title screen and pause menu). A longer guide
is in [docs/how-to-play.md](docs/how-to-play.md).

The game has been tested by machine only on touch and gamepad: nobody has yet played it on a real
phone or with a real controller, measured it on an integrated GPU, or listened to it on
speakers. What has and has not been checked is in [docs/testing.md](docs/testing.md), and what
is live, merged and in progress is in [docs/STATUS.md](docs/STATUS.md).

Your story is saved in the browser's `localStorage`, on that device only. **Settings → Reset
story** erases it and keeps your settings.

## Run it

Node 22 or newer and pnpm.

```sh
pnpm install
pnpm dev        # Vite dev server (see the note on NODE_ENV below)
pnpm build      # typecheck, then a production build in dist/
pnpm preview    # serve dist/ locally
```

In a dev server (never in a production build) these routes open one screen directly, which is
how screens are checked and photographed: `?scene=title`, `?scene=story&chapter=prologue`,
`?scene=map`, `?scene=hearth`, `?scene=expedition`, `?scene=befriend`, `?scene=homecoming`,
`?scene=ending` (`docs/architecture.md` lists their options), and the workbenches `?scene=ui`, `?scene=gallery`, `?scene=audio`. If your shell
exports `NODE_ENV=production`, start the server with `NODE_ENV=development pnpm dev`, or these
routes do nothing.

## Test it

```sh
pnpm check      # typecheck + lint + import boundaries + unit tests
pnpm test:e2e   # Playwright, headless Chromium with WebGPU: a production build and a dev server
pnpm fix        # Biome autofix
```

Unit tests sit next to the code as `*.test.ts`. The rules of the game (`games/hearthwild/rules/`)
are plain TypeScript with a seeded random number generator, so they run in Node with no browser.
The sounds are rendered and measured in tests, because nobody can listen in a test run.
`tests/e2e/screens.spec.ts` photographs every screen outside play at 1280×720 and 1920×1080, at
normal and at the largest text size, into `docs/design/screens/local/` (git-ignored), and fails if
any of them spills off the frame or scrolls where it should not. `tests/e2e/panels.spec.ts` checks that every panel fits a phone
(667×375 and up) with its buttons in reach.

Each gate, each browser spec, the known timing traps and the list of what no person has checked
yet are in [docs/testing.md](docs/testing.md).

## Deploy it

`.github/workflows/pages.yml` runs `pnpm check` and `pnpm build` on every push to `main` and
publishes `dist/` to GitHub Pages at <https://mandalorian007.github.io/hearth-wild/>. The build uses relative asset paths (`base: './'` in
`vite.config.ts`), so it works under any sub-path without configuration. To stamp a release
label into a build, run the workflow by hand and give it a label.

## Where things are

| Path | What is there |
|---|---|
| `games/hearthwild/rules/` | The rules: pure, deterministic, tested in Node |
| `games/hearthwild/content/` | Data: regions, keepers, blessings, and every line of text (`content/lines/`) |
| `games/hearthwild/scenes/` | Title, story pages, map, hearth, road, meadow, homecoming, ending |
| `games/hearthwild/art/` | The painters: every picture, drawn by code |
| `games/hearthwild/audio/` | The synth, the sounds and the music, made by code |
| `games/hearthwild/game/` | The flow (every scene change and save), input bindings, save, settings |
| `scripts/` | The gates' own checks: import layering, public-repo hygiene, the production build |
| `games/hearthwild/ui/` | The paper-and-ink menus, settings, how to play, pause, and the touch controls |
| `tests/e2e/` | Playwright specs |
| `docs/` | Design, architecture, decisions and the build log. Start at [docs/README.md](docs/README.md) |

The design is in [docs/design/pitch.md](docs/design/pitch.md) (the canonical pitch) and
[docs/design/game-design.md](docs/design/game-design.md) (the game derived from it, with the
numbers the code uses).

Built on the ThunderClap engine (`@thunderclap-engine/engine`, from npm).

## Licence

MIT. See [LICENSE](LICENSE).
