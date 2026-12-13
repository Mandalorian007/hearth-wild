import { describe, expect, it } from 'vitest';
import { BLESSINGS, BUILDINGS, ELEMENTS, KEEPERS, RESOURCES } from '../rules/types';
import { allIconIds, iconSource } from './index';
import { boilSeed, type Ctx2D, R, setCtx, setSeed } from './ink';
import { ENEMIES, paintFrame, SPRITES, spriteDef, spriteIds } from './sprites';

/** A Canvas2D stand-in that records every call and assignment as one growing hash. */
function recorder(): { ctx: Ctx2D; hash: () => number; calls: () => number } {
  let h = 2166136261;
  let n = 0;
  const mix = (s: string) => {
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  };
  const note = (v: unknown): string =>
    typeof v === 'number'
      ? Number.isFinite(v)
        ? v.toFixed(3)
        : 'NaN!'
      : typeof v === 'string'
        ? v
        : typeof v;
  const make = (): unknown =>
    new Proxy(
      {},
      {
        get: (_t, key) => {
          if (key === 'canvas') return { width: 640, height: 360 };
          if (key === 'globalAlpha') return 1;
          return (...args: unknown[]) => {
            n++;
            mix(`${String(key)}(${args.map(note).join(',')})`);
            return make();
          };
        },
        set: (_t, key, v) => {
          mix(`${String(key)}=${note(v)}`);
          return true;
        },
      },
    );
  return { ctx: make() as Ctx2D, hash: () => h >>> 0, calls: () => n };
}

function paintAll(): { hash: number; calls: number; frames: number; bad: string[] } {
  const rec = recorder();
  setCtx(rec.ctx);
  let frames = 0;
  const bad: string[] = [];
  for (const d of SPRITES) {
    for (const [pose, def] of Object.entries(d.poses)) {
      for (let i = 0; i < def.n; i++) {
        const before = rec.calls();
        setSeed(boilSeed(i));
        paintFrame(d, def, i);
        frames++;
        if (rec.calls() === before) bad.push(`${d.id}/${pose}/${i}`);
      }
    }
  }
  return { hash: rec.hash(), calls: rec.calls(), frames, bad };
}

describe('ink', () => {
  it('draws the same random numbers from the same seed', () => {
    setSeed(42);
    const a = [R(), R(), R(), R()];
    setSeed(42);
    expect([R(), R(), R(), R()]).toEqual(a);
    for (const v of a) {
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('boils on three seeds', () => {
    expect(new Set([0, 1, 2, 3, 4, 5, -1].map(boilSeed)).size).toBe(3);
    expect(boilSeed(3)).toBe(boilSeed(0));
  });
});

describe('sprites', () => {
  it('has a sprite for every keeper, hollow keeper, enemy, warden, ring and building', () => {
    const ids = new Set(spriteIds());
    const want = [
      'hero',
      'ringwright',
      ...KEEPERS,
      ...KEEPERS.map((k) => `hollow.${k}`),
      ...ENEMIES,
      ...ELEMENTS.map((e) => `warden.${e}`),
      ...ELEMENTS.map((e) => `ring.${e}`),
      ...BUILDINGS,
    ];
    expect(want.filter((id) => !ids.has(id))).toEqual([]);
    expect(ids.size).toBe(spriteIds().length);
  });

  it('gives each kind the poses the scenes ask for', () => {
    const missing: string[] = [];
    const need = (id: string, poses: string[]) => {
      const d = spriteDef(id);
      for (const p of poses) if (!d?.poses[p]) missing.push(`${id}/${p}`);
    };
    need('hero', [
      'idle',
      'blink',
      'walk',
      'strike1',
      'strike2',
      'strike3',
      'sidestep',
      'hurt',
      'kneel',
      'offer',
    ]);
    for (const k of KEEPERS)
      need(k, ['idle', 'blink', 'walk', 'carry', 'work', 'happy', 'eat', 'sleep', 'startled']);
    for (const e of ENEMIES) need(e, ['idle', 'hurt', 'broken']);
    for (const e of ENEMIES.filter((x) => x !== 'wick')) need(e, ['walk', 'windup', 'attack']);
    for (const b of BUILDINGS) need(b, ['idle', 'work', 'plan']);
    expect(missing).toEqual([]);
  });

  it('paints every frame, with finite numbers, the same way every time', () => {
    const a = paintAll();
    const b = paintAll();
    expect(a.bad).toEqual([]);
    expect(a.frames).toBeGreaterThan(500);
    expect(b.hash).toBe(a.hash);
    expect(b.calls).toBe(a.calls);
    // 'NaN!' in the stream would change nothing between runs, so look for it directly.
    const rec = recorder();
    setCtx(rec.ctx);
    const seen: string[] = [];
    const real = rec.ctx as unknown as Record<string, (...a: unknown[]) => unknown>;
    for (const d of SPRITES) {
      for (const [pose, def] of Object.entries(d.poses)) {
        const spy = new Proxy(real, {
          get: (t, key) => {
            const v = t[key as string];
            if (typeof v !== 'function') return v;
            return (...args: unknown[]) => {
              if (args.some((x) => typeof x === 'number' && !Number.isFinite(x)))
                seen.push(`${d.id}/${pose}.${String(key)}`);
              return v(...args);
            };
          },
        });
        setCtx(spy as unknown as Ctx2D);
        for (let i = 0; i < def.n; i++) {
          setSeed(boilSeed(i));
          paintFrame(d, def, i);
        }
      }
    }
    expect([...new Set(seen)]).toEqual([]);
  });
});

describe('icons', () => {
  it('has an icon for every keeper, enemy, building, resource and blessing', () => {
    const ids = new Set(allIconIds());
    const want = [
      ...KEEPERS.map((k) => `keeper:${k}`),
      ...ENEMIES.map((k) => `enemy:${k}`),
      ...BUILDINGS.map((k) => `building:${k}`),
      ...RESOURCES.map((k) => `resource:${k}`),
      ...BLESSINGS.map((k) => `blessing:${k}`),
    ];
    expect(want.filter((id) => !ids.has(id))).toEqual([]);
    expect(allIconIds().filter((id) => iconSource(id) === null)).toEqual([]);
  });
  it('answers null for an id it does not know', () => {
    expect(iconSource('keeper:nobody')).toBeNull();
    expect(iconSource('nonsense')).toBeNull();
  });
});
