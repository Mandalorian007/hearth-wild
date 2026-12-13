/**
 * Touch play (ws/touch): a floating move stick on the left, the hands on the right, and a pause
 * button, as DOM over the canvas. They press the game's ordinary actions through the engine's
 * `input.addActionSource`, so no scene knows touch exists.
 *
 *   installTouch(ctx);        // once, in main.ts, after the game ctx is built
 *
 * What this module owns:
 * - `data-input` on the overlay root: `touch`, `pad` or `keys`, the device last used. The kit's
 *   glyphs and this sheet key on it. Touch is on from the start on a touch-only device, switches
 *   on at the first finger, and off at the first key, mouse press or pad button.
 * - The controls, shown only in touch mode, in a play scene (hearth, expedition, meadow), with no
 *   panel open. Menus, panels, the map and the story are DOM buttons already: they take taps.
 * - Prompts on touch: "Press" reads "Tap", and the Use button says what it will do.
 * - The "turn your device" page in portrait.
 *
 * Why DOM buttons and not canvas zones (`createTouchZones`): the canvas is letterboxed, so on a
 * phone a third of the thumb's reach is outside it; and a first finger on the canvas is also
 * mouse button 0, which is bound to strike. A pad under the HUD takes those touches instead.
 */

import type { ActionSource } from '@thunderclap-engine/engine/input';
import { isTouchOnly } from '@thunderclap-engine/engine/platform';
import { h } from '@thunderclap-engine/engine/ui';
import { line, registerLines } from '../content/lines';
import type { Action } from '../game/actions';
import type { GameCtx } from '../game/ctx';

/** This module's copy. Registered here so the touch layer needs no other workstream's file. */
export const TOUCH_LINES = {
  'touch.use': 'Use',
  'touch.strike': 'Strike',
  'touch.sidestep': 'Step',
  'touch.eat': 'Eat',
  'touch.plans': 'Plans',
  'touch.ledger': 'Ledger',
  'touch.pause': 'Pause',
  'touch.back': 'Back',
  'touch.move': 'your left thumb',
  'touch.hold': 'hold',
  'touch.blessing': 'Blessing {n}',
  'touch.word.press': 'Press',
  'touch.word.tap': 'Tap',
  'touch.turn.title': 'Turn your device',
  'touch.turn.body': 'Hearthwild is a wide book. Turn it on its side and your story goes on.',
  'touch.how.col': 'Touch',
  'touch.how.move': 'Drag anywhere on the left',
  'touch.how.blessings': 'Tap its picture',
  'touch.how.menus': 'Tap what you want. Tap outside a page to close it.',
} as const;

registerLines(TOUCH_LINES);

/** The buttons, in the order of their slots in `TouchState`. */
export const TOUCH_BUTTONS = [
  'interact',
  'strike',
  'sidestep',
  'eat',
  'blessing1',
  'blessing2',
  'blessing3',
  'blessing4',
  'pause',
] as const;

export type TouchButton = (typeof TOUCH_BUTTONS)[number];

/** Action → button slot. The Use button is also `confirm` (it sets a plan down). */
const SLOT: Readonly<Record<string, number>> = {
  interact: 0,
  confirm: 0,
  strike: 1,
  sidestep: 2,
  eat: 3,
  blessing1: 4,
  blessing2: 5,
  blessing3: 6,
  blessing4: 7,
  pause: 8,
};

const LABEL: Partial<Record<Action, keyof typeof TOUCH_LINES>> = {
  interact: 'touch.use',
  confirm: 'touch.use',
  strike: 'touch.strike',
  sidestep: 'touch.sidestep',
  eat: 'touch.eat',
  build: 'touch.plans',
  ledger: 'touch.ledger',
  pause: 'touch.pause',
  cancel: 'touch.back',
};

/**
 * What the player taps for an action, as they read it on the button ("Use", "Strike"; a
 * blessing is its slot number), or null when touch has no button for it (menus are tapped).
 */
export function touchLabel(action: Action): string | null {
  const blessing = /^blessing([1-4])$/.exec(action)?.[1];
  if (blessing) return blessing;
  const id = LABEL[action];
  return id ? line(id) : null;
}

/** The stick's reach in CSS px, and the fractions of it that read as nothing and as full tilt. */
export const STICK_RADIUS = 56;
const DEAD = 0.18;
const FULL = 0.85;

/**
 * A thumb offset from where it came down → a stick vector, length 0..1, into `out`. Inside the
 * dead zone it is zero; from there the length ramps to 1 at `FULL` of the radius and stays.
 */
export function stickVector(
  dx: number,
  dy: number,
  out: [number, number],
  radius = STICK_RADIUS,
): [number, number] {
  const len = Math.hypot(dx, dy);
  const u = len / radius;
  if (u <= DEAD) {
    out[0] = 0;
    out[1] = 0;
    return out;
  }
  const m = Math.min(1, (u - DEAD) / (FULL - DEAD));
  out[0] = (dx / len) * m;
  out[1] = (dy / len) * m;
  return out;
}

/**
 * The verb of a prompt for the Use button: "Hold Use to light the hearthstone" → "Light".
 * Null when the line has no "to <verb>" (the button then keeps its own name).
 */
export function promptVerb(text: string): string | null {
  const word = /\bto ([a-z]{2,9})\b/i.exec(text)?.[1];
  return word ? word[0]!.toUpperCase() + word.slice(1).toLowerCase() : null;
}

/** True when a prompt asks for a hold, not a tap. */
export function promptHolds(text: string): boolean {
  return /\bhold\b/i.test(text);
}

/**
 * What the fingers are doing, as the engine reads it once a frame. Pure: no DOM. A tap that
 * starts and ends between two frames still counts as one press (it is latched for a frame).
 */
export class TouchState implements ActionSource {
  private readonly down = new Uint8Array(TOUCH_BUTTONS.length);
  private readonly tapped = new Uint8Array(TOUCH_BUTTONS.length);
  private readonly latched = new Uint8Array(TOUCH_BUTTONS.length);
  private x = 0;
  private y = 0;

  press(slot: number): void {
    this.down[slot] = 1;
    this.tapped[slot] = 1;
  }

  release(slot: number): void {
    this.down[slot] = 0;
  }

  /** The stick, each axis -1..1 (right and down are positive). */
  setStick(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }

  /** Let go of everything (the controls were hidden, the page lost focus). */
  releaseAll(): void {
    this.down.fill(0);
    this.tapped.fill(0);
    this.latched.fill(0);
    this.x = 0;
    this.y = 0;
  }

  update(): void {
    this.latched.set(this.tapped);
    this.tapped.fill(0);
  }

  value(action: string): number {
    switch (action) {
      case 'moveLeft':
        return Math.max(-this.x, 0);
      case 'moveRight':
        return Math.max(this.x, 0);
      case 'moveUp':
        return Math.max(-this.y, 0);
      case 'moveDown':
        return Math.max(this.y, 0);
    }
    const slot = SLOT[action];
    return slot !== undefined && (this.down[slot] || this.latched[slot]) ? 1 : 0;
  }

  /** A finger came down since the last frame: a new press even if the action was still on. */
  fresh(action: string): boolean {
    const slot = SLOT[action];
    return slot !== undefined && this.latched[slot] === 1;
  }
}

export type InputMode = 'touch' | 'pad' | 'keys';

/** The glyph family for the engine's last-used device. */
export function inputMode(device: string): InputMode {
  if (device === 'touch' || device === 'pen') return 'touch';
  return device === 'gamepad' ? 'pad' : 'keys';
}

/** Scenes where the hands are on the field. Everything else is tapped as DOM. */
const PLAY_SCENES: readonly string[] = ['hearth', 'expedition', 'befriend'];

/** Where the pause button goes: in a letterbox bar when there is one, else under the HUD. */
export function pausePlace(
  view: { width: number; height: number },
  frame: { left: number; top: number; right: number; bottom: number },
  size = 48,
): { right: number; top: number } {
  const side = view.width - frame.right;
  const above = frame.top;
  const room = size + 12;
  if (side >= room) return { right: Math.round((side - size) / 2), top: Math.round(above + 10) };
  if (above >= room) return { right: 12, top: Math.round((above - size) / 2) };
  // No bars: below the chips in the top right corner of the page.
  return { right: 12, top: Math.round(above + (frame.bottom - frame.top) * 0.27) };
}

const CSS = /* css */ `
.tc-overlay .hw-touch-pad, .tc-overlay .hw-touch, .tc-overlay .hw-rotate {
  position: absolute; inset: 0; touch-action: none; -webkit-touch-callout: none;
  -webkit-user-select: none; user-select: none;
}
.tc-overlay .hw-touch-pad { pointer-events: auto; }
.tc-overlay .hw-touch { pointer-events: none; --t: clamp(48px, 13vmin, 72px); }
.tc-overlay .hw-touch-pad[hidden], .tc-overlay .hw-touch[hidden] { display: none; }

/* The stick: a quiet ring where the thumb rests, a gold one where it came down. */
.tc-overlay .hw-touch-stick {
  position: absolute; left: 0; top: 0; width: 112px; height: 112px; margin: -56px 0 0 -56px;
  box-sizing: border-box; border-radius: 50%; pointer-events: none;
  border: 3px solid rgba(255, 217, 131, 0.5); background: rgba(42, 33, 48, 0.22);
  transition: opacity 160ms ease-out;
}
.tc-overlay .hw-touch-stick[data-rest] { opacity: 0.6; border-style: dashed; }
.tc-overlay .hw-touch-knob {
  position: absolute; left: 50%; top: 50%; width: 48px; height: 48px; margin: -24px 0 0 -24px;
  box-sizing: border-box; border-radius: 50%; border: 3px solid var(--hw-ink);
  background: radial-gradient(circle at 40% 35%, var(--hw-glow), var(--hw-lantern) 75%);
  box-shadow: 0 0 14px rgba(255, 217, 131, 0.55);
}
.tc-overlay .hw-touch-pad[data-want] .hw-touch-knob { animation: hw-touch-want 1400ms ease-in-out infinite; }

/* The hands. Gold: they are yours. */
.tc-overlay .hw-tb {
  position: absolute; box-sizing: border-box; width: var(--t); height: var(--t); margin: 0; padding: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
  appearance: none; -webkit-appearance: none; pointer-events: auto; touch-action: none; cursor: pointer;
  border: 3px solid var(--hw-ink); border-radius: 50%; color: var(--hw-ink);
  background: radial-gradient(circle at 40% 30%, var(--hw-glow), var(--hw-lantern) 78%);
  box-shadow: 0 4px 0 var(--hw-ink), 0 0 0 2px rgba(255, 217, 131, 0.28);
  font-family: var(--tc-font-body); font-weight: 800; font-size: calc(var(--t) * 0.27); line-height: 1; letter-spacing: 0.01em;
  opacity: 0.94; -webkit-tap-highlight-color: transparent; overflow: hidden;
  transition: transform 60ms ease-out, opacity 160ms ease-out;
}
.tc-overlay .hw-tb[data-down] { transform: translateY(3px) scale(0.95); box-shadow: 0 1px 0 var(--hw-ink), 0 0 18px rgba(255, 217, 131, 0.9); }
.tc-overlay .hw-tb small { font-size: max(11px, 0.7em); font-weight: 700; opacity: 0.85; }
.tc-overlay .hw-tb small:empty { display: none; }
.tc-overlay .hw-tb[hidden] { display: none; }

.tc-overlay .hw-touch-hands { position: absolute; right: 14px; bottom: 14px; width: 0; height: 0; }
.tc-overlay .hw-tb[data-touch="strike"] { right: 0; bottom: 0; width: calc(var(--t) * 1.5); height: calc(var(--t) * 1.5); font-size: calc(var(--t) * 0.34); }
.tc-overlay .hw-tb[data-touch="sidestep"] { right: calc(var(--t) * 1.5 + 10px); bottom: 0; }
.tc-overlay .hw-tb[data-touch="interact"] {
  right: calc(var(--t) * 1.5 + 10px); bottom: calc(var(--t) + 10px);
  width: calc(var(--t) * 1.25); height: calc(var(--t) * 1.25); font-size: calc(var(--t) * 0.3);
}
.tc-overlay .hw-tb[data-touch="eat"] { right: calc(var(--t) * 0.25); bottom: calc(var(--t) * 1.5 + 10px); }
.tc-overlay .hw-touch-blessings {
  position: absolute; right: 0; bottom: calc(var(--t) * 2.5 + 20px);
  display: flex; gap: 8px; justify-content: flex-end; width: max-content;
}
.tc-overlay .hw-touch-blessings .hw-tb { position: relative; border-radius: 16px 18px 15px 19px; background: var(--hw-paper); --cd: 0; }
.tc-overlay .hw-touch-blessings .hw-tb img { width: 78%; height: 78%; display: block; pointer-events: none; }
.tc-overlay .hw-touch-blessings .hw-tb b {
  position: absolute; right: 2px; bottom: 1px; font-size: 11px; padding: 0 4px; border-radius: 8px;
  background: var(--hw-ink); color: var(--hw-glow);
}
.tc-overlay .hw-tb i.hw-tb-sweep {
  position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: conic-gradient(rgba(42, 33, 48, 0.72) calc(360deg * var(--cd, 0)), rgba(42, 33, 48, 0) 0);
}
.tc-overlay .hw-tb[data-state="ready"] { box-shadow: 0 4px 0 var(--hw-ink), 0 0 16px rgba(255, 217, 131, 0.75); }
.tc-overlay .hw-tb[data-state="active"] { box-shadow: 0 4px 0 var(--hw-ink), 0 0 0 4px var(--hw-glow); }
.tc-overlay .hw-tb[data-state="dimmed"] img { opacity: 0.4; filter: grayscale(1); }
.tc-overlay .hw-tb[data-off] { opacity: 0.45; }

/* Use: quiet until something is in reach, then it says what it will do. */
.tc-overlay .hw-tb[data-touch="interact"]:not([data-live]) { opacity: 0.5; box-shadow: 0 4px 0 var(--hw-ink); }
.tc-overlay .hw-tb[data-touch="interact"][data-live] { box-shadow: 0 4px 0 var(--hw-ink), 0 0 20px rgba(255, 217, 131, 0.9); }
.tc-overlay .hw-touch[data-want="strike"] .hw-tb[data-touch="strike"],
.tc-overlay .hw-touch[data-want="sidestep"] .hw-tb[data-touch="sidestep"],
.tc-overlay .hw-touch[data-want="eat"] .hw-tb[data-touch="eat"],
.tc-overlay .hw-touch[data-want="interact"] .hw-tb[data-touch="interact"] { animation: hw-touch-want 1400ms ease-in-out infinite; }
@keyframes hw-touch-want {
  0%, 100% { box-shadow: 0 4px 0 var(--hw-ink), 0 0 0 rgba(255, 217, 131, 0); }
  50% { box-shadow: 0 4px 0 var(--hw-ink), 0 0 26px 6px rgba(255, 217, 131, 0.95); }
}

/* Which hands each place has. */
.tc-overlay .hw-touch:not([data-scene="expedition"]) .hw-tb[data-touch="sidestep"],
.tc-overlay .hw-touch:not([data-scene="expedition"]) .hw-tb[data-touch="eat"],
.tc-overlay .hw-touch:not([data-scene="expedition"]) .hw-touch-blessings,
.tc-overlay .hw-touch[data-scene="befriend"] .hw-tb[data-touch="strike"] { display: none; }
.tc-overlay .hw-touch[data-scene="befriend"] .hw-tb[data-touch="interact"] {
  right: 0; bottom: 0; width: calc(var(--t) * 1.5); height: calc(var(--t) * 1.5); font-size: calc(var(--t) * 0.34);
}

/* Pause: two bars, where the page leaves room. */
.tc-overlay .hw-tb[data-touch="pause"] { width: 48px; height: 48px; flex-direction: row; gap: 6px; background: var(--hw-paper); opacity: 0.9; }
.tc-overlay .hw-tb[data-touch="pause"] i { width: 6px; height: 18px; border-radius: 2px; background: var(--hw-ink); }

/* The scenes' HUD under a thumb (their sheets are theirs; these rules only apply on touch). */
.tc-overlay[data-input="touch"] .hwx-bar { display: none; }
.tc-overlay[data-input="touch"] .hw-hearth-bar { left: 50%; bottom: 6px; transform: translateX(-50%); gap: 10px; }
.tc-overlay[data-input="touch"] .hw-hearth-bar .tc-button { min-height: 48px; min-width: 76px; padding: 4px 16px; font-size: max(14px, calc(26 * var(--tc-unit, 1px))); }
/* Map stops are drawn small on a phone: give each a finger-sized place to land. */
.tc-overlay[data-input="touch"] .hw-stop::before { content: ''; position: absolute; inset: -10px; border-radius: 50%; }
.tc-overlay[data-input="touch"] .hw-hearth-pack { right: auto; bottom: auto; left: calc(28 * var(--tc-unit, 1px)); top: 46%; }
.tc-overlay[data-input="touch"] .hw-screen .tc-button { min-height: min(var(--tc-tap-min, 44px), 44px); }
.tc-overlay[data-input="touch"] .tc-button .hw-keys { display: none; }

/* A phone lays panels out in CSS px, but the pages are drawn in design px (1920 wide): at one
   CSS px each a page is twice the height of the phone. Scale the page to the phone instead. */
.tc-overlay[data-units="css"][data-form-factor] > .tc-layer:is([data-layer="panels"], [data-layer="toasts"]) {
  --tc-unit: clamp(0.55px, calc(100vh / 700), 1px);
}
.tc-overlay[data-units="css"][data-form-factor] .tc-layer[data-layer="panels"] .tc-panel {
  box-sizing: border-box; max-width: calc(100vw - 16px); min-width: 0; overscroll-behavior: contain;
}

/* Portrait: one gentle page. */
.tc-overlay .hw-rotate {
  display: none; pointer-events: auto; flex-direction: column; align-items: center; justify-content: center;
  gap: 18px; padding: 24px; box-sizing: border-box; text-align: center;
  background: radial-gradient(circle at 50% 38%, #4a3f5e 0%, #2a2433 70%); color: var(--hw-text);
}
.tc-overlay .hw-rotate h2 { margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 30px; color: var(--hw-glow); }
.tc-overlay .hw-rotate p { margin: 0; max-width: 300px; font-family: var(--tc-font-body); font-size: 17px; line-height: 1.35; }
.tc-overlay .hw-rotate-book {
  width: 56px; height: 92px; box-sizing: border-box; border: 4px solid var(--hw-glow); border-radius: 12px;
  box-shadow: 0 0 24px rgba(255, 217, 131, 0.45); position: relative; animation: hw-rotate 2600ms ease-in-out infinite;
}
.tc-overlay .hw-rotate-book::after {
  content: ''; position: absolute; left: 50%; bottom: 6px; width: 16px; height: 4px; margin-left: -8px;
  border-radius: 2px; background: var(--hw-glow);
}
@keyframes hw-rotate { 0%, 25% { transform: rotate(0deg); } 60%, 100% { transform: rotate(90deg); } }
@media (orientation: portrait) {
  .tc-overlay[data-input="touch"] .hw-rotate { display: flex; }
}
@media (orientation: portrait) and (pointer: coarse) {
  .tc-overlay .hw-rotate { display: flex; }
}
.tc-overlay[data-reduced-motion] .hw-rotate-book { animation: none; transform: rotate(90deg); }
.tc-overlay[data-reduced-motion] .hw-tb, .tc-overlay[data-reduced-motion] .hw-touch-knob { animation: none !important; }
`;

let styled: WeakSet<Document> | undefined;

function ensureTouchStyles(doc: Document): void {
  styled ??= new WeakSet();
  if (styled.has(doc)) return;
  styled.add(doc);
  const el = doc.createElement('style');
  el.dataset.hw = 'touch';
  el.textContent = CSS;
  doc.head.append(el);
}

export interface TouchControls {
  readonly state: TouchState;
  dispose(): void;
}

interface BlessingButton {
  el: HTMLButtonElement;
  img: HTMLImageElement;
  sweep: HTMLElement;
  from: HTMLElement | null;
  state: string;
  cd: string;
}

/** Build the touch layer on the overlay and feed it into the game's input. */
export function installTouch(ctx: GameCtx): TouchControls {
  const { ui, input } = ctx;
  const root = ui.root;
  const doc = root.ownerDocument;
  const hud = ui.layers.hud;
  ensureTouchStyles(doc);

  const state = new TouchState();
  const offs: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(
    el: EventTarget,
    type: K | string,
    fn: (e: never) => void,
    opts?: AddEventListenerOptions | boolean,
  ): void => {
    el.addEventListener(type, fn as EventListener, opts);
    offs.push(() => el.removeEventListener(type, fn as EventListener, opts));
  };

  // ---- elements ----
  const knob = h('i', { class: 'hw-touch-knob' });
  const stick = h('div', { class: 'hw-touch-stick', 'data-rest': '', 'aria-hidden': 'true' }, knob);
  const pad = h('div', { class: 'hw-touch-pad', hidden: '' }, stick);

  const buttons: HTMLButtonElement[] = [];
  const make = (id: TouchButton, label: string, ...kids: (Node | string)[]): HTMLButtonElement => {
    const el = h(
      'button',
      { class: 'hw-tb', type: 'button', tabindex: '-1', 'data-touch': id, 'aria-label': label },
      ...kids,
    ) as HTMLButtonElement;
    buttons[SLOT[id]!] = el;
    return el;
  };
  // "hold" above, the button's name, and under it what it will do here ("open", "gather").
  const useHold = h('small');
  const useVerb = h('small');
  const use = make('interact', line('touch.use'), useHold, line('touch.use'), useVerb);
  const strike = make('strike', line('touch.strike'), line('touch.strike'));
  const sidestepSweep = h('i', { class: 'hw-tb-sweep' });
  const sidestep = make('sidestep', line('touch.sidestep'), line('touch.sidestep'), sidestepSweep);
  const eat = make('eat', line('touch.eat'), line('touch.eat'));
  const blessings: BlessingButton[] = [];
  const blessingRow = h('div', { class: 'hw-touch-blessings' });
  for (let i = 0; i < 4; i++) {
    const img = h('img', { alt: '' }) as HTMLImageElement;
    const sweep = h('i', { class: 'hw-tb-sweep' });
    const el = make(
      TOUCH_BUTTONS[4 + i]!,
      line('touch.blessing', { n: i + 1 }),
      img,
      sweep,
      h('b', null, String(i + 1)),
    );
    el.hidden = true;
    blessings.push({ el, img, sweep, from: null, state: '', cd: '' });
    blessingRow.append(el);
  }
  const pause = make('pause', line('touch.pause'), h('i'), h('i'));
  const hands = h('div', { class: 'hw-touch-hands' }, blessingRow, eat, use, sidestep, strike);
  const layer = h('div', { class: 'hw-touch', hidden: '' }, pause, hands);

  const turn = h(
    'div',
    { class: 'hw-rotate', role: 'status' },
    h('div', { class: 'hw-rotate-book', 'aria-hidden': 'true' }),
    h('h2', null, line('touch.turn.title')),
    h('p', null, line('touch.turn.body')),
  );

  // The pad sits under the HUD (its buttons stay tappable); the hands sit over it, under panels.
  hud.before(pad);
  (ui.layers.captions ?? hud).after(layer);
  root.append(turn);

  // ---- mode ----
  let mode: InputMode = 'keys';
  let shown = false;
  let scene = '';
  let dirty = true;
  let frame = 0;
  let screenEl: HTMLElement | null = null;
  let eatFrom: HTMLElement | null = null;
  let stepFrom: HTMLElement | null = null;
  let stepCd = '';
  let eatOff = false;

  const press = line('touch.word.press');
  const tap = line('touch.word.tap');

  const swapWord = (el: Element, from: string, to: string): boolean => {
    let changed = false;
    for (const node of el.childNodes) {
      if (node.nodeType === 1 && (node as Element).classList.contains('hw-keys')) continue;
      const text = node.textContent ?? '';
      if (node.nodeType === 3 || (node.nodeType === 1 && node.childNodes.length <= 1)) {
        if (text === from || text.startsWith(`${from} `)) {
          node.textContent = to + text.slice(from.length);
          changed = true;
        }
      }
    }
    return changed;
  };

  /** Undo "Tap" on prompts a scene will not rebuild (it caches them by their text). */
  const untap = (): void => {
    for (const el of hud.querySelectorAll('[data-hw-tap]')) {
      swapWord(el, tap, press);
      el.removeAttribute('data-hw-tap');
    }
  };

  const syncMode = (): void => {
    const next = inputMode(input.lastDevice);
    if (next === mode && root.dataset.input === next) return;
    mode = next;
    root.dataset.input = next;
    if (next !== 'touch') untap();
    dirty = true;
  };
  offs.push(input.on('device', syncMode));

  // A finger anywhere (a menu button, a panel) is touch; a mouse press anywhere is not.
  on(
    doc,
    'pointerdown',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') input.lastDevice = 'touch';
      else if (e.pointerType === 'mouse') input.lastDevice = 'mouse';
    },
    true,
  );
  // No long-press menu and no pinch while a finger is the hand in use.
  on(doc, 'contextmenu', (e: Event) => {
    if (mode === 'touch') e.preventDefault();
  });
  on(doc, 'gesturestart', (e: Event) => e.preventDefault());
  if (isTouchOnly()) input.lastDevice = 'touch';
  syncMode();

  // ---- buttons ----
  const letGo = (slot: number): void => {
    const el = buttons[slot]!;
    if (!('down' in el.dataset)) return;
    delete el.dataset.down;
    state.release(slot);
  };
  for (let slot = 0; slot < buttons.length; slot++) {
    const el = buttons[slot]!;
    on(el, 'pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      if ('down' in el.dataset) return;
      el.dataset.down = '';
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // A pointer that is already gone: the release below still runs on its pointerup.
      }
      state.press(slot);
    });
    const up = (): void => letGo(slot);
    on(el, 'pointerup', up);
    on(el, 'pointercancel', up);
    on(el, 'lostpointercapture', up);
  }

  // ---- stick ----
  let stickId = -1;
  let ox = 0;
  let oy = 0;
  let restX = 0;
  let restY = 0;
  const vec: [number, number] = [0, 0];
  const placeStick = (x: number, y: number): void => {
    stick.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  const placeKnob = (dx: number, dy: number): void => {
    knob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
  };
  const restStick = (): void => {
    stickId = -1;
    state.setStick(0, 0);
    stick.dataset.rest = '';
    placeStick(restX, restY);
    placeKnob(0, 0);
  };
  on(pad, 'pointerdown', (e: PointerEvent) => {
    e.preventDefault();
    if (stickId !== -1) return;
    const box = pad.getBoundingClientRect();
    // The left half walks. The rest of the field is quiet: the hands are the buttons.
    if (e.clientX - box.left > box.width * 0.5) return;
    stickId = e.pointerId;
    ox = e.clientX - box.left;
    oy = e.clientY - box.top;
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {
      // As above.
    }
    delete stick.dataset.rest;
    placeStick(ox, oy);
    placeKnob(0, 0);
  });
  on(pad, 'pointermove', (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    const box = pad.getBoundingClientRect();
    let dx = e.clientX - box.left - ox;
    let dy = e.clientY - box.top - oy;
    const len = Math.hypot(dx, dy);
    if (len > STICK_RADIUS) {
      dx = (dx / len) * STICK_RADIUS;
      dy = (dy / len) * STICK_RADIUS;
    }
    stickVector(dx, dy, vec);
    state.setStick(vec[0], vec[1]);
    placeKnob(dx, dy);
  });
  const stickUp = (e: PointerEvent): void => {
    if (e.pointerId === stickId) restStick();
  };
  on(pad, 'pointerup', stickUp);
  on(pad, 'pointercancel', stickUp);
  on(pad, 'lostpointercapture', stickUp);

  // ---- layout ----
  const layout = (): void => {
    const view = root.getBoundingClientRect();
    const canvas = ctx.surface.canvas.getBoundingClientRect();
    const at = pausePlace(
      { width: view.width, height: view.height },
      {
        left: canvas.left - view.left,
        top: canvas.top - view.top,
        right: canvas.right - view.left,
        bottom: canvas.bottom - view.top,
      },
    );
    pause.style.right = `${at.right}px`;
    pause.style.top = `${at.top}px`;
    restX = 14 + STICK_RADIUS + 18;
    restY = view.height - 14 - STICK_RADIUS - 10;
    if (stickId === -1) placeStick(restX, restY);
  };
  const resize = new ResizeObserver(layout);
  resize.observe(root);
  resize.observe(ctx.surface.canvas);
  offs.push(() => resize.disconnect());
  layout();

  // Portrait in the middle of play: pause, so the story waits behind the page.
  const portrait = doc.defaultView?.matchMedia?.('(orientation: portrait)');
  if (portrait) {
    on(portrait, 'change', () => {
      if (portrait.matches && shown) ctx.panels.pause();
    });
  }
  on(doc.defaultView ?? doc, 'blur', () => {
    state.releaseAll();
    for (let slot = 0; slot < buttons.length; slot++) delete buttons[slot]!.dataset.down;
    restStick();
  });

  // ---- what the scene shows ----
  const watch = new MutationObserver(() => {
    dirty = true;
  });
  watch.observe(hud, { childList: true, subtree: true, characterData: true });
  offs.push(() => watch.disconnect());

  const setUse = (verb: string, hold: boolean, live: boolean): void => {
    const top = hold ? line('touch.hold') : '';
    if (useHold.textContent !== top) useHold.textContent = top;
    if (useVerb.textContent !== verb) useVerb.textContent = verb;
    use.toggleAttribute('data-live', live);
  };

  /** A prompt chip as a sentence: its words and the touch glyph, spaced. */
  const chipText = (chip: Element): string => {
    let text = '';
    for (const node of chip.childNodes) {
      const part =
        node.nodeType === 1 && (node as Element).classList.contains('hw-keys')
          ? ((node as Element).querySelector('[data-for="touch"]')?.textContent ?? '')
          : (node.textContent ?? '');
      text += `${part} `;
    }
    return text;
  };

  const useName = line('touch.use');
  const asksUse = new RegExp(`\\b${useName}\\b`);

  /** Read the scene's HUD: which place this is, what is carried, what the prompt asks for. */
  const rescan = (): void => {
    const el = hud.querySelector<HTMLElement>(':scope > .hw-screen:last-of-type');
    screenEl = el;
    const name = el?.dataset.screen ?? '';
    if (name !== scene) {
      scene = name;
      layer.dataset.scene = name;
    }
    eatFrom = null;
    stepFrom = null;
    for (const b of blessings) b.from = null;
    let want = '';
    let word = '';
    let hold = false;
    let live = false;
    if (el && PLAY_SCENES.includes(name)) {
      if (name === 'expedition') {
        eatFrom = el.querySelector<HTMLElement>('.hwx-pack .hw-keys');
        stepFrom = el.querySelector<HTMLElement>('.hwx-slot[data-act="sidestep"]');
        for (const slot of el.querySelectorAll<HTMLElement>('.hwx-slot[data-blessing]')) {
          const b = blessings[Number(slot.dataset.slot)];
          if (!b) continue;
          b.from = slot;
          const src = slot.querySelector('img')?.getAttribute('src') ?? '';
          if (b.img.getAttribute('src') !== src) b.img.setAttribute('src', src);
          const title = slot.getAttribute('aria-label');
          if (title && b.el.getAttribute('aria-label') !== title) {
            b.el.setAttribute('aria-label', title);
          }
        }
      }
      if (mode === 'touch') {
        // The walk glyph is the hearth's own: give it a touch reading.
        for (const keys of el.querySelectorAll<HTMLElement>('.hw-keys')) {
          if (keys.querySelector('[data-for="touch"]')) continue;
          if (keys.querySelector('[data-for="keys"]')?.textContent !== 'W A S D') continue;
          keys.append(
            h(
              'kbd',
              { class: 'hw-key', 'data-for': 'touch', 'data-act': 'move' },
              line('touch.move'),
            ),
          );
        }
        for (const chip of el.querySelectorAll<HTMLElement>('.hw-prompt, .hwx-prompt .hw-chip')) {
          if (chip.hidden) continue;
          if (swapWord(chip, press, tap)) chip.dataset.hwTap = '';
          const glyph = chip.querySelector<HTMLElement>('.hw-key[data-for="touch"]');
          const act = glyph?.dataset.act ?? '';
          const text = chipText(chip);
          if (act === 'interact' || act === 'confirm' || (!glyph && asksUse.test(text))) {
            live = true;
            hold = promptHolds(text);
            word = promptVerb(text)?.toLowerCase() ?? '';
            want = 'interact';
          } else if (act) want = act;
          break;
        }
      }
    }
    for (const b of blessings) {
      const off = b.from === null;
      if (b.el.hidden !== off) b.el.hidden = off;
    }
    setUse(word, hold, live);
    if ((layer.dataset.want ?? '') !== want) layer.dataset.want = want;
    pad.toggleAttribute('data-want', want === 'move');
  };

  /** Cooldowns and what is in the pack, copied from the scene's own HUD. */
  const mirror = (): void => {
    for (let i = 0; i < blessings.length; i++) {
      const b = blessings[i]!;
      const from = b.from;
      if (!from) continue;
      const st = from.dataset.state ?? '';
      if (st !== b.state) {
        b.state = st;
        b.el.dataset.state = st;
      }
      const cd = from.style.getPropertyValue('--cd');
      if (cd !== b.cd) {
        b.cd = cd;
        b.el.style.setProperty('--cd', cd || '0');
      }
    }
    if (stepFrom) {
      const cd = stepFrom.style.getPropertyValue('--cd');
      if (cd !== stepCd) {
        stepCd = cd;
        sidestep.style.setProperty('--cd', cd || '0');
      }
    }
    const off = eatFrom?.hasAttribute('data-hide') ?? false;
    if (off !== eatOff) {
      eatOff = off;
      eat.toggleAttribute('data-off', off);
    }
  };

  const show = (next: boolean): void => {
    shown = next;
    pad.hidden = !next;
    layer.hidden = !next;
    if (!next) {
      state.releaseAll();
      for (let slot = 0; slot < buttons.length; slot++) delete buttons[slot]!.dataset.down;
      restStick();
    }
  };

  // The engine calls this once a frame, before it reads the actions.
  const source: ActionSource = {
    update() {
      state.update();
      if (dirty) {
        dirty = false;
        rescan();
      }
      const next =
        mode === 'touch' && screenEl !== null && PLAY_SCENES.includes(scene) && !ui.stack.hasModal;
      if (next !== shown) show(next);
      if (shown && (++frame & 3) === 0) mirror();
    },
    value: (action) => (shown ? state.value(action) : 0),
    fresh: (action) => shown && state.fresh(action),
  };
  offs.push(input.addActionSource(source));

  return {
    state,
    dispose() {
      for (const off of offs) off();
      untap();
      pad.remove();
      layer.remove();
      turn.remove();
      delete root.dataset.input;
    },
  };
}
