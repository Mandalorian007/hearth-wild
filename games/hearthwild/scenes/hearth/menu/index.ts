/**
 * The hearth's pages of the book (docs/design/menus.md §2, D-059): Gear, Hearth, Keepers and
 * Plans, in the order a player meets them. A page is in the list only once it works (D-054):
 * Gear always, Hearth once the hearthstone is lit, Keepers with the first keeper home, Plans
 * with the first plan. The hearth scene hands them to the book for as long as it lives:
 *
 *   this.release = ctx.panels.pages(() => homePages(ctx, host), () => host.state());   // enter
 *   this.release();                                                // exit
 *
 * On the road the book has the read-only Gear page (`roadPages`).
 */
import { h } from '@thunderclap-engine/engine/ui';
import { line } from '../../../content/lines';
import { RESOURCE_LABELS } from '../../../content/lines/hearth';
import type { GameCtx } from '../../../game/ctx';
import type { HearthState } from '../../../rules/hearth';
import {
  nearestUpgrade,
  pageOf,
  readyNow,
  type UpgradePage,
  upgradesOf,
} from '../../../rules/hearth/upgrades';
import type { KeeperId } from '../../../rules/types';
import type { FrameHandle } from '../../../ui/frame';
import { inkIcon, type MenuPage } from '../../../ui/menu';
import { upgradeName } from '../../../ui/upgrade-row';
import { gearPage, roadGearPage } from './gear';
import { hearthPage } from './hearth';
import type { MenuHost } from './host';
import { keepersPage } from './keepers';
import { plansPage } from './plans';
import { ensureMenuStyles } from './styles';

export type { MenuHost } from './host';

export const PAGE_GEAR = 'gear';
export const PAGE_HEARTH = 'hearth';
export const PAGE_KEEPERS = 'keepers';
export const PAGE_PLANS = 'plans';

/** A staff with a lantern hung on it. */
const ICON_GEAR = 'M7 21L15.5 4.5M15.5 4.5c2.6-.6 4 .8 3.6 3M17 9.5v2.2M14.6 11.7h4.8v5.2h-4.8z';

/** A flame. */
const ICON_HEARTH =
  'M12 3c1 3.4 5 5.4 5 10a5 5 0 0 1-10 0c0-2 1-3.4 2-4.4.4 1.6 1.2 2.4 2 2.6C11 9 11 6 12 3z';
/** Two round heads, side by side. */
const ICON_KEEPERS =
  'M8.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.4-5 5.5-5s5.5 2 5.5 5M16.5 11.5a2.5 2.5 0 1 0 0-5M17 14.2c2.4.4 4 2.2 4 4.8';
/** A roof on its walls. */
const ICON_PLANS = 'M4 11.5L12 5l8 6.5M6.5 10.5V19h11v-8.5M10.5 19v-4.5h3V19';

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
      count: () => readyOn(host.state(), PAGE_GEAR),
      draw: (menu) => {
        host.read?.(PAGE_GEAR);
        return gearPage(ctx, host, menu);
      },
    },
  ];
  const state = host.state();
  if (host.lit()) {
    pages.push({
      id: PAGE_HEARTH,
      label: line('menu.tab.hearth'),
      icon: () => inkIcon(ICON_HEARTH),
      count: () => readyOn(host.state(), PAGE_HEARTH),
      draw: (menu) => {
        host.read?.(PAGE_HEARTH);
        return hearthPage(ctx, host, menu);
      },
    });
  }
  if (state.keepers.length > 0) {
    pages.push({
      id: PAGE_KEEPERS,
      label: line('menu.tab.keepers'),
      icon: () => inkIcon(ICON_KEEPERS),
      count: () => readyOn(host.state(), PAGE_KEEPERS),
      draw: () => {
        host.read?.(PAGE_KEEPERS);
        return keepersPage(ctx, host);
      },
    });
  }
  if (state.plans.length > 0) {
    pages.push({
      id: PAGE_PLANS,
      label: line('menu.tab.plans'),
      icon: () => inkIcon(ICON_PLANS),
      count: () => readyOn(host.state(), PAGE_PLANS),
      draw: (menu) => {
        host.read?.(PAGE_PLANS);
        return plansPage(ctx, host, menu);
      },
    });
  }
  return pages;
}

/**
 * "Ready now": one button under the tabs, on every page of the home book. It names the first
 * thing that can be started and goes to its row; with nothing ready it names the nearest and
 * the one good it is short of. Null when there is nothing to say (the first minutes).
 */
export function readyStrip(state: HearthState, menu: () => FrameHandle): HTMLElement | null {
  ensureMenuStyles();
  const ready = readyNow(state);
  const first = ready[0] ?? nearestUpgrade(state);
  if (!first) return null;
  let text: string;
  if (ready.length > 1) {
    text = line('menu.ready.more', { name: upgradeName(first), count: ready.length - 1 });
  } else if (ready.length === 1) {
    text = line('menu.ready.one', { name: upgradeName(first) });
  } else if (first.missing) {
    text = line('menu.nearest', {
      name: upgradeName(first),
      n: first.missing.n,
      res: RESOURCE_LABELS[first.missing.res].toLowerCase(),
    });
  } else return null;
  const btn = h(
    'button',
    {
      class: 'tc-button hw-ready',
      type: 'button',
      'data-variant': 'ghost',
      'data-action': 'ready',
      'data-key': 'ready',
      'data-ready': String(ready.length),
      'data-to': first.id,
    },
    h('span', { class: 'hw-ready-text' }, text),
    h('span', { class: 'hw-ready-go', 'aria-hidden': 'true' }, '\u203a'),
  );
  btn.addEventListener('click', () => {
    const book = menu();
    book.select(pageOf(first), first.id);
    const row = book.element.querySelector<HTMLElement>(`.hw-up[data-up="${first.id}"]`);
    row?.scrollIntoView({ block: 'nearest' });
    // A row with no button of its own cannot take the focus: the line keeps it.
    if (!row?.querySelector('button')) {
      book.element.querySelector<HTMLElement>('[data-key="ready"]')?.focus();
    }
  });
  return btn;
}

/** Something in the book can be started this moment (the Menu button's gold dot). */
export const anyReady = (state: HearthState): boolean => readyNow(state).length > 0;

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
    placing?: unknown;
    picking?: boolean;
    togglePlans?: () => void;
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
        else {
          const book = ctx.panels.book;
          if (!book) return;
          book.refresh();
          // Back on the row that was opened.
          book.element.querySelector<HTMLElement>(`[data-key="keeper:${keeper}"]`)?.focus();
        }
      };
      requestAnimationFrame(watch);
    },
    putAway: () => {
      if ((!s.placing && !s.picking) || !s.togglePlans) return false;
      s.togglePlans.call(s);
      return true;
    },
    read: (page) => {
      const name = was[page];
      if (name) host.opened(name);
    },
  };
}
