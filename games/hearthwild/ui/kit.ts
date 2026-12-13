/**
 * The parchment UI kit (contract C6): small DOM widgets every scene shares, styled by
 * `ui/styles.ts`. All text comes in as strings (use `line(id)`); nothing here fetches anything.
 *
 *   const screen = mountScreen(ctx, 'my-scene');          // full-frame root on the HUD layer
 *   screen.element.append(note('Title', 'Body'), promptChip(ctx, 'interact', 'Light the fire'));
 *   …
 *   screen.dispose();                                      // in the scene's exit()
 */

import {
  h,
  type PanelHandle,
  type PanelOptions,
  type ToastTone,
  button as tcButton,
} from '@thunderclap-engine/engine/ui';
import { line } from '../content/lines';
import type { Action } from '../game/actions';
import type { GameCtx } from '../game/ctx';
import { inputMode, touchLabel, touchWords } from './touch';

export type ChipTone = 'parchment' | 'dusk' | 'lantern' | 'sage';

/** A small parchment label. */
export function chip(text: string | Node, tone: ChipTone = 'parchment'): HTMLElement {
  const el = h('div', { class: 'hw-chip' }, text);
  if (tone !== 'parchment') el.dataset.tone = tone;
  return el;
}

/** A parchment note: an optional display-face title over body paragraphs or nodes. */
export function note(title: string | null, ...body: (string | Node)[]): HTMLElement {
  return h(
    'div',
    { class: 'hw-note' },
    ...(title ? [h('h3', null, title)] : []),
    ...body.map((b) => (typeof b === 'string' ? h('p', null, b) : b)),
  );
}

export interface ButtonOptions {
  variant?: 'default' | 'primary' | 'ghost';
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
}

/** A parchment button. Clicks play the UI confirm sound when the audio module is present. */
export function button(
  ctx: GameCtx,
  label: string,
  onClick: () => void,
  opts: ButtonOptions = {},
): HTMLButtonElement {
  return tcButton(
    label,
    () => {
      ctx.sfx('confirm');
      onClick();
    },
    opts,
  );
}

/**
 * The key or button for an action. Holds the keyboard, the gamepad and the touch glyph; CSS shows
 * the one for the device used last (`data-device` and `data-input` on the overlay root), so it
 * never needs disposing.
 */
export function keyGlyph(ctx: GameCtx, action: Action): HTMLElement {
  // On touch there are no key names: a blessing's button is its picture (a "1" badge would read
  // as a key). Confirm keeps its glyph: the touch layer reads it to light the Use button for a
  // prompt (placing a plan); the story's page turn hides it in CSS (ui/styles.ts).
  const tapped = action.startsWith('blessing') ? null : touchLabel(action);
  const el = glyphPair(keyboardLabel(ctx, action), padLabel(ctx, action), tapped);
  const touch = el.querySelector<HTMLElement>('[data-for="touch"]');
  if (touch) touch.dataset.act = action;
  // The pad's name for a button depends on the pad in hand (A, Cross), which is only known
  // once it has been touched: `followPad` writes it in again then.
  const pad = el.querySelector<HTMLElement>('[data-for="pad"]');
  if (pad) pad.dataset.padAct = action;
  followPad(ctx);
  return el;
}

/**
 * Standard-layout gamepad button names, by button index, for a pad whose family is not known
 * (most such pads are laid out as an Xbox pad). A known family (Xbox, PlayStation, Nintendo)
 * comes named from the engine.
 */
const PAD_NAMES = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'Select',
  'Start',
  'L3',
  'R3',
  '↑',
  '↓',
  '←',
  '→',
];

const followed = new WeakSet<object>();

/**
 * Keep every pad glyph on the page true to the pad in hand. A glyph is made once, often before
 * any pad has been touched, when its family cannot be known; when the pad becomes the device in
 * use, each one is named again from the bindings in force. Set up once per game.
 */
function followPad(ctx: GameCtx): void {
  if (followed.has(ctx.input)) return;
  followed.add(ctx.input);
  ctx.input.on('device', (device) => {
    if (device !== 'gamepad') return;
    const glyphs = ctx.ui.root.querySelectorAll<HTMLElement>('.hw-key[data-pad-act]');
    for (const el of glyphs) {
      const label = padLabel(ctx, el.dataset.padAct as Action);
      if (label && el.textContent !== label) el.textContent = label;
    }
  });
}

/** The keyboard key bound to an action, as the player reads it ("E", "Space"), or null. */
export function keyboardLabel(ctx: GameCtx, action: Action): string | null {
  return ctx.input.glyphFor(action, 'keyboard')?.label ?? null;
}

/**
 * What the hand in use presses for an action when it is not a gamepad, as plain text: the
 * keyboard key ("E"), or on touch the name on the button ("Use"; a blessing is "tap its
 * picture"). Null when there is neither. The touch layer finds the Use button's prompts by that
 * word ("Hold Use to gather wood" lights Use as "Gather"), so it stays "Use" here.
 */
export function keyLabel(ctx: GameCtx, action: Action): string | null {
  if (inputMode(ctx.input.lastDevice) !== 'touch') return keyboardLabel(ctx, action);
  return touchWords(action) ?? keyboardLabel(ctx, action);
}

/**
 * The gamepad button bound to an action, by the name the pad in hand gives it ("A", "LB",
 * "Start"; "Cross" on a PlayStation pad), or null when no pad button does it here.
 */
export function padLabel(ctx: GameCtx, action: Action): string | null {
  const glyph = ctx.input.glyphFor(action, 'gamepad');
  // With no pad binding the engine answers with the action's first binding (a key): that is
  // not a pad button, and "Q" on a pad glyph would be a lie.
  if (!glyph || (glyph.kind !== 'button' && glyph.kind !== 'axis')) return null;
  const index = /^Button (\d+)$/.exec(glyph.label)?.[1];
  return (index !== undefined && PAD_NAMES[Number(index)]) || glyph.label;
}

/**
 * A glyph set from literal labels (for composites such as "W A S D"). `touch` is what a finger
 * taps; without it nothing shows on touch (menus are tapped where they are).
 */
export function glyphPair(
  keys: string | null,
  pad: string | null,
  touch: string | null = null,
): HTMLElement {
  const el = h('span', { class: 'hw-keys' });
  if (keys) el.append(h('kbd', { class: 'hw-key', 'data-for': 'keys' }, keys));
  if (pad) el.append(h('kbd', { class: 'hw-key', 'data-for': 'pad' }, pad));
  if (touch) el.append(h('kbd', { class: 'hw-key', 'data-for': 'touch' }, touch));
  if (!keys || !pad) el.dataset.single = '';
  return el;
}

/** "[E] Light the fire": a chip that names the button for an action. */
export function promptChip(
  ctx: GameCtx,
  action: Action,
  text: string,
  tone: ChipTone = 'parchment',
): HTMLElement {
  const el = chip(keyGlyph(ctx, action), tone);
  el.classList.add('hw-prompt');
  el.append(h('span', null, text));
  return el;
}

export interface ObjectiveChip {
  readonly element: HTMLElement;
  set(text: string): void;
  /** Mark the objective done (struck through, sage) or not. */
  complete(done?: boolean): void;
}

/** The current goal, top of the HUD. */
export function objectiveChip(text: string): ObjectiveChip {
  const label = h('span', null, text);
  const element = chip(label);
  element.classList.add('hw-objective');
  element.setAttribute('role', 'status');
  return {
    element,
    set(next) {
      label.textContent = next;
      element.toggleAttribute('data-done', false);
    },
    complete(done = true) {
      element.toggleAttribute('data-done', done);
    },
  };
}

export interface LanternMeter {
  readonly element: HTMLElement;
  /** 0..1: how much light is left. */
  set(value: number): void;
}

/** The lantern flame and its light: the player's life. Dims and shrinks; never turns frost. */
export function lanternMeter(label: string, value = 1): LanternMeter {
  const element = h(
    'div',
    {
      class: 'hw-meter',
      role: 'meter',
      'aria-label': label,
      'aria-valuemin': '0',
      'aria-valuemax': '100',
    },
    h('span', { class: 'hw-flame', 'aria-hidden': 'true' }),
    h('span', { class: 'hw-meter-track' }, h('span', { class: 'hw-meter-fill' })),
  );
  let shown = -1;
  const meter: LanternMeter = {
    element,
    set(v) {
      const clamped = Math.max(0, Math.min(1, v));
      const pct = Math.round(clamped * 100);
      if (pct === shown) return;
      shown = pct;
      element.style.setProperty('--v', String(clamped));
      element.setAttribute('aria-valuenow', String(pct));
      element.toggleAttribute('data-low', clamped > 0 && clamped <= 0.25);
      element.toggleAttribute('data-out', clamped === 0);
    },
  };
  meter.set(value);
  return meter;
}

/** A decorative flame (title, headings). */
export function flame(): HTMLElement {
  return h('span', { class: 'hw-flame', 'aria-hidden': 'true' });
}

/** A parchment toast at the top of the screen. */
export function toast(ctx: GameCtx, message: string, tone: ToastTone = 'info', duration = 4000) {
  return ctx.ui.toasts.show(message, { tone, duration });
}

export interface PanelSpec {
  title: string;
  content: Node;
  /** Called once when the panel closes, whatever closed it. */
  onClose?: () => void;
  initialFocus?: PanelOptions['initialFocus'];
  className?: string;
  /**
   * Which arrows walk the controls. Defaults to all four for a two-button question (no sliders
   * or boxes in it), else up and down only.
   */
  arrowNav?: PanelOptions['arrowNav'];
}

/** The footer a panel pins: its last end or split row that holds a button. */
const FOOT_ROWS = '.hw-row[data-end], .hw-row[data-split]';

function findFoot(body: HTMLElement): HTMLElement | null {
  const rows = body.querySelectorAll<HTMLElement>(FOOT_ROWS);
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i] as HTMLElement;
    if (row.querySelector('button')) return row;
  }
  return null;
}

/**
 * One shape for every panel: the title stays at the top, the body scrolls, and the body's last
 * row of buttons (Close and the main action) is pinned at the foot, so nothing a player must press
 * is ever below the screen. While there is more below, a fade and an arrow say so. Event driven
 * (scroll, resize, content change): no per-frame work.
 */
function fitPanel(panel: HTMLElement, body: HTMLElement, cue: HTMLElement): void {
  let foot: HTMLElement | null = null;
  let queued = false;
  const measure = (): void => {
    queued = false;
    if (!panel.isConnected) return;
    const next = findFoot(body);
    if (next !== foot) {
      if (foot) delete foot.dataset.hwFoot;
      foot = next;
      if (foot) foot.dataset.hwFoot = '';
    }
    const footH = foot ? foot.offsetHeight : 0;
    const pad = `${footH + 12}px`;
    if (body.style.scrollPaddingBottom !== pad) body.style.scrollPaddingBottom = pad;
    const more = body.scrollTop + body.clientHeight < body.scrollHeight - 4;
    if (more !== 'more' in panel.dataset) panel.toggleAttribute('data-more', more);
    if (more) {
      const p = (cue.parentElement ?? panel).getBoundingClientRect();
      const top = foot ? foot.getBoundingClientRect().top : body.getBoundingClientRect().bottom;
      const bottom = `${Math.max(0, Math.round(p.bottom - top))}px`;
      if (cue.style.bottom !== bottom) cue.style.bottom = bottom;
    }
  };
  const queue = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(measure);
  };
  body.addEventListener('scroll', queue, { passive: true });
  cue.addEventListener('click', () => {
    body.scrollBy({ top: Math.round(body.clientHeight * 0.7), behavior: 'smooth' });
  });
  // Our own writes are to attributes the observer does not watch, so it never feeds itself.
  new MutationObserver(queue).observe(body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(queue);
    ro.observe(panel);
    ro.observe(body);
  }
  queue();
}

/**
 * A modal parchment panel on `ui.stack`: blocks game input, Esc and the pad's back button close
 * it, arrows and the pad move between its controls.
 */
export function openPanel(ctx: GameCtx, spec: PanelSpec): PanelHandle {
  ctx.sfx('chip');
  const body = h('div', { class: 'hw-panel-body' }, spec.content);
  const cue = h(
    'div',
    { class: 'hw-panel-more', 'aria-hidden': 'true' },
    h('span', null, line('shell.panel.more')),
  );
  const handle = ctx.ui.stack.push({
    title: spec.title,
    content: h('div', { class: 'hw-panel-frame' }, body, cue),
    modal: true,
    dismissible: true,
    closeOnBackdrop: true,
    className: `hw-panel ${spec.className ?? ''}`.trim(),
    initialFocus: spec.initialFocus,
    arrowNav: spec.arrowNav ?? (isQuestion(body) ? 'both' : 'vertical'),
    onClose: () => spec.onClose?.(),
  });
  // A live status line ("Set down.", "Not enough wood.") is pinned under the body with the
  // footer, so what an action answers with is in view wherever the body is scrolled to.
  const status = body.querySelector<HTMLElement>(':scope > * > [role="status"]');
  if (status) cue.after(status);
  fitPanel(handle.element, body, cue);
  return handle;
}

/** Two buttons and nothing else to press: a question, where left and right pick the answer. */
function isQuestion(body: HTMLElement): boolean {
  return body.querySelectorAll('button').length === 2 && !body.querySelector('input, select');
}

export interface ConfirmSpec {
  title: string;
  body: string;
  yes: string;
  no: string;
  onYes: () => void;
}

/** A yes/no question. Focus starts on the safe answer. */
export function confirmPanel(ctx: GameCtx, spec: ConfirmSpec): PanelHandle {
  const no = button(ctx, spec.no, () => handle.close(), { variant: 'primary' });
  const yes = button(ctx, spec.yes, () => {
    handle.close();
    spec.onYes();
  });
  const handle = openPanel(ctx, {
    title: spec.title,
    content: h(
      'div',
      null,
      h('p', null, spec.body),
      h('div', { class: 'hw-row', 'data-end': '' }, yes, no),
    ),
    initialFocus: no,
    className: 'hw-confirm',
    arrowNav: 'both',
  });
  return handle;
}

export interface Screen {
  readonly element: HTMLElement;
  dispose(): void;
}

/**
 * A full-frame DOM root for a scene, on the HUD layer in design px (1920×1080). `backdrop`
 * paints the dusk-and-glow background for scenes that draw nothing on the canvas.
 */
export function mountScreen(ctx: GameCtx, name: string, opts: { backdrop?: boolean } = {}): Screen {
  const element = h('div', { class: `hw-screen hw-${name}`, 'data-screen': name });
  if (opts.backdrop) element.dataset.backdrop = '';
  ctx.ui.layers.hud.append(element);
  return {
    element,
    dispose() {
      element.remove();
    },
  };
}
