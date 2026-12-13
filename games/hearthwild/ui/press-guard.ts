/**
 * "A press that began before the panel opened does not count."
 *
 * A panel can open under a hand that is still playing: Sidestep held, Strike being tapped, a
 * thumb on its way down. This is the rule every panel applies to what reaches it (the kit's
 * `openPanel` feeds it the page's key and pointer events), kept apart from the DOM so it can be
 * tested with a fixed clock:
 *
 * - A key that was already down when the panel opened is ignored until it is let go: its
 *   repeats and its release do nothing.
 * - A pointer that went down before the panel opened does not click.
 * - A page that follows a fight (`settleMs`) ignores every press that begins in its first
 *   moment, and (`keys: 'page'`) takes only Enter, Tab and the scrolling keys afterwards: never
 *   Strike, Sidestep or Eat, whatever they are bound to.
 */

/** How long a page that follows a fight ignores input after it opens, ms. */
export const SETTLE_MS = 1000;

/** The keys a page that follows a fight still reads: its button (Enter), focus and scrolling. */
const PAGE_KEYS: ReadonlySet<string> = new Set([
  'Enter',
  'NumpadEnter',
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
]);

export interface PressGuardOptions {
  /** When the panel opened, on the same clock as every `now` handed in later. */
  openedAt: number;
  /** Presses that begin sooner than this after opening are ignored. Default 0. */
  settleMs?: number;
  /** `all` (default): any key. `page`: only Enter, Tab and the scrolling keys. */
  keys?: 'all' | 'page';
}

export interface PressGuard {
  /** True while presses are still being ignored because the panel has just opened. */
  settling(now: number): boolean;
  /** A key went down (`repeat` as the browser reports it). True when the panel may act on it. */
  keyDown(code: string, repeat: boolean, now: number): boolean;
  /** A key came up. True when its press began on this panel, so its release counts. */
  keyUp(code: string): boolean;
  /** A pointer (mouse, finger, pen) went down. True when the press counts. */
  pointerDown(id: number, now: number): boolean;
  /**
   * A click arrived. `fromPointer` is false for one made by a key or by code (a gamepad's A).
   * True when the panel may act on it.
   */
  click(fromPointer: boolean, now: number): boolean;
}

export function createPressGuard(opts: PressGuardOptions): PressGuard {
  const until = opts.openedAt + (opts.settleMs ?? 0);
  const page = opts.keys === 'page';
  /** Keys whose press began on this panel, after it settled. */
  const keys = new Set<string>();
  /** Whether the last pointer to go down did so on this panel, after it settled. */
  let pointer = false;
  const settling = (now: number): boolean => now < until;
  return {
    settling,
    keyDown(code, repeat, now) {
      if (repeat) return keys.has(code);
      keys.delete(code);
      if (settling(now)) return false;
      if (page && !PAGE_KEYS.has(code)) return false;
      keys.add(code);
      return true;
    },
    keyUp(code) {
      return keys.delete(code);
    },
    pointerDown(_id, now) {
      pointer = !settling(now);
      return pointer;
    },
    click(fromPointer, now) {
      if (settling(now)) return false;
      // Not used up: one press may click twice (a label hands its click on to its box).
      return fromPointer ? pointer : true;
    },
  };
}
