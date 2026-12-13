import { afterEach, describe, expect, it } from 'vitest';
import { boilSeed, type Ctx2D, type PaintOpts, setCtx, setSeed } from '../ink';
import { paintFrame, spriteDef } from '../sprites';
import { hero } from './characters';
import { paintReveal, paintWearing, REVEAL_SECONDS } from './gear';
import { MAX_LOOK, setTravellerLook, travellerLook } from './worn';

/** A Canvas2D stand-in that hashes every call and assignment (as art/sprites.test.ts does). */
function recorder(): { ctx: Ctx2D; hash: () => number; calls: () => number } {
  let h = 2166136261;
  let n = 0;
  const mix = (s: string) => {
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  };
  const note = (v: unknown): string =>
    typeof v === 'number' ? (Number.isFinite(v) ? v.toFixed(3) : 'NaN!') : String(v);
  const ctx = new Proxy(
    {},
    {
      get: (_t, key) => {
        if (key === 'canvas') return { width: 384, height: 384 };
        if (key === 'globalAlpha') return 1;
        return (...args: unknown[]) => {
          n++;
          mix(`${String(key)}(${args.map(note).join(',')})`);
        };
      },
      set: (_t, key, v) => {
        mix(`${String(key)}=${note(v)}`);
        return true;
      },
    },
  ) as Ctx2D;
  return { ctx, hash: () => h >>> 0, calls: () => n };
}

function drawn(o: PaintOpts, t = 1): number {
  const rec = recorder();
  setCtx(rec.ctx);
  setSeed(boilSeed(0));
  hero(t, o);
  expect(rec.calls()).toBeGreaterThan(0);
  return rec.hash();
}

afterEach(() => {
  setTravellerLook(0, 0, 0);
});

describe('what the traveller wears', () => {
  it('draws every level of every piece differently, in every pose that shows it', () => {
    const poses: PaintOpts[] = [
      { blink: 0 },
      { blink: 0, walk: 1, step: 0.25 },
      { blink: 0, pose: 'strike1', u: 0.5 },
      { blink: 0, pose: 'kneel' },
      { blink: 0, pose: 'hurt' },
    ];
    for (const pose of poses) {
      const seen = new Map<number, string>();
      for (let staff = 0; staff <= MAX_LOOK.staff; staff++) {
        for (let cloak = 0; cloak <= MAX_LOOK.cloak; cloak++) {
          for (let pack = 0; pack <= MAX_LOOK.pack; pack++) {
            const key = `${staff},${cloak},${pack}`;
            const hash = drawn({ ...pose, staff, cloak, pack });
            expect(seen.get(hash), `${key} looks like ${seen.get(hash)}`).toBeUndefined();
            seen.set(hash, key);
          }
        }
      }
      expect(seen.size).toBe(4 * 4 * 3);
    }
  });

  it('draws the traveller as before when nothing is made', () => {
    expect(travellerLook()).toEqual({ staff: 0, cloak: 0, pack: 0 });
    expect(drawn({ blink: 0 })).toBe(drawn({ blink: 0, staff: 0, cloak: 0, pack: 0 }));
  });

  it('shows the cloak and pack with no staff in hand, and no staff level then', () => {
    const bare = drawn({ blink: 0, noLantern: 1 });
    expect(drawn({ blink: 0, noLantern: 1, cloak: 2 })).not.toBe(bare);
    expect(drawn({ blink: 0, noLantern: 1, pack: 2 })).not.toBe(bare);
    expect(drawn({ blink: 0, noLantern: 1, staff: 3 })).toBe(bare);
  });

  it('wears the game look wherever a drawing does not say, and says when it changed', () => {
    const bare = drawn({ blink: 0 });
    expect(setTravellerLook(2, 1, 1)).toBe(true);
    expect(setTravellerLook(2, 1, 1)).toBe(false);
    expect(drawn({ blink: 0 })).toBe(drawn({ blink: 0, staff: 2, cloak: 1, pack: 1 }));
    expect(drawn({ blink: 0 })).not.toBe(bare);
    // A drawing's own word wins over the game's.
    expect(drawn({ blink: 0, staff: 0, cloak: 0, pack: 0 })).toBe(bare);
  });

  it('keeps levels inside what has a drawing', () => {
    setTravellerLook(9, -2, 7.9);
    expect(travellerLook()).toEqual({ staff: 3, cloak: 0, pack: 2 });
    expect(drawn({ blink: 0, staff: 99 })).toBe(drawn({ blink: 0, staff: 3 }));
  });

  it('keeps the lantern of the cold ending frost at every staff level', () => {
    for (let staff = 0; staff <= MAX_LOOK.staff; staff++) {
      expect(drawn({ blink: 0, staff, cold: 1 })).not.toBe(drawn({ blink: 0, staff }));
    }
  });
});

describe('the traveller sprite', () => {
  it('is given room for every look and puts the look in force back', () => {
    const d = spriteDef('hero')!;
    expect(d.fit).toBeDefined();
    setTravellerLook(1, 2, 0);
    const looks = new Set<number>();
    d.fit!(() => {
      const rec = recorder();
      setCtx(rec.ctx);
      setSeed(boilSeed(0));
      paintFrame(d, d.poses.idle!, 0);
      looks.add(rec.hash());
    });
    expect(looks.size).toBe(4);
    expect(travellerLook()).toEqual({ staff: 1, cloak: 2, pack: 0 });
  });

  it('paints the baked frames in the look in force', () => {
    const d = spriteDef('hero')!;
    const frame = (): number => {
      const rec = recorder();
      setCtx(rec.ctx);
      setSeed(boilSeed(0));
      paintFrame(d, d.poses.walk!, 2);
      return rec.hash();
    };
    const bare = frame();
    setTravellerLook(3, 0, 0);
    const tempered = frame();
    setTravellerLook(1, 0, 0);
    expect(new Set([bare, tempered, frame()]).size).toBe(3);
  });
});

describe('the gear pictures', () => {
  const page = (paint: (g: Ctx2D) => void): number => {
    const rec = recorder();
    paint(rec.ctx);
    return rec.hash();
  };

  it('draws the traveller on the gear page in what they wear', () => {
    const seen = new Set<number>();
    for (let level = 0; level <= 3; level++) {
      seen.add(page((g) => paintWearing(g, 128, level, 0, 0)));
      seen.add(page((g) => paintWearing(g, 128, 0, level, 0)));
      seen.add(page((g) => paintWearing(g, 128, 0, 0, Math.min(2, level))));
    }
    // 4 staffs + 3 more cloaks + 2 more packs.
    expect(seen.size).toBe(9);
  });

  it('plays the reveal in four beats and rests on the traveller wearing the piece', () => {
    const look = { staff: 1, cloak: 0, pack: 0 };
    const beats: string[] = [];
    const frames = new Set<number>();
    for (let t = 0; t <= REVEAL_SECONDS + 0.2; t += 0.05) {
      let beat = '';
      frames.add(
        page((g) => {
          beat = paintReveal(g, 384, 'cloak', 0, 1, look, t);
        }),
      );
      if (beats[beats.length - 1] !== beat) beats.push(beat);
    }
    expect(beats).toEqual(['arrive', 'burst', 'wear', 'worn']);
    // It moves: nearly every frame is its own drawing.
    expect(frames.size).toBeGreaterThan(30);
    const rest = page((g) => paintReveal(g, 384, 'cloak', 0, 1, look, Number.POSITIVE_INFINITY));
    expect(page((g) => paintReveal(g, 384, 'cloak', 0, 1, look, 60))).toBe(rest);
    // The resting picture shows the new piece, not the old look.
    expect(rest).not.toBe(
      page((g) => paintReveal(g, 384, 'cloak', 0, 0, look, Number.POSITIVE_INFINITY)),
    );
  });

  it('leaves the game look alone while a reveal draws its own', () => {
    setTravellerLook(1, 1, 1);
    page((g) => paintReveal(g, 384, 'staff', 1, 2, { staff: 2, cloak: 1, pack: 1 }, 1.0));
    expect(travellerLook()).toEqual({ staff: 1, cloak: 1, pack: 1 });
  });
});
