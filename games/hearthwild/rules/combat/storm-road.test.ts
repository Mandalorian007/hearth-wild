/** Stormfield's two glades and the six rooms of the Ringworks, as authored (road-r8c). */
import { describe, expect, it } from 'vitest';
import { STAGES, type StageDef } from '../../content/regions';
import { SIX_ROOMS } from '../../content/regions/ringworks';
import { campaignKits } from '../campaign';
import { BOT_PROFILES, botInput, createBot, runStage } from './bot';
import { pointInShape } from './geom';
import { walkDistance } from './nav';
import { BOLT, boltFlameTaken } from './pulses/bolt';
import { createCombat, stepCombat } from './sim';
import { kit } from './testkit';
import { inMurk, lightStone } from './traversal';
import { inWall } from './walls';

const kits = campaignKits(1);
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const DARK_LAMPS = STAGES.stormfield[0]!;
const RODS = STAGES.stormfield[1]!;
const ROOMS = STAGES.ringworks[0]!;
const MINE = [DARK_LAMPS, RODS, ROOMS];
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** One bot run, counted. */
function play(stage: StageDef, seed: number, profile: keyof typeof BOT_PROFILES) {
  const s = createCombat(stage, kits[stage.destination], seed);
  const bot = createBot(seed, BOT_PROFILES[profile]);
  let pulseHits = 0;
  let mothHome = false;
  let lastHollow = 0;
  let wrong = 0;
  while (s.time < 420 && s.status !== 'left' && s.status !== 'fell' && s.status !== 'choice') {
    for (const e of stepCombat(s, botInput(bot, s), 1 / 30)) {
      if (e.type === 'pulseLand' && e.hit && e.kind === 'bolt') pulseHits += 1;
      if (e.type === 'stray' && e.what === 'home') mothHome = true;
      if (e.type === 'hint' && e.id === 'expedition.order.wrong') wrong += 1;
    }
    if (s.hollows.some((h) => h.hp > 0 && !h.broken)) lastHollow = s.time;
  }
  return {
    won: s.status === 'left' || s.status === 'choice',
    time: s.time,
    tail: (s.time - lastHollow) / s.time,
    pulseHits,
    boltFlame: boltFlameTaken(s),
    mothHome,
    wrong,
    lit: s.stones.filter((st) => st.lit).length,
  };
}

describe.each(MINE.map((st) => [st.id, st] as const))('%s', (_id, stage) => {
  const standard = SEEDS.map((seed) => play(stage, seed, 'standard'));
  const careful = SEEDS.map((seed) => play(stage, seed, 'careful'));

  it('no pack wakes within 600 px of the start', () => {
    for (const e of stage.encounters) {
      const d = Math.hypot(e.x - stage.start.x, e.y - stage.start.y);
      expect(d - e.radius).toBeGreaterThanOrEqual(600);
    }
  });

  it('the standard bot wins on every seed, and by the main way alone', () => {
    for (const r of standard) expect(r.won).toBe(true);
    for (const seed of [1, 2, 3]) {
      const k = kits[stage.destination];
      expect(runStage(stage, k, seed, { gather: false }).won, `seed ${seed}`).toBe(true);
    }
  });

  it('less than 15% of the glade is left after the last Hollow', () => {
    expect(mean(standard.map((r) => r.tail))).toBeLessThan(0.15);
  });

  it('a bolt catches a careful player at most once a stage and a standard one at most three times', () => {
    for (const r of careful) expect(r.pulseHits).toBeLessThanOrEqual(1);
    for (const r of standard) {
      expect(r.pulseHits).toBeLessThanOrEqual(3);
      expect(r.boltFlame).toBeLessThanOrEqual(BOLT.cap);
    }
  });

  it('every bolt leaves a way round both of its rods, and no pack waits in its line', () => {
    const s = createCombat(stage, kit(), 1);
    for (const p of stage.pulses ?? []) {
      if (p.kind !== 'bolt' || p.shape.kind !== 'band') continue;
      const sh = p.shape;
      for (const along of [-200, sh.len + 200]) {
        const x = sh.x + sh.dx * along;
        const y = sh.y + sh.dy * along;
        const inside = x > 40 && y > 40 && x < stage.width - 40 && y < stage.height - 40;
        expect(inside && !inWall(s, x, y), `${p.id} at ${along}`).toBe(true);
      }
      expect(pointInShape(sh, stage.start.x, stage.start.y, 300), p.id).toBe(false);
      expect(pointInShape(sh, stage.exit.x, stage.exit.y, 60), p.id).toBe(false);
    }
  });

  it('no two bolts land on the same ground within 1.5 s of each other', () => {
    const bolts = (stage.pulses ?? []).filter((p) => p.kind === 'bolt');
    for (const a of bolts) {
      for (const b of bolts) {
        if (a === b || a.shape.kind !== 'band') continue;
        let shared = false;
        for (let d = 0; d <= a.shape.len; d += 20) {
          const x = a.shape.x + a.shape.dx * d;
          const y = a.shape.y + a.shape.dy * d;
          if (pointInShape(b.shape, x, y, a.shape.half)) shared = true;
        }
        if (!shared) continue;
        const gap = Math.abs(a.offset - b.offset) % a.period;
        expect(Math.min(gap, a.period - gap), `${a.id} ${b.id}`).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it('every rod lamp can be held from outside its own bolt', () => {
    const stones = stage.stones ?? [];
    for (const st of stones) {
      if (st.skin !== 'rod') continue;
      const p = stage.pulses!.find((x) => x.id === st.pulse)!;
      expect(pointInShape(p.shape, st.x, st.y, 16), st.id).toBe(false);
    }
  });
});

describe('Stormfield 1, the dark lamps', () => {
  it('is all murk but the first lamp, with eight lamps each in sight of the next', () => {
    const s = createCombat(DARK_LAMPS, kit(), 1);
    const stones = DARK_LAMPS.stones!;
    expect(stones).toHaveLength(8);
    expect(stones.map((st) => st.lit === true)).toEqual([true, ...Array(7).fill(false)]);
    expect(inMurk(s, 1500, 300)).toBe(true);
    expect(inMurk(s, stones[0]!.x + 100, stones[0]!.y)).toBe(false);
    expect(inMurk(s, DARK_LAMPS.start.x, DARK_LAMPS.start.y)).toBe(false);
    for (let i = 1; i < stones.length; i++) {
      const d = Math.hypot(stones[i]!.x - stones[i - 1]!.x, stones[i]!.y - stones[i - 1]!.y);
      // Two lit lamps overlap (2 x 240): the line, once lit, is one unbroken road.
      expect(d).toBeLessThan(480);
      expect(d).toBeGreaterThan(240);
    }
    expect(DARK_LAMPS.walls ?? []).toHaveLength(0);
  });

  it('the moth starts by the lit lamp and its home is the last one', () => {
    const st = DARK_LAMPS.stray!;
    const stones = DARK_LAMPS.stones!;
    expect(Math.hypot(st.x - stones[0]!.x, st.y - stones[0]!.y)).toBeLessThan(80);
    expect(st.homeStone).toBe(stones[stones.length - 1]!.id);
    expect(st.light).toBe(4);
  });

  it('the standard bot brings the moth home on every seed', () => {
    for (const seed of SEEDS) {
      const r = play(DARK_LAMPS, seed, 'standard');
      expect(r.mothHome, `seed ${seed}`).toBe(true);
      expect(r.lit, `seed ${seed}`).toBe(8);
    }
  });

  it('lit in order by hand, the moth is at the next lamp within two seconds each time', () => {
    const s = createCombat(DARK_LAMPS, kit(), 1);
    const stones = DARK_LAMPS.stones!;
    // The traveller waits at the start: only the lamps move the moth.
    for (let i = 1; i < stones.length; i++) {
      lightStone(s, i);
      for (let k = 0; k < 60; k++)
        stepCombat(s, botInput(createBot(1, { passive: true }), s), 1 / 30);
      expect(
        Math.hypot(s.stray!.x - stones[i]!.x, s.stray!.y - stones[i]!.y),
        stones[i]!.id,
      ).toBeLessThan(80);
    }
  });
});

describe('Stormfield 2, the rods', () => {
  it('has five rod pairs across the way, a lamp on every rod, and the first pair alone', () => {
    const bolts = RODS.pulses!.filter((p) => p.kind === 'bolt');
    expect(bolts).toHaveLength(5);
    expect(RODS.stones!.filter((st) => st.skin === 'rod')).toHaveLength(10);
    const first = bolts[0]!.shape;
    // About 500 px ahead of the start, and no pack wakes on the near side of it.
    expect(first.x - RODS.start.x).toBeGreaterThanOrEqual(480);
    expect(first.x - RODS.start.x).toBeLessThanOrEqual(560);
    for (const e of RODS.encounters) expect(e.x - e.radius).toBeGreaterThan(first.x + 200);
  });

  it('the last two pairs make a V that fires together, with safe ground between and a gap at the point', () => {
    const [high, low] = RODS.pulses!.slice(3);
    expect(high!.offset).toBe(low!.offset);
    const s = createCombat(RODS, kit(), 1);
    // The middle of the wedge and the gap at its point are in neither band.
    for (const [x, y] of [
      [2480, 850],
      [2750, 850],
    ] as const) {
      expect(pointInShape(high!.shape, x, y, s.traveller.radius)).toBe(false);
      expect(pointInShape(low!.shape, x, y, s.traveller.radius)).toBe(false);
    }
  });
});

describe('the Ringworks, six rooms', () => {
  it('recalls the six countries in the order they were crossed, one room each', () => {
    expect(SIX_ROOMS.recalls).toEqual([
      'highDraught',
      'greenwake',
      'lowFens',
      'shalefall',
      'cinderSteps',
      'stormfield',
    ]);
    const room = (x: number) => Math.floor(x / SIX_ROOMS.pitch);
    const kinds = (i: number) =>
      ROOMS.pulses!.filter((p) => room(p.shape.x) === i || (i === 0 && p.kind === 'wind')).map(
        (p) => p.kind,
      );
    expect(kinds(0)).toEqual(['wind']);
    expect(ROOMS.stones!.filter((st) => room(st.x) === 1).map((st) => st.order)).toEqual([1, 2, 3]);
    expect(ROOMS.murk!.map((m) => room(m.x))).toEqual([2]);
    expect(ROOMS.stones!.filter((st) => room(st.x) === 2)).toHaveLength(2);
    expect(new Set(kinds(3))).toEqual(new Set(['stone']));
    expect(kinds(4)).toEqual(['kiln']);
    expect(kinds(5)).toEqual(['bolt']);
    // Nothing waits in the first room.
    for (const e of ROOMS.encounters) expect(room(e.x)).toBeGreaterThan(0);
  });

  it('the ring door wants its stones in order; the bot never lights one out of turn', () => {
    expect(ROOMS.gates![0]).toMatchObject({ inOrder: true, stones: ['one', 'two', 'three'] });
    for (const seed of SEEDS) expect(play(ROOMS, seed, 'standard').wrong, `seed ${seed}`).toBe(0);
  });

  it('every door can be reached and every room behind it once its gate is open', () => {
    const s = createCombat(ROOMS, kit(), 1);
    const INF = Number.POSITIVE_INFINITY;
    const from = ROOMS.start;
    // Shut: the way stops at the ring door.
    expect(walkDistance(s, from.x, from.y, ROOMS.exit.x, ROOMS.exit.y)).toBe(INF);
    for (let i = 0; i < ROOMS.stones!.length; i++) lightStone(s, i);
    for (let k = 0; k < 90; k++)
      stepCombat(s, botInput(createBot(1, { passive: true }), s), 1 / 30);
    expect(walkDistance(s, from.x, from.y, ROOMS.exit.x, ROOMS.exit.y)).toBeLessThan(INF);
  });
  it('no dash or sidestep, at any slant, comes out past a shut door (seeded, 600 tries)', () => {
    // A Gale Step covers 64 px a step: it used to leave a thin wall by its far face, or slip
    // into the seam where a door met the wall beside it, with the Hollows left behind it.
    let seed = 20261;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const inp = {
      moveX: 0,
      moveY: 0,
      aim: null,
      strike: false,
      sidestep: false,
      blessing: -1,
      eat: false,
      interact: false,
    };
    let tried = 0;
    for (let n = 0; n < 600; n++) {
      const s = createCombat(ROOMS, kits.ringworks, 1);
      const t = s.traveller;
      const gi = n % ROOMS.gates!.length;
      const x = SIX_ROOMS.pitch * [1, 2, 4][gi]! + SIX_ROOMS.wide;
      t.x = x - t.radius - rnd() * 90;
      t.y = 450 + t.radius + rnd() * (800 - 2 * t.radius);
      s.encounters.length = 0;
      s.hollows.length = 0;
      const gale = t.slots.findIndex((sl) => sl?.blessing === 'galeStep');
      expect(gale).toBeGreaterThanOrEqual(0);
      const a = (rnd() - 0.5) * Math.PI * 0.94;
      inp.moveX = Math.cos(a);
      inp.moveY = Math.sin(a);
      for (let k = 0; k < 3; k++) {
        t.slots[gale]!.cooldown = 0;
        inp.blessing = gale;
        stepCombat(s, inp, 1 / 30);
        inp.blessing = -1;
        for (let j = 0; j < 12; j++) stepCombat(s, inp, 1 / 30);
        inp.sidestep = true;
        stepCombat(s, inp, 1 / 30);
        inp.sidestep = false;
        for (let j = 0; j < 12; j++) stepCombat(s, inp, 1 / 30);
      }
      tried++;
      expect(s.gates[gi]!.open).toBe(0);
      expect(t.x, `door ${gi} at slant ${a.toFixed(2)}`).toBeLessThanOrEqual(x);
    }
    expect(tried).toBe(600);
  });
});
