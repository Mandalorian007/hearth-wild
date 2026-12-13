/**
 * Waiting for a fact, and pressing for an effect.
 *
 * A budget here is game time (see clock.ts): "this happens within 10 s of play". On a loaded
 * machine the game runs slow and the same wait takes longer on the wall, so a test fails when
 * the game is wrong and not when the machine is busy. When a wait does fail it says what it
 * waited for, how long in both clocks, and where the game stood.
 */
import type { Page } from '@playwright/test';
import { type Clock, frames, gameClock, sleep } from './clock';
import { facts, sayFacts } from './facts';

export interface Budget {
  /** Game seconds to wait (default 10). */
  game?: number;
  /** Ms between looks (default 50). */
  every?: number;
}

/**
 * Seconds of the wall a wait may take whatever the game clock says. A game at a tenth of real
 * time is a broken machine, not a slow one, and a stopped clock (a pause, a page with no game)
 * must still end: so ten times the budget, and never under 15 s.
 */
const wallCap = (game: number): number => Math.max(15, game * 10);

/** Game seconds from `a` to `b`; the wall's when there is no clock or it started again. */
function elapsed(a: Clock, b: Clock, wallMs: number): number {
  if (a.source === 'none' || a.source !== b.source || b.sim < a.sim) return wallMs / 1000;
  return b.sim - a.sim;
}

/**
 * Wait until `ok` is true. `what` finishes the sentence "waited for …" and is all a reader of
 * a failed run gets, so say the fact in plain words: 'the prompt to name the hearthstone'.
 *
 * A game that stands still (paused, or no game on the page) is waited for on the wall.
 */
export async function until(
  page: Page,
  what: string,
  ok: () => Promise<boolean> | boolean,
  budget: Budget = {},
): Promise<void> {
  const game = budget.game ?? 10;
  const every = budget.every ?? 50;
  const from = await gameClock(page);
  const t0 = Date.now();
  // Wall seconds counted in place of a game clock that stands still (paused, or no frames).
  let stood = 0;
  let lastSim = from.sim;
  let moved = t0;
  let looked = t0;
  for (;;) {
    if (await ok()) return;
    const now = await gameClock(page);
    const t = Date.now();
    const wall = t - t0;
    if (now.sim !== lastSim) {
      lastSim = now.sim;
      moved = t;
    } else if (t - moved > 500) {
      stood += (t - looked) / 1000;
    }
    looked = t;
    const spent = from.source === 'none' ? wall / 1000 : elapsed(from, now, wall) + stood;
    if (spent >= game || wall / 1000 >= wallCap(game)) {
      if (await ok()) return;
      const speed = wall > 0 ? elapsed(from, now, wall) / (wall / 1000) : 1;
      throw new Error(
        `waited ${game} s of game time for ${what}: it did not happen ` +
          `(${(wall / 1000).toFixed(1)} s on the wall, the game ran at ${speed.toFixed(2)}x).\n` +
          `  now: ${sayFacts(await facts(page))}`,
      );
    }
    await sleep(every);
  }
}

/** Hold a key across two frames: the game reads input once a frame. */
async function strike(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await frames(page, 2);
  await page.keyboard.up(key);
  await frames(page, 2);
}

/**
 * Press a key once and wait for what it does. One press, never a second: a press the game
 * drops is a bug to find, not to press through. The failure says which key, what it was for,
 * and what the screen offered at the time.
 *
 * `ready`, when given, is waited for first: the fact that says the scene will take the key
 * (the prompt is up, the page has stopped settling).
 */
export async function press(
  page: Page,
  key: string,
  effect: { what: string; ok: () => Promise<boolean> | boolean; ready?: () => Promise<boolean> },
  budget: Budget = { game: 5 },
): Promise<void> {
  if (effect.ready) await until(page, `the game to be ready for ${key}`, effect.ready, budget);
  const before = sayFacts(await facts(page));
  await strike(page, key);
  try {
    await until(page, effect.what, effect.ok, budget);
  } catch (err) {
    throw new Error(
      `pressed ${key} for ${effect.what}; ${(err as Error).message}\n  at the press: ${before}`,
    );
  }
}

/**
 * Hold a key until `ok` is true, then let go: how a player gathers, builds or lends a hand.
 * The key is always let go, pass or fail.
 */
export async function holdUntil(
  page: Page,
  key: string,
  what: string,
  ok: () => Promise<boolean> | boolean,
  budget: Budget = { game: 10 },
): Promise<void> {
  await page.keyboard.down(key);
  try {
    await frames(page, 2);
    await until(page, `${what} (holding ${key})`, ok, budget);
  } finally {
    await page.keyboard.up(key).catch(() => {});
  }
}
