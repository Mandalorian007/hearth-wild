// @vitest-environment happy-dom
import type { PanelHandle, PanelOptions } from '@thunderclap-engine/engine/ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paintMomentPicture } from '../art/moment';
import type { GameCtx } from '../game/ctx';
import {
  changeRow,
  clearMoments,
  GUARD_MS,
  type MomentOptions,
  momentCount,
  momentShowing,
  OUT_MS,
  SIZE_OF,
  SMALL_MS,
  SMALL_OUT_MS,
  showMoment,
} from './moment';

// The glyph needs the whole input stack; the moment only needs something to put in the button.
vi.mock('./kit', () => ({
  keyGlyph: (_ctx: unknown, action: string) => {
    const el = document.createElement('span');
    el.className = 'hw-keys';
    el.dataset.act = action;
    return el;
  },
}));

/**
 * The moment on a stand-in for the game: an overlay root with a panels layer, a panel stack that
 * mounts what it is given and says whether a modal is up, an input with a `blocked` hook, and
 * a list of the sounds asked for. Time is the test's (fake timers; frames are stepped by hand).
 */
interface Rig {
  ctx: GameCtx;
  root: HTMLElement;
  panels: HTMLElement;
  stack: { hasModal: boolean; pushed: PanelOptions[]; clear(): void };
  input: { blocked: () => boolean };
  settings: { reducedMotion: boolean };
  sounds: string[];
  pad: { buttons: { pressed: boolean }[] };
  /** Run one animation frame. */
  frame(): void;
  frames: { pending: number };
}

/** Every rig a test made, so no moment (or its key listener) outlives its test. */
const rigs: Rig[] = [];

function rig(): Rig {
  document.body.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'tc-overlay';
  const panels = document.createElement('div');
  panels.className = 'tc-layer';
  panels.dataset.layer = 'panels';
  root.append(panels);
  document.body.append(root);

  const open: { el: HTMLElement; opts: PanelOptions; handle: { open: boolean } }[] = [];
  const stack = {
    pushed: [] as PanelOptions[],
    get hasModal() {
      return open.some((p) => p.opts.modal !== false);
    },
    push(opts: PanelOptions): PanelHandle {
      stack.pushed.push(opts);
      const el = document.createElement('div');
      el.className = `tc-panel ${opts.className ?? ''}`;
      el.append(opts.content);
      panels.append(el);
      const entry = { el, opts, handle: { open: true } };
      open.push(entry);
      const handle = {
        element: el,
        get open() {
          return entry.handle.open;
        },
        close(reason = 'programmatic' as const) {
          if (!entry.handle.open) return;
          entry.handle.open = false;
          open.splice(open.indexOf(entry), 1);
          el.remove();
          opts.onClose?.(reason);
        },
      };
      Object.assign(entry, { api: handle });
      return handle as PanelHandle;
    },
    clear() {
      for (const p of [...open]) {
        (p as unknown as { api: PanelHandle }).api.close();
      }
    },
  };
  const input = { blocked: () => stack.hasModal };
  const settings = { reducedMotion: false };
  const sounds: string[] = [];
  const pad = { buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };

  const win = document.defaultView as unknown as Window;
  const queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  win.requestAnimationFrame = (fn: FrameRequestCallback) => {
    queue.set(++id, fn);
    return id;
  };
  win.cancelAnimationFrame = (n: number) => {
    queue.delete(n);
  };
  Object.defineProperty(win.navigator, 'getGamepads', {
    configurable: true,
    value: () => [pad, null, null, null],
  });
  const frames = {
    get pending() {
      return queue.size;
    },
  };

  const ctx = {
    ui: { root, layers: { panels }, stack },
    input,
    settings,
    art: null,
    sfx: (name: string) => {
      sounds.push(name);
    },
  } as unknown as GameCtx;
  const made: Rig = {
    ctx,
    root,
    panels,
    stack,
    input,
    settings,
    sounds,
    pad,
    frames,
    frame() {
      const run = [...queue.values()];
      queue.clear();
      for (const fn of run) fn(0);
    },
  };
  rigs.push(made);
  return made;
}

const GEAR: MomentOptions = {
  kind: 'gear',
  title: 'Ash staff',
  changes: [{ text: 'Strike hits for {n}', from: 10, to: 14 }],
};

const host = (r: Rig): HTMLElement | null => r.root.querySelector<HTMLElement>('.hw-moment');
const small = (r: Rig): HTMLElement | null => r.root.querySelector<HTMLElement>('.hw-moment-small');
const take = (r: Rig): HTMLButtonElement =>
  r.root.querySelector<HTMLButtonElement>('.hw-moment [data-role="take"]') as HTMLButtonElement;

function key(code: string, repeat = false): KeyboardEvent {
  const e = new KeyboardEvent('keydown', {
    code,
    key: code,
    repeat,
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(e);
  return e;
}

/** A promise's state, read after the microtasks queued so far have run. */
async function settled(p: Promise<void>): Promise<boolean> {
  let done = false;
  void p.then(() => {
    done = true;
  });
  await Promise.resolve();
  await Promise.resolve();
  return done;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const r of rigs.splice(0)) clearMoments(r.ctx);
  vi.useRealTimers();
});

describe('sizes', () => {
  it('gives each kind the size the design asks for', () => {
    expect(SIZE_OF).toEqual({
      gear: 'medium',
      blessing: 'large',
      keeper: 'large',
      building: 'small',
      hearth: 'large',
      warden: 'large',
    });
  });

  it('uses the size by kind unless the caller says', () => {
    const r = rig();
    void showMoment(r.ctx, { kind: 'blessing', title: 'Gale step' });
    expect(host(r)?.dataset.size).toBe('large');
    clearMoments(r.ctx);
    void showMoment(r.ctx, { kind: 'building', title: 'Sawmill', size: 'medium' });
    expect(host(r)?.dataset.size).toBe('medium');
    clearMoments(r.ctx);
    void showMoment(r.ctx, { kind: 'building', title: 'Sawmill' });
    expect(host(r)).toBeNull();
    expect(small(r)).not.toBeNull();
  });
});

describe('the queue', () => {
  it('shows one moment at a time, in the order asked, and resolves each as it goes', async () => {
    const r = rig();
    const a = showMoment(r.ctx, { kind: 'building', title: 'Sawmill' });
    const b = showMoment(r.ctx, GEAR);
    const c = showMoment(r.ctx, { kind: 'blessing', title: 'Gale step' });
    expect(momentCount(r.ctx)).toBe(3);
    expect(momentShowing(r.ctx)).toBe('small');
    expect(small(r)?.textContent).toContain('Sawmill');
    expect(host(r)).toBeNull();

    vi.advanceTimersByTime(SMALL_MS + SMALL_OUT_MS);
    expect(await settled(a)).toBe(true);
    expect(small(r)).toBeNull();
    expect(momentShowing(r.ctx)).toBe('medium');
    expect(r.root.querySelectorAll('.hw-moment')).toHaveLength(1);
    expect(host(r)?.textContent).toContain('Ash staff');
    expect(await settled(b)).toBe(false);

    vi.advanceTimersByTime(GUARD_MS);
    key('Enter');
    vi.advanceTimersByTime(OUT_MS);
    expect(await settled(b)).toBe(true);
    expect(r.root.querySelectorAll('.hw-moment')).toHaveLength(1);
    expect(host(r)?.textContent).toContain('Gale step');
    expect(momentShowing(r.ctx)).toBe('large');
    expect(await settled(c)).toBe(false);

    vi.advanceTimersByTime(GUARD_MS);
    key('Enter');
    vi.advanceTimersByTime(OUT_MS);
    expect(await settled(c)).toBe(true);
    expect(momentCount(r.ctx)).toBe(0);
    expect(momentShowing(r.ctx)).toBeNull();
  });

  it('clearMoments drops the one showing and every one waiting, and resolves them all', async () => {
    const r = rig();
    const all = [
      showMoment(r.ctx, GEAR),
      showMoment(r.ctx, { kind: 'building', title: 'Sawmill' }),
      showMoment(r.ctx, { kind: 'keeper', title: 'Twigjack' }),
    ];
    clearMoments(r.ctx);
    for (const p of all) expect(await settled(p)).toBe(true);
    expect(host(r)).toBeNull();
    expect(small(r)).toBeNull();
    expect(momentCount(r.ctx)).toBe(0);
    expect(r.stack.hasModal).toBe(false);
    expect(r.root.hasAttribute('data-hw-moment')).toBe(false);
    // And the next one asked for shows as usual.
    void showMoment(r.ctx, GEAR);
    expect(host(r)).not.toBeNull();
  });

  it('a panel stack cleared from outside ends the moment and moves the queue on', async () => {
    const r = rig();
    const a = showMoment(r.ctx, GEAR);
    void showMoment(r.ctx, { kind: 'keeper', title: 'Twigjack' });
    r.stack.clear();
    expect(await settled(a)).toBe(true);
    expect(host(r)?.textContent).toContain('Twigjack');
  });
});

describe('the input guard', () => {
  it('takes no key, tap, button or pad press until the guard is down', async () => {
    const r = rig();
    const p = showMoment(r.ctx, GEAR);
    expect(take(r).disabled).toBe(true);
    vi.advanceTimersByTime(GUARD_MS - 1);
    for (const code of ['Enter', 'Space', 'KeyE', 'Escape', 'Backspace']) {
      expect(key(code).defaultPrevented).toBe(true);
    }
    const h = host(r) as HTMLElement;
    h.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    h.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    take(r).click();
    r.pad.buttons[0] = { pressed: true };
    r.frame();
    r.pad.buttons[0] = { pressed: false };
    r.frame();
    expect(host(r)).toBe(h);
    expect(h.dataset.state).toBeUndefined();
    expect(h.hasAttribute('data-armed')).toBe(false);
    expect(await settled(p)).toBe(false);
    expect(r.sounds).not.toContain('confirm');
  });

  it('arms after the guard: the button comes alive and takes focus', () => {
    const r = rig();
    void showMoment(r.ctx, GEAR);
    vi.advanceTimersByTime(GUARD_MS);
    expect(host(r)?.hasAttribute('data-armed')).toBe(true);
    expect(take(r).disabled).toBe(false);
    expect(document.activeElement).toBe(take(r));
    expect(take(r).textContent).toContain('Take it');
    expect(take(r).querySelector('.hw-keys')?.getAttribute('data-act')).toBe('confirm');
  });

  it('a key held from before repeats and does not let go; a new press does', async () => {
    const r = rig();
    const p = showMoment(r.ctx, GEAR);
    vi.advanceTimersByTime(GUARD_MS);
    key('Space', true);
    key('Enter', true);
    expect(host(r)?.dataset.state).toBeUndefined();
    key('Space');
    expect(host(r)?.dataset.state).toBe('out');
    expect(await settled(p)).toBe(false);
    vi.advanceTimersByTime(OUT_MS);
    expect(host(r)).toBeNull();
    expect(await settled(p)).toBe(true);
    expect(r.sounds.filter((s) => s === 'confirm')).toHaveLength(1);
  });

  it('a finger down before the guard and up after is not a press; a new tap is', () => {
    const r = rig();
    void showMoment(r.ctx, GEAR);
    const h = host(r) as HTMLElement;
    h.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    vi.advanceTimersByTime(GUARD_MS);
    h.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(h.dataset.state).toBeUndefined();
    h.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    h.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(h.dataset.state).toBe('out');
  });

  it('the focused button pressed by a pad or key (a click with no pointer) lets go', () => {
    const r = rig();
    void showMoment(r.ctx, GEAR);
    vi.advanceTimersByTime(GUARD_MS);
    take(r).click();
    expect(host(r)?.dataset.state).toBe('out');
  });

  it('a pad button held through the guard must come up first; then A or B lets go', () => {
    for (const button of [0, 1]) {
      const r = rig();
      void showMoment(r.ctx, GEAR);
      r.pad.buttons[button] = { pressed: true };
      r.frame();
      vi.advanceTimersByTime(GUARD_MS);
      r.frame();
      r.frame();
      expect(host(r)?.dataset.state).toBeUndefined();
      r.pad.buttons[button] = { pressed: false };
      r.frame();
      expect(host(r)?.dataset.state).toBeUndefined();
      r.pad.buttons[button] = { pressed: true };
      r.frame();
      expect(host(r)?.dataset.state).toBe('out');
    }
  });

  it('letting go twice is one letting go', async () => {
    const r = rig();
    const p = showMoment(r.ctx, GEAR);
    vi.advanceTimersByTime(GUARD_MS);
    key('Enter');
    key('Enter');
    take(r).click();
    vi.advanceTimersByTime(OUT_MS);
    expect(await settled(p)).toBe(true);
    expect(r.sounds.filter((s) => s === 'confirm')).toHaveLength(1);
    expect(momentCount(r.ctx)).toBe(0);
  });

  it('keys that are not its own pass through untouched', () => {
    const r = rig();
    void showMoment(r.ctx, GEAR);
    vi.advanceTimersByTime(GUARD_MS);
    expect(key('KeyJ').defaultPrevented).toBe(false);
    expect(host(r)?.dataset.state).toBeUndefined();
    expect(key('Tab').defaultPrevented).toBe(true);
  });
});

describe('the world behind it', () => {
  it('pauses by default: a modal on the stack that nothing but the moment can close', () => {
    const r = rig();
    void showMoment(r.ctx, GEAR);
    expect(r.stack.hasModal).toBe(true);
    expect(r.stack.pushed).toHaveLength(1);
    expect(r.stack.pushed[0]).toMatchObject({
      modal: true,
      dismissible: false,
      closeOnBackdrop: false,
      chrome: 'none',
      label: 'Ash staff',
    });
    expect(r.root.dataset.hwMoment).toBe('medium');
  });

  it('with pause off the scene runs on, and only the input is held', () => {
    const r = rig();
    const before = r.input.blocked;
    void showMoment(r.ctx, { ...GEAR, pause: false });
    expect(r.stack.hasModal).toBe(false);
    expect(r.stack.pushed).toHaveLength(0);
    expect(r.input.blocked()).toBe(true);
    expect(host(r)?.getAttribute('role')).toBe('dialog');
    expect(host(r)?.getAttribute('aria-label')).toBe('Ash staff');
    vi.advanceTimersByTime(GUARD_MS);
    key('Enter');
    // Held until it is gone, so the press that let go is not also a Strike.
    expect(r.input.blocked()).toBe(true);
    vi.advanceTimersByTime(OUT_MS);
    expect(r.input.blocked).toBe(before);
    expect(r.input.blocked()).toBe(false);
  });

  it('leaves nothing behind: no node, no listener, no frame loop, no mark on the root', () => {
    for (const pause of [true, false]) {
      const r = rig();
      const add = vi.spyOn(document, 'addEventListener');
      const remove = vi.spyOn(document, 'removeEventListener');
      void showMoment(r.ctx, { ...GEAR, pause });
      expect(r.frames.pending).toBe(1);
      vi.advanceTimersByTime(GUARD_MS);
      key('Enter');
      vi.advanceTimersByTime(OUT_MS);
      expect(r.root.querySelector('.hw-moment')).toBeNull();
      expect(r.panels.childElementCount).toBe(0);
      expect(r.root.hasAttribute('data-hw-moment')).toBe(false);
      expect(r.frames.pending).toBe(0);
      const added = add.mock.calls.filter(([type]) => type === 'keydown');
      const removed = remove.mock.calls.filter(([type]) => type === 'keydown');
      expect(added).toHaveLength(1);
      expect(removed).toHaveLength(1);
      expect(removed[0]?.[1]).toBe(added[0]?.[1]);
      expect(vi.getTimerCount()).toBe(0);
      // A key afterwards is nobody's.
      expect(key('Enter').defaultPrevented).toBe(false);
      add.mockRestore();
      remove.mockRestore();
    }
  });
});

describe('a small moment', () => {
  it('never blocks, never takes focus, hears no key, and goes on its own', async () => {
    const r = rig();
    const other = document.createElement('button');
    document.body.append(other);
    other.focus();
    const add = vi.spyOn(document, 'addEventListener');
    const p = showMoment(r.ctx, {
      kind: 'building',
      title: 'Sawmill',
      changes: ['Logs become planks here', 'A second line a flourish has no room for'],
    });
    const el = small(r) as HTMLElement;
    expect(el.getAttribute('role')).toBe('status');
    expect(el.querySelector('button')).toBeNull();
    expect(el.textContent).toBe('BuiltSawmillLogs become planks here');
    expect(document.activeElement).toBe(other);
    expect(r.stack.hasModal).toBe(false);
    expect(r.input.blocked()).toBe(false);
    expect(r.root.hasAttribute('data-hw-moment')).toBe(false);
    expect(add.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(0);
    expect(r.frames.pending).toBe(0);
    expect(key('Enter').defaultPrevented).toBe(false);
    add.mockRestore();

    vi.advanceTimersByTime(SMALL_MS);
    expect(el.dataset.state).toBe('out');
    expect(await settled(p)).toBe(false);
    vi.advanceTimersByTime(SMALL_OUT_MS);
    expect(small(r)).toBeNull();
    expect(await settled(p)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('less motion', () => {
  it('with motion: a burst, rays, a ring, motes and a number that counts', () => {
    const r = rig();
    void showMoment(r.ctx, GEAR);
    const h = host(r) as HTMLElement;
    expect(h.hasAttribute('data-reduced')).toBe(false);
    expect(h.querySelectorAll('.hw-moment-burst, .hw-moment-rays, .hw-moment-ring')).toHaveLength(
      3,
    );
    expect(h.querySelectorAll('.hw-moment-motes i')).toHaveLength(14);
    const roll = h.querySelector<HTMLElement>('.hw-moment-roll');
    expect(roll?.getAttribute('aria-hidden')).toBe('true');
    const num = h.querySelector<HTMLElement>('.hw-moment-num');
    expect(num?.style.getPropertyValue('--from')).toBe('10');
    expect(num?.style.getPropertyValue('--to')).toBe('14');
    // The words are whole from the first frame, whatever the count is showing.
    expect(h.querySelector('.hw-moment-changes li')?.textContent).toBe(
      'Strike hits for 14, was 10',
    );
  });

  it('with less motion: no burst, no motes, no counting, and the guard still holds', () => {
    const r = rig();
    r.settings.reducedMotion = true;
    void showMoment(r.ctx, GEAR);
    const h = host(r) as HTMLElement;
    expect(h.hasAttribute('data-reduced')).toBe(true);
    expect(
      h.querySelectorAll(
        '.hw-moment-burst, .hw-moment-rays, .hw-moment-ring, .hw-moment-motes, .hw-moment-roll',
      ),
    ).toHaveLength(0);
    expect(h.querySelector('.hw-moment-changes li')?.textContent).toBe(
      'Strike hits for 14, was 10',
    );
    vi.advanceTimersByTime(GUARD_MS - 1);
    key('Enter');
    expect(h.dataset.state).toBeUndefined();
    vi.advanceTimersByTime(1);
    key('Enter');
    expect(h.dataset.state).toBe('out');
  });

  it('a small moment with less motion has no burst either', () => {
    const r = rig();
    r.settings.reducedMotion = true;
    void showMoment(r.ctx, { kind: 'building', title: 'Sawmill' });
    expect(small(r)?.hasAttribute('data-reduced')).toBe(true);
    expect(small(r)?.querySelector('.hw-moment-burst')).toBeNull();
  });
});

describe('the fanfare', () => {
  it('plays the motif at the size of the moment, once', () => {
    const r = rig();
    void showMoment(r.ctx, { kind: 'building', title: 'Sawmill' });
    clearMoments(r.ctx);
    void showMoment(r.ctx, GEAR);
    clearMoments(r.ctx);
    void showMoment(r.ctx, { kind: 'warden', title: 'Warden Gale' });
    expect(r.sounds).toEqual(['gotSmall', 'gotMedium', 'gotLarge']);
  });

  it('plays the caller’s sound instead, or none', () => {
    const r = rig();
    void showMoment(r.ctx, { ...GEAR, sound: 'wardenFreed' });
    clearMoments(r.ctx);
    void showMoment(r.ctx, { ...GEAR, sound: null });
    expect(r.sounds).toEqual(['wardenFreed']);
  });

  it('a waiting moment is silent until its turn', () => {
    const r = rig();
    void showMoment(r.ctx, GEAR);
    void showMoment(r.ctx, { kind: 'blessing', title: 'Gale step' });
    expect(r.sounds).toEqual(['gotMedium']);
  });
});

describe('change lines', () => {
  it('says a plain line as given', () => {
    expect(changeRow('Opens the fens road', 0, false).textContent).toBe('Opens the fens road');
  });

  it('puts the new number where {n} is and the old one after', () => {
    const li = changeRow({ text: 'Room for {n} keepers', from: 2, to: 3 }, 1, false);
    expect(li.textContent).toBe('Room for 3 keepers, was 2');
    expect(li.style.getPropertyValue('--i')).toBe('1');
    expect(li.querySelector('.hw-moment-roll')).not.toBeNull();
  });

  it('a new thing has no old number and does not count', () => {
    const li = changeRow({ text: 'Ready again in {n} seconds', to: 6 }, 0, false);
    expect(li.textContent).toBe('Ready again in 6 seconds');
    expect(li.querySelector('.hw-moment-roll')).toBeNull();
  });

  it('a number that did not change, or is not whole, is said without counting', () => {
    expect(changeRow({ text: 'Guard {n}', from: 5, to: 5 }, 0, false).textContent).toBe('Guard 5');
    const li = changeRow({ text: 'Swings every {n} seconds', from: 0.8, to: 0.6 }, 0, false);
    expect(li.textContent).toBe('Swings every 0.6 seconds, was 0.8');
    expect(li.querySelector('.hw-moment-roll')).toBeNull();
  });

  it('without {n} the number goes at the end', () => {
    expect(changeRow({ text: 'Flames', from: 3, to: 4 }, 0, true).textContent).toBe(
      'Flames 4, was 3',
    );
  });

  it('shows at most three on a medium or large moment', () => {
    const r = rig();
    void showMoment(r.ctx, { ...GEAR, changes: ['One', 'Two', 'Three', 'Four'] });
    expect(host(r)?.querySelectorAll('.hw-moment-changes li')).toHaveLength(3);
  });
});

describe('the picture', () => {
  function fakeCanvas(): { canvas: HTMLCanvasElement; calls: string[] } {
    const calls: string[] = [];
    const g = new Proxy(
      {},
      {
        get: (_t, prop: string) => {
          if (prop === 'createRadialGradient') {
            return () => ({ addColorStop() {} });
          }
          return (..._args: unknown[]) => {
            calls.push(prop);
          };
        },
        set: () => true,
      },
    );
    const canvas = { width: 0, height: 0, getContext: () => g } as unknown as HTMLCanvasElement;
    return { canvas, calls };
  }

  it('draws an icon from the art module, large', () => {
    const { canvas, calls } = fakeCanvas();
    const asked: [string, number | undefined][] = [];
    const icon = { width: 64, height: 64 } as HTMLCanvasElement;
    const art = {
      icon(id: string, size?: number) {
        asked.push([id, size]);
        return icon;
      },
    };
    expect(paintMomentPicture(canvas, 'keeper:twigjack', art)).toBe(true);
    expect(asked).toEqual([['keeper:twigjack', 384]]);
    expect(canvas.width).toBe(384);
    expect(calls).toContain('drawImage');
  });

  it('runs a caller’s drawing with the size of the square', () => {
    const { canvas } = fakeCanvas();
    const draw = vi.fn();
    expect(paintMomentPicture(canvas, draw, null)).toBe(true);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw.mock.calls[0]?.[1]).toBe(384);
  });

  it('falls back to a gold spark with no picture or no art module', () => {
    for (const picture of [undefined, 'keeper:twigjack']) {
      const { canvas, calls } = fakeCanvas();
      expect(paintMomentPicture(canvas, picture, null)).toBe(false);
      expect(calls).toContain('fill');
      expect(calls).not.toContain('drawImage');
    }
  });

  it('a picture that throws does not hold the queue', () => {
    const r = rig();
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: unknown };
    const real = proto.getContext;
    proto.getContext = () => fakeCanvas().canvas.getContext('2d');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      void showMoment(r.ctx, {
        ...GEAR,
        picture: () => {
          throw new Error('no ink');
        },
      });
      expect(host(r)).not.toBeNull();
    } finally {
      proto.getContext = real;
      warn.mockRestore();
    }
  });
});
