/**
 * Gear pictures for the DOM (craft-r7): a piece at a level, or the traveller wearing all three,
 * painted once into a canvas by the gear painters (art/painters/gear.ts). Procedural: no files.
 */
import { paintGear, paintReveal, paintWearing, REVEAL_SECONDS } from '../../../art/painters/gear';
import type { GearId } from '../../../rules/types';
import { dpx } from '../../../ui/styles';

function canvas(size: number, cls: string): { el: HTMLCanvasElement; px: number } {
  const el = document.createElement('canvas');
  // Twice the largest size it is shown at on a 1080p frame: crisp on a dense screen.
  const px = Math.max(64, Math.round(size * 2));
  el.width = px;
  el.height = px;
  el.className = cls;
  el.setAttribute('aria-hidden', 'true');
  el.style.width = dpx(size);
  el.style.height = dpx(size);
  return { el, px };
}

/** One piece at one level, `size` design px square. */
export function gearPicture(gear: GearId, level: number, size: number): HTMLCanvasElement {
  const { el, px } = canvas(size, 'hw-gear-pic');
  el.dataset.gear = gear;
  el.dataset.level = String(level);
  const g = el.getContext('2d');
  if (g) paintGear(g, px, gear, level);
  return el;
}

/** The traveller with the staff, cloak and pack they have now. */
export function wearingPicture(
  gear: Readonly<Record<GearId, number>>,
  size: number,
): HTMLCanvasElement {
  const { el, px } = canvas(size, 'hw-gear-pic hw-gear-wearing');
  const g = el.getContext('2d');
  if (g) paintWearing(g, px, gear.staff, gear.cloak, gear.pack);
  return el;
}

/** How long a reveal waits to be put on the page before it gives up, ms. */
const REVEAL_WAIT_MS = 4000;

/**
 * The picture of a made piece being handed over, for the moment (ui/moment.ts): a draw function
 * that goes on drawing. The piece rises and turns upright, a burst of gold, and the traveller
 * puts it on (art/painters/gear.ts `paintReveal`); then it rests on the traveller wearing it.
 * `data-reveal` on the canvas names the beat (`arrive`, `burst`, `wear`, `worn`). With less
 * motion it is the resting picture at once. It runs only while its canvas is on the page.
 */
export function revealPicture(
  gear: GearId,
  from: number,
  to: number,
  look: Readonly<Record<GearId, number>>,
  still: boolean,
): (g: CanvasRenderingContext2D, size: number) => void {
  return (g, size) => {
    const el = g.canvas;
    const win = el.ownerDocument.defaultView;
    if (still || !win) {
      paintReveal(g, size, gear, from, to, look, Number.POSITIVE_INFINITY);
      el.dataset.reveal = 'worn';
      return;
    }
    el.dataset.reveal = paintReveal(g, size, gear, from, to, look, 0);
    const born = win.performance.now();
    let t0 = -1;
    const frame = (now: number): void => {
      if (!el.isConnected) {
        // Not on the page yet (the moment is still being built), or gone with its moment.
        if (t0 < 0 && now - born < REVEAL_WAIT_MS) win.requestAnimationFrame(frame);
        return;
      }
      if (t0 < 0) t0 = now;
      const t = (now - t0) / 1000;
      g.clearRect(0, 0, size, size);
      const phase = paintReveal(g, size, gear, from, to, look, t);
      if (el.dataset.reveal !== phase) el.dataset.reveal = phase;
      if (t < REVEAL_SECONDS) win.requestAnimationFrame(frame);
    };
    win.requestAnimationFrame(frame);
  };
}
