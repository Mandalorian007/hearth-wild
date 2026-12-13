/**
 * Walking by keys to a place the game points at, in any scene that says where the traveller
 * stands: the hearth (`data-hero`, `data-goal`) and the road (`data-tx`/`data-ty`, `data-goal`).
 *
 * The hand steers eight ways toward the point and steps round whatever stops it, as a player
 * does. The budget is game time, so a slow machine does not make a walk fail; a walk that does
 * fail says where the traveller stood and what the screen said.
 */
import type { Page } from '@playwright/test';
import { gameClock, sleep } from './clock';
import { facts, sayFacts } from './facts';

export type Point = readonly [number, number];

/** Where a walk is going: a point, the gold marker, or a thing that moves. */
export type Target = Point | 'goal' | (() => Promise<Point | null>);

const point = (raw: string | undefined): Point | null => {
  if (!raw) return null;
  const [x, y] = raw.split(',').map(Number);
  return Number.isFinite(x) && Number.isFinite(y) ? [x as number, y as number] : null;
};

/** The traveller and the marker, as the top scene publishes them. */
export async function standing(page: Page): Promise<{
  hero: Point | null;
  goal: Point | null;
  data: Record<string, string>;
}> {
  const data = await page
    .evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>('.hw-screen')].filter(
        (el) => !el.hidden,
      );
      const top = all[all.length - 1];
      return top ? ({ ...top.dataset } as Record<string, string>) : {};
    })
    .catch(() => ({}) as Record<string, string>);
  const hero =
    point(data.hero) ??
    (data.tx !== undefined && data.ty !== undefined ? [Number(data.tx), Number(data.ty)] : null);
  return { hero, goal: point(data.goal), data };
}

export interface WalkOptions {
  /** Game seconds the walk may take (default 14). */
  game?: number;
  /** Fail when the walk does not arrive (default true). False: return false instead. */
  must?: boolean;
  /** How close on each axis counts as "in line" (world px, default 45). */
  slack?: number;
  /** The four keys: up, left, down, right. */
  keys?: readonly [string, string, string, string];
}

/**
 * Walk toward `to` until `done` says so (it is given the scene's facts, so most walks need no
 * round trip of their own: `(d) => d.prompt === 'hearthstone'`). Every key is let go at the end.
 */
export async function walkTo(
  page: Page,
  to: Target,
  done: (data: Record<string, string>) => boolean | Promise<boolean>,
  opts: WalkOptions = {},
): Promise<boolean> {
  const budget = opts.game ?? 14;
  const slack = opts.slack ?? 45;
  const [up, left, down, right] = opts.keys ?? ['w', 'a', 's', 'd'];
  const held = new Set<string>();
  const set = async (key: string, on: boolean): Promise<void> => {
    if (on === held.has(key)) return;
    if (on) {
      held.add(key);
      await page.keyboard.down(key);
    } else {
      held.delete(key);
      await page.keyboard.up(key);
    }
  };
  const c0 = await gameClock(page);
  const t0 = Date.now();
  // Game seconds since the walk began; the wall's when the page has no clock.
  const spent = async (): Promise<number> => {
    const c = await gameClock(page);
    return c.source === 'none' || c.source !== c0.source
      ? (Date.now() - t0) / 1000
      : c.sim - c0.sim;
  };
  let last = '';
  let stuckAt = 0;
  let roundUntil = -1;
  let turn = false;
  let arrived = false;
  try {
    for (;;) {
      const s = await standing(page);
      if (await done(s.data)) {
        arrived = true;
        break;
      }
      const now = await spent();
      // The wall bound is for a game that stands still (a page opened over the walk).
      if (now >= budget || (Date.now() - t0) / 1000 > Math.max(20, budget * 10)) break;
      const target = to === 'goal' ? s.goal : typeof to === 'function' ? await to() : to;
      if (s.hero && target) {
        const dx = target[0] - s.hero[0];
        const dy = target[1] - s.hero[1];
        const at = `${s.hero[0]},${s.hero[1]}`;
        if (at !== last) {
          last = at;
          stuckAt = now;
        } else if (held.size > 0 && now - stuckAt > 0.5 && now > roundUntil) {
          // Something solid in the way: step round it, the other way each time.
          roundUntil = now + 0.7;
          turn = !turn;
        }
        if (now < roundUntil) {
          const sideways = Math.abs(dy) >= Math.abs(dx);
          await set(right, sideways && turn);
          await set(left, sideways && !turn);
          await set(down, !sideways && turn);
          await set(up, !sideways && !turn);
        } else {
          // Inside the slack on both axes and still not done: the fact wants it nearer than
          // the slack is wide, so keep closing on the longer axis (to within a few px).
          const near = Math.abs(dx) <= slack && Math.abs(dy) <= slack;
          const sx = near ? (Math.abs(dx) >= Math.abs(dy) ? 4 : Infinity) : slack;
          const sy = near ? (Math.abs(dy) > Math.abs(dx) ? 4 : Infinity) : slack;
          await set(right, dx > sx);
          await set(left, dx < -sx);
          await set(down, dy > sy);
          await set(up, dy < -sy);
        }
      }
      await sleep(50);
    }
  } finally {
    for (const key of [up, left, down, right]) await set(key, false).catch(() => {});
  }
  if (!arrived && opts.must !== false) {
    const goal = typeof to === 'function' ? 'a moving thing' : String(to);
    throw new Error(
      `walked toward ${goal} for ${budget} s of game time and did not arrive ` +
        `(${((Date.now() - t0) / 1000).toFixed(1)} s on the wall).\n  now: ${sayFacts(await facts(page))}`,
    );
  }
  return arrived;
}
