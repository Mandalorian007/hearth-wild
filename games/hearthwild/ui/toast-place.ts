/**
 * Where the toasts sit: top centre, and never on top of the goal. A toast that would cover
 * the objective chip (or anything a scene marks `data-toast-clear`: a note, a keeper row) is
 * moved down to just below it. Measured when a toast appears and a few times a second while
 * one is up, never per frame.
 *
 *   installToastPlacement(ctx);   // once, in main.ts
 */
import type { GameCtx } from '../game/ctx';

/** A box on the page, px. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What a toast must not cover. */
export const TOAST_CLEAR = '.hw-objective, [data-toast-clear]';
/** Air between a chip and the toast under it, px at design size. */
export const TOAST_GAP = 12;
const EVERY_MS = 200;

/**
 * The top for a toast box of this size so that it covers none of `blockers`: its own top, or
 * just below the lowest blocker in its way (and whatever that then runs into), never past
 * `maxTop`.
 */
export function toastTop(
  toast: Box,
  blockers: readonly Box[],
  gap: number,
  maxTop: number,
): number {
  const height = toast.bottom - toast.top;
  let top = toast.top;
  for (let pass = 0; pass <= blockers.length; pass++) {
    let moved = false;
    for (const b of blockers) {
      if (b.right <= toast.left || b.left >= toast.right) continue;
      if (b.bottom + gap <= top || b.top >= top + height + gap) continue;
      top = b.bottom + gap;
      moved = true;
    }
    if (!moved) break;
  }
  return Math.min(top, Math.max(toast.top, maxTop));
}

/** Keep the toasts clear of the goal chips from now on. Returns the undo. */
export function installToastPlacement(ctx: GameCtx): () => void {
  const el = ctx.ui.toasts.element;
  const root = ctx.ui.root;
  const win = el.ownerDocument.defaultView;
  if (!win || typeof MutationObserver === 'undefined') return () => {};
  let timer: ReturnType<typeof setInterval> | null = null;
  let set = '';
  const blockers: Box[] = [];

  const place = (): void => {
    if (el.childElementCount === 0) {
      if (timer) clearInterval(timer);
      timer = null;
      el.style.top = '';
      set = '';
      return;
    }
    // Read where the sheet alone puts it (our own offset taken off for the measure).
    if (set !== '') el.style.top = '';
    const frame = (el.offsetParent ?? root).getBoundingClientRect();
    const base = el.getBoundingClientRect();
    blockers.length = 0;
    for (const node of root.querySelectorAll<HTMLElement>(TOAST_CLEAR)) {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) blockers.push(r);
    }
    const top = toastTop(
      base,
      blockers,
      Math.max(6, (TOAST_GAP * frame.width) / 1920),
      frame.top + frame.height * 0.45,
    );
    set = Math.abs(top - base.top) < 0.5 ? '' : `${Math.round(top - frame.top)}px`;
    el.style.top = set;
  };

  const observer = new MutationObserver(() => {
    place();
    if (el.childElementCount > 0 && !timer) timer = setInterval(place, EVERY_MS);
  });
  observer.observe(el, { childList: true });
  return () => {
    observer.disconnect();
    if (timer) clearInterval(timer);
    el.style.top = '';
  };
}
