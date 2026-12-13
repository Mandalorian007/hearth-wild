/**
 * The one frame every sheet opens in (docs/design/menus.md §2, D-059). Top row: the title, or
 * tabs where there are pages, then Close, always last and always at the top right. Under it, on
 * pages that have one, a strip (the menu's "Ready now" line). Then one scrolling body. Then a
 * foot, only when there is something in it: buttons at the right (the main one last), and at
 * the left what the keys or the pad do here.
 *
 *   const frame = openFrame(ctx, {
 *     tabs: [{ id: 'gear', label: 'Gear', count: 1 }, { id: 'settings', label: 'Settings' }],
 *     selected: 'gear',
 *     page: (id) => ({ body: pages[id](), foot: [restButton] }),
 *   });
 *   frame.refresh();            // the page's facts changed: draw it again, focus kept
 *   frame.select('settings');   // turn to a page
 *
 * Pages turn with Tab and Shift+Tab, LB and RB, Left and Right on the tab row, or a tap. The
 * focus goes to the tab that was turned to, so it is never lost and never jumps into a page
 * the player has not read. Esc, the pad's B and Close close the frame (the panel stack's own).
 *
 * Built on `openPanel` (ui/kit.ts): the press guard, the scrolling body and "More below" are
 * the kit's.
 */
import { focusableWithin, h, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { line } from '../content/lines';
import type { GameCtx } from '../game/ctx';
import { glyphPair, openPanel } from './kit';

export interface FrameTab {
  id: string;
  /** The page's name: the tab's word, and the sheet's title while it is selected. */
  label: string;
  /** A small picture before the word. With one, a narrow screen shows unselected tabs by picture only. */
  icon?: Node;
  /** How many things on the page are ready: a gold dot with the number. 0 or absent: none. */
  count?: number;
  /** A gold dot with no number: the objective points at this page. */
  dot?: boolean;
}

export interface FramePage {
  body: Node;
  /** The foot's buttons, the main one last (it sits at the bottom right). */
  foot?: readonly HTMLElement[];
  /** The row under the tabs. Null or absent: no row. */
  strip?: Node | null;
}

/** Where the focus starts: the page's first control, the selected tab, or Close. */
export type FrameFocus = 'page' | 'tab' | 'close';

export interface FrameSpec {
  /** A sheet without pages: its title. */
  title?: string;
  /** A sheet with pages. Only pages that exist are passed: a tab is never shown dimmed. */
  tabs?: readonly FrameTab[];
  /** The tab to open on. Defaults to the first. */
  selected?: string;
  /** Draws a page. Called on open, on every turn and on `refresh()`. `id` is '' without tabs. */
  page: (id: string) => FramePage;
  /** Where the focus starts. Defaults to the page's first control, else the tab, else Close. */
  focus?: FrameFocus;
  /** Called when a page is turned to (not on open). */
  onPage?: (id: string) => void;
  /** Called once when the frame closes, whatever closed it. */
  onClose?: () => void;
  className?: string;
}

export interface FrameHandle {
  readonly panel: PanelHandle;
  readonly element: HTMLElement;
  readonly open: boolean;
  /** The selected tab's id ('' without tabs). */
  readonly selected: string;
  /** Turn to a page. The focus goes to its tab, or with `focusKey` to the control marked `data-key`. */
  select(id: string, focusKey?: string): void;
  /** The next (1) or the last (-1) page, wrapping. */
  step(dir: 1 | -1): void;
  /** Draw the selected page again. The focus stays on the same control (`data-key`, else its place). */
  refresh(): void;
  /** New tabs (a page arrived, a count changed). The selected page stays if it still exists. */
  setTabs(tabs: readonly FrameTab[]): void;
  close(): void;
}

/** LB and RB on a standard pad. */
const PAD_PREV = 4;
const PAD_NEXT = 5;

/** -1 while LB is held on any pad, 1 for RB, 0 for neither or both. */
function padShoulders(): number {
  const pads =
    typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  let dir = 0;
  for (const p of pads) {
    if (!p) continue;
    if (p.buttons[PAD_PREV]?.pressed) dir -= 1;
    if (p.buttons[PAD_NEXT]?.pressed) dir += 1;
  }
  return Math.sign(dir);
}

/** Where the d-pad or the left stick points on any pad: 'u', 'd', 'l', 'r', or '' for nowhere. */
function padArrow(): '' | 'u' | 'd' | 'l' | 'r' {
  const pads =
    typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const x = p.axes[0] ?? 0;
    const y = p.axes[1] ?? 0;
    if (p.buttons[12]?.pressed || y <= -0.6) return 'u';
    if (p.buttons[13]?.pressed || y >= 0.6) return 'd';
    if (p.buttons[14]?.pressed || x <= -0.6) return 'l';
    if (p.buttons[15]?.pressed || x >= 0.6) return 'r';
  }
  return '';
}

function tabEl(tab: FrameTab, selected: boolean): HTMLElement {
  const n = tab.count ?? 0;
  // Not a <button>: only the selected tab takes the focus, so Up and Down walk
  // tab, page, foot and never step through every tab on the way.
  const el = h(
    'div',
    {
      class: 'hw-frame-tab',
      role: 'tab',
      'data-tab': tab.id,
      'aria-selected': selected ? 'true' : 'false',
      tabindex: selected ? '0' : '-1',
    },
    tab.icon ? h('span', { class: 'hw-frame-tab-pic', 'aria-hidden': 'true' }, tab.icon) : null,
    h('span', { class: 'hw-frame-tab-word' }, tab.label),
  );
  if (tab.icon) el.dataset.pic = '';
  if (n > 0 || tab.dot) {
    el.append(h('span', { class: 'hw-frame-dot', 'aria-hidden': 'true' }, n > 0 ? String(n) : ''));
    el.dataset.dot = n > 0 ? String(n) : '';
  }
  el.setAttribute(
    'aria-label',
    n > 0 ? line('menu.tab.ready', { tab: tab.label, count: n }) : tab.label,
  );
  return el;
}

export function openFrame(ctx: GameCtx, spec: FrameSpec): FrameHandle {
  let tabs: readonly FrameTab[] = spec.tabs ?? [];
  let selected = tabs.find((t) => t.id === spec.selected)?.id ?? tabs[0]?.id ?? '';
  const paged = (): boolean => tabs.length > 1;
  const titleOf = (): string =>
    tabs.find((t) => t.id === selected)?.label ?? spec.title ?? line('menu.title');

  const tabRow = h('div', {
    class: 'hw-frame-tabs',
    role: 'tablist',
    'aria-label': line('menu.pages'),
  });
  const title = h('div', { class: 'hw-frame-title', 'aria-hidden': 'true' });
  const close = h(
    'button',
    {
      class: 'hw-frame-close',
      type: 'button',
      'aria-label': line('menu.close'),
      'data-close': '',
      'data-action': 'close',
    },
    glyphPair('Esc', 'B'),
    h('span', { class: 'hw-frame-x', 'aria-hidden': 'true' }),
  ) as HTMLButtonElement;
  const top = h('div', { class: 'hw-frame-top' }, tabRow, title, close);
  const strip = h('div', { class: 'hw-frame-strip' });
  const head = h('div', { class: 'hw-frame-head' }, top, strip);
  const body = h('div', { class: 'hw-frame-page' });
  const hints = h('div', { class: 'hw-frame-hints', 'aria-hidden': 'true' });
  const acts = h('div', { class: 'hw-frame-acts' });
  const foot = h('div', { class: 'hw-frame-foot' }, hints, acts);

  const drawTabs = (): void => {
    tabRow.replaceChildren(...tabs.map((t) => tabEl(t, t.id === selected)));
    tabRow.hidden = tabs.length === 0;
    title.hidden = tabs.length > 0;
    title.textContent = titleOf();
    hints.replaceChildren();
    if (paged()) {
      hints.append(
        h(
          'span',
          { class: 'hw-frame-hint', 'data-for': 'keys' },
          glyphPair('Tab', null),
          line('menu.hint.page.keys'),
        ),
        h(
          'span',
          { class: 'hw-frame-hint', 'data-for': 'pad' },
          glyphPair(null, 'LB'),
          glyphPair(null, 'RB'),
          line('menu.hint.page.pad'),
        ),
      );
    }
    hints.append(
      h('span', { class: 'hw-frame-hint' }, glyphPair('Esc', 'B'), line('menu.hint.close')),
    );
  };

  const drawPage = (): void => {
    const page = spec.page(selected);
    body.replaceChildren(page.body);
    strip.replaceChildren();
    if (page.strip) strip.append(page.strip);
    strip.hidden = !page.strip;
    acts.replaceChildren(...(page.foot ?? []));
    foot.toggleAttribute('data-buttons', (page.foot?.length ?? 0) > 0);
  };

  drawTabs();
  drawPage();

  const panel = openPanel(ctx, {
    title: titleOf(),
    content: body,
    head,
    foot,
    className: `hw-frame ${spec.className ?? ''}`.trim(),
    // Set below, once the page is in the panel.
    initialFocus: close,
    arrowNav: 'vertical',
    onClose: () => {
      release();
      spec.onClose?.();
    },
  });
  const el = panel.element;
  el.toggleAttribute('data-tabs', tabs.length > 0);
  const doc = el.ownerDocument;
  const heading = el.querySelector<HTMLElement>(':scope > .tc-panel-title');
  const scroller = body.closest<HTMLElement>('.hw-panel-body');

  const selectedTab = (): HTMLElement | null =>
    tabRow.querySelector<HTMLElement>('[aria-selected="true"]');
  /** The controls under the top row: the strip, the page, the foot. */
  const below = (): HTMLElement[] => focusableWithin(el).filter((x) => !top.contains(x));
  const focusOn = (target: HTMLElement | null | undefined): void => {
    (target ?? selectedTab() ?? close).focus({ preventScroll: true });
  };
  const focusStart = (where: FrameFocus): void => {
    if (where === 'close') focusOn(close);
    else if (where === 'tab') focusOn(null);
    else focusOn(focusableWithin(body)[0] ?? focusableWithin(foot)[0]);
  };
  const byKey = (key: string): HTMLElement | null => {
    for (const x of el.querySelectorAll<HTMLElement>('[data-key]')) {
      if (x.dataset.key !== key) continue;
      const target = x.matches('button, [tabindex]') ? x : focusableWithin(x)[0];
      if (target) return target;
    }
    return null;
  };

  const turn = (id: string, focusKey?: string): void => {
    if (!panel.open || !tabs.some((t) => t.id === id)) return;
    const changed = id !== selected;
    selected = id;
    if (changed) {
      drawTabs();
      drawPage();
      if (heading) heading.textContent = titleOf();
      if (scroller) scroller.scrollTop = 0;
      ctx.sfx('chip');
      spec.onPage?.(id);
    }
    const target = focusKey ? byKey(focusKey) : null;
    focusOn(target);
    target?.scrollIntoView?.({ block: 'nearest' });
  };
  const step = (dir: 1 | -1): void => {
    if (!paged()) return;
    const at = tabs.findIndex((t) => t.id === selected);
    turn((tabs[(at + dir + tabs.length) % tabs.length] as FrameTab).id);
  };

  const isTop = (): boolean => panel.open && ctx.ui.stack.top === panel;
  const onKeyDown = (e: KeyboardEvent): void => {
    // A key the press guard refused (it was down before the frame opened) is prevented already.
    if (!isTop() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Tab') {
      if (!paged()) return;
      e.preventDefault();
      step(e.shiftKey ? -1 : 1);
      return;
    }
    if (e.shiftKey) return;
    const active = doc.activeElement as HTMLElement | null;
    if (!active || !el.contains(active)) return;
    const onTab = active.getAttribute('role') === 'tab';
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (!onTab) return;
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'ArrowDown') {
      // From the top row straight into the page: Close is beside the tabs, not under them.
      if (!top.contains(active)) return;
      const first = below()[0];
      e.preventDefault();
      // Nothing to press on this page: the arrow has read it to its end, and the focus stays.
      if (!first) return;
      first.focus({ preventScroll: true });
      first.scrollIntoView?.({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      // From the first control up to the tab, not to Close at the far end of the row.
      const first = below()[0];
      if (top.contains(active)) {
        if (!first) e.preventDefault();
        return;
      }
      if (first !== active) return;
      e.preventDefault();
      focusOn(null);
    }
  };
  const onClick = (e: MouseEvent): void => {
    const tab = (e.target as Element | null)?.closest?.('[role="tab"]') as HTMLElement | null;
    if (tab && tabRow.contains(tab)) turn(tab.dataset.tab ?? '');
  };
  // The pad's d-pad walks the panel's controls in their order (the engine's PadNav), which puts
  // Close between the tabs and the page. The same rules as the arrow keys, then, applied to
  // where the pad's move landed: down from a tab is into the page, up from the page's first
  // control is the tab, and left and right on a tab turn the page.
  let was: HTMLElement | null = null;
  let mending = false;
  const onFocusIn = (e: FocusEvent): void => {
    const from = was;
    const to = e.target as HTMLElement;
    was = to;
    if (mending || !from || from === to || !isTop()) return;
    const dir = padArrow();
    if (dir === '') return;
    const fromTab = tabRow.contains(from);
    mending = true;
    if (fromTab && dir === 'd' && to === close) {
      // Nothing to press under the tabs: the pad scrolls the page, and the focus stays put.
      const first = below()[0] ?? from;
      first.focus({ preventScroll: true });
      if (first !== from) first.scrollIntoView?.({ block: 'nearest' });
    } else if (fromTab && (dir === 'l' || dir === 'r') && paged()) {
      step(dir === 'r' ? 1 : -1);
    } else if (dir === 'u' && to === close && !top.contains(from)) {
      focusOn(null);
    }
    mending = false;
    was = doc.activeElement as HTMLElement | null;
  };
  el.addEventListener('focusin', onFocusIn);
  doc.addEventListener('keydown', onKeyDown, true);
  tabRow.addEventListener('click', onClick);
  close.addEventListener('click', () => {
    ctx.sfx('confirm');
    panel.close();
  });

  // LB and RB: the game's input is blocked under a panel, so the pad is read here. What is
  // held when the frame opens is not a press on it.
  let held = padShoulders();
  let raf = 0;
  const tick = (): void => {
    raf = requestAnimationFrame(tick);
    const now = padShoulders();
    if (now !== 0 && held === 0 && isTop()) step(now as 1 | -1);
    held = now;
  };
  raf = requestAnimationFrame(tick);

  function release(): void {
    cancelAnimationFrame(raf);
    doc.removeEventListener('keydown', onKeyDown, true);
  }

  focusStart(spec.focus ?? 'page');

  return {
    panel,
    element: el,
    get open() {
      return panel.open;
    },
    get selected() {
      return selected;
    },
    select: turn,
    step,
    refresh() {
      if (!panel.open) return;
      const active = doc.activeElement as HTMLElement | null;
      const inside = active !== null && el.contains(active) && !top.contains(active);
      const key = inside ? (active.closest<HTMLElement>('[data-key]')?.dataset.key ?? null) : null;
      const at = inside ? below().indexOf(active) : -1;
      const scroll = scroller?.scrollTop ?? 0;
      drawPage();
      if (scroller) scroller.scrollTop = scroll;
      if (!inside) return;
      const items = below();
      focusOn((key ? byKey(key) : null) ?? items[Math.min(at, items.length - 1)]);
    },
    setTabs(next) {
      const keep = next.some((t) => t.id === selected);
      tabs = next;
      const onTab = doc.activeElement?.getAttribute('role') === 'tab';
      if (!keep) selected = tabs[0]?.id ?? '';
      drawTabs();
      el.toggleAttribute('data-tabs', tabs.length > 0);
      if (!keep) {
        drawPage();
        if (heading) heading.textContent = titleOf();
      }
      if (onTab || !keep) focusOn(null);
    },
    close() {
      panel.close();
    },
  };
}
