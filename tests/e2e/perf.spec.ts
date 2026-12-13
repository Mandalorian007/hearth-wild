/**
 * The frame cost guard: a scene's frame must not allocate above a budget, and must not take
 * absurdly long. Four busy moments: the hearth, a road fight with many Hollows, a Warden fight
 * and the meadow.
 *
 * How it measures, and why it holds on a loaded machine:
 * - The game loop is stopped and frames are driven by hand (`loop.tickOnce(1 / 60)`), so a
 *   measure covers an exact number of whole frames (update and render) whatever the display
 *   or the machine is doing.
 * - Allocation is the growth of the JS heap across a batch of frames that starts on a full
 *   collection, less the growth of the same round trip with no frames. A batch is short (a
 *   third of a megabyte at most) so that no collection falls inside it: with batches of sixty
 *   frames the fights read anything from a tenth of the truth upward. A collection can only
 *   make a batch read low, never high; the median of nine batches sets such batches aside,
 *   and a median near zero fails the test as a broken measure.
 * - That measure alone would be blind to the worst case: a frame that allocates by the hundred
 *   kilobytes forces a collection into every batch and reads low (tried: 48 KB more a frame read
 *   as 10 KB more). So the same moment is measured a second way, with V8's sampling heap
 *   profiler told to keep what a collection frees: an estimate that no collection can lower.
 *   The scene's number is the larger of the two.
 * - A fight ends: the bot wins, or falls. A batch counts only if the scene was at its busy
 *   moment when the batch began and still in it when the batch ended; otherwise the scene is
 *   started again and the batch taken again. So the number is never that of a results panel.
 * - Young code allocates more: until V8 has optimised a function, every fraction it computes
 *   is a small heap object. So each scene is played once to warm the code, started again, and
 *   measured at its busy moment; a measure over budget is taken again after more frames, and
 *   the test fails only when every round is over. Compiling runs on other threads, so a
 *   loaded machine can be late to optimise, never early.
 * - Frame time is the median of hand-driven frames: script time for update and render, the
 *   draw calls encoded. It is not the GPU's time and not what the display shows. The limit is
 *   half a 60 fps frame, some twenty times what these scenes take.
 *
 * What this catches: a frame that starts building arrays, strings, closures or DOM by the
 * kilobyte, and a frame whose script time explodes. What it cannot see: a few hundred bytes
 * more per frame (below the spread between runs), and anything about the GPU.
 */
import type { CDPSession, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { boot, DEV_URL, screen } from './helpers';

type DevGame = {
  __hw: {
    loop: { stop(): void; tickOnce(dt: number): void };
    sound?: { prepare(): Promise<void> };
    renderer: { stats: { drawCalls: number } };
    art: { stage: { stats: { sprites: number } } };
    flow: { jump(name: string, params: unknown): void };
  };
};

/** Bytes a frame may allocate: about three times what these scenes do once the code is warm. */
const BYTES_PER_FRAME = 32 * 1024;
/** Script time a frame may take at the median, in ms: half a 60 fps frame. */
const FRAME_MS = 8;
/** The engine alone allocates about 3 KB a frame: a measure under this measured nothing. */
const FLOOR = 1024;
/** Frames in one allocation batch, and how many batches make a measure. */
const BATCH = 20;
const BATCHES = 9;
/** Frames under the sampling profiler. */
const SAMPLED = 120;
/** Frames played to warm the code before the scene is started again. */
const WARM = 900;
/** Measures taken before a scene over budget (or a measure that read nothing) fails. */
const ROUNDS = 3;
/** The keeper of the meadow measured (`KEEPER_OF_REGION.stormfield`). */
const KEEPER = 'glimmoth';

interface Moment {
  name: string;
  route: string;
  root: string;
  /** Start the scene again (dev flow jump), so the busy moment comes round with warm code. */
  again?: { scene: string; params: unknown };
  /** True once the scene is at its busy moment. */
  busy(page: Page): Promise<boolean>;
  /** True while the scene is still in it (a fight thins out before it ends). */
  holds(page: Page): Promise<boolean>;
}

/** A fact the road publishes on its root; '' once the road is gone. */
const fact = (page: Page, name: string): Promise<string> =>
  page.evaluate(
    (attr) => document.querySelector('[data-screen="expedition"]')?.getAttribute(attr) ?? '',
    `data-${name}`,
  );
const fighting = async (page: Page) => (await fact(page, 'status')) === 'active';
const hollows = async (page: Page) => Number(await fact(page, 'hollows'));
const warden = (page: Page): Promise<boolean> =>
  page.evaluate(() => document.querySelector('[data-screen="expedition"] .hwx-warden') !== null);
const shown = (page: Page, name: string): Promise<boolean> =>
  page.evaluate((n) => document.querySelector(`[data-screen="${n}"]`) !== null, name);

const MOMENTS: Moment[] = [
  {
    name: 'the hearth',
    route: '?scene=hearth',
    root: 'hearth',
    busy: (page) => shown(page, 'hearth'),
    holds: (page) => shown(page, 'hearth'),
  },
  {
    name: 'a road fight with many Hollows',
    route: '?scene=expedition&dest=ringworks&stage=1&bot=1&seed=3',
    root: 'expedition',
    again: { scene: 'expedition', params: { destination: 'ringworks', stage: 1 } },
    busy: async (page) => (await fighting(page)) && (await hollows(page)) >= 5,
    holds: async (page) => (await fighting(page)) && (await hollows(page)) >= 3,
  },
  {
    name: 'a Warden fight',
    route: '?scene=expedition&dest=highDraught&stage=3&bot=1&seed=7',
    root: 'expedition',
    again: { scene: 'expedition', params: { destination: 'highDraught', stage: 3 } },
    busy: async (page) => (await fighting(page)) && (await warden(page)),
    holds: async (page) => (await fighting(page)) && (await warden(page)),
  },
  {
    name: 'the meadow',
    route: '?scene=befriend&region=stormfield&bot=1&seed=4',
    root: 'befriend',
    again: { scene: 'befriend', params: { region: 'stormfield', keeper: KEEPER } },
    busy: (page) => shown(page, 'befriend'),
    holds: (page) => shown(page, 'befriend'),
  },
];

/** Drive `n` whole frames by hand; returns the median frame time in ms when `timed`. */
async function frames(page: Page, n: number, timed = false): Promise<number> {
  return page.evaluate(
    ({ n, timed }) => {
      const { loop } = (window as unknown as DevGame).__hw;
      if (!timed) {
        for (let i = 0; i < n; i++) loop.tickOnce(1 / 60);
        return 0;
      }
      const ms: number[] = [];
      for (let i = 0; i < n; i++) {
        const t0 = performance.now();
        loop.tickOnce(1 / 60);
        ms.push(performance.now() - t0);
      }
      ms.sort((a, b) => a - b);
      return ms[ms.length >> 1] ?? 0;
    },
    { n, timed },
  );
}

/** Start the scene again, where it can be. */
async function restart(page: Page, m: Moment): Promise<void> {
  if (!m.again) return;
  await page.evaluate(
    ({ scene, params }) => (window as unknown as DevGame).__hw.flow.jump(scene, params),
    m.again,
  );
  await frames(page, 2);
}

/** Play by hand until the scene is at its busy moment; a fight that ended first starts again. */
async function untilBusy(page: Page, m: Moment): Promise<void> {
  for (let i = 0; i < 600; i++) {
    if (await m.busy(page)) return;
    if (i % 150 === 149) await restart(page, m);
    await frames(page, 30);
  }
  throw new Error(`${m.name}: the busy moment never came in 18000 frames`);
}

const used = async (cdp: CDPSession) => (await cdp.send('Runtime.getHeapUsage')).usedSize;

/** Heap growth over `n` frames from a fresh collection, less the cost of the asking itself. */
async function growth(page: Page, cdp: CDPSession, n: number): Promise<number> {
  await cdp.send('HeapProfiler.collectGarbage');
  const a = await used(cdp);
  await frames(page, n);
  const b = await used(cdp);
  await cdp.send('HeapProfiler.collectGarbage');
  const c = await used(cdp);
  await frames(page, 0);
  const d = await used(cdp);
  return b - a - (d - c);
}

/** Bytes allocated per frame by heap growth: the median of `BATCHES` batches in the busy moment. */
async function grownPerFrame(page: Page, cdp: CDPSession, m: Moment): Promise<number> {
  const per: number[] = [];
  for (let tries = 0; per.length < BATCHES; tries++) {
    if (tries >= BATCHES * 8) throw new Error(`${m.name}: the busy moment never held for a batch`);
    if (!(await m.holds(page))) {
      await restart(page, m);
      await untilBusy(page, m);
    }
    const bytes = (await growth(page, cdp, BATCH)) / BATCH;
    if (await m.holds(page)) per.push(bytes);
  }
  per.sort((a, b) => a - b);
  return Math.round(per[BATCHES >> 1] ?? 0);
}

interface SampledNode {
  selfSize: number;
  children: SampledNode[];
}
const selfSizes = (n: SampledNode): number =>
  n.children.reduce((sum, c) => sum + selfSizes(c), n.selfSize);

/** Bytes allocated per frame by the sampling profiler, collected or not, in the busy moment. */
async function sampledPerFrame(page: Page, cdp: CDPSession, m: Moment): Promise<number> {
  for (let tries = 0; tries < 8; tries++) {
    if (!(await m.holds(page))) {
      await restart(page, m);
      await untilBusy(page, m);
    }
    await cdp.send('HeapProfiler.startSampling', {
      samplingInterval: 2048,
      includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true,
    });
    await frames(page, SAMPLED);
    const { profile } = await cdp.send('HeapProfiler.stopSampling');
    if (await m.holds(page)) return Math.round(selfSizes(profile.head) / SAMPLED);
  }
  throw new Error(`${m.name}: the busy moment never held for the sampled frames`);
}

/** Median script time of a frame, in ms, over frames inside the busy moment. */
async function frameMs(page: Page, m: Moment): Promise<number> {
  for (let tries = 0; tries < 8; tries++) {
    if (!(await m.holds(page))) {
      await restart(page, m);
      await untilBusy(page, m);
    }
    const ms = await frames(page, 120, true);
    if (await m.holds(page)) return ms;
  }
  throw new Error(`${m.name}: the busy moment never held for the timed frames`);
}

test.describe('frame cost', () => {
  for (const m of MOMENTS) {
    test(`${m.name}: a frame stays inside its allocation and time budget`, async ({ page }) => {
      test.setTimeout(120_000);
      await boot(page, DEV_URL + m.route);
      await expect(screen(page, m.root)).toBeVisible();
      // The sounds are built on the main thread after boot: wait them out, then take the loop.
      await page.evaluate(async () => {
        const hw = (window as unknown as DevGame).__hw;
        await hw.sound?.prepare();
        hw.loop.stop();
      });
      const cdp = await page.context().newCDPSession(page);

      // Once through to warm the code, then the busy moment again.
      await untilBusy(page, m);
      await frames(page, WARM);
      await restart(page, m);
      await untilBusy(page, m);

      const drawn = await page.evaluate(() => {
        const hw = (window as unknown as DevGame).__hw;
        return { calls: hw.renderer.stats.drawCalls, sprites: hw.art.stage.stats.sprites };
      });
      expect(drawn.calls, 'the hand-driven frames draw').toBeGreaterThan(0);
      expect(drawn.sprites, 'the stage has sprites on it').toBeGreaterThan(0);

      const rounds: string[] = [];
      let bytes = 0;
      for (let r = 0; r < ROUNDS; r++) {
        if (r > 0) await frames(page, WARM);
        const grown = await grownPerFrame(page, cdp, m);
        const sampled = await sampledPerFrame(page, cdp, m);
        bytes = Math.max(grown, sampled);
        rounds.push(`${grown} grown / ${sampled} sampled`);
        if (bytes > FLOOR && bytes <= BYTES_PER_FRAME) break;
      }
      const ms = await frameMs(page, m);
      test.info().annotations.push({
        type: 'frame cost',
        description: `B/frame ${rounds.join(', ')}; median ${ms.toFixed(2)} ms`,
      });

      expect(bytes, `bytes per frame: ${rounds.join(', ')}`).toBeGreaterThan(FLOOR);
      expect(bytes, `bytes per frame: ${rounds.join(', ')}`).toBeLessThanOrEqual(BYTES_PER_FRAME);
      expect(ms, 'median script time of a frame, ms').toBeLessThan(FRAME_MS);
    });
  }
});
