# Wave 2: common notes (read after `_common.md`)

Wave 1 is merged. Read the `## Log` of every wave-1 brief you depend on: they hold the exact APIs.
- `shell.md`: scene factory signature, `ctx.flow`, UI kit, pause, lines, dev routes, e2e harness.
- `art.md`: `ctx.art.stage` (sprites, poses, backdrops, lights, effects), icons, plates, gallery.
- `rules-combat.md`, `rules-hearth.md`: the sims. `story-audio.md`: line ids, sfx names, moods.
- `economy.md` is **running in parallel**: it will retune numbers, add `rules/kit.ts`
  (`kitFromHearth`) and may adjust yields. Do not hard-code balance numbers; read them from rules/content.

## How your scene plugs in
`games/hearthwild/scenes/<name>/index.ts` exporting `createScene(ctx, params)` replaces the stub
of that name automatically (`main.ts` globs for it). **Do not edit `main.ts` or `scenes/stubs/`.**
Dev route: `NODE_ENV=development pnpm dev`, then `/?scene=<name>&…` (this machine exports
`NODE_ENV=production`, which otherwise makes dev routes inert).

## Contract C9: an expedition run (PM-defined; journey implements in `game/flow.ts`)
```ts
interface StageResult { flame: number; berries: number; tonics: number; loot: Partial<Stock>; light: number }
flow.expeditionRun(): { kit: ExpeditionKit; carry: { flame: number; berries: number; tonics: number } | null }
flow.stageCleared(result?: StageResult): void   // loot/light of this stage; carry for the next
flow.fall(result?: StageResult): void           // lantern guttered: wake at the hearth
flow.retreat(result?: StageResult): void        // walked home early
```
Until journey merges, the expedition scene calls these through its own seam file
(`scenes/expedition/run-seam.ts`) that falls back to a default kit when `expeditionRun` is absent
and calls the existing zero-argument methods. Journey applies results on homecoming in the order
the hearth Log gives: `setPack` → `addLight`/`addLoot` → `simulateAway` → report → `addKeeper`.
The hearth state lives in the save (`flow.hearthState()` / `flow.saveHearth(state)`); a null state
means "new": create it with the hearth rules' constructor.

## e2e
Add your own `tests/e2e/<name>.spec.ts` (use the fixtures; they fail on layout overflow and
console errors). Run it with `pnpm test:e2e tests/e2e/<name>.spec.ts`. Existing shell specs that
click through stubs will break when real scenes land: **do not edit them**; the PM reconciles at
merge. Expose what a test needs through real UI (`data-action`, `data-*` state attributes on your
screen root), not through test-only code paths.

## Quality bar (non-negotiable 2)
Read your scene cold as a first-time player. Take screenshots to `docs/design/screens/local/`,
look at them, and fix what is unclear: what am I, what can I touch (gold), what hurts (frost),
what do I do next (one objective chip, always), why did that happen. Honour
`ctx.settings.reducedMotion`, `screenShake`, `textScale`. Keyboard+mouse and gamepad glyphs via the
kit. No per-frame allocations in `update`/`render`. Report anything you could not verify.
