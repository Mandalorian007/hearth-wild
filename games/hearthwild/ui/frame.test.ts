// @vitest-environment happy-dom
import { PanelStack } from '@thunderclap-engine/engine/ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameCtx } from '../game/ctx';
import { type FrameHandle, type FrameSpec, type FrameTab, openFrame } from './frame';
import { openPanel } from './kit';

/**
 * The frame on the engine's real panel stack, in a stand-in overlay: what Tab, the arrows, Esc
 * and the pad's shoulders do, where the focus starts and where it goes when a page turns.
 */
interface Rig {
  ctx: GameCtx;
  stack: PanelStack;
  root: HTMLElement;
}

const rigs: Rig[] = [];
let pads: (Gamepad | null)[] = [];

function rig(): Rig {
  const root = document.createElement('div');
  root.className = 'tc-overlay';
  const panels = document.createElement('div');
  root.append(panels);
  document.body.append(root);
  const stack = new PanelStack(panels);
  const ctx = {
    ui: { root, stack },
    input: { lastDevice: 'keyboard' },
    sfx() {},
  } as unknown as GameCtx;
  const r = { ctx, stack, root };
  rigs.push(r);
  return r;
}

afterEach(() => {
  for (const r of rigs.splice(0)) {
    r.stack.clear();
    r.root.remove();
  }
  pads = [];
});

Object.defineProperty(navigator, 'getGamepads', { value: () => pads, configurable: true });

function pad(held: number[]): Gamepad {
  const buttons = Array.from({ length: 16 }, (_, i) => ({
    pressed: held.includes(i),
    touched: false,
    value: held.includes(i) ? 1 : 0,
  }));
  return { buttons, axes: [0, 0, 0, 0] } as unknown as Gamepad;
}

const frames = (n = 2): Promise<void> =>
  new Promise((done) => {
    const next = (left: number): void => {
      if (left === 0) done();
      else requestAnimationFrame(() => next(left - 1));
    };
    next(n);
  });

function key(k: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const e = new KeyboardEvent('keydown', {
    key: k,
    code: k,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  (document.activeElement ?? document.body).dispatchEvent(e);
  return e;
}

const TABS: FrameTab[] = [
  { id: 'gear', label: 'Gear', count: 1 },
  { id: 'hearth', label: 'Hearth' },
  { id: 'settings', label: 'Settings' },
];

function btn(text: string, keyName?: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = text;
  if (keyName) b.dataset.key = keyName;
  return b;
}

/** Three pages: Gear has two buttons, Hearth one and a foot, Settings nothing to press. */
function pagesFrame(r: Rig, over: Partial<FrameSpec> = {}): FrameHandle {
  return openFrame(r.ctx, {
    tabs: TABS,
    page: (id) => {
      const body = document.createElement('div');
      if (id === 'gear')
        body.append(btn('Start staff', 'gear:staff'), btn('Start cloak', 'gear:cloak'));
      if (id === 'hearth') body.append(btn('Carry'));
      if (id === 'settings') body.append('Nothing to press');
      return { body, foot: id === 'hearth' ? [btn('Rest until morning')] : [] };
    },
    ...over,
  });
}

const active = (): HTMLElement => document.activeElement as HTMLElement;
const selectedTab = (f: FrameHandle): string | undefined =>
  f.element.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.dataset.tab;

describe('the frame', () => {
  it('shows one tab per page it is given, Close last in the top row, and the selected page', () => {
    const f = pagesFrame(rig());
    const top = f.element.querySelector('.hw-frame-top')!;
    const tabs = [...top.querySelectorAll<HTMLElement>('[role="tab"]')];
    expect(tabs.map((t) => t.dataset.tab)).toEqual(['gear', 'hearth', 'settings']);
    // A page that is not earned is not passed in, so there is no tab for it at all.
    expect(top.querySelector('[data-tab="keepers"]')).toBeNull();
    expect(top.lastElementChild).toBe(f.element.querySelector('[data-close]'));
    expect(f.selected).toBe('gear');
    expect(f.element.textContent).toContain('Start staff');
    // The stack's heading (the accessible name) is the selected page.
    expect(f.element.querySelector('.tc-panel-title')!.textContent).toBe('Gear');
  });

  it('a count is a gold dot with the number, and is said aloud', () => {
    const f = pagesFrame(rig());
    const gear = f.element.querySelector<HTMLElement>('[data-tab="gear"]')!;
    expect(gear.querySelector('.hw-frame-dot')!.textContent).toBe('1');
    expect(gear.getAttribute('aria-label')).toBe('Gear, 1 ready');
    expect(f.element.querySelector('[data-tab="hearth"] .hw-frame-dot')).toBeNull();
  });

  it('starts the focus on the first control of the page; with none, on the tab', () => {
    const r = rig();
    const f = pagesFrame(r);
    expect(active().textContent).toBe('Start staff');
    f.close();
    const g = pagesFrame(r, { selected: 'settings' });
    expect(active().dataset.tab).toBe('settings');
    g.close();
    pagesFrame(r, { focus: 'close' });
    expect(active().hasAttribute('data-close')).toBe(true);
  });

  it('Tab turns to the next page and Shift+Tab to the last, wrapping, with the focus on the tab', () => {
    const f = pagesFrame(rig());
    const turned: string[] = [];
    f.close();
    const g = pagesFrame(rig(), { onPage: (id) => turned.push(id) });
    expect(key('Tab').defaultPrevented).toBe(true);
    expect(g.selected).toBe('hearth');
    expect(selectedTab(g)).toBe('hearth');
    expect(active().dataset.tab).toBe('hearth');
    expect(g.element.textContent).toContain('Carry');
    expect(g.element.textContent).not.toContain('Start staff');
    key('Tab');
    key('Tab');
    expect(g.selected).toBe('gear');
    key('Tab', { shiftKey: true });
    expect(g.selected).toBe('settings');
    expect(active().dataset.tab).toBe('settings');
    expect(turned).toEqual(['hearth', 'settings', 'gear', 'settings']);
  });

  it('LB and RB turn the page; a shoulder held when the frame opens does not', async () => {
    pads = [pad([5])];
    const f = pagesFrame(rig());
    await frames();
    expect(f.selected).toBe('gear');
    pads = [pad([])];
    await frames();
    pads = [pad([5])];
    await frames();
    expect(f.selected).toBe('hearth');
    expect(active().dataset.tab).toBe('hearth');
    // Held, it turns once.
    await frames(3);
    expect(f.selected).toBe('hearth');
    pads = [pad([])];
    await frames();
    pads = [pad([4])];
    await frames();
    pads = [pad([])];
    await frames();
    pads = [pad([4])];
    await frames();
    expect(f.selected).toBe('settings');
  });

  it('Left and Right turn the page from the tab row only', () => {
    const f = pagesFrame(rig());
    key('ArrowRight');
    expect(f.selected).toBe('gear');
    key('ArrowUp');
    expect(active().dataset.tab).toBe('gear');
    key('ArrowRight');
    expect(f.selected).toBe('hearth');
    expect(active().dataset.tab).toBe('hearth');
    key('ArrowLeft');
    key('ArrowLeft');
    expect(f.selected).toBe('settings');
  });

  it('Up from the first control goes to the tab, Down from the top row into the page', () => {
    const f = pagesFrame(rig());
    key('ArrowDown');
    expect(active().textContent).toBe('Start cloak');
    key('ArrowUp');
    key('ArrowUp');
    expect(active().dataset.tab).toBe('gear');
    key('ArrowDown');
    expect(active().textContent).toBe('Start staff');
    (f.element.querySelector('[data-close]') as HTMLElement).focus();
    key('ArrowDown');
    expect(active().textContent).toBe('Start staff');
  });

  it('a tap on a tab turns to it', () => {
    const f = pagesFrame(rig());
    f.element.querySelector<HTMLElement>('[data-tab="settings"]')!.click();
    expect(f.selected).toBe('settings');
    expect(active().dataset.tab).toBe('settings');
  });

  it('Esc closes only the top thing', () => {
    const r = rig();
    const closed = vi.fn();
    const f = pagesFrame(r, { onClose: closed });
    const question = openPanel(r.ctx, {
      title: 'Take the sawmill back up?',
      content: btn('Leave it'),
    });
    key('Escape');
    expect(question.open).toBe(false);
    expect(f.open).toBe(true);
    // Tab under a question is the question's own: the page under it does not turn.
    expect(closed).not.toHaveBeenCalled();
    key('Escape');
    expect(f.open).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('does not turn pages while another panel is on top of it', async () => {
    const r = rig();
    const f = pagesFrame(r);
    openPanel(r.ctx, { title: 'A question', content: btn('Yes') });
    key('Tab');
    pads = [pad([5])];
    await frames();
    expect(f.selected).toBe('gear');
  });

  it('Close closes it', () => {
    const closed = vi.fn();
    const f = pagesFrame(rig(), { onClose: closed });
    f.element.querySelector<HTMLElement>('[data-close]')!.click();
    expect(f.open).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('refresh draws the page again and keeps the focus on the same control', () => {
    let drawn = 0;
    const r = rig();
    const f = openFrame(r.ctx, {
      tabs: TABS,
      page: () => {
        drawn++;
        const body = document.createElement('div');
        // The staff was started: its button is gone the second time.
        if (drawn === 1) body.append(btn('Start staff', 'gear:staff'));
        body.append(btn('Start cloak', 'gear:cloak'), btn('Start pack', 'gear:pack'));
        return { body };
      },
    });
    key('ArrowDown');
    expect(active().textContent).toBe('Start cloak');
    f.refresh();
    expect(drawn).toBe(2);
    expect(active().textContent).toBe('Start cloak');
    expect(active().isConnected).toBe(true);
  });

  it('refresh with the focused control gone keeps the focus in the page', () => {
    let drawn = 0;
    const f = openFrame(rig().ctx, {
      tabs: TABS,
      page: () => {
        drawn++;
        const body = document.createElement('div');
        if (drawn === 1) body.append(btn('Start staff', 'gear:staff'));
        else body.append('Nothing more can be made yet.');
        return { body };
      },
    });
    expect(active().textContent).toBe('Start staff');
    f.refresh();
    expect(active().isConnected).toBe(true);
    expect(active().dataset.tab).toBe('gear');
  });

  it('select can put the focus on a named row', () => {
    const f = pagesFrame(rig(), { selected: 'settings' });
    f.select('gear', 'gear:cloak');
    expect(f.selected).toBe('gear');
    expect(active().textContent).toBe('Start cloak');
  });

  it('a new page arrives as a tab; the selected page and the focus stay', () => {
    const f = pagesFrame(rig());
    f.setTabs([...TABS.slice(0, 2), { id: 'keepers', label: 'Keepers' }, TABS[2] as FrameTab]);
    expect(
      [...f.element.querySelectorAll<HTMLElement>('[role="tab"]')].map((t) => t.dataset.tab),
    ).toEqual(['gear', 'hearth', 'keepers', 'settings']);
    expect(f.selected).toBe('gear');
    expect(active().textContent).toBe('Start staff');
  });

  it('without pages it is a title and Close, and Tab walks its controls as in any panel', () => {
    const r = rig();
    const f = openFrame(r.ctx, {
      title: 'Settings',
      page: () => {
        const body = document.createElement('div');
        body.append(btn('One'), btn('Two'));
        return { body };
      },
    });
    expect(f.element.querySelector('[role="tab"]')).toBeNull();
    expect(f.element.querySelector('.hw-frame-title')!.textContent).toBe('Settings');
    expect(f.element.querySelector('[data-close]')).not.toBeNull();
    expect(active().textContent).toBe('One');
    key('Tab');
    expect(active().textContent).toBe('Two');
  });

  it('has a foot with buttons only on a page that has them', () => {
    const f = pagesFrame(rig());
    const foot = f.element.querySelector<HTMLElement>('.hw-frame-foot')!;
    expect(foot.hasAttribute('data-buttons')).toBe(false);
    f.select('hearth');
    expect(foot.hasAttribute('data-buttons')).toBe(true);
    expect(foot.querySelector('button')!.textContent).toBe('Rest until morning');
  });
});
