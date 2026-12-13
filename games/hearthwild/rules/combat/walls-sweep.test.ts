/**
 * Fast moves against thin walls (traversal §3.1: "A Sidestep, a Gale Step and any shove stop at a
 * wall"). A Gale Step covers about 64 px a step at 30 steps a second, more than a hedge is thick.
 */
import { describe, expect, it } from 'vitest';
import { STAGES } from '../../content/regions';
import { box } from '../../content/regions/kit';
import { campaignKits } from '../campaign';
import { pushHollow, pushTraveller, spawnHollow } from './core';
import { createCombat, stepCombat } from './sim';
import { arena, carry, input, kit } from './testkit';
import { lightStone } from './traversal';
import type { CombatInput, CombatState } from './types';
import { inWall, pushOutOfWalls } from './walls';

function seeded(seed: number): () => number {
  let v = seed;
  return () => {
    v = (v * 1664525 + 1013904223) >>> 0;
    return v / 4294967296;
  };
}

/** Dash, wait, sidestep, wait: three times over, the same way. */
function dashAndStep(s: CombatState, inp: CombatInput, dt: number): void {
  const t = s.traveller;
  const gale = t.slots.findIndex((sl) => sl?.blessing === 'galeStep');
  expect(gale).toBeGreaterThanOrEqual(0);
  const wait = Math.round(0.4 / dt);
  for (let k = 0; k < 3; k++) {
    t.slots[gale]!.cooldown = 0;
    inp.blessing = gale;
    stepCombat(s, inp, dt);
    inp.blessing = -1;
    for (let j = 0; j < wait; j++) stepCombat(s, inp, dt);
    inp.sidestep = true;
    stepCombat(s, inp, dt);
    inp.sidestep = false;
    for (let j = 0; j < wait; j++) stepCombat(s, inp, dt);
  }
}

/** A field cut in two by a wall 20 px thick from top to bottom, at x 1500. */
const THIN = { walls: [box(1500, 0, 1520, 1700)], start: { x: 1300, y: 850 } };

function thin(seed = 7): CombatState {
  const s = createCombat(arena('highDraught', THIN), kit([carry('galeStep')]), seed);
  s.twist = null;
  s.encounters.length = 0;
  return s;
}

describe('fast moves stop at the near face of a wall, however thin', () => {
  it('no dash or sidestep ends beyond Greenwake 1’s shut lane hedge (seeded, 250 tries)', () => {
    const stage = STAGES.greenwake[0]!;
    const hedge = stage.gates!.find((g) => g.id === 'laneHedge')!.wall;
    const rnd = seeded(8101);
    for (let n = 0; n < 250; n++) {
      const s = createCombat(stage, campaignKits(1).greenwake, 1 + (n % 5));
      const t = s.traveller;
      s.encounters.length = 0;
      s.hollows.length = 0;
      t.x = hedge.x - t.radius - rnd() * 200;
      t.y = hedge.y + t.radius + rnd() * (hedge.h - 2 * t.radius);
      const a = (rnd() - 0.5) * Math.PI * 0.96;
      const inp = input({ moveX: Math.cos(a), moveY: Math.sin(a) });
      dashAndStep(s, inp, n % 2 === 0 ? 1 / 30 : 1 / 60);
      expect(s.gates[0]!.open).toBe(0);
      expect(t.x, `try ${n}, slant ${a.toFixed(2)}`).toBeLessThanOrEqual(hedge.x - t.radius + 0.01);
      expect(inWall(s, t.x, t.y)).toBe(false);
    }
  });

  it('none ends beyond or inside a 20 px wall, from many slants and distances (400 tries)', () => {
    const rnd = seeded(4477);
    for (let n = 0; n < 400; n++) {
      const s = thin();
      const t = s.traveller;
      const left = n % 2 === 0;
      const off = t.radius + rnd() * 260;
      t.x = left ? 1500 - off : 1520 + off;
      t.y = 200 + rnd() * 1300;
      const a = (rnd() - 0.5) * Math.PI * 0.98 + (left ? 0 : Math.PI);
      const inp = input({ moveX: Math.cos(a), moveY: Math.sin(a) });
      dashAndStep(s, inp, [1 / 30, 1 / 60, 1 / 20][n % 3]!);
      const where = `try ${n}, slant ${a.toFixed(2)}, from ${off.toFixed(0)}`;
      if (left) expect(t.x, where).toBeLessThanOrEqual(1500 - t.radius + 0.01);
      else expect(t.x, where).toBeGreaterThanOrEqual(1520 + t.radius - 0.01);
    }
  });

  it('a dash along a wall still slides its whole length', () => {
    const s = thin();
    const t = s.traveller;
    t.x = 1500 - t.radius;
    t.y = 400;
    const y0 = t.y;
    // Leaning into the wall: the part of the dash along it is kept.
    const inp = input({ moveX: 0.6, moveY: 0.8, blessing: 0 });
    stepCombat(s, inp, 1 / 30);
    inp.blessing = -1;
    for (let j = 0; j < 12; j++) stepCombat(s, input(), 1 / 30);
    expect(t.x).toBeCloseTo(1500 - t.radius, 3);
    expect(t.y - y0).toBeGreaterThan(300);
  });

  it('a lit gate lets a dash through', () => {
    const stage = STAGES.greenwake[0]!;
    const hedge = stage.gates!.find((g) => g.id === 'laneHedge')!.wall;
    const s = createCombat(stage, campaignKits(1).greenwake, 1);
    const t = s.traveller;
    s.encounters.length = 0;
    lightStone(s, 0);
    for (let j = 0; j < 120; j++) stepCombat(s, input(), 1 / 30);
    expect(s.walls.find((w) => w.gate === 0)!.solid).toBe(false);
    t.x = hedge.x - 60;
    t.y = hedge.y + hedge.h / 2;
    const inp = input({ moveX: 1, moveY: 0 });
    dashAndStep(s, inp, 1 / 30);
    expect(t.x).toBeGreaterThan(hedge.x + hedge.w);
  });

  it('a shove never puts the traveller or a Hollow beyond a thin wall', () => {
    const rnd = seeded(991);
    for (let n = 0; n < 60; n++) {
      const s = thin();
      const t = s.traveller;
      t.x = 1500 - t.radius - rnd() * 60;
      t.y = 300 + rnd() * 1100;
      const h = spawnHollow(s, n % 2 === 0 ? 'flit' : 'stalker', 1400 - rnd() * 80, t.y + 200, 0);
      h.speed = 0;
      h.pause = 1e9;
      const a = (rnd() - 0.5) * 1.6;
      pushTraveller(s, Math.cos(a), Math.sin(a), 150 + rnd() * 400);
      pushHollow(h, Math.cos(a), Math.sin(a), 150 + rnd() * 400);
      const dt = n % 3 === 0 ? 1 / 20 : 1 / 30;
      for (let j = 0; j < 40; j++) stepCombat(s, input(), dt);
      expect(t.x, `traveller, try ${n}`).toBeLessThanOrEqual(1500 - t.radius + 0.01);
      expect(h.x, `${h.kind}, try ${n}`).toBeLessThanOrEqual(1500 - h.radius + 0.01);
    }
  });

  it('a drop is a wall to a dash, and a Flit still crosses it', () => {
    const s = createCombat(
      arena('highDraught', { ...THIN, edge: 'drop' }),
      kit([carry('galeStep')]),
      7,
    );
    s.twist = null;
    s.encounters.length = 0;
    const t = s.traveller;
    t.x = 1440;
    const inp = input({ moveX: 1, moveY: 0 });
    dashAndStep(s, inp, 1 / 30);
    expect(t.x).toBeLessThanOrEqual(1500 - t.radius + 0.01);
    const f = spawnHollow(s, 'flit', 1470, 300, 0);
    f.speed = 0;
    f.pause = 1e9;
    pushHollow(f, 1, 0, 300);
    for (let j = 0; j < 30; j++) stepCombat(s, input(), 1 / 30);
    expect(f.x).toBeGreaterThan(1520);
  });
});

describe('a body pushed into a concave corner ends outside both walls', () => {
  // An L of two walls that meet at y 800 without overlapping: one runs up, one runs right.
  // The elbow (x > 1560, y < 800) is open ground, and so is everything outside the L.
  const up = box(1500, 300, 1560, 800);
  const across = box(1500, 800, 2100, 900);

  function clear(s: CombatState, a: { x: number; y: number; radius: number }): boolean {
    for (const w of s.walls) {
      const cx = Math.max(w.x, Math.min(w.x + w.w, a.x));
      const cy = Math.max(w.y, Math.min(w.y + w.h, a.y));
      if (Math.hypot(a.x - cx, a.y - cy) < a.radius - 0.01) return false;
    }
    return true;
  }

  for (const order of ['up first', 'across first'] as const) {
    it(`whichever wall is listed first (${order}), from every place in and round the elbow`, () => {
      const walls = order === 'up first' ? [up, across] : [across, up];
      const s = createCombat(
        arena('highDraught', { walls, start: { x: 1300, y: 1200 } }),
        kit([]),
        3,
      );
      const a = { x: 0, y: 0, radius: 22 };
      let bad = 0;
      let first = '';
      for (let x = 1470; x <= 2130; x += 6) {
        for (let y = 270; y <= 930; y += 6) {
          a.x = x + 0.5;
          a.y = y + 0.5;
          pushOutOfWalls(s, a);
          if (!clear(s, a)) {
            bad++;
            if (!first) first = `(${x}, ${y}) -> (${a.x.toFixed(1)}, ${a.y.toFixed(1)})`;
          }
        }
      }
      expect(bad, first).toBe(0);
    });
  }

  it('a body shoved into the elbow of two walls stays in the elbow', () => {
    const s = createCombat(
      arena('highDraught', { walls: [across, up], start: { x: 1600, y: 760 } }),
      kit([]),
      3,
    );
    s.twist = null;
    s.encounters.length = 0;
    const t = s.traveller;
    const inp = input();
    for (let n = 0; n < 40; n++) {
      t.x = 1600 + (n % 5) * 8;
      t.y = 760 - (n % 4) * 8;
      // Down and to the left: into the corner the two walls make.
      pushTraveller(s, -0.7 - (n % 3) * 0.1, 0.7, 300 + n * 10);
      for (let j = 0; j < 20; j++) stepCombat(s, inp, 1 / 30);
      expect(clear(s, t), `try ${n}: (${t.x.toFixed(1)}, ${t.y.toFixed(1)})`).toBe(true);
      expect(t.x, `try ${n}`).toBeGreaterThanOrEqual(1560 + t.radius - 0.5);
      expect(t.y, `try ${n}`).toBeLessThanOrEqual(800 - t.radius + 0.5);
    }
  });
});
