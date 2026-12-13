/**
 * The game's own clock, read from a test.
 *
 * The game is a fixed-step sim (1/60 s) fed by the page's frames. The engine clamps a frame to
 * 0.25 s and runs at most 8 steps in it, so once frames come slower than 133 ms the game runs
 * slower than the wall: a loaded machine does not make the game late, it makes it slow. A test
 * that sleeps "2 s" for something the game does in 2 s is then wrong by whatever the load is.
 * So tests count game time, not wall time.
 *
 * Every page gets a mirror of the engine's stepper (`installClock`, done by the fixture): it
 * counts the same frames with the same clamp and cap, in every build. On the dev server the
 * true clock (`__hw.loop.time`) is read instead. The mirror cannot see a pause (the loop skips
 * updates under the pause menu); the dev clock can.
 */
import type { BrowserContext, Page } from '@playwright/test';

export interface Clock {
  /** Seconds the sim has run. */
  sim: number;
  /** Frames drawn. */
  frames: number;
  /** Seconds of wall time since the page began counting. */
  wall: number;
  /** The longest gap between two frames, ms. */
  worstFrameMs: number;
  /** Where `sim` came from: the engine (dev server) or the frame mirror. */
  source: 'engine' | 'mirror' | 'none';
}

type MirrorWindow = {
  __e2eClock?: { sim: number; frames: number; t0: number; last: number; worst: number };
  __hw?: { loop?: { time?: { simTime: number; frame: number }; isRunning?: boolean } };
};

/** Count frames on every page of `context` from its first script on. */
export async function installClock(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const w = window as unknown as MirrorWindow;
    if (w.__e2eClock) return;
    const STEP = 1 / 60;
    const MAX_FRAME = 0.25;
    const MAX_STEPS = 8;
    const c = { sim: 0, frames: 0, t0: performance.now(), last: -1, worst: 0 };
    w.__e2eClock = c;
    let acc = 0;
    const tick = (t: number): void => {
      if (c.last >= 0) {
        const gap = t - c.last;
        if (gap > c.worst) c.worst = gap;
        acc += Math.min(Math.max(gap / 1000, 0), MAX_FRAME);
        let steps = Math.floor(acc / STEP + 1e-9);
        if (steps > MAX_STEPS) {
          steps = MAX_STEPS;
          acc = 0;
        } else {
          acc -= steps * STEP;
        }
        c.sim += steps * STEP;
      }
      c.last = t;
      c.frames += 1;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** A wall-clock sleep on the test's side (the page is not asked). */
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const NO_CLOCK: Clock = { sim: 0, frames: 0, wall: 0, worstFrameMs: 0, source: 'none' };

/** Read the game clock now. Never throws: a page that is closed or mid-load reads as `none`. */
export async function gameClock(page: Page): Promise<Clock> {
  return page
    .evaluate((): Clock => {
      const w = window as unknown as MirrorWindow;
      const m = w.__e2eClock;
      const wall = m ? (performance.now() - m.t0) / 1000 : 0;
      const time = w.__hw?.loop?.time;
      if (time && typeof time.simTime === 'number') {
        return {
          sim: time.simTime,
          frames: time.frame,
          wall,
          worstFrameMs: Math.round(m?.worst ?? 0),
          source: 'engine',
        };
      }
      if (!m) return { sim: 0, frames: 0, wall: 0, worstFrameMs: 0, source: 'none' };
      return {
        sim: m.sim,
        frames: m.frames,
        wall,
        worstFrameMs: Math.round(m.worst),
        source: 'mirror',
      };
    })
    .catch(() => NO_CLOCK);
}

/**
 * How fast the game ran against the wall between two readings: 1 is real time, 0.5 is half
 * speed. Null when no time passed or the clock was not the same one.
 */
export function gameSpeed(from: Clock, to: Clock): number | null {
  const wall = to.wall - from.wall;
  if (from.source !== to.source || to.source === 'none' || wall <= 0.2) return null;
  return (to.sim - from.sim) / wall;
}

/**
 * Wait for `seconds` of game time: never less than that much of the wall, and as much more as
 * a slow game needs. A game that is not running (paused, a page with no game, frames stopped)
 * is not waited for: the wait then ends after `seconds` of the wall, as a plain sleep would.
 * The wall is capped at four times the ask plus 5 s, so a stopped clock can never hang a test.
 *
 * "That much play" is counted to within one frame's worth (8 steps, 133 ms): even at full speed
 * the sim trails the wall by up to a frame, and waiting that frame out turned a 150 ms key
 * hold into 300 ms. Measured on `hearth.spec.ts` "held Strike turns to the Hollow", alone,
 * 15 runs: 0 failed on plain sleeps, 9 failed when the wait insisted on the last step (the
 * traveller walked 130 px where 45 were meant). So the watching is done inside the page in one call, beside the sleep, not by round trips.
 */
/** The most the sim trails the wall at full speed: one frame of 8 steps. */
const FRAME_LAG = 8 / 60;

/** Waits shorter than this many seconds are slept on the wall alone. */
const SHORT = 0.5;

export async function gameSeconds(page: Page, seconds: number): Promise<void> {
  if (seconds <= 0) return;
  const need = seconds - FRAME_LAG;
  // Under half a second it is a plain sleep. Asking the page anything costs up to a frame
  // (the call waits its turn on the page's one thread; worst frame seen 150 ms), which a
  // short key hold cannot afford: with one call beside a 150 ms hold the same test still
  // failed 1 run in 15.
  if (seconds < SHORT) return sleep(seconds * 1000);
  const watched = page
    .evaluate(
      ([seconds, need]) =>
        new Promise<void>((done) => {
          const w = window as unknown as MirrorWindow;
          const read = (): number | null => {
            const time = w.__hw?.loop?.time;
            if (time && typeof time.simTime === 'number') return time.simTime;
            return w.__e2eClock ? w.__e2eClock.sim : null;
          };
          const from = read();
          if (from === null) return done();
          const t0 = performance.now();
          const cap = seconds * 4000 + 5000;
          let last = from;
          let moved = t0;
          const timer = setInterval(() => {
            const now = performance.now();
            const sim = read();
            const end = (): void => {
              clearInterval(timer);
              done();
            };
            if (sim === null || sim < last || now - t0 >= cap) return end();
            const walled = now - t0 >= seconds * 1000;
            // Asked-for play has passed (to within a frame) and so has the wall.
            if (walled && sim - from >= need) return end();
            // It did not move at all through the wait: paused. The wall's time is the answer.
            // (A quarter second at least: one late frame is not a pause.)
            if (walled && now - t0 >= 250 && sim === from) return end();
            if (sim !== last) {
              last = sim;
              moved = now;
            } else if (walled && now - moved > 1000) {
              // Standing still for a second: paused, or no frames. Do not wait for it.
              return end();
            }
          }, 4);
        }),
      [seconds, need] as const,
    )
    .catch(() => undefined);
  await Promise.all([sleep(seconds * 1000), watched]);
}

/**
 * Dev server only. Run the game forward by `seconds` of its own time, now: the real loop is
 * stepped (`loop.tickOnce(1/60)`: input, flow, scene, render), so the sim is the same sim, only
 * sooner. For waits the test has no part in: a build timer, a night, a cooldown. Stops early
 * when `until` (asked every half second of play) is true. Returns the game seconds stepped.
 *
 * It moves the sim only. Anything on the wall clock (CSS, a panel's press guard, the ending's
 * settling second) is not hurried, and held keys stay held through it.
 */
export async function fastForward(
  page: Page,
  seconds: number,
  until?: () => Promise<boolean> | boolean,
): Promise<number> {
  const steps = Math.round(seconds * 60);
  let done = 0;
  while (done < steps) {
    if (until && (await until())) break;
    // Half a second of play at a time, so `until` is asked often enough.
    const batch = Math.min(30, steps - done);
    await page.evaluate((n) => {
      const w = window as unknown as { __hw?: { loop: { tickOnce(dt: number): void } } };
      if (!w.__hw) throw new Error('fastForward needs the dev server (window.__hw)');
      for (let i = 0; i < n; i++) w.__hw.loop.tickOnce(1 / 60);
    }, batch);
    done += batch;
  }
  return done / 60;
}

/** Wait for `n` frames to be drawn (default two: one for the sim to read, one to show it). */
export async function frames(page: Page, n = 2): Promise<void> {
  await page.evaluate(
    (count) =>
      new Promise<void>((done) => {
        let left = count;
        const tick = (): void => {
          left -= 1;
          if (left <= 0) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    n,
  );
}
