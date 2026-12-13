/**
 * The book: the one menu (docs/design/menus.md, section 2). One frame, a page per tab. The
 * place it is opened in brings its own pages (the hearth's Gear, Hearth, Keepers and Plans);
 * How to play and Settings are always the last two.
 *
 *   const menu = openMenu(ctx, { place: 'home', pages, page: 'plans', onClose });
 *
 * A page is drawn each time it is turned to, and again on `menu.refresh()`. On the road the
 * foot carries "Walk home to the hearth", and the focus starts on Close: the first press of a
 * careless thumb must not leave the stage.
 */

import { line } from '../content/lines';
import type { GameCtx } from '../game/ctx';
import { type FrameHandle, type FramePage, type FrameTab, openFrame } from './frame';
import { button } from './kit';
import { howToPlayPage } from './pages/how-to-play';
import { settingsPage } from './pages/settings';

/** Where the book is opened: at the hearth, away from it (road, meadow, warden), on the title. */
export type MenuPlace = 'home' | 'road' | 'title';

export const PAGE_HOWTO = 'howto';
export const PAGE_SETTINGS = 'settings';

export interface MenuPage {
  id: string;
  /** The tab's word, and the sheet's title while the page is open. */
  label: string;
  /** The tab's picture. */
  icon?: () => Node;
  /** How many things on the page are ready now (a gold dot with the number). */
  count?: () => number;
  /** The objective points at this page (a gold dot with no number). */
  dot?: () => boolean;
  /** Draws the page. `menu()` is the open book: `menu().refresh()` after a change. */
  draw(menu: () => FrameHandle): FramePage;
}

export interface MenuSpec {
  place: MenuPlace;
  /** The place's own pages, in order. Only pages that exist: a tab is never shown dimmed. */
  pages?: readonly MenuPage[];
  /** The page to open on. Defaults to the first. */
  page?: string;
  /** Road only: what "Walk home to the hearth" does (it asks its own question). */
  walkHome?: () => void;
  /** Not on the title: what "Close the book" does once its question is answered yes. */
  closeBook?: () => void;
  /** The line under the tabs, on every page ("Ready now"). Null: the row is not there. */
  strip?: (menu: () => FrameHandle) => Node | null;
  onPage?: (id: string) => void;
  onClose?: () => void;
  className?: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** A small ink drawing for a tab or the Menu button, on a 24 by 24 page. */
export function inkIcon(d: string): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'hw-ink-icon');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

/** A question mark in a ring. */
const ICON_HOWTO =
  'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM9.3 9.5a2.8 2.8 0 1 1 4.2 2.4c-.9.5-1.5 1.1-1.5 2.1M12 16.9v.2';
/** A cog: a ring with eight teeth. */
const ICON_SETTINGS =
  'M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1';

/** The two pages every book has. */
function ownPages(ctx: GameCtx, spec: MenuSpec): MenuPage[] {
  const { closeBook } = spec;
  return [
    {
      id: PAGE_HOWTO,
      label: line('menu.tab.howto'),
      icon: () => inkIcon(ICON_HOWTO),
      draw: () => howToPlayPage(ctx),
    },
    {
      id: PAGE_SETTINGS,
      label: line('menu.tab.settings'),
      icon: () => inkIcon(ICON_SETTINGS),
      draw: () =>
        settingsPage(ctx, spec.place !== 'title' && closeBook ? { story: { closeBook } } : {}),
    },
  ];
}

const tabOf = (p: MenuPage): FrameTab => ({
  id: p.id,
  label: p.label,
  icon: p.icon?.(),
  count: p.count?.(),
  dot: p.dot?.(),
});

export interface MenuHandle extends FrameHandle {
  /** Read the tabs' counts and dots again (something was started, a page was read). */
  retab(): void;
}

export function openMenu(ctx: GameCtx, spec: MenuSpec): MenuHandle {
  const pages = [...(spec.pages ?? []), ...ownPages(ctx, spec)];
  const byId = (id: string): MenuPage => pages.find((p) => p.id === id) ?? (pages[0] as MenuPage);
  let frame: FrameHandle | null = null;
  const menu = (): FrameHandle => frame as FrameHandle;
  const { walkHome } = spec;
  const mark = (id: string): void => {
    if (!frame) return;
    const el = frame.element;
    el.dataset.page = id;
    // The names these two pages had as panels of their own: styles and tests still know them.
    el.classList.toggle('hw-settings-panel', id === PAGE_SETTINGS);
    el.classList.toggle('hw-how-panel', id === PAGE_HOWTO);
  };
  frame = openFrame(ctx, {
    tabs: pages.map(tabOf),
    selected: byId(spec.page ?? '').id,
    page: (id) => {
      const drawn = byId(id).draw(menu);
      const strip = spec.strip?.(menu) ?? null;
      const page = strip ? { ...drawn, strip } : drawn;
      if (spec.place !== 'road' || !walkHome) return page;
      const walk = button(ctx, line('menu.gear.walkHome'), walkHome);
      walk.dataset.action = 'walk-home';
      walk.dataset.key = 'walk-home';
      return { ...page, foot: [...(page.foot ?? []), walk] };
    },
    focus: spec.place === 'road' ? 'close' : 'page',
    onPage: (id) => {
      mark(id);
      spec.onPage?.(id);
    },
    onClose: spec.onClose,
    className: `hw-menu-panel ${spec.className ?? ''}`.trim(),
  });
  frame.element.dataset.place = spec.place;
  mark(frame.selected);
  const open = frame;
  return Object.assign(open, {
    retab(): void {
      open.setTabs(pages.map(tabOf));
    },
  });
}
