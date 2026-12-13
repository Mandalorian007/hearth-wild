/**
 * The plate's account of the meadow, once they are friends. Every sentence is true to what
 * happened: startles, berries given and berries snatched, offers at the wrong moment, and
 * how long it took. "You read it well" is said only when nothing at all went wrong.
 */
import { line } from '../../content/lines';

/** What the plate needs to know. `BefriendState` has all of it. */
export interface TallyFacts {
  startles: number;
  berriesSpent: number;
  /** Berries set down and snatched from underfoot. Never more than `berriesSpent`. */
  wasted: number;
  /** Offers while it looked away or was startled. None of them cost a berry. */
  mistimed: number;
  /** Offers of any kind that did something. */
  offers: number;
  elapsed: number;
}

/** The sentences, in order. Called once, when they become friends. */
export function tallyLines(f: TallyFacts): string[] {
  const out: string[] = [];
  const clean = f.startles === 0 && f.wasted === 0 && f.mistimed === 0;
  if (clean) out.push(line('befriend.tally.clean'));
  else if (f.startles === 0) out.push(line('befriend.tally.noStartle'));
  else if (f.startles === 1) out.push(line('befriend.tally.startle'));
  else out.push(line('befriend.tally.startles', { n: f.startles }));

  const n = f.berriesSpent;
  const w = Math.min(f.wasted, n);
  if (n === 0) out.push(line('befriend.tally.none'));
  else if (w === 0)
    out.push(line(n === 1 ? 'befriend.tally.berry' : 'befriend.tally.berries', { n }));
  else if (n === 1) out.push(line('befriend.tally.berryWasted'));
  else if (w === n) out.push(line('befriend.tally.allWasted', { n }));
  else if (w === 1) out.push(line('befriend.tally.oneWasted', { n }));
  else out.push(line('befriend.tally.someWasted', { n, w }));

  if (f.mistimed === 1) out.push(line('befriend.tally.mistimed'));
  else if (f.mistimed > 1) out.push(line('befriend.tally.mistimeds', { n: f.mistimed }));

  if (f.offers === 0 && f.mistimed === 0) out.push(line('befriend.tally.waited'));
  out.push(line('befriend.tally.time', { n: Math.max(1, Math.round(f.elapsed)) }));
  return out;
}
