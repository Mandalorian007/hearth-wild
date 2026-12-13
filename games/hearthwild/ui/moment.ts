/**
 * The "you got something" moment: the one shared reward beat. A hush, a burst of warm gold light
 * and motes, the thing's picture rising and settling large, its name in the picture-book title
 * face, what changed counting from old to new, and a fanfare.
 *
 *   await showMoment(ctx, {
 *     kind: 'gear',
 *     title: 'Ash staff',
 *     picture: 'resource:plank',
 *     changes: [{ text: 'Strike hits for {n}', from: 10, to: 14 }],
 *   });
 *
 * Three sizes. `small` is a flourish at the top of the picture that never takes a press and
 * never takes focus. `medium` and `large` own the screen: they take no input at all for the
 * first `GUARD_MS` (a held Strike or a reflex tap cannot skip them), then one button, a confirm
 * or back key, a pad's A or B, or a tap lets go. Whether the world stands still behind one is
 * the caller's word (`pause`, on by default): paused, it is a modal on the panel stack, so every
 * scene freezes as it does under a panel; not paused, the scene keeps running and only the
 * player's input is held.
 *
 * Moments queue and never stack: a second one waits until the first is let go. The promise
 * resolves when its own moment is gone from the screen.
 *
 * Motion is CSS only (ui/moment-styles.ts); nothing here runs per frame but a gamepad poll while
 * a medium or large moment is up. With less motion on there is no burst: one plain fade.
 */
import { h, type PanelHandle, button as tcButton } from '@thunderclap-engine/engine/ui';
import { type MomentPicture, paintMomentPicture } from '../art/moment';
import type { SfxName } from '../audio/bank';
import { line } from '../content/lines';
import type { GameCtx } from '../game/ctx';
import { keyGlyph } from './kit';
import { ensureMomentStyles } from './moment-styles';
import { TOAST_CLEAR, TOAST_GAP, toastTop } from './toast-place';

export type { MomentPicture } from '../art/moment';

export const MOMENT_KINDS = ['gear', 'blessing', 'keeper', 'building', 'hearth', 'warden'] as const;
/** What was got: gear, a blessing, a keeper come home, a building, a hearth level, a Warden freed. */
export type MomentKind = (typeof MOMENT_KINDS)[number];
export type MomentSize = 'small' | 'medium' | 'large';

/**
 * One thing that changed, in plain words. A string is shown as it is ("Opens the fens road").
 * With numbers, `{n}` in `text` is where the new value goes; it counts up from `from`, and the
 * old value is said after: `{ text: 'Strike hits for {n}', from: 10, to: 14 }` reads
 * "Strike hits for 14, was 10". Leave `from` out for something new.
 */
export type MomentChange = string | { text: string; to: number; from?: number };

export interface MomentOptions {
  kind: MomentKind;
  /** The thing's name, as the player knows it. */
  title: string;
  /** An art icon id, a painted canvas, or a draw function (art/moment.ts). A gold spark without one. */
  picture?: MomentPicture;
  /** What changed, most important first. At most `MAX_CHANGES` are shown (one on a small moment). */
  changes?: readonly MomentChange[];
  /** Default by kind (`SIZE_OF`): a building is small, gear medium, the rest large. */
  size?: MomentSize;
  /**
   * Medium and large only: the world stands still behind the moment (default true). Pass false
   * where the scene should keep moving (the warm circle growing, the wash of a freed Warden).
   */
  pause?: boolean;
  /** The fanfare. Default by size (`gotSmall`, `gotMedium`, `gotLarge`); null for none. */
  sound?: SfxName | null;
}

/** The size a kind gets when the caller does not say. */
export const SIZE_OF: Record<MomentKind, MomentSize> = {
  gear: 'medium',
  blessing: 'large',
  keeper: 'large',
  building: 'small',
  hearth: 'large',
  warden: 'large',
};

/** A medium or large moment takes no input for this long after it appears, ms. */
export const GUARD_MS = 700;
/** How long a small moment stays, ms. */
export const SMALL_MS = 2600;
/** The fade as a medium or large moment goes, ms. */
export const OUT_MS = 160;
/** The fade as a small moment goes, ms. */
export const SMALL_OUT_MS = 300;
/** No more change lines than this fit a phone at the largest text. */
export const MAX_CHANGES = 3;

const SOUND_OF: Record<MomentSize, SfxName> = {
  small: 'gotSmall',
  medium: 'gotMedium',
  large: 'gotLarge',
};
/** Seconds before the fanfare, so it lands on the burst after the hush. */
const SOUND_DELAY: Record<MomentSize, number> = { small: 0, medium: 0.08, large: 0 };

/** Keys that let a moment go: the confirm keys and the back keys (game/actions.ts). */
const LET_GO_KEYS: readonly string[] = [
  'Enter',
  'NumpadEnter',
  'Space',
  'KeyE',
  'Escape',
  'Backspace',
];
/** Pad buttons that let a moment go: A and B on a standard pad. */
const LET_GO_PAD: readonly number[] = [0, 1];

/** Where the motes land: [x, y, size, delay ms], design px from the picture's centre. */
const MOTES: readonly (readonly [number, number, number, number])[] = [
  [-470, -150, 22, 0],
  [-380, 120, 14, 60],
  [-300, -290, 18, 30],
  [-250, 250, 12, 120],
  [-170, -380, 14, 90],
  [-120, 330, 20, 40],
  [40, -420, 22, 10],
  [150, 350, 13, 100],
  [200, -340, 15, 70],
  [290, 240, 21, 20],
  [330, -240, 12, 130],
  [400, 90, 17, 50],
  [470, -120, 20, 80],
  [540, 180, 12, 110],
];

interface Entry {
  readonly opts: MomentOptions;
  readonly size: MomentSize;
  readonly resolve: () => void;
}

interface State {
  readonly queue: Entry[];
  /** Ends the moment on screen at once (no fade) and resolves it. */
  end: (() => void) | null;
  size: MomentSize | null;
}

const states = new WeakMap<GameCtx, State>();

function stateOf(ctx: GameCtx): State {
  let s = states.get(ctx);
  if (!s) {
    s = { queue: [], end: null, size: null };
    states.set(ctx, s);
  }
  return s;
}

/**
 * Show a moment, after any already showing or waiting. Resolves once this one has gone from the
 * screen (let go, timed out for a small one, or cleared).
 */
export function showMoment(ctx: GameCtx, opts: MomentOptions): Promise<void> {
  const state = stateOf(ctx);
  return new Promise<void>((resolve) => {
    state.queue.push({ opts, size: opts.size ?? SIZE_OF[opts.kind], resolve });
    if (!state.end) next(ctx, state);
  });
}

/** The size of the moment on screen now, or null. */
export function momentShowing(ctx: GameCtx): MomentSize | null {
  return states.get(ctx)?.size ?? null;
}

/** How many moments are showing or waiting. */
export function momentCount(ctx: GameCtx): number {
  const s = states.get(ctx);
  return s ? s.queue.length + (s.end ? 1 : 0) : 0;
}

/**
 * Drop every moment, showing or waiting, at once; each promise resolves. For a scene that is
 * leaving (a fall, a quit to the title) and must not carry a reward card with it.
 */
export function clearMoments(ctx: GameCtx): void {
  const s = states.get(ctx);
  if (!s) return;
  const waiting = s.queue.splice(0);
  s.end?.();
  for (const e of waiting) e.resolve();
}

function next(ctx: GameCtx, state: State): void {
  const entry = state.queue.shift();
  if (!entry) return;
  state.size = entry.size;
  const done = (): void => {
    state.end = null;
    state.size = null;
    entry.resolve();
    next(ctx, state);
  };
  ensureMomentStyles(ctx.ui.root.ownerDocument);
  if (entry.size === 'small') state.end = openSmall(ctx, entry, done);
  else state.end = openBlocking(ctx, entry, done);
  const sound = entry.opts.sound === undefined ? SOUND_OF[entry.size] : entry.opts.sound;
  if (sound) ctx.sfx(sound, { delay: SOUND_DELAY[entry.size] });
}

function reduced(ctx: GameCtx): boolean {
  return ctx.settings.reducedMotion;
}

// ------------------------------------------------------------------------------ the parts

function picture(ctx: GameCtx, opts: MomentOptions, still: boolean, motes: boolean): HTMLElement {
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  try {
    paintMomentPicture(canvas, opts.picture, ctx.art);
  } catch (err) {
    // A picture that throws must not hold the queue: the moment shows a spark instead.
    if (import.meta.env.DEV) console.warn('moment: picture failed', err);
    paintMomentPicture(canvas, undefined, null);
  }
  const art = h('div', { class: 'hw-moment-art' });
  if (!still) {
    art.append(h('i', { class: 'hw-moment-burst' }));
    if (motes) {
      const field = h('div', { class: 'hw-moment-motes' });
      for (const [x, y, s, t] of MOTES) {
        const m = h('i');
        m.style.setProperty('--x', String(x));
        m.style.setProperty('--y', String(y));
        m.style.setProperty('--s', String(s));
        m.style.setProperty('--t', `${t}ms`);
        field.append(m);
      }
      art.append(h('i', { class: 'hw-moment-rays' }), h('i', { class: 'hw-moment-ring' }), field);
    }
  }
  art.append(canvas);
  return art;
}

/** "Strike hits for 14, was 10": the new number counts up from the old one unless `still`. */
export function changeRow(change: MomentChange, index: number, still: boolean): HTMLLIElement {
  const li = h('li');
  li.style.setProperty('--i', String(index));
  if (typeof change === 'string') {
    li.textContent = change;
    return li;
  }
  const { text, from, to } = change;
  const at = text.indexOf('{n}');
  const before = at < 0 ? `${text} ` : text.slice(0, at);
  const after = at < 0 ? '' : text.slice(at + 3);
  const num = h('b', { class: 'hw-moment-num' });
  const counts =
    !still && from !== undefined && from !== to && Number.isInteger(from) && Number.isInteger(to);
  if (counts) {
    num.style.setProperty('--from', String(from));
    num.style.setProperty('--to', String(to));
    num.append(h('i', { class: 'hw-moment-roll', 'aria-hidden': 'true' }));
  }
  num.append(h('span', null, String(to)));
  li.append(before, num, after);
  if (from !== undefined && from !== to) {
    li.append(h('span', { class: 'hw-moment-was' }, line('moment.was', { from })));
  }
  return li;
}

function changeList(opts: MomentOptions, max: number, still: boolean): HTMLElement | null {
  const changes = opts.changes ?? [];
  if (changes.length === 0) return null;
  if (import.meta.env.DEV && changes.length > max) {
    console.warn(`moment: ${changes.length} changes given, ${max} shown (${opts.title})`);
  }
  const ul = h('ul', { class: 'hw-moment-changes' });
  for (let i = 0; i < Math.min(max, changes.length); i++) {
    ul.append(changeRow(changes[i] as MomentChange, i, still));
  }
  return ul;
}

// ------------------------------------------------------------------------------ small

function openSmall(ctx: GameCtx, entry: Entry, done: () => void): () => void {
  const { opts } = entry;
  const still = reduced(ctx);
  const layer = ctx.ui.layers.panels;
  const el = h(
    'div',
    { class: 'hw-moment-small', role: 'status', 'data-kind': opts.kind, 'data-toast-clear': '' },
    picture(ctx, opts, still, false),
    h(
      'div',
      { class: 'hw-moment-words' },
      h('p', { class: 'hw-moment-kind' }, line(`moment.kind.${opts.kind}`)),
      h('p', { class: 'hw-moment-title' }, opts.title),
      changeList(opts, 1, true),
    ),
  );
  if (still) el.dataset.reduced = '';
  layer.append(el);
  placeSmall(ctx, el);

  let over = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const end = (): void => {
    if (over) return;
    over = true;
    if (timer !== null) clearTimeout(timer);
    el.remove();
    done();
  };
  timer = setTimeout(() => {
    el.dataset.state = 'out';
    timer = setTimeout(end, SMALL_OUT_MS);
  }, SMALL_MS);
  return end;
}

/** Top centre, moved down past the goal chip (or anything marked `data-toast-clear`) if it is in the way. */
function placeSmall(ctx: GameCtx, el: HTMLElement): void {
  const frame = (el.offsetParent ?? ctx.ui.root).getBoundingClientRect();
  const base = el.getBoundingClientRect();
  if (base.height <= 0) return;
  const blockers: DOMRect[] = [];
  for (const node of ctx.ui.root.querySelectorAll<HTMLElement>(TOAST_CLEAR)) {
    if (node === el) continue;
    const r = node.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) blockers.push(r);
  }
  // Measured at rest: the drop-in animation moves it, so take the place the sheet gives it.
  const rest = {
    left: frame.left + (frame.width - base.width) / 2,
    right: frame.left + (frame.width + base.width) / 2,
    top: frame.top + el.offsetTop,
    bottom: frame.top + el.offsetTop + base.height,
  };
  const gap = TOAST_GAP * (frame.height / 1080);
  const top = toastTop(rest, blockers, gap, frame.top + frame.height * 0.5);
  if (top > rest.top + 0.5) el.style.top = `${top - frame.top}px`;
}

// ------------------------------------------------------------------------------ medium, large

function openBlocking(ctx: GameCtx, entry: Entry, done: () => void): () => void {
  const { opts, size } = entry;
  const root = ctx.ui.root;
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const still = reduced(ctx);
  const pause = opts.pause !== false;

  let armed = false;
  let leaving = false;
  let over = false;

  const letGo = (): void => {
    if (!armed || leaving || over) return;
    leaving = true;
    ctx.sfx('confirm');
    host.dataset.state = 'out';
    outTimer = setTimeout(end, OUT_MS);
  };

  const go = tcButton(line(`moment.take.${opts.kind}`), letGo, { variant: 'primary' });
  go.disabled = true;
  go.dataset.role = 'take';
  go.append(keyGlyph(ctx, 'confirm'));
  const host = h(
    'div',
    { class: 'hw-moment', 'data-kind': opts.kind, 'data-size': size },
    h(
      'div',
      { class: 'hw-moment-stage' },
      h('div', { class: 'hw-moment-pic' }, picture(ctx, opts, still, true)),
      h('p', { class: 'hw-moment-kind' }, line(`moment.kind.${opts.kind}`)),
      h('h2', { class: 'hw-moment-title' }, opts.title),
      changeList(opts, MAX_CHANGES, still),
      h('div', { class: 'hw-moment-go' }, go),
    ),
  );
  if (still) host.dataset.reduced = '';

  // ---- input: nothing until the guard is down, then one fresh press ----
  const onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Tab') {
      // One control: focus has nowhere else to be.
      e.preventDefault();
      return;
    }
    if (!LET_GO_KEYS.includes(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    // A key held from before (Space mid-fight) repeats: only a new press counts.
    if (e.repeat) return;
    letGo();
  };
  // A tap anywhere lets go, if the finger went down after the guard. A click with no pointer
  // (the pad or a key on the focused button) has detail 0 and is its own fresh press.
  let downArmed = false;
  const onDown = (): void => {
    downArmed = armed;
  };
  const onClick = (e: MouseEvent): void => {
    if (e.detail === 0 || downArmed) letGo();
    downArmed = false;
  };
  doc.addEventListener('keydown', onKey, true);
  host.addEventListener('pointerdown', onDown);
  host.addEventListener('click', onClick);

  // The pad: A or B, pressed after the guard. Held through the guard, it must come up first.
  let raf = 0;
  let padWas = true;
  const nav = win?.navigator;
  const poll = (): void => {
    if (!win || over) return;
    raf = win.requestAnimationFrame(poll);
    const pads = nav?.getGamepads?.();
    let down = false;
    if (pads) {
      for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        if (!pad) continue;
        for (let b = 0; b < LET_GO_PAD.length; b++) {
          if (pad.buttons[LET_GO_PAD[b] as number]?.pressed) down = true;
        }
      }
    }
    if (down && !padWas) letGo();
    padWas = down || !armed;
  };
  if (win && typeof nav?.getGamepads === 'function') raf = win.requestAnimationFrame(poll);

  // ---- on screen ----
  root.dataset.hwMoment = size;
  let handle: PanelHandle | null = null;
  const input = ctx.input;
  const wasBlocked = input.blocked;
  const held = (): boolean => true;
  const before = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  if (pause) {
    handle = ctx.ui.stack.push({
      content: host,
      label: opts.title,
      modal: true,
      dismissible: false,
      closeOnBackdrop: false,
      chrome: 'none',
      className: 'hw-moment-panel',
      arrowNav: 'none',
      onClose: () => end(),
    });
  } else {
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-label', opts.title);
    host.tabIndex = -1;
    ctx.ui.layers.panels.append(host);
    input.blocked = held;
    host.focus({ preventScroll: true });
  }

  let outTimer: ReturnType<typeof setTimeout> | null = null;
  let guardTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
    guardTimer = null;
    armed = true;
    host.dataset.armed = '';
    go.disabled = false;
    go.focus({ preventScroll: true });
  }, GUARD_MS);

  function end(): void {
    if (over) return;
    over = true;
    if (guardTimer !== null) clearTimeout(guardTimer);
    if (outTimer !== null) clearTimeout(outTimer);
    if (raf && win) win.cancelAnimationFrame(raf);
    doc.removeEventListener('keydown', onKey, true);
    host.removeEventListener('pointerdown', onDown);
    host.removeEventListener('click', onClick);
    if (handle) {
      if (handle.open) handle.close('programmatic');
    } else {
      if (input.blocked === held) input.blocked = wasBlocked;
      const focused = host.contains(doc.activeElement);
      host.remove();
      if (focused && before?.isConnected) before.focus({ preventScroll: true });
    }
    host.remove();
    if (root.dataset.hwMoment === size) delete root.dataset.hwMoment;
    done();
  }
  return end;
}
