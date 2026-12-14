import { describe, expect, it } from 'vitest';
import { BLESSINGS, BUILDINGS, ELEMENTS, KEEPERS, RESOURCES } from '../rules/types';
import { allIconIds, iconSource } from './index';
import { boilSeed, type Ctx2D, R, setCtx, setSeed } from './ink';
import { SPRITE_FROST, SPRITE_RIM, spriteWgsl } from './shaders';
import { BED_POSE, ENEMIES, paintFrame, SPRITES, spriteDef, spriteIds } from './sprites';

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

  it('has a boulder of its own: a rock in the way is never the stone that is gathered', () => {
    const paint = (id: string): number => {
      const d = spriteDef(id);
      expect(d, id).toBeDefined();
      const rec = recorder();
      setCtx(rec.ctx);
      setSeed(boilSeed(0));
      paintFrame(d!, d!.poses.idle!, 0);
      expect(rec.calls(), id).toBeGreaterThan(0);
      return rec.hash();
    };
    expect(paint('boulder')).not.toBe(paint('looseStone'));
    expect(spriteDef('boulder')!.paint).not.toBe(spriteDef('looseStone')!.paint);
  });

  it('draws the garden bed fuller at each level', () => {
    const bed = spriteDef('gardenBed')!;
    expect(BED_POSE.idle).toHaveLength(4);
    expect(BED_POSE.work).toHaveLength(4);
    const marks = BED_POSE.idle.slice(1).map((pose) => {
      const rec = recorder();
      setCtx(rec.ctx);
      setSeed(boilSeed(0));
      paintFrame(bed, bed.poses[pose]!, 0);
      return { hash: rec.hash(), calls: rec.calls() };
    });
    // Level 1, 2, 3: three different drawings, each with more in it than the one before.
    expect(new Set(marks.map((m) => m.hash)).size).toBe(3);
    expect(marks[1]!.calls).toBeGreaterThan(marks[0]!.calls);
    expect(marks[2]!.calls).toBeGreaterThan(marks[1]!.calls);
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
    need('gardenBed', [...BED_POSE.idle, ...BED_POSE.work]);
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

/** Every fill and stroke colour a pose of a sprite is painted with, over all its frames. */
function coloursOf(id: string, pose: string): Set<string> {
  const seen = new Set<string>();
  const make = (): unknown =>
    new Proxy(
      {},
      {
        get: (_t, key) => {
          if (key === 'canvas') return { width: 640, height: 360 };
          if (key === 'globalAlpha') return 1;
          return () => make();
        },
        set: (_t, key, v) => {
          if ((key === 'fillStyle' || key === 'strokeStyle') && typeof v === 'string') seen.add(v);
          return true;
        },
      },
    );
  setCtx(make() as Ctx2D);
  const d = spriteDef(id)!;
  const def = d.poses[pose]!;
  for (let i = 0; i < def.n; i++) {
    setSeed(boilSeed(i));
    paintFrame(d, def, i);
  }
  return seen;
}

/** The frost a Hollow is lit with: the ring's glow, the eye slits, the white of a cold fire. */
const FROSTS = ['#bfeee6', '#c8f2ea', '#e9fbf7'];

describe("a Warden's companion", () => {
  it.each(KEEPERS.map((k) => [`hollow.${k}`]))('%s is lit frost while up, dark when down', (id) => {
    for (const pose of ['idle', 'walk', 'windup', 'attack', 'hurt']) {
      const up = coloursOf(id, pose);
      expect(
        FROSTS.some((f) => up.has(f)),
        `${id}/${pose}`,
      ).toBe(true);
    }
    // Down, it stays down (D-016): not one frost mark left on it.
    const down = coloursOf(id, 'broken');
    expect(FROSTS.filter((f) => down.has(f))).toEqual([]);
    expect(down.size).toBeGreaterThan(1);
  });

  it('is the only kind of sprite whose frost the Stage lights', () => {
    const lit = SPRITES.filter((d) => d.frostLit).map((d) => d.id);
    expect(lit.sort()).toEqual(KEEPERS.map((k) => `hollow.${k}`).sort());
  });
});

describe('the sprite shader', () => {
  it("keys frost and nothing of a Hollow's body (the frost-only pass)", () => {
    // The same arithmetic as SPRITE_FROST in shaders.ts, on the painters' own colours.
    const step = (a: number, b: number, x: number) => {
      const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };
    const key = (hex: string) => {
      const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
      const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
      const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
      return step(0.015, 0.06, g - Math.max(r, b * 0.9)) * step(0.25, 0.45, g);
    };
    for (const f of FROSTS) expect(key(f), f).toBeGreaterThan(0.95);
    // Body, edge, vein, socket, the dead ring, ink: all stay dark.
    for (const dark of ['#262030', '#737a98', '#4d5270', '#17131e', '#565c78', '#2a2130']) {
      expect(key(dark), dark).toBe(0);
    }
    // Every colour a broken companion is painted with stays out of the lit pass.
    for (const k of KEEPERS) {
      for (const col of coloursOf(`hollow.${k}`, 'broken')) {
        if (/^#[0-9a-f]{6}$/i.test(col)) expect(key(col), `${k} ${col}`).toBeLessThan(0.05);
      }
    }
    const wgsl = spriteWgsl(2);
    expect(wgsl).toContain(`mode == ${SPRITE_FROST}`);
    expect(wgsl).toContain(`mode == ${SPRITE_RIM}`);
    expect(wgsl).toContain('smoothstep(0.015, 0.06, s.g - max(s.r, s.b * 0.9))');
    expect(wgsl).toContain('smoothstep(0.25, 0.45, s.g)');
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
