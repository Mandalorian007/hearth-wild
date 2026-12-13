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
  focusableWithin,
  h,
  type PanelHandle,
  type PanelOptions,
  type ToastTone,
  button as tcButton,
} from '@thunderclap-engine/engine/ui';
import { line } from '../content/lines';
import type { Action } from '../game/actions';
import type { GameCtx } from '../game/ctx';
import { createPressGuard, type PressGuard, SETTLE_MS } from './press-guard';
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
  if (index !== undefined) return PAD_NAMES[Number(index)] || glyph.label;
  // A stick pressed in has one name on every pad. A family that calls it "RS" uses the same
  // two letters for moving the stick, and Plans is a press, not a push.
  return (glyph.kind === 'button' && STICK_PRESS[glyph.label]) || glyph.label;
}

/** A pad family's name for a stick pressed in, and the one name this game gives it. */
const STICK_PRESS: Readonly<Record<string, string>> = { LS: 'L3', RS: 'R3' };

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
  /**
   * A page that opens straight after a fight (a fall, a homecoming, a stage's summary), under
   * hands that are still fighting. It takes no input for its first second (its buttons are
   * dimmed until then), and after that it closes only by its own button: Enter, a click or a
   * tap. Strike, Sidestep, Eat, Esc and a click outside do nothing.
   */
  afterFight?: boolean;
  /** Rows that stay above the scrolling body, under the title (the frame's tabs and Close). */
  head?: Node;
  /**
   * Close in the top right corner. On by default for every panel that Esc closes and that is
   * not a question (a question's safe answer is its Close); a frame brings its own in `head`.
   */
  close?: boolean;
  /** A row that stays under the scrolling body (the frame's foot). */
  foot?: HTMLElement;
}

/**
 * Close, as every panel's top right corner shows it: the key that does the same, and a cross.
 * It carries `data-action="close"`, the name a panel's own Close button had in its foot.
 */
export function closeControl(onClose: () => void): HTMLButtonElement {
  const el = h(
    'button',
    {
      class: 'hw-frame-close',
      type: 'button',
      'aria-label': line('shell.close'),
      'data-close': '',
      'data-action': 'close',
    },
    glyphPair('Esc', 'B'),
    h('span', { class: 'hw-frame-x', 'aria-hidden': 'true' }),
  ) as HTMLButtonElement;
  el.addEventListener('click', onClose);
  return el;
}

/**
 * Close lives in the top row now, so a foot holds only what the page can do. A panel written
 * with its own Close in the foot loses that button here (and the row, when it held nothing
 * else), each time the panel draws itself again.
 */
function dropFootClose(body: HTMLElement): void {
  const old = body.querySelectorAll<HTMLElement>('.hw-row > button[data-action="close"]');
  for (let i = 0; i < old.length; i++) {
    const b = old[i] as HTMLElement;
    const row = b.parentElement;
    b.remove();
    if (row && row.childElementCount === 0) row.remove();
  }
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

/** How far one press of Up or Down scrolls a panel's body, as a share of what is in view. */
const SCROLL_STEP = 0.45;
/** How fast a held stick or d-pad scrolls a panel's body, design px per second. */
const PAD_SCROLL = 900;

/** Whether the body has more to show that way (1 down, -1 up). */
function canScroll(body: HTMLElement, dir: number): boolean {
  return dir > 0 ? body.scrollTop + body.clientHeight < body.scrollHeight - 2 : body.scrollTop > 1;
}

/** A control of the page itself: in the scrolling body, and not in its pinned foot. */
function inPage(body: HTMLElement, el: Element): boolean {
  return body.contains(el) && !el.closest('[data-hw-foot]');
}

/**
 * Whether the focus has a stop to go to in the page that way (1 down, -1 up) from where it is:
 * from a page control, the next one; from above the page (a frame's tabs and Close), any, going
 * down; from below it (the foot), any, going up; from nowhere, any.
 */
function pageStop(panel: HTMLElement, body: HTMLElement, dir: number): boolean {
  const items = focusableWithin(panel);
  const active = panel.ownerDocument.activeElement as HTMLElement | null;
  const at = active ? items.indexOf(active) : -1;
  if (!active || at < 0) return items.some((el) => inPage(body, el));
  if (inPage(body, active)) {
    const next = items[at + dir];
    return next !== undefined && inPage(body, next);
  }
  const above =
    !body.contains(active) &&
    (body.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_PRECEDING) !== 0;
  return (above ? dir > 0 : dir < 0) && items.some((el) => inPage(body, el));
}

/**
 * Up and Down read the page before they leave it: when there is no stop left in the page that
 * way and the body still has more to show, the arrow scrolls the body. So a page with nothing
 * to press on it (how to play, a homecoming) scrolls with the arrows, and a list still walks
 * its rows. Returns true when it scrolled.
 */
function scrollBeforeFocus(panel: HTMLElement, body: HTMLElement, dir: number): boolean {
  if (!canScroll(body, dir)) return false;
  if (pageStop(panel, body, dir)) return false;
  body.scrollBy({ top: dir * Math.round(body.clientHeight * SCROLL_STEP), behavior: 'auto' });
  return true;
}

/** The d-pad or left stick, up (-1) or down (1), on any gamepad; 0 when neither. */
function padVertical(): number {
  const pads =
    typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const y = p.axes[1] ?? 0;
    if (p.buttons[13]?.pressed || y >= 0.6) return 1;
    if (p.buttons[12]?.pressed || y <= -0.6) return -1;
  }
  return 0;
}

/**
 * What a panel hears, filtered by its press guard (`ui/press-guard.ts`) for as long as it is the
 * top panel: keys and pointers that began before it opened do nothing, and Up and Down scroll
 * its body. Listens in the capture phase on the document, ahead of the buttons and the panel
 * stack. Returns the remover.
 */
function guardPanel(
  ctx: GameCtx,
  handle: PanelHandle,
  body: HTMLElement,
  guard: PressGuard,
  after: boolean,
): () => void {
  const doc = handle.element.ownerDocument;
  const top = (): boolean => handle.open && ctx.ui.stack.top === handle;
  const now = (): number => performance.now();
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!top()) return;
    if (!guard.keyDown(e.code, e.repeat, now())) {
      // Not stopped: the game's input map still tracks the key. The stack and the buttons skip
      // a key whose default is prevented.
      e.preventDefault();
      return;
    }
    if (after && e.key === 'Enter' && !e.repeat) {
      // Enter is this page's button even when a click beside the page took the focus off it.
      const active = doc.activeElement;
      if (!active || active === doc.body || active === handle.element) {
        const own = handle.element.querySelector<HTMLButtonElement>(
          '[data-hw-foot] button:not(:disabled)',
        );
        if (own) {
          e.preventDefault();
          own.focus({ preventScroll: true });
          own.click();
        }
      }
      return;
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    // Prevented, not stopped: the stack and the menu arrows (ui/panels.ts) skip it.
    if (scrollBeforeFocus(handle.element, body, e.key === 'ArrowDown' ? 1 : -1)) e.preventDefault();
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    // A button clicks when Space comes up: not for a Space that was down before the panel.
    if (top() && !guard.keyUp(e.code)) e.preventDefault();
  };
  const onPointerDown = (e: PointerEvent): void => {
    if (top()) guard.pointerDown(e.pointerId, now());
  };
  const onClick = (e: MouseEvent): void => {
    if (!top()) return;
    // A click made by a key or by code (a gamepad's A) carries no press count.
    if (guard.click(e.detail > 0, now())) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  doc.addEventListener('keydown', onKeyDown, true);
  doc.addEventListener('keyup', onKeyUp, true);
  doc.addEventListener('pointerdown', onPointerDown, true);
  doc.addEventListener('click', onClick, true);

  // A held stick or d-pad scrolls the body while the focus rests outside the page (its foot, a
  // frame's top row, nothing) with no stop in the page that way: the pad's own navigation has
  // nowhere else to go there. Runs only while this panel
  // is on top.
  let frame = 0;
  let last = 0;
  const tick = (t: number): void => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (!top() || guard.settling(now())) return;
    const dir = padVertical();
    if (dir === 0 || !canScroll(body, dir)) return;
    const active = doc.activeElement;
    if (active && active !== handle.element && inPage(body, active)) return;
    if (pageStop(handle.element, body, dir)) return;
    body.scrollTop += dir * PAD_SCROLL * dt;
  };
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    doc.removeEventListener('keydown', onKeyDown, true);
    doc.removeEventListener('keyup', onKeyUp, true);
    doc.removeEventListener('pointerdown', onPointerDown, true);
    doc.removeEventListener('click', onClick, true);
  };
}

/**
 * A page that follows a fight waits a moment: its buttons are off (and look it) until the
 * settle time has passed, then the one meant to have the focus takes it.
 */
function settlePanel(handle: PanelHandle, focus: PanelSpec['initialFocus']): void {
  const panel = handle.element;
  const held = [...panel.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  for (const b of held) b.disabled = true;
  panel.dataset.settling = '';
  panel.focus({ preventScroll: true });
  setTimeout(() => {
    for (const b of held) b.disabled = false;
    delete panel.dataset.settling;
    if (!handle.open) return;
    const doc = panel.ownerDocument;
    // Only if the focus is still where it was left: never pull it off a newer panel.
    if (doc.activeElement !== panel && doc.activeElement !== doc.body) return;
    const target =
      typeof focus === 'string' ? panel.querySelector<HTMLElement>(focus) : (focus ?? held[0]);
    target?.focus({ preventScroll: true });
  }, SETTLE_MS);
}

/**
 * A modal parchment panel on `ui.stack`: blocks game input, Esc and the pad's back button close
 * it, arrows and the pad move between its controls (and scroll it). A press that began before
 * the panel opened does not count (`ui/press-guard.ts`).
 */
export function openPanel(ctx: GameCtx, spec: PanelSpec): PanelHandle {
  ctx.sfx('chip');
  const body = h('div', { class: 'hw-panel-body' }, spec.content);
  const cue = h(
    'div',
    { class: 'hw-panel-more', 'aria-hidden': 'true' },
    h('span', null, line('shell.panel.more')),
  );
  const after = spec.afterFight === true;
  const guard = createPressGuard({
    openedAt: performance.now(),
    settleMs: after ? SETTLE_MS : 0,
    keys: after ? 'page' : 'all',
  });
  let release: (() => void) | null = null;
  const closer =
    !after && !spec.head && (spec.close ?? !/(^|\s)hw-confirm(\s|$)/.test(spec.className ?? ''));
  if (closer) dropFootClose(body);
  const handle = ctx.ui.stack.push({
    title: spec.title,
    content: h('div', { class: 'hw-panel-frame' }, body, cue),
    modal: true,
    dismissible: !after,
    closeOnBackdrop: !after,
    className: `hw-panel ${spec.className ?? ''}`.trim(),
    initialFocus: spec.initialFocus,
    arrowNav: spec.arrowNav ?? (isQuestion(body) ? 'both' : 'vertical'),
    onClose: () => {
      release?.();
      spec.onClose?.();
    },
  });
  const frame = body.parentElement as HTMLElement;
  if (spec.head) frame.before(spec.head);
  if (spec.foot) {
    // Marked like a pinned row of the body: the stick scrolls the body while the focus is here.
    spec.foot.dataset.hwFoot = '';
    frame.after(spec.foot);
  }
  if (closer) {
    // Last in the panel, so it is the last stop of the focus; drawn in the top right corner.
    const close = closeControl(() => {
      ctx.sfx('confirm');
      handle.close();
    });
    close.classList.add('hw-panel-close');
    handle.element.append(close);
    handle.element.dataset.closer = '';
    new MutationObserver(() => dropFootClose(body)).observe(body, {
      childList: true,
      subtree: true,
    });
  }
  release = guardPanel(ctx, handle, body, guard, after);
  if (after) settlePanel(handle, spec.initialFocus);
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
