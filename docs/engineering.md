# Engineering

## Tooling
pnpm 10 (`packageManager` pinned), Node ≥ 22, TypeScript 7 strict, Vite 8 (`base: './'`), Vitest 5 (colocated `*.test.ts`, Node environment by default; add `// @vitest-environment happy-dom` at the top of a test that needs DOM), Playwright (e2e, headless WebGPU), Biome (lint + format; a `.claude/settings.json` hook formats files as agents edit them).

`pnpm check` = typecheck + lint + boundary check + unit tests. `pnpm build` = typecheck + production build to `dist/`.

## Branches and worktrees
- `main` is always green and always deployable; only the PM merges to it.
- Each workstream agent works in its own git worktree on its own branch, commits there (small, descriptive commits), and reports. It never merges, rebases onto or pushes `main`, never force-pushes, never touches another worktree.
- In a fresh worktree run `pnpm install` first.
- Kill only processes you started, by PID. Use a non-default port for dev servers you start (`pnpm exec vite --port <5200-5999> --strictPort`) so parallel agents do not collide.

## Definition of done (every workstream)
1. The brief's deliverables exist and work in the running game (not just in tests).
2. `pnpm check` and `pnpm build` pass in your worktree. New logic has unit tests; rules have thorough tests.
3. No per-frame allocations in hot paths; no console errors or warnings in a run.
4. You looked at it: screenshots of your screens read cold as a first-time player (`docs/design/screens/local/`), problems fixed.
5. Your workstream file has a **Log** entry: what landed (files), how to see it (dev route), contracts you expose (types/functions other workstreams call), decisions, open issues/requests.
6. Everything is committed on your branch.

## Testing
- **Rules:** deterministic unit tests, plus sim-level tests (a headless bot plays combat stages; the hearth sim runs N days and asserts invariants: no negative stock, no deadlock, pacing targets).
- **Content:** validation tests (ids unique and referenced, costs reachable when unlocked, copy present for every line id).
- **e2e (Playwright):** boot smoke, each scene's dev route, the scripted full story run (dev handle `window.__hw`), no console errors, no layout overflow.
- Headless WebGPU: Chromium flags `--enable-unsafe-webgpu` and, on macOS, `--use-angle=metal` (see last-rune's `playwright.config.ts`).

## Performance budget
60 fps on an integrated GPU at 1080p. One atlas material per sprite family so draws batch; ≤ ~30 draw calls a frame; lights ≤ 32. Bake at boot ≤ 1.5 s.
