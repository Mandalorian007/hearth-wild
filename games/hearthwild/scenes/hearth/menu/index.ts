/**
 * The hearth's pages of the book (docs/design/menus.md §2, D-059): Gear, Hearth, Keepers and
 * Plans, in the order a player meets them. A page is in the list only once it works (D-054):
 * Gear always, Hearth once the hearthstone is lit, Keepers with the first keeper home, Plans
 * with the first plan. The hearth scene hands them to the book for as long as it lives:
 *
 *   this.release = ctx.panels.pages(() => homePages(ctx, host));   // enter
 *   this.release();                                                // exit
 *
 * On the road the book has the read-only Gear page (`roadPages`).
 */
import { line } from '../../../content/lines';
import type { GameCtx } from '../../../game/ctx';
import type { HearthState } from '../../../rules/hearth';
import { pageOf, type UpgradePage, upgradesOf } from '../../../rules/hearth/upgrades';
import type { KeeperId } from '../../../rules/types';
import { inkIcon, type MenuPage } from '../../../ui/menu';
import { gearPage, roadGearPage } from './gear';
import type { MenuHost } from './host';
import { ensureMenuStyles } from './styles';

export type { MenuHost } from './host';

export const PAGE_GEAR = 'gear';
export const PAGE_HEARTH = 'hearth';
export const PAGE_KEEPERS = 'keepers';
export const PAGE_PLANS = 'plans';

/** A staff with a lantern hung on it. */
const ICON_GEAR = 'M7 21L15.5 4.5M15.5 4.5c2.6-.6 4 .8 3.6 3M17 9.5v2.2M14.6 11.7h4.8v5.2h-4.8z';

/** How many rows of a page can be started this moment. */
export function readyOn(state: HearthState, page: UpgradePage): number {
  let n = 0;
  for (const v of upgradesOf(state)) if (v.state === 'ready' && pageOf(v) === page) n += 1;
  return n;
}

export function homePages(ctx: GameCtx, host: MenuHost): MenuPage[] {
  ensureMenuStyles();
  const pages: MenuPage[] = [
    {
      id: PAGE_GEAR,
      label: line('menu.tab.gear'),
      icon: () => inkIcon(ICON_GEAR),
      draw: (menu) => {
        host.read?.(PAGE_GEAR);
        return gearPage(ctx, host, menu);
      },
    },
  ];
  return pages;
}

/** The road's own pages: Gear, read only, from the hearth as the traveller left it. */
export function roadPages(ctx: GameCtx): MenuPage[] {
  ensureMenuStyles();
  return [
    {
      id: PAGE_GEAR,
      label: line('menu.tab.gear'),
      icon: () => inkIcon(ICON_GEAR),
      draw: () => roadGearPage(ctx, ctx.flow.hearth()),
    },
  ];
}

/**
 * Transitional (until the hearth scene hands its own host to `ctx.panels.pages`): the host of
 * the hearth scene under the book, read from the scene as it is built today. Null for any
 * other scene, or a hearth scene this does not know.
 */
export function sceneHost(ctx: GameCtx, scene: unknown): MenuHost | null {
  const s = scene as {
    name?: string;
    lit?: boolean;
    panels?: {
      open?: string | null;
      keeper?: (id: KeeperId) => void;
      host?: {
        state(): HearthState;
        changed(): void;
        startPlacing(kind: Parameters<MenuHost['startPlacing']>[0]): void;
        rest(): void;
        tutorial(): boolean;
        opened(name: string): void;
        doing(keeper: KeeperId, said: string): string;
      };
    };
  } | null;
  if (s?.name !== 'hearth') return null;
  const panels = s.panels;
  const host = panels?.host;
  if (!panels || !host) return null;
  /** The panels the pages took over from, by page: the scene's guide still waits for these. */
  const was: Record<string, string> = { hearth: 'hearthstone', keepers: 'ledger', plans: 'plans' };
  return {
    state: () => host.state(),
    changed: () => {
      host.changed();
      // The scene takes the saved hearth up again when the book closes: keep it now.
      if (!host.tutorial()) ctx.flow.saveHearth(structuredClone(host.state()));
    },
    lit: () => s.lit !== false,
    still: () => host.tutorial(),
    startPlacing: (kind) => host.startPlacing(kind),
    rest: () => host.rest(),
    doing: (keeper, said) => host.doing(keeper, said),
    openKeeper: (keeper) => {
      panels.keeper?.(keeper);
      // What was chosen on the keeper's sheet shows on the page when the sheet is put away.
      const watch = (): void => {
        if (panels.open === 'keeper') requestAnimationFrame(watch);
        else ctx.panels.book?.refresh();
      };
      requestAnimationFrame(watch);
    },
    read: (page) => {
      const name = was[page];
      if (name) host.opened(name);
    },
  };
}
