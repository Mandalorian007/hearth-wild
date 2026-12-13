// @vitest-environment happy-dom
import type { ActionSource } from '@thunderclap-engine/engine/input';
import { createFixedClock } from '@thunderclap-engine/engine/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameCtx } from '../game/ctx';
import { installTouch, type TouchControls, touchCovers, touchKeepOut } from './touch';

/**
 * The touch layer on a stand-in for the game: an overlay root of 844x390 CSS px with the 16:9
 * picture letterboxed in it, a camera where one CSS px is one world px with (0, 0) at the
 * picture's centre, and a hearth HUD the test writes into.
 */
const W = 844;
const H = 390;
const FRAME = { left: 75, top: 0, right: 769, bottom: 390 };
const CX = (FRAME.left + FRAME.right) / 2;
const CY = H / 2;

interface Rig {
  ctx: GameCtx;
  controls: TouchControls;
  clock: ReturnType<typeof createFixedClock>;
  source: ActionSource;
  root: HTMLElement;
  hud: HTMLElement;
  panels: HTMLElement;
  screen: HTMLElement;
  stack: { hasModal: boolean };
  settings: Record<string, unknown>;
  frame(n?: number): void;
  setPrompt(text: string | null): Promise<void>;
  setScreen(name: string): Promise<void>;
}

const rigs: Rig[] = [];

function rect(l: number, t: number, w: number, h: number): DOMRect {
  return {
    left: l,
    top: t,
    width: w,
    height: h,
    right: l + w,
    bottom: t + h,
    x: l,
    y: t,
  } as DOMRect;
}

async function rig(move: 'float' | 'fixed' | 'tap'): Promise<Rig> {
  const root = document.createElement('div');
  root.className = 'tc-overlay';
  root.getBoundingClientRect = () => rect(0, 0, W, H);
  const layer = (name: string): HTMLElement => {
    const el = document.createElement('div');
    el.className = 'tc-layer';
    el.dataset.layer = name;
    root.append(el);
    return el;
  };
  const hud = layer('hud');
  const captions = layer('captions');
  const panels = layer('panels');
  document.body.append(root);
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () =>
    rect(FRAME.left, FRAME.top, FRAME.right - FRAME.left, FRAME.bottom - FRAME.top);
  const clock = createFixedClock(1000 / 60);
  const stack = { hasModal: false };
  const settings: Record<string, unknown> = {
    touchMove: move,
    touchLeft: false,
    touchOpacity: 90,
    touchHaptics: false,
  };
  let source: ActionSource | null = null;
  // The engine's input, as far as the hand goes: setting the device tells who listens.
  const heard: (() => void)[] = [];
  let device = 'touch';
  const input = {
    get lastDevice(): string {
      return device;
    },
    set lastDevice(d: string) {
      if (d === device) return;
      device = d;
      for (const fn of heard) fn();
    },
    on(_name: string, fn: () => void) {
      heard.push(fn);
      return () => {};
    },
    addActionSource(s: ActionSource) {
      source = s;
      return () => {};
    },
  };
  const ctx = {
    ui: { root, layers: { hud, captions, panels }, stack },
    input,
    clock,
    surface: {
      canvas,
      clientToLogical: (x: number, y: number, out: { x: number; y: number }) => {
        out.x = x;
        out.y = y;
        return out;
      },
      logicalToClient: (x: number, y: number, out: { x: number; y: number }) => {
        out.x = x;
        out.y = y;
        return out;
      },
    },
    camera: {
      screenToWorld: (x: number, y: number, out: { x: number; y: number; z: number }) => {
        out.x = x - CX;
        out.y = y - CY;
        out.z = 0;
        return out;
      },
      worldToScreen: (x: number, y: number, _z: number, out: { x: number; y: number }) => {
        out.x = x + CX;
        out.y = y + CY;
        return out;
      },
    },
    settings: { get: () => settings, onChange: () => () => {} },
    panels: { pause() {} },
    sfx() {},
  } as unknown as GameCtx;
  const screen = document.createElement('div');
  screen.className = 'hw-screen';
  screen.dataset.screen = 'hearth';
  screen.dataset.hero = '0,0';
  // A lit hearth: the fighting kit is in the hands, as on the road.
  screen.dataset.fight = '';
  hud.append(screen);
  const controls = installTouch(ctx);
  if (!source) throw new Error('no action source');
  const src = source as ActionSource;
  const r: Rig = {
    ctx,
    controls,
    clock,
    source: src,
    root,
    hud,
    panels,
    screen,
    stack,
    settings,
    frame(n = 1) {
      for (let i = 0; i < n; i++) {
        clock.step();
        src.update?.();
      }
    },
    async setPrompt(text) {
      const screen = r.screen;
      screen.replaceChildren();
      if (text !== null) {
        const chip = document.createElement('div');
        chip.className = 'hw-prompt';
        chip.innerHTML = `<span class="hw-keys"><kbd class="hw-key" data-for="touch" data-act="interact">Use</kbd></span><span>${text}</span>`;
        screen.append(chip);
      }
      await Promise.resolve();
      r.frame();
    },
    async setScreen(name) {
      // A new place is a new screen root, as the scenes build them.
      const next = document.createElement('div');
      next.className = 'hw-screen';
      next.dataset.screen = name;
      next.dataset.hero = '0,0';
      r.screen.replaceWith(next);
      r.screen = next;
      await Promise.resolve();
      r.frame();
    },
  };
  rigs.push(r);
  r.frame();
  return r;
}

afterEach(() => {
  for (const r of rigs.splice(0)) {
    r.controls.dispose();
    r.root.remove();
  }
});

let nextId = 1;
function finger(target: Element, x: number, y: number) {
  const id = nextId++;
  const fire = (type: string, at: Element, px: number, py: number): PointerEvent => {
    const e = new PointerEvent(type, {
      pointerId: id,
      pointerType: 'touch',
      clientX: px,
      clientY: py,
      bubbles: true,
      cancelable: true,
    });
    at.dispatchEvent(e);
    return e;
  };
  const down = fire('pointerdown', target, x, y);
  return {
    down,
    move: (px: number, py: number) => fire('pointermove', target, px, py),
    up: (px = x, py = y) => fire('pointerup', target, px, py),
  };
}

const pad = (r: Rig): HTMLElement => r.root.querySelector<HTMLElement>('.hw-touch-pad')!;
const useBtn = (r: Rig): HTMLElement =>
  r.root.querySelector<HTMLElement>('.hw-tb[data-touch="interact"]')!;
const moving = (r: Rig): number =>
  Math.hypot(
    r.source.value('moveRight') - r.source.value('moveLeft'),
    r.source.value('moveDown') - r.source.value('moveUp'),
  );
const spotOf = (el: HTMLElement): [number, number] => [
  Number.parseFloat(el.style.left),
  Number.parseFloat(el.style.top),
];

describe('the touch layer', () => {
  it('steps a tap walk on the game clock: while it stands still the walk never gives up', async () => {
    const r = await rig('tap');
    // The traveller never moves (a wall): a tap far off walks, stalls and gives up.
    const f = finger(pad(r), CX + 250, CY);
    f.up();
    r.frame();
    expect(moving(r)).toBeGreaterThan(0.5);
    // Frames with the clock stopped (the game paused): no time passes, no giving up.
    for (let i = 0; i < 300; i++) r.source.update?.();
    expect(moving(r)).toBeGreaterThan(0.5);
    // With game time passing it gives up, within two seconds, and says so.
    let frames = 0;
    while (moving(r) > 0 && frames < 120) {
      r.frame();
      frames++;
    }
    expect(moving(r)).toBe(0);
    expect(frames).toBeGreaterThan(10);
    expect(r.root.querySelector('.hw-touch-no')?.hasAttribute('hidden')).toBe(false);
  });

  it("keeps Use's place for a moment after it fades, then gives the ground back", async () => {
    const r = await rig('tap');
    await r.setPrompt('Open the store');
    expect(useBtn(r).hasAttribute('data-live')).toBe(true);
    const [ux, uy] = spotOf(useBtn(r));
    await r.setPrompt(null);
    expect(useBtn(r).hasAttribute('data-live')).toBe(false);
    // The thumb that was going for it lands there: no walk.
    const f = finger(pad(r), ux, uy);
    r.frame(10);
    expect(moving(r)).toBe(0);
    f.up();
    r.frame(60);
    expect(moving(r)).toBe(0);
    // Later it is ground like any other: Use stands out in the field, not in the corner.
    const g = finger(pad(r), ux, uy);
    r.frame(4);
    expect(moving(r)).toBeGreaterThan(0);
    g.up();
  });

  it('has the fighting buttons wherever the kit is, in the same places, and none where it is not', async () => {
    const r = await rig('fixed');
    const layer = r.root.querySelector<HTMLElement>('.hw-touch')!;
    const at = (name: string): string => {
      const b = r.root.querySelector<HTMLElement>(`.hw-tb[data-touch="${name}"]`)!;
      return `${b.style.left},${b.style.top}`;
    };
    const names = ['interact', 'strike', 'sidestep', 'eat'];
    expect(layer.hasAttribute('data-arms')).toBe(true);
    const home = names.map(at);
    const k = touchKeepOut(r.root)!;
    const box = { ...k.buttons };
    // An unlit hearth has no fighting: the buttons are absent and cover nothing.
    delete r.screen.dataset.fight;
    r.frame(2);
    expect(layer.hasAttribute('data-arms')).toBe(false);
    expect(k.buttons.right).toBe(0);
    expect(names.map(at)).toEqual(home);
    // The road: the same places, to the pixel.
    await r.setScreen('expedition');
    expect(layer.hasAttribute('data-arms')).toBe(true);
    expect(names.map(at)).toEqual(home);
    expect({ ...k.buttons }).toEqual(box);
    // A meadow has no fighting, and its offer stands where Use always does.
    await r.setScreen('befriend');
    expect(layer.hasAttribute('data-arms')).toBe(false);
    expect(names.map(at)).toEqual(home);
    // There the button says what it does, lit or not; anywhere else it is Use again.
    const use = r.root.querySelector<HTMLElement>('.hw-tb[data-touch="interact"]')!;
    r.frame(2);
    expect(use.textContent).toContain('Offer');
    expect(use.hasAttribute('data-live')).toBe(false);
    await r.setScreen('expedition');
    r.frame(2);
    expect(use.textContent).toContain('Use');
    expect(use.textContent).not.toContain('Offer');
  });

  it('dims the fighting buttons while a plan is in both hands', async () => {
    const r = await rig('fixed');
    const layer = r.root.querySelector<HTMLElement>('.hw-touch')!;
    expect(layer.hasAttribute('data-full')).toBe(false);
    r.screen.dataset.placing = 'nest';
    r.frame(2);
    expect(layer.hasAttribute('data-full')).toBe(true);
    r.screen.dataset.placing = '';
    r.frame(2);
    expect(layer.hasAttribute('data-full')).toBe(false);
  });

  it('holds Use for a finger on the thing at hand, and lets go without walking when it is used up', async () => {
    const r = await rig('tap');
    await r.setPrompt('Hold to pick berries');
    expect(useBtn(r).hasAttribute('data-live')).toBe(true);
    const f = finger(pad(r), CX + 30, CY + 10);
    r.frame();
    expect(r.source.value('interact')).toBe(1);
    expect(useBtn(r).hasAttribute('data-down')).toBe(true);
    expect(moving(r)).toBe(0);
    // The bush is bare: the prompt goes. The finger is still down and must not walk.
    await r.setPrompt(null);
    r.frame(30);
    expect(r.source.value('interact')).toBe(0);
    expect(moving(r)).toBe(0);
    f.move(CX + 200, CY + 80);
    r.frame(30);
    expect(moving(r)).toBe(0);
    f.up(CX + 200, CY + 80);
    r.frame(30);
    expect(moving(r)).toBe(0);
  });

  it('walks to a thing tapped from afar, and leaves a hold to the player', async () => {
    const r = await rig('tap');
    await r.setPrompt('Hold to pick berries');
    // The traveller is far from the tapped place; as it "arrives", the hero is moved there.
    const f = finger(pad(r), CX + 200, CY);
    f.up();
    r.frame();
    expect(moving(r)).toBeGreaterThan(0.5);
    r.screen.dataset.hero = '200,0';
    r.frame(5);
    expect(moving(r)).toBe(0);
    // A tap gathers nothing (D-033): Use waits for the player's own hold.
    r.frame(30);
    expect(r.source.value('interact')).toBe(0);
  });

  it('drops a held stick on a change of scene until the finger lifts', async () => {
    const r = await rig('float');
    const f = finger(pad(r), 200, 250);
    f.move(260, 250);
    r.frame();
    expect(r.source.value('moveRight')).toBeGreaterThan(0.5);
    await r.setScreen('befriend');
    r.frame();
    expect(moving(r)).toBe(0);
    f.move(270, 250);
    r.frame();
    expect(moving(r)).toBe(0);
    f.up();
    // A new touch moves again.
    const g = finger(pad(r), 200, 250);
    g.move(260, 250);
    r.frame();
    expect(r.source.value('moveRight')).toBeGreaterThan(0.5);
    g.up();
  });

  it('keeps a fixed stick inside the picture, and tells scenes what the controls cover', async () => {
    const r = await rig('fixed');
    const k = touchKeepOut(r.root)!;
    expect(k.shown).toBe(true);
    expect(k.stick.left).toBeGreaterThanOrEqual(FRAME.left + 14);
    expect(k.buttons.right).toBeLessThanOrEqual(W);
    expect(k.buttons.left).toBeGreaterThan(W / 2);
    // Use has a place of its own, outside the ring under the thumb, and it is kept clear too.
    expect(k.use.right).toBeLessThanOrEqual(k.buttons.right);
    expect(k.use.bottom).toBeLessThan(k.buttons.bottom);
    expect(
      touchCovers(r.root, (k.use.left + k.use.right) / 2, (k.use.top + k.use.bottom) / 2),
    ).toBe(true);
    expect(touchCovers(r.root, (k.stick.left + k.stick.right) / 2, k.stick.bottom - 4)).toBe(true);
    expect(touchCovers(r.root, CX, CY)).toBe(false);
    const css = (name: string): number => Number.parseFloat(r.root.style.getPropertyValue(name));
    expect(css('--hw-touch-left-w')).toBeCloseTo(k.stick.right - FRAME.left, 0);
    expect(css('--hw-touch-right-w')).toBeCloseTo(FRAME.right - k.buttons.left, 0);
    expect(css('--hw-touch-right-h')).toBeGreaterThan(100);
    // The buttons' corner is as tall as Use's place above them: what is lifted clear of the
    // corner (the road's arrow) is clear of Use too.
    expect(k.use.top).toBeLessThan(k.buttons.top);
    expect(css('--hw-touch-right-h')).toBeCloseTo(FRAME.bottom - k.use.top, 0);
    // A panel over the field: the hands hide and cover nothing.
    r.stack.hasModal = true;
    r.frame();
    expect(touchKeepOut(r.root)!.shown).toBe(false);
    expect(css('--hw-touch-right-w')).toBe(0);
    expect(touchCovers(r.root, (k.stick.left + k.stick.right) / 2, k.stick.bottom - 4)).toBe(false);
  });

  it('never takes a touch that starts on a panel', async () => {
    const r = await rig('float');
    const page = document.createElement('div');
    page.className = 'tc-panel';
    r.panels.append(page);
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    page.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(false);
    const field = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    pad(r).dispatchEvent(field);
    expect(field.defaultPrevented).toBe(true);
    // With a panel open the field below takes nothing, even a touch that reaches it.
    r.stack.hasModal = true;
    const f = finger(pad(r), 200, 250);
    expect(f.down.defaultPrevented).toBe(false);
    f.move(260, 250);
    r.frame();
    expect(moving(r)).toBe(0);
    f.up();
  });

  it('keeps the hand a press on a panel began with until its click, so no tab moves under it', async () => {
    const r = await rig('float');
    const tab = document.createElement('button');
    r.panels.append(tab);
    r.ctx.input.lastDevice = 'keyboard';
    expect(r.root.dataset.input).toBe('keys');
    // A finger comes down on a tab: the row is as the eye saw it until the click has its target.
    const f = finger(tab, 300, 60);
    expect(r.ctx.input.lastDevice).toBe('touch');
    expect(r.root.dataset.input).toBe('keys');
    f.up();
    expect(r.root.dataset.input).toBe('keys');
    let seen = '';
    tab.addEventListener('click', () => {
      seen = r.root.dataset.input ?? '';
    });
    tab.click();
    expect(seen).toBe('touch');
    expect(r.root.dataset.input).toBe('touch');

    // A press that never clicks (a scroll) changes hands a moment after the finger lifts.
    r.ctx.input.lastDevice = 'keyboard';
    expect(r.root.dataset.input).toBe('keys');
    vi.useFakeTimers();
    try {
      const g = finger(tab, 300, 60);
      g.up();
      expect(r.root.dataset.input).toBe('keys');
      vi.advanceTimersByTime(500);
      expect(r.root.dataset.input).toBe('touch');
    } finally {
      vi.useRealTimers();
    }

    // On the field nothing waits: a finger there is touch at once.
    r.ctx.input.lastDevice = 'keyboard';
    const h = finger(pad(r), 200, 250);
    expect(r.root.dataset.input).toBe('touch');
    h.up();
  });
});
