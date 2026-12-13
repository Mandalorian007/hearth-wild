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
import type { Action } from '../game/actions';
import type { GameCtx } from '../game/ctx';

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
      ctx.sfx('uiConfirm');
      onClick();
    },
    opts,
  );
}

/**
 * The key or button for an action. Holds both the keyboard and the gamepad glyph; CSS shows the
 * one for the device used last (`data-device` on the overlay root), so it never needs disposing.
 */
export function keyGlyph(ctx: GameCtx, action: Action): HTMLElement {
  return glyphPair(keyLabel(ctx, action), padLabel(ctx, action));
}

/** Standard-layout gamepad button names, by button index. */
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start'];

/** The keyboard key bound to an action, as the player reads it ("E", "Space"), or null. */
export function keyLabel(ctx: GameCtx, action: Action): string | null {
  return ctx.input.glyphFor(action, 'keyboard')?.label ?? null;
}

/** The gamepad button bound to an action, by its usual name ("A", "LB", "Start"), or null. */
export function padLabel(ctx: GameCtx, action: Action): string | null {
  const label = ctx.input.glyphFor(action, 'gamepad')?.label;
  if (!label) return null;
  const index = /^Button (\d+)$/.exec(label)?.[1];
  return (index !== undefined && PAD_NAMES[Number(index)]) || label;
}

/** A glyph pair from literal labels (for composites such as "W A S D"). */
export function glyphPair(keys: string | null, pad: string | null): HTMLElement {
  const el = h('span', { class: 'hw-keys' });
  if (keys) el.append(h('kbd', { class: 'hw-key', 'data-for': 'keys' }, keys));
  if (pad) el.append(h('kbd', { class: 'hw-key', 'data-for': 'pad' }, pad));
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
}

/**
 * A modal parchment panel on `ui.stack`: blocks game input, Esc and the pad's back button close
 * it, arrows and the pad move between its controls.
 */
export function openPanel(ctx: GameCtx, spec: PanelSpec): PanelHandle {
  ctx.sfx('uiChip');
  return ctx.ui.stack.push({
    title: spec.title,
    content: spec.content,
    modal: true,
    dismissible: true,
    closeOnBackdrop: true,
    className: `hw-panel ${spec.className ?? ''}`.trim(),
    initialFocus: spec.initialFocus,
    onClose: () => spec.onClose?.(),
  });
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
