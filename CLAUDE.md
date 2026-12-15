# Hearthwild

A solo action RPG with a creature-run hearth, told as a picture book. Browser game (WebGPU) on the ThunderClap engine (`@thunderclap-engine/engine` from npm). Delivered on GitHub Pages.

**Read first:** `docs/README.md` (hub) → `docs/design/pitch.md` (canonical) → `docs/design/game-design.md` → `docs/architecture.md` → your brief in `docs/workstreams/`.

## Non-negotiables
1. **Warm light is home, cold light is harm.** Gold = yours/safe/interactable. Frost (`#bfeee6`) = harm, and nothing else, in the world and in the UI.
2. **Intuitive without a manual.** A new player must always know what to do next, what each thing on screen is, and why something happened. Every visual tells the truth about the rules. Look at your work as a first-time player: take screenshots (to `docs/design/screens/local/`, git-ignored) and read them cold.
3. **`pnpm check` and `pnpm build` pass** before you report done. No skipped or flaky tests; fix the cause.
4. **All art and audio are procedural** (code). No image/audio files, except the two share pictures in `public/` that `pnpm social` paints from game code (D-066). Port the pitch artifact's drawing code faithfully (`docs/design/pitch-demo.html`, `docs/design/art-direction.md`).
5. **Layering:** `games/hearthwild/rules/` is pure TypeScript (no DOM, GPU, engine or `content/` → engine imports; runs in Node; deterministic with a seeded RNG). `content/` is data. Scenes/UI/art may import rules and content, never the reverse. The engine is imported only through its public entry points (`pnpm check:boundaries`). Do not edit `node_modules` or the engine repo.
6. **Public repo.** No secrets, tokens, personal names or emails. No runtime network calls (fonts included), except the Stormwatch hub in `games/hearthwild/stormwatch/config.ts` (D-058, D-068). Storage is `localStorage` only, through the engine save store.
7. **Performance:** 60 fps on an integrated GPU. No per-frame allocations in `update`/`render` hot paths (reuse draw params and scratch objects).
8. **Stay in your lane.** Edit only the files your brief owns. Need a change elsewhere? Note it in your workstream log under "Requests" and work around it. Worktree agents commit to their own branch and never merge, rebase onto, or push `main`; the PM merges.
9. Dev-only routes (`?scene=…`, `?dev`) must be inert in production builds (`import.meta.env.DEV`).

## Commands
`pnpm dev` (Vite) · `pnpm check` (typecheck + lint + boundaries + unit tests) · `pnpm build` · `pnpm test:e2e` (Playwright, headless WebGPU) · `pnpm fix` (Biome autofix). pnpm only. Node ≥ 22.

## Conventions
TypeScript strict; Biome (2-space, single quotes, width 100). Tests are colocated `*.test.ts` (Vitest). `@game/*` → `games/hearthwild/*`. Player-facing copy lives in `content/lines/` (plain words, sentence case, short). Decisions that change the design or a contract go in `docs/DECISIONS.md`.

## Engine
Docs for the engine are in the package (`node_modules/@thunderclap-engine/engine/README.md` and its `docs/` if present) and in the local clone at `~/repos/thunderclap-engine` (`docs/guide/*.md`, `src/*/README.md`, `demos/dungeon`, `templates/platformer`): read, never edit. `~/repos/last-rune` is a finished game on the same engine: a reference for patterns (ctx, flow, save, UI panels, e2e), read-only.
