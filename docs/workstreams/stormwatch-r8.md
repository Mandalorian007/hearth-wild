# Workstream: Stormwatch, built switched off (round 8, D-058)

Branch `ws/stormwatch-r8`. Operator and player guide: [../stormwatch.md](../stormwatch.md).

## What was built

- `games/hearthwild/stormwatch/`: `config.ts` (the one switch, `null`), `client.ts` (the seam),
  `noop.ts`, `real.ts` (engine client + outbox), `milestones.ts` (pure save → events),
  `tracker.ts`, `lines.ts` (copy), `ui.ts` (settings section, confirms, notes), `index.ts`
  (`installStormwatch`), and unit tests.
- `tests/e2e/stormwatch.spec.ts`: off on the production build; on against a fake hub on loopback.
- Guards: `scripts/check-boundaries.mjs` (network entries and network globals), its test,
  `scripts/check-dist.mjs` (no address off the origin unless it is the configured hub; the switch
  is printed on every build).

## Hunks outside the folder

- `games/hearthwild/game/ctx.ts`: the import; `GameCtx.stormwatch: StormwatchUi | null`;
  `stormwatch: null` in the first assign; `ctx.stormwatch = installStormwatch(ctx)` once flow and
  panels exist; `void ctx.stormwatch?.boot()` at the end of `startGame`.
- `games/hearthwild/ui/panels.ts`, `settingsContent`: one row, `ctx.stormwatch?.section() ?? null`,
  above the reset/close row.
- No hunk in `main.ts`, `rules/`, `content/`, scenes or flow.

## Decisions taken here

- Milestones come from comparing the save with an "already told" record, not from hooks in scenes
  or flow. It keeps every other lane untouched and makes a missed moment impossible: whatever the
  save says, the hub hears, once.
- Copy is registered from `stormwatch/lines.ts` with `registerLines`, not a file under
  `content/lines/`, so nothing Stormwatch is even built while off.
- A dev-only, loopback-only `?sw_hub=` override exists so the e2e can run the real client without
  a hub address ever being committed. `check-dist` forbids the token in production bundles.
- The Ringworks has no event of its own; "Warden freed" is a region with all stages cleared.

## Requests

- **Ending lane:** the ending leaves `data-slot="stormwatch"`. To fill it:
  ```ts
  const slot = root.querySelector<HTMLElement>('[data-slot="stormwatch"]');
  const row = ctx.stormwatch?.section();
  if (slot && row) slot.append(row);
  ```
  While off, `ctx.stormwatch` is `null` and the slot stays empty.
- **UI lane:** the Stormwatch heading in settings sits a little close under the Effects row; a
  top margin on `.hw-stormwatch` in `ui/styles.ts` would match the other sections.
- **PM:** when it is switched on, non-negotiable 6 in `CLAUDE.md` needs its exception written in.

## Not done, by design

- No hub work, no hub request, no deploy. The hub checklist is in `docs/stormwatch.md`.
- The desktop "sign in through the browser" path of the engine is wired (wait panel) but only the
  web path (leave and return) is covered end to end; this game ships on the web only.
