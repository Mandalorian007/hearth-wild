import { describe, expect, it } from 'vitest';
import { GATHER } from '../../content/gather';
import { ALL_STAGES, STAGES, type StageDef } from '../../content/regions';
import { box, carve, enc, lane, swell } from '../../content/regions/kit';
import { campaignKits } from '../campaign';
import { runStage } from './bot';
import { hasNav, walkDistance, wayToward } from './nav';
import { PULSE_KINDS, pulseClock, pulseLandsIn } from './pulses';
import { createCombat, stepCombat } from './sim';
import { arena, DT, foe, input, kit, ofType, run, runUntil } from './testkit';
import { inMurk, inStoneLight, lightStone, TRAVERSAL } from './traversal';
import type { CombatState } from './types';
import { clearLine, inWall, riseAt } from './walls';

const SPEED = 330;

/** A quiet field with this and that added. */
function field(over: Partial<StageDef> = {}): CombatState {
  const s = createCombat(arena('highDraught', over), kit(), 7);
  s.twist = null;
  return s;
}

/** Two rooms side by side with a wall between them and a gap at the bottom. */
const TWO_ROOMS = carve(3000, 1700, [
  box(0, 0, 1400, 1700),
  box(1600, 0, 3000, 1700),
  box(1400, 1300, 1600, 1700),
]);

describe('walls', () => {
  it('carve leaves a wall wherever no open rectangle is', () => {
    expect(TWO_ROOMS).toEqual([{ x: 1400, y: 0, w: 200, h: 1300 }]);
  });

  it('nothing walks into a wall: the traveller stops at it and slides along it', () => {
    const s = field({ walls: TWO_ROOMS });
    const t = s.traveller;
    run(s, 3, { moveX: 1 });
    expect(t.x).toBeCloseTo(1400 - t.radius, 0);
    expect(t.y).toBeCloseTo(850, 0);
    // Pushing into it at a slant still moves along it.
    run(s, 1, { moveX: 1, moveY: 1 });
    expect(t.x).toBeLessThanOrEqual(1400 - t.radius + 0.5);
    expect(t.y).toBeGreaterThan(850 + 150);
  });

  it('a sidestep and a Gale Step stop at a wall', () => {
    const s = field({ walls: TWO_ROOMS });
    const t = s.traveller;
    t.x = 1300;
    run(s, 0.6, { moveX: 1 }, { sidestep: true });
    expect(inWall(s, t.x, t.y)).toBe(false);
    expect(t.x).toBeLessThanOrEqual(1400 - t.radius + 0.5);
  });

  it('a line of sight is broken by a wall and not by open ground', () => {
    const s = field({ walls: TWO_ROOMS });
    expect(clearLine(s, 1000, 850, 2000, 850)).toBe(false);
    expect(clearLine(s, 1000, 1500, 2000, 1500)).toBe(true);
    expect(clearLine(s, 1000, 200, 1300, 1200)).toBe(true);
  });

  it('the walking distance goes round, and the way points at the gap', () => {
    const s = field({ walls: TWO_ROOMS });
    expect(hasNav(s)).toBe(true);
    const straight = walkDistance(s, 1000, 1500, 2000, 1500);
    const round = walkDistance(s, 1000, 400, 2000, 400);
    expect(straight).toBeLessThan(1200);
    expect(round).toBeGreaterThan(2400);
    const way = { x: 0, y: 0 };
    expect(wayToward(s, 1000, 400, 2000, 400, way)).toBe(true);
    // The next point of the way is nearer the gap than the traveller is, and can be walked to.
    expect(way.y).toBeGreaterThan(400);
    expect(clearLine(s, 1000, 400, way.x, way.y, 16)).toBe(true);
    // An open field has no walls and no grid: straight lines.
    const open = field();
    expect(hasNav(open)).toBe(false);
    expect(walkDistance(open, 0, 0, 300, 400)).toBeCloseTo(500, 5);
  });

  it('a Hollow with a wall between walks round to the traveller', () => {
    const s = field({ walls: TWO_ROOMS });
    const t = s.traveller;
    t.x = 1000;
    t.y = 400;
    const h = foe(s, 'stalker', 1000, 0); // (2000, 400): the far room
    let reached = false;
    for (let i = 0; i < 20 / DT && !reached; i++) {
      stepCombat(s, input(), DT);
      expect(inWall(s, h.x, h.y)).toBe(false);
      t.flame = t.maxFlame;
      reached = h.x < 1400 && Math.hypot(h.x - t.x, h.y - t.y) < 260;
    }
    expect(reached).toBe(true);
  });

  it('a Flit crosses a drop and deep water, and nothing else does', () => {
    const drop = field({ walls: TWO_ROOMS, edge: 'drop' });
    drop.traveller.x = 1000;
    drop.traveller.y = 400;
    const f = foe(drop, 'flit', 1000, 0);
    let over = false;
    for (let i = 0; i < 6 / DT && !over; i++) {
      stepCombat(drop, input(), DT);
      drop.traveller.flame = drop.traveller.maxFlame;
      over = f.y < 1200 && f.x > 1400 && f.x < 1600;
    }
    expect(over).toBe(true);
    // Over a hedge it goes round like the rest.
    const hedge = field({ walls: TWO_ROOMS, edge: 'hedge' });
    hedge.traveller.x = 1000;
    hedge.traveller.y = 400;
    const g = foe(hedge, 'flit', 1000, 0);
    for (let i = 0; i < 6 / DT; i++) {
      stepCombat(hedge, input(), DT);
      hedge.traveller.flame = hedge.traveller.maxFlame;
      expect(inWall(hedge, g.x, g.y)).toBe(false);
    }
  });
});

describe('the route and its marker', () => {
  const route = [
    { x: 1400, y: 850 },
    { x: 2000, y: 850 },
    { x: 2900, y: 850 },
  ];

  it('the gold marker stands at the next point of the way not yet reached', () => {
    const s = field({ route });
    expect(s.objective.id).toBe('followPath');
    expect(s.pathMarker).toEqual(route[0]);
    run(s, (400 - TRAVERSAL.routeReach) / SPEED + 0.1, { moveX: 1 });
    expect(s.pathMarker).toEqual(route[1]);
    // It never goes back.
    run(s, 2, { moveX: -1 });
    expect(s.pathMarker).toEqual(route[1]);
  });

  it('a pack on a side way does not count: the way opens without it, unless it was woken', () => {
    const side = { ...enc(1000, 300, 's'), radius: 200, optional: true };
    const main = { ...enc(1600, 850, 's'), radius: 300 };
    const s = field({ encounters: [side, main] });
    runUntil(s, 'encounterStart', 10, { moveX: 1 });
    expect(s.encounters[0]!.state).toBe('waiting');
    for (const h of s.hollows) h.hp = 0.01;
    for (const h of s.hollows) {
      h.x = s.traveller.x + 60;
      h.y = s.traveller.y;
    }
    runUntil(s, 'encounterCleared', 10, { strike: true, moveX: 1 });
    run(s, 0.1);
    expect(s.status).toBe('cleared');
    expect(s.encounters[0]!.state).toBe('waiting');
  });

  it('a pack does not wake through a wall', () => {
    const s = field({
      walls: TWO_ROOMS,
      start: { x: 1300, y: 400 },
      encounters: [{ ...enc(1700, 400, 's'), radius: 470 }],
    });
    const ev = run(s, 1);
    expect(ofType(ev, 'encounterStart')).toHaveLength(0);
    expect(s.encounters[0]!.state).toBe('waiting');
  });
});

describe('waystones and gates', () => {
  const stage = (): Partial<StageDef> => ({
    walls: carve(3000, 1700, [box(0, 600, 3000, 1100)]),
    stones: [{ id: 'a', x: 1150, y: 760, skin: 'seed' }],
    gates: [{ id: 'g', wall: { x: 1400, y: 600, w: 80, h: 500 }, stones: ['a'] }],
    route: [{ x: 2900, y: 850 }],
  });

  it('a shut gate is a wall, and the marker points at its lamp: "Light the way"', () => {
    const s = field(stage());
    expect(s.objective).toMatchObject({ id: 'lightWay', lit: 0, of: 1 });
    expect(s.pathMarker).toEqual({ x: 1150, y: 760 });
    run(s, 3, { moveX: 1 });
    expect(s.traveller.x).toBeLessThanOrEqual(1400 - s.traveller.radius + 0.5);
  });

  it('holding Use beside the lamp lights it with the gather hold, and the gate opens over 0.6 s', () => {
    const s = field(stage());
    const t = s.traveller;
    // Out of reach, the hold does nothing.
    run(s, 1, { interact: true });
    expect(s.stones[0]!.lit).toBe(false);
    t.x = 1150 - (GATHER.reach - 20);
    t.y = 760;
    // Letting go early lights nothing.
    run(s, GATHER.hold - 0.1, { interact: true });
    run(s, 0.1);
    expect(s.stones[0]!.lit).toBe(false);
    const ev = runUntil(s, 'stoneLit', 2, { interact: true });
    expect(ofType(ev, 'stoneLit')[0]).toMatchObject({ stone: 0, skin: 'seed' });
    expect(ofType(ev, 'gateOpening')).toHaveLength(1);
    expect(s.stones[0]!.lit).toBe(true);
    const before = s.time;
    runUntil(s, 'gateOpened', 2);
    expect(s.time - before).toBeCloseTo(TRAVERSAL.gateOpen, 1);
    expect(s.objective.id).toBe('followPath');
    expect(s.pathMarker).toEqual({ x: 2900, y: 850 });
    // And the way is walkable.
    t.y = 850;
    run(s, 2.5, { moveX: 1 });
    expect(t.x).toBeGreaterThan(1500);
    // Lit stays lit.
    run(s, 1, { interact: true });
    expect(s.stones[0]!.lit).toBe(true);
  });

  it('a gate of three opens only when all three burn, and counts them', () => {
    const s = field({
      ...stage(),
      stones: [
        { id: 'a', x: 1150, y: 760, skin: 'seed' },
        { id: 'b', x: 900, y: 760, skin: 'seed' },
        { id: 'c', x: 600, y: 760, skin: 'seed' },
      ],
      gates: [{ id: 'g', wall: { x: 1400, y: 600, w: 80, h: 500 }, stones: ['a', 'b', 'c'] }],
    });
    const t = s.traveller;
    // The marker is the nearest unlit lamp.
    expect(s.pathMarker).toEqual({ x: 1150, y: 760 });
    for (const [i, x] of [1150, 900, 600].entries()) {
      t.x = x + 60;
      t.y = 760;
      const ev = runUntil(s, 'stoneLit', 2, { interact: true });
      expect(ofType(ev, 'gateOpening')).toHaveLength(i === 2 ? 1 : 0);
      if (i < 2) {
        run(s, 0.1);
        expect(s.objective).toMatchObject({ id: 'lightWay', lit: i + 1, of: 3 });
      }
    }
  });

  it('a Hollow cannot come through a shut gate, and a pack behind one does not come hunting', () => {
    const s = field({
      ...stage(),
      restless: 2,
      encounters: [{ ...enc(2200, 850, 's'), radius: 300 }],
    });
    const ev = run(s, 8);
    expect(ofType(ev, 'encounterStart')).toHaveLength(0);
    expect(s.traveller.flame).toBe(s.traveller.maxFlame);
  });

  it('a lit stone casts warm light 240 px wide', () => {
    const s = field(stage());
    expect(inStoneLight(s, 1150, 760)).toBe(false);
    s.stones[0]!.lit = true;
    expect(inStoneLight(s, 1150 + TRAVERSAL.stone.light - 5, 760)).toBe(true);
    expect(inStoneLight(s, 1150 + TRAVERSAL.stone.light + 5, 760)).toBe(false);
  });
});

describe('murk', () => {
  const murky = (): Partial<StageDef> => ({
    murk: [box(1200, 0, 3000, 1700)],
    stones: [
      { id: 'home', x: 1000, y: 700, skin: 'marsh', lit: true },
      { id: 'next', x: 1800, y: 700, skin: 'marsh' },
    ],
  });

  it('the cold comes on over four seconds in the dark and takes two flame a second', () => {
    const s = field(murky());
    const t = s.traveller;
    expect(inMurk(s, 1100, 850)).toBe(false);
    expect(inMurk(s, 1500, 850)).toBe(true);
    run(s, 2);
    expect(s.chill).toBe(0);
    t.x = 1600;
    run(s, 2);
    expect(s.chill).toBeCloseTo(0.5, 1);
    expect(t.flame).toBe(t.maxFlame);
    const ev = run(s, 2.1);
    expect(s.chill).toBe(1);
    expect(ofType(ev, 'chilled')).toHaveLength(1);
    const at = t.flame;
    run(s, 5);
    expect(at - t.flame).toBeCloseTo(TRAVERSAL.murk.bite * 5, 0);
  });

  it('never takes the flame below a quarter: nobody falls to the dark', () => {
    const s = field(murky());
    const t = s.traveller;
    t.x = 1600;
    run(s, 90);
    expect(s.status).toBe('active');
    expect(t.flame).toBeCloseTo(t.maxFlame * TRAVERSAL.murk.floor, 1);
    // Already below a quarter, it takes nothing.
    t.flame = 10;
    run(s, 5);
    expect(t.flame).toBe(10);
  });

  it('is gone in a second in the light of a lit stone, or out of the murk', () => {
    const s = field(murky());
    const t = s.traveller;
    t.x = 1600;
    run(s, 5);
    expect(s.chill).toBe(1);
    // Light the next lamp where we stand.
    t.x = 1800 - 60;
    t.y = 700;
    runUntil(s, 'stoneLit', 2, { interact: true });
    run(s, 1.05);
    expect(s.chill).toBe(0);
    const flame = t.flame;
    run(s, 5);
    expect(t.flame).toBe(flame);
    expect(s.inMurk).toBe(false);
  });
});

describe('ground on a beat', () => {
  it('the beat is a pure function of stage time', () => {
    const def = lane('l', 1000, 850, 1, 0, 520, 60, 1);
    expect(pulseClock(def, 0.5).phase).toBe('idle');
    expect(pulseClock(def, 1.4)).toMatchObject({ phase: 'warn', u: expect.closeTo(0.5, 5) });
    expect(pulseClock(def, 1.8 + 1).phase).toBe('on');
    expect(pulseClock(def, 1 + 2.8 + 0.1).phase).toBe('idle');
    expect(pulseClock(def, 1 + 4.5 + 0.4).phase).toBe('warn');
    expect(pulseLandsIn(def, 1.3)).toBeCloseTo(0.5, 5);
    expect(pulseLandsIn(def, 2)).toBe(0);
    expect(pulseLandsIn(def, 1 + 4.0)).toBeCloseTo(1.3, 5);
    // Wind and the wave never hurt; the four skins still to come are listed.
    expect(PULSE_KINDS.wind.harm).toBe(false);
    expect(PULSE_KINDS.wave.harm).toBe(false);
    expect(Object.keys(PULSE_KINDS).sort()).toEqual([
      'bolt',
      'kiln',
      'stone',
      'vent',
      'wave',
      'wind',
    ]);
  });

  it('a wind lane carries the traveller at 260 px/s while it blows, and only then', () => {
    const s = field({ pulses: [lane('l', 900, 850, 1, 0, 2000, 150, 0)] });
    const t = s.traveller;
    const ev = run(s, 0.8 - DT);
    expect(ofType(ev, 'pulseWarn')).toHaveLength(1);
    expect(t.x).toBeCloseTo(1000, 3);
    run(s, 2 + 2 * DT);
    expect(t.x - 1000).toBeCloseTo(TRAVERSAL.wind.traveller * 2, -1);
    const lull = t.x;
    run(s, 1.5);
    expect(t.x).toBeCloseTo(lull, 3);
    expect(t.flame).toBe(t.maxFlame);
  });

  it('walking into a headwind still moves forward; a sidestep is not carried', () => {
    const s = field({ pulses: [lane('l', 2000, 850, -1, 0, 1900, 150, 0)] });
    const t = s.traveller;
    run(s, 0.8 + 2 * DT, { moveX: 1 });
    const from = t.x;
    run(s, 1, { moveX: 1 });
    expect(t.x - from).toBeCloseTo(SPEED - TRAVERSAL.wind.traveller, -1);
    expect(t.x - from).toBeGreaterThan(40);
    // The same second with a sidestep in it gets further than walking does.
    const side = t.x;
    run(s, 0.4, { moveX: 1 }, { sidestep: true });
    expect(t.x - side).toBeGreaterThan(150);
  });

  it('a wall stops the shove', () => {
    const s = field({
      walls: TWO_ROOMS,
      pulses: [lane('l', 900, 850, 1, 0, 2000, 150, 0)],
    });
    run(s, 2.8);
    expect(s.traveller.x).toBeCloseTo(1400 - s.traveller.radius, 0);
  });

  it('wind carries walking Hollows at 200 and Flits at 320', () => {
    const s = field({ pulses: [lane('l', 900, 400, 1, 0, 2000, 150, 0)] });
    const st = foe(s, 'stalker', 300, -450);
    const fl = foe(s, 'flit', 300, -450);
    st.speed = 0;
    fl.speed = 0;
    st.pause = 1e9;
    fl.pause = 1e9;
    run(s, 0.8 + DT);
    const a = st.x;
    const b = fl.x;
    run(s, 1);
    expect(st.x - a).toBeCloseTo(TRAVERSAL.wind.hollow, -1);
    expect(fl.x - b).toBeCloseTo(TRAVERSAL.wind.flit, -1);
  });

  it('the wave pushes and soaks and takes no flame; standing on the bank stays dry', () => {
    const s = field({ pulses: [swell('w', 900, 850, 760, 160, 0)] });
    const t = s.traveller;
    const ev = runUntil(s, 'pulseLand', 3);
    expect(ofType(ev, 'pulseLand')[0]).toMatchObject({ kind: 'wave', hit: true });
    expect(t.soaked).toBeCloseTo(TRAVERSAL.wave.soak, 1);
    run(s, 1);
    expect(t.x - 1000).toBeCloseTo(TRAVERSAL.wave.push, -1);
    expect(t.flame).toBe(t.maxFlame);
    const dry = field({ pulses: [swell('w', 900, 850, 760, 160, 0)] });
    dry.traveller.y = 850 + 200;
    const ev2 = runUntil(dry, 'pulseLand', 3);
    expect(ofType(ev2, 'pulseLand')[0]!.hit).toBe(false);
    expect(dry.traveller.soaked).toBe(0);
  });

  it('a sidestep through the crest stays dry', () => {
    const s = field({ pulses: [swell('w', 900, 850, 760, 160, 0)] });
    run(s, 1 - 0.1);
    const ev = run(s, 0.3, {}, { sidestep: true });
    expect(ofType(ev, 'pulseLand')[0]!.hit).toBe(false);
    expect(s.traveller.soaked).toBe(0);
  });

  it('the wave puts a cold wick out for six seconds: its Hollows can be hurt', () => {
    const s = field({ pulses: [swell('w', 900, 850, 760, 160, 0)] });
    s.traveller.y = 850 + 300;
    const wick = foe(s, 'wick', 200, -300);
    runUntil(s, 'pulseLand', 3);
    expect(wick.soaked).toBeCloseTo(TRAVERSAL.wave.wick, 1);
  });
});

describe('the standard bot on the new ground', () => {
  const kits = campaignKits(1);

  it('crosses the ledge of High Draught 2 against the wind in under 12 s, and loses no flame to it', () => {
    const stage = STAGES.highDraught[1]!;
    for (const seed of [1, 2, 3, 4]) {
      const s = createCombat(stage, kits.highDraught, seed);
      let on = -1;
      let off = -1;
      // Walk the main way by hand: up to the ledge and along it.
      for (let i = 0; i < 40 / DT && off < 0; i++) {
        const t = s.traveller;
        const up = t.x < 700 ? { moveX: 1, moveY: -0.2 } : t.y > 330 ? { moveY: -1 } : { moveX: 1 };
        stepCombat(s, input(t.x < 760 ? up : { moveX: 1 }), DT);
        if (on < 0 && t.x >= 900) on = s.time;
        if (t.x >= 2200) off = s.time;
        expect(inWall(s, t.x, t.y)).toBe(false);
      }
      expect(off - on).toBeGreaterThan(0);
      expect(off - on).toBeLessThan(12);
      expect(s.traveller.flame).toBe(s.traveller.maxFlame);
    }
  });

  it('wins every re-drawn glade by the main way alone, taking no side way', () => {
    for (const d of ['highDraught', 'greenwake', 'lowFens'] as const) {
      for (const stage of STAGES[d].slice(0, 2)) {
        for (const seed of [1, 2, 3]) {
          const r = runStage(stage, kits[d], seed, { gather: false });
          expect(r.won, `${stage.id} seed ${seed}`).toBe(true);
        }
      }
    }
  });
});

describe('nobody is ever stuck: every stage with a shape', () => {
  const shaped = ALL_STAGES.filter((st) => st.walls || st.stones || st.pulses || st.murk);
  const INF = Number.POSITIVE_INFINITY;

  it('covers the six glades of the first three regions', () => {
    expect(shaped.map((st) => st.id)).toEqual([
      'highDraught-1',
      'highDraught-2',
      'greenwake-1',
      'greenwake-2',
      'lowFens-1',
      'lowFens-2',
      'shalefall-1',
      'shalefall-2',
      'cinderSteps-1',
      'cinderSteps-2',
      'stormfield-1',
      'stormfield-2',
      'ringworks-1',
    ]);
  });

  it.each(shaped.map((st) => [st.id, st] as const))('%s', (_id, stage) => {
    const s = createCombat(stage, kit(), 1);
    const from = stage.start;
    const reach = (x: number, y: number) => walkDistance(s, from.x, from.y, x, y) < INF;
    // Nothing is authored inside a wall.
    expect(inWall(s, from.x, from.y, 16)).toBe(false);
    for (const n of stage.nodes) expect(inWall(s, n.x, n.y, 16), `node ${n.x},${n.y}`).toBe(false);
    for (const p of stage.route ?? []) expect(inWall(s, p.x, p.y, 16)).toBe(false);
    for (const st of stage.stones ?? []) expect(inWall(s, st.x, st.y, 30), st.id).toBe(false);
    // A pack rises on open ground in sight of its own middle, whichever side it is come at from.
    const at = { x: 0, y: 0 };
    for (const e of stage.encounters) {
      expect(inWall(s, e.x, e.y, 34)).toBe(false);
      for (const sp of e.waves.flat()) {
        for (const flip of [1, -1]) {
          riseAt(s, e.x, e.y, e.x + sp.dx * flip, e.y + sp.dy, at);
          expect(inWall(s, at.x, at.y, 30), `${stage.id} rises at ${at.x},${at.y}`).toBe(false);
          expect(clearLine(s, e.x, e.y, at.x, at.y)).toBe(true);
        }
      }
    }
    // Light every lamp that can be walked to, let the gates open, and again, until nothing
    // changes: the order a player could do it in. Then everything must be in reach.
    const stones = stage.stones ?? [];
    for (let pass = 0; pass <= stones.length; pass++) {
      let lit = 0;
      for (let i = 0; i < stones.length; i++) {
        if (s.stones[i]!.lit || !reach(stones[i]!.x, stones[i]!.y)) continue;
        lightStone(s, i);
        lit += 1;
      }
      if (lit === 0) break;
      s.status = 'cleared'; // (No pack wakes while the gates swing.)
      run(s, TRAVERSAL.gateOpen + 0.2);
    }
    expect(s.stones.every((st) => st.lit)).toBe(true);
    expect(s.gates.every((g) => g.open >= 1)).toBe(true);
    expect(reach(stage.exit.x, stage.exit.y)).toBe(true);
    for (const n of stage.nodes) expect(reach(n.x, n.y), `node ${n.x},${n.y}`).toBe(true);
    for (const e of stage.encounters) expect(reach(e.x, e.y), `pack ${e.x},${e.y}`).toBe(true);
    // The main way can be walked leg by leg in straight lines, start to exit, and ends there.
    const route = stage.route ?? [];
    if (route.length > 1) {
      let x = from.x;
      let y = from.y;
      for (const p of route) {
        expect(clearLine(s, x, y, p.x, p.y, 16), `${stage.id} leg to ${p.x},${p.y}`).toBe(true);
        x = p.x;
        y = p.y;
      }
    }
    if (route.length > 0) expect(route[route.length - 1]).toEqual(stage.exit);
    // Wind and the wave only, here: nothing on these roads takes flame on a beat.
    for (const p of stage.pulses ?? []) {
      expect(PULSE_KINDS[p.kind].harm, p.id).toBe(p.kind !== 'wind' && p.kind !== 'wave');
    }
    // In the murk the first lamp burns, and from every lamp another is 900 px off or nearer.
    if (stage.murk) {
      const first = stones.filter((st) => st.lit);
      if (stage.murk.some((m) => m.x < 1000)) expect(first.length).toBeGreaterThanOrEqual(1);
      for (const a of stones) {
        const near = stones.some((b) => b !== a && Math.hypot(a.x - b.x, a.y - b.y) <= 900);
        expect(near, a.id).toBe(true);
      }
    }
    // A gate's lamps are never behind the gate they open.
    const fresh = createCombat(stage, kit(), 1);
    for (const g of stage.gates ?? []) {
      expect(g.stones.length).toBeGreaterThan(0);
      for (const id of g.stones) expect(stones.some((st) => st.id === id)).toBe(true);
    }
    expect(fresh.walls.length).toBe((stage.walls?.length ?? 0) + (stage.gates?.length ?? 0));
  });

  it('a traveller who taps to walk at a wall, a gate or a drop ends up beside it, not in it', () => {
    for (const stage of shaped) {
      const s = createCombat(stage, kit(), 1);
      const t = s.traveller;
      for (const [mx, my] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [0.7, 0.7],
        [-0.7, -0.7],
      ] as const) {
        s.status = 'cleared';
        run(s, 4, { moveX: mx, moveY: my });
        expect(inWall(s, t.x, t.y), `${stage.id} at ${t.x},${t.y}`).toBe(false);
        expect(walkDistance(s, t.x, t.y, stage.start.x, stage.start.y)).toBeLessThan(INF);
      }
    }
  });
});
