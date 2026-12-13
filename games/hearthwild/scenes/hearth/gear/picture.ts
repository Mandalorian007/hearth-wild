/**
 * Gear pictures for the DOM (craft-r7): a piece at a level, or the traveller wearing all three,
 * painted once into a canvas by the gear painters (art/painters/gear.ts). Procedural: no files.
 */
import { paintGear, paintWearing } from '../../../art/painters/gear';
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
