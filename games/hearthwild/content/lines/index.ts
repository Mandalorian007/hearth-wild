/**
 * The copy registry (contract C7): `line(id, params?)` → string. Every word the player reads
 * comes from here, so copy can be reviewed (and one day translated) in one place.
 *
 * One module per owner lives beside this file (`hearth.ts`, `combat.ts`, `story.ts`,
 * `tutorial.ts`, `ui.ts`, …). A module joins the registry by exporting `LINES` (or a default
 * export): a flat `Record<string, string>` of id → text. Modules are picked up by file glob, so
 * adding one needs no edit here, and a module that is not merged yet is simply absent. Other
 * exports of those modules are ignored by the registry.
 *
 * Text may hold `{name}` parameters: `line('shell.story.page', { n: 2, total: 5 })`.
 * An unknown id returns the id itself, so a missing line is visible on screen and in tests.
 */

import { SHELL_LINES } from '../../ui/lines';

export type LineParams = Readonly<Record<string, string | number>>;

const registry = new Map<string, string>();

/** Add lines to the registry. Later registrations of the same id replace earlier ones. */
export function registerLines(lines: Readonly<Record<string, string>>): void {
  for (const [id, text] of Object.entries(lines)) {
    if (typeof text === 'string') registry.set(id, text);
  }
}

/** The modules that export `LINES` or a default record, keyed by file path. */
export function collectLines(modules: Readonly<Record<string, unknown>>): void {
  for (const mod of Object.values(modules)) {
    if (typeof mod !== 'object' || mod === null) continue;
    const m = mod as { LINES?: unknown; default?: unknown };
    for (const table of [m.default, m.LINES]) {
      if (typeof table === 'object' && table !== null) {
        registerLines(table as Record<string, string>);
      }
    }
  }
}

registerLines(SHELL_LINES);
collectLines(
  import.meta.glob(['./*.ts', '!./index.ts', '!./*.test.ts'], { eager: true }) as Record<
    string,
    unknown
  >,
);

export function hasLine(id: string): boolean {
  return registry.has(id);
}

/** Every registered id (for tests that assert coverage). */
export function lineIds(): string[] {
  return [...registry.keys()];
}

const PARAM = /\{(\w+)\}/g;

/** The text for `id` with `{name}` parameters filled in. Unknown ids come back as the id. */
export function line(id: string, params?: LineParams): string {
  const text = registry.get(id);
  if (text === undefined) return id;
  if (!params) return text;
  return text.replace(PARAM, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}
