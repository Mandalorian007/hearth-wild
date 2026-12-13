// Every plate id the story pages name has a painter, and every painter runs.
import { describe, expect, it } from 'vitest';
import { PLATE_IDS } from '../content/lines/story';
import { boilSeed, type Ctx2D, setCtx, setSeed } from './ink';
import type { PlateLight } from './painters/backdrops';
import { STORY_PLATES, storyPlateIds } from './painters/plates';

/** A Canvas2D stand-in that accepts any call and notes whether a number was ever NaN. */
function recorder(): { ctx: Ctx2D; calls: () => number; bad: () => string[] } {
  let calls = 0;
  const bad: string[] = [];
  const state: Record<string, unknown> = { globalAlpha: 1, canvas: { width: 640, height: 360 } };
  const fn =
    (name: string) =>
    (...args: unknown[]) => {
      calls++;
      for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) bad.push(name);
      if (name === 'getImageData') return { data: new Uint8ClampedArray(4) };
      if (name === 'measureText') return { width: 10 };
      return proxy;
    };
  const proxy: Ctx2D = new Proxy(state, {
    get: (o, k: string) => (k in o ? o[k] : fn(k)),
    set: (o, k: string, v) => {
      o[k] = v;
      return true;
    },
  }) as unknown as Ctx2D;
  return { ctx: proxy, calls: () => calls, bad: () => bad };
}

describe('story plates', () => {
  it('has a painter for every plate id the story names', () => {
    const ids = new Set(storyPlateIds());
    const missing = Object.values(PLATE_IDS).filter((id) => !ids.has(id));
    expect(missing).toEqual([]);
  });

  it.each(storyPlateIds())('%s paints, with finite numbers and sane lights', (id) => {
    const spec = STORY_PLATES[id]!;
    const r = recorder();
    setCtx(r.ctx);
    spec.paint(spec.W ?? 640, 360);
    setSeed(boilSeed(Math.floor(spec.t / 0.32)));
    const LS: PlateLight[] = [];
    spec.draw(spec.t, LS);
    spec.fx?.(spec.t, spec.W ?? 640, 360);
    expect(r.calls()).toBeGreaterThan(50);
    expect(r.bad()).toEqual([]);
    expect(LS.length).toBeGreaterThan(0);
    expect(LS.length).toBeLessThanOrEqual(40);
    for (const l of LS) {
      expect(Number.isFinite(l[0] + l[1] + l[2] + l[4] + l[5])).toBe(true);
      expect(l[3]).toMatch(/^\d+,\d+,\d+$/);
    }
    expect(spec.focus).toBeGreaterThanOrEqual(0);
    expect(spec.focus).toBeLessThanOrEqual(1);
  });

  it('keeps frost for harm: the home plates carry no cold light', () => {
    for (const id of ['hearthAtWork', 'mendingBench', 'homeAgain', 'endingValley']) {
      const spec = STORY_PLATES[id]!;
      const r = recorder();
      setCtx(r.ctx);
      const LS: PlateLight[] = [];
      spec.draw(spec.t, LS);
      for (const l of LS) {
        const [red, , blue] = l[3].split(',').map(Number) as [number, number, number];
        expect(red, `${id} light ${l[3]}`).toBeGreaterThan(blue);
      }
    }
  });
});
