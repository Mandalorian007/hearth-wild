import { describe, expect, it } from 'vitest';
import { BLESSING_META, STATUS, STONE_SKIN, TRAVELLER } from '../../content/blessings';
import {
  FIRST_GLADE,
  HOLLOW_DEFS,
  HOLLOW_KINDS,
  HOLLOW_RULES,
  HOLLOW_SCALE,
  isFirstGlade,
  TWIST_RULES,
} from '../../content/enemies';
import { GATHER } from '../../content/gather';
import { STAGES } from '../../content/regions';
import { MOVE_RULES, WARDEN_DEFS, WARDEN_RULES } from '../../content/wardens';
import { addHazard, addTelegraph, damageHollow, damageTraveller, spawnWarden } from './core';
import { isHarm, wardenRoundLeft } from './facts';
import { pointInShape } from './geom';
import { createCombat, NO_INPUT, stepCombat } from './sim';
import { arena, carry, DT, dummy, foe, kit, ofType, run, runUntil, setup } from './testkit';
import type { CombatState } from './types';

/** A frost circle on the traveller that lands after `after` seconds. */
function frost(s: CombatState, after: number, damage = 10, r = 500) {
  const t = s.traveller;
  return addTelegraph(s, {
    attack: 'slam',
    owners: [],
    shape: { kind: 'circle', x: t.x, y: t.y, r },
    duration: after,
    damage,
    heavy: true,
  });
}

describe('the traveller', () => {
  it('walks at its speed and is held by the arena bounds', () => {
    const s = setup();
    run(s, 1, { moveX: 1 });
    expect(s.traveller.x).toBeCloseTo(1000 + TRAVELLER.speed, 0);
    expect(s.traveller.moving).toBe(true);
    run(s, 12, { moveX: -5, moveY: -5 });
    expect(s.traveller.x).toBe(TRAVELLER.radius);
    expect(s.traveller.y).toBe(TRAVELLER.radius);
  });

  it('cannot walk through a rock', () => {
    const rock = { x: 1300, y: 850, r: 80 };
    const s = createCombat(arena('ringworks', { obstacles: [rock] }), kit(), 1);
    let closest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 240; i++) {
      stepCombat(s, { ...NO_INPUT, moveX: 1, moveY: 0.05 }, DT);
      closest = Math.min(closest, Math.hypot(s.traveller.x - rock.x, s.traveller.y - rock.y));
    }
    expect(closest).toBeGreaterThanOrEqual(rock.r + TRAVELLER.radius - 0.01);
    expect(s.traveller.x).toBeGreaterThan(rock.x + rock.r); // slid round it
  });

  it('swings a three-step combo for 12 / 12 / 20 while strike is held', () => {
    const s = setup();
    const d = dummy(s, 100);
    const ev = run(s, 1.2, { strike: true });
    expect(ofType(ev, 'strike').map((e) => e.step)).toEqual([0, 1, 2, 0]);
    expect(
      ofType(ev, 'hit')
        .slice(0, 3)
        .map((e) => e.amount),
    ).toEqual([12, 12, 20]);
    expect(ofType(ev, 'hit')[2]!.heavy).toBe(true);
    expect(d.hp).toBeLessThan(1000);
  });

  it('drops the combo when the window passes', () => {
    const s = setup();
    dummy(s, 100);
    run(s, 0.2, { strike: true });
    run(s, TRAVELLER.swings[0].duration + TRAVELLER.comboWindow + 0.1);
    const ev = run(s, 0.2, { strike: true });
    expect(ofType(ev, 'strike')[0]!.step).toBe(0);
  });

  it('strikes harder with a better staff', () => {
    const s = setup([], { staffLevel: 2 });
    dummy(s, 100);
    const ev = run(s, 0.2, { strike: true });
    expect(ofType(ev, 'hit')[0]!.amount).toBeCloseTo(12 * TRAVELLER.staffDamage[2], 5);
  });

  it('auto-targets: a strike turns to a Hollow anywhere around, even right behind', () => {
    const s = setup();
    dummy(s, 70, -70);
    let ev = run(s, 0.2, { strike: true });
    expect(ofType(ev, 'hit')).toHaveLength(1);
    expect(s.traveller.fy).toBeLessThan(-0.5);

    // Facing right, walking right, the Hollow straight behind: the strike still connects.
    const s2 = setup();
    const behind = dummy(s2, -100);
    expect(s2.traveller.fx).toBe(1);
    ev = run(s2, 0.2, { strike: true, moveX: 1 });
    expect(ofType(ev, 'hit')).toHaveLength(1);
    expect(ofType(ev, 'hit')[0]!.id).toBe(behind.id);
    expect(s2.traveller.fx).toBeLessThan(-0.9);
    expect(ofType(ev, 'whiff')).toHaveLength(0);
  });

  it('steps in to close a small gap, so a strike that looks close lands', () => {
    const s = setup();
    const h = dummy(s, TRAVELLER.strikeReach + 28 + 80);
    const x = s.traveller.x;
    const ev = run(s, 0.2, { strike: true });
    expect(ofType(ev, 'hit')).toHaveLength(1);
    expect(s.traveller.x).toBeGreaterThan(x + 40);
    expect(s.traveller.x).toBeLessThan(h.x - h.radius);
    // Rooted, the traveller cannot step: the same swing falls short.
    const s2 = setup();
    dummy(s2, TRAVELLER.strikeReach + 28 + 80);
    s2.traveller.rooted = 2;
    const ev2 = run(s2, 0.2, { strike: true });
    expect(ofType(ev2, 'hit')).toHaveLength(0);
    expect(ofType(ev2, 'whiff')).toHaveLength(1);
  });

  it('marks what the next strike will hit, and nothing when nothing is in range', () => {
    const s = setup();
    run(s, 0.1);
    expect(s.traveller.target).toBe(-1);
    const near = dummy(s, -150, 60);
    dummy(s, 0, 600);
    run(s, 0.1);
    expect(s.traveller.target).toBe(near.id);
  });

  it('with nothing in range the swing goes where you walk or aim, and is a whiff', () => {
    const s = setup();
    dummy(s, 0, 700);
    let ev = run(s, 0.2, { strike: true, moveY: -1 });
    expect(ofType(ev, 'strike')).toHaveLength(1);
    expect(ofType(ev, 'whiff')).toHaveLength(1);
    expect(s.traveller.fy).toBeLessThan(-0.9);
    run(s, 1);
    ev = run(s, 0.2, { strike: true, aim: { x: -1, y: 0 } });
    expect(s.traveller.fx).toBeLessThan(-0.9);
    expect(ofType(ev, 'whiff')).toHaveLength(1);
  });

  it('leans toward where you point when two Hollows are as near as each other', () => {
    const s = setup();
    const left = dummy(s, -120);
    const right = dummy(s, 120);
    let ev = run(s, 0.2, { strike: true, moveX: -1 });
    expect(ofType(ev, 'hit')[0]!.id).toBe(left.id);
    run(s, 1.2);
    ev = run(s, 0.2, { strike: true, aim: { x: 1, y: 0 } });
    expect(ofType(ev, 'hit')[0]!.id).toBe(right.id);
  });

  it('a player who only holds a direction and holds strike near Hollows hits them', () => {
    const s = setup();
    // Real stalkers' guard, scattered either side of the way: nobody dead in line.
    dummy(s, 150, -150, 'stalker', 30);
    dummy(s, 420, 110, 'stalker', 30);
    dummy(s, 700, -120, 'stalker', 30);
    const ev = run(s, 6, { strike: true, moveX: 1 });
    expect(ofType(ev, 'broken')).toHaveLength(3);
  });

  it('the third swing knocks a small Hollow back', () => {
    const s = setup();
    const h = dummy(s, 90);
    run(s, 1.2, { strike: true });
    expect(h.x).toBeGreaterThan(s.traveller.x + 90 + TRAVELLER.knock * 0.5);
  });

  it('does not stand inside a Hollow: bodies are eased apart', () => {
    const s = setup();
    const h = dummy(s, 4);
    run(s, 1);
    const d = Math.hypot(h.x - s.traveller.x, h.y - s.traveller.y);
    expect(d).toBeGreaterThan((h.radius + s.traveller.radius) * 0.8);
  });

  it('sidesteps 220 px, on a 0.7 s cooldown', () => {
    const s = setup();
    const ev = run(s, 0.3, {}, { sidestep: true });
    expect(ofType(ev, 'sidestep')).toHaveLength(1);
    expect(s.traveller.x).toBeCloseTo(1000 + TRAVELLER.sidestep.distance, 0);
    const again = run(s, 0.2, { sidestep: true });
    expect(ofType(again, 'sidestep')).toHaveLength(0);
    const later = run(s, 0.4, { sidestep: true });
    expect(ofType(later, 'sidestep')).toHaveLength(1);
  });

  it('is not hurt by what lands during the sidestep', () => {
    const s = setup();
    frost(s, 0.1);
    const ev = run(s, 0.4, {}, { sidestep: true });
    expect(ofType(ev, 'evaded')).toHaveLength(1);
    expect(ofType(ev, 'hurt')).toHaveLength(0);
    expect(s.traveller.flame).toBe(100);

    const still = setup();
    frost(still, 0.1);
    const ev2 = run(still, 0.4);
    expect(ofType(ev2, 'hurt')[0]!.amount).toBe(10);
    expect(still.traveller.flame).toBe(90);
    expect(still.traveller.damageTaken).toBe(10);
  });

  it('has a moment of mercy after a hit', () => {
    const s = setup();
    frost(s, 0.1);
    frost(s, 0.2);
    frost(s, 0.1 + TRAVELLER.hurtMercy + 0.1);
    const ev = run(s, 1);
    expect(ofType(ev, 'hurt')).toHaveLength(2);
  });

  it('eats a berry for +30 over 1.5 s and cannot strike meanwhile', () => {
    const s = setup();
    dummy(s, 100);
    s.traveller.flame = 50;
    run(s, DT);
    expect(s.traveller.nextEat).toBe('berry');
    const ev = run(s, 1.4, { strike: true, moveY: 1 }, { eat: true });
    expect(ofType(ev, 'ate')[0]!.food).toBe('berry');
    expect(ofType(ev, 'strike')).toHaveLength(0);
    expect(s.traveller.moving).toBe(true);
    run(s, 0.2);
    expect(s.traveller.flame).toBeCloseTo(80, 3);
    expect(s.traveller.berries).toBe(3);
  });

  it('reaches for a tonic when a lot of flame is missing: +60 and stronger strikes', () => {
    const s = setup([], { tonics: 1 });
    dummy(s, 100);
    s.traveller.flame = 30;
    run(s, DT);
    expect(s.traveller.nextEat).toBe('tonic');
    run(s, 1.6, {}, { eat: true });
    expect(s.traveller.flame).toBeCloseTo(90, 3);
    expect(s.traveller.tonics).toBe(0);
    const ev = run(s, 0.2, { strike: true });
    expect(ofType(ev, 'hit')[0]!.amount).toBeCloseTo(12 * (1 + TRAVELLER.tonic.strikeBonus), 5);
    run(s, DT);
    expect(s.traveller.nextEat).toBe('berry');
  });

  it('gets flame and light back for each Hollow broken', () => {
    const s = setup();
    dummy(s, 100, 0, 'stalker', 20);
    s.traveller.flame = 50;
    const ev = runUntil(s, 'broken', 3, { strike: true });
    expect(s.traveller.flame).toBe(50 + TRAVELLER.flamePerBreak);
    expect(ofType(ev, 'lightReturned')).toHaveLength(1);
    expect(s.traveller.light).toBe(ofType(ev, 'lightReturned')[0]!.light);
    expect(s.hollows).toHaveLength(0);
  });

  it('falls at 0 flame and then does nothing more', () => {
    const s = setup();
    frost(s, 0.1, 500);
    const ev = run(s, 0.3);
    expect(ofType(ev, 'fell')).toHaveLength(1);
    expect(s.status).toBe('fell');
    expect(s.traveller.flame).toBe(0);
    expect(s.objective.id).toBe('fell');
    const x = s.traveller.x;
    run(s, 0.5, { moveX: 1, strike: true });
    expect(s.traveller.x).toBe(x);
  });

  it('gathers at a node by holding interact: a tap picks nothing, holding on keeps picking', () => {
    const stage = arena('ringworks', {
      nodes: [
        { x: 1100, y: 850, resource: 'wood', amount: 2 },
        { x: 1120, y: 880, resource: 'stone', amount: 1 },
      ],
    });
    const s = createCombat(stage, kit(), 1);
    // A tap from a comfortable distance starts the ring and picks nothing; it drains.
    const tap = run(s, 3 * DT, { interact: true });
    expect(ofType(tap, 'gathered')).toHaveLength(0);
    expect(s.traveller.holdNode).toBe(0);
    expect(s.traveller.holdProgress).toBeGreaterThan(0);
    run(s, DT);
    expect(s.traveller.holdProgress).toBeGreaterThan(0);
    run(s, GATHER.drain);
    expect(s.traveller.holdProgress).toBe(0);
    expect(s.nodes[0]!.taken).toBe(false);
    // Holding for the shared time picks the nearest one, and only that one.
    const ev = run(s, GATHER.hold + 2 * DT, { interact: true });
    expect(ofType(ev, 'gathered')).toHaveLength(1);
    expect(ofType(ev, 'gathered')[0]).toMatchObject({ resource: 'wood', amount: 2 });
    expect(s.traveller.loot.wood).toBe(2);
    expect(s.nodes[0]!.taken).toBe(true);
    expect(s.nodes[1]!.taken).toBe(false);
    // Holding on picks the next one in reach.
    run(s, GATHER.hold + 2 * DT, { interact: true });
    expect(s.traveller.loot.stone).toBe(1);
  });

  it('a strike, a sidestep or a blow empties the gather ring', () => {
    const stage = arena('ringworks', { nodes: [{ x: 1100, y: 850, resource: 'wood', amount: 2 }] });
    const s = createCombat(stage, kit(), 1);
    run(s, GATHER.hold * 0.6, { interact: true });
    expect(s.traveller.holdProgress).toBeGreaterThan(0.4);
    run(s, 2 * DT, { interact: true, strike: true });
    expect(s.traveller.holdProgress).toBe(0);
    run(s, 1);
    run(s, GATHER.hold * 0.6, { interact: true });
    expect(s.traveller.holdProgress).toBeGreaterThan(0.4);
    damageTraveller(s, 5, 'lunge');
    expect(s.traveller.holdProgress).toBe(0);
    expect(s.nodes[0]!.taken).toBe(false);
  });

  it('crawls through brambles, and is told so', () => {
    const stage = arena('ringworks', {
      brambles: [{ x: 1100, y: 0, w: 400, h: 1700 }],
      hints: [{ x: 1000, y: 850, radius: 300, id: 'hint.bramble' }],
    });
    const s = createCombat(stage, kit(), 1);
    const ev = run(s, 0.5, { moveX: 1 });
    expect(ofType(ev, 'hint')[0]!.id).toBe('hint.bramble');
    expect(s.traveller.inBramble).toBe(true);
    const x = s.traveller.x;
    run(s, 1, { moveX: 1 });
    expect(s.traveller.x - x).toBeCloseTo(TRAVELLER.speed * STATUS.brambleSlow, 0);
    expect(ofType(run(s, 1, { moveX: -1 }), 'hint')).toHaveLength(0); // shown once
  });

  it('brambles and puddles only slow: they are terrain, not harm, so they are never frost', () => {
    const stage = arena('ringworks', {
      brambles: [{ x: 1100, y: 0, w: 400, h: 1700 }],
      puddles: [{ x: 300, y: 850, r: 80 }],
    });
    const s = createCombat(stage, kit(), 1);
    for (const hz of s.hazards) expect(isHarm(hz)).toBe(false);
    const flame = s.traveller.flame;
    run(s, 3, { moveX: 1 });
    expect(s.traveller.inBramble).toBe(true);
    expect(s.traveller.flame).toBe(flame);
    addHazard(s, 'thorns', { kind: 'circle', x: 0, y: 0, r: 40 }, 4);
    addHazard(s, 'burning', { kind: 'circle', x: 0, y: 0, r: 40 }, 4, 0, 3);
    expect(s.hazards.filter(isHarm).map((h) => h.kind)).toEqual(['thorns', 'burning']);
  });
});

describe('Hollows', () => {
  it.each(HOLLOW_KINDS.filter((k) => k !== 'wick'))(
    '%s telegraphs for its full wind-up, then hits what stands in the frost',
    (kind) => {
      const def = HOLLOW_DEFS[kind];
      const s = setup();
      foe(s, kind, kind === 'spitter' ? 420 : kind === 'flit' ? 140 : 180);
      runUntil(s, 'telegraphStart', 6);
      const tg = s.telegraphs[0]!;
      const t0 = s.time;
      expect(tg.duration).toBe(def.windup);
      expect(tg.duration).toBeGreaterThanOrEqual(def.heavy ? 0.9 : 0.5);
      expect(tg.heavy).toBe(def.heavy);
      expect(pointInShape(tg.shape, s.traveller.x, s.traveller.y)).toBe(true);
      const ev = runUntil(s, 'telegraphLand', 3);
      expect(s.time - t0).toBeCloseTo(def.windup, 1);
      expect(ofType(ev, 'telegraphLand')[0]!.hit).toBe(true);
      // A region scales what its Hollows hit for (the first one hits softest).
      const damage = Math.round(def.damage * HOLLOW_SCALE[s.stage.destination].damage);
      expect(ofType(ev, 'hurt')[0]!.amount).toBe(damage);
      expect(s.traveller.flame).toBe(100 - damage);
    },
  );

  it('misses a traveller who has left the frost', () => {
    const s = setup();
    foe(s, 'stalker', 180);
    runUntil(s, 'telegraphStart', 6);
    const tg = s.telegraphs[0]!;
    s.traveller.y += 200;
    expect(pointInShape(tg.shape, s.traveller.x, s.traveller.y)).toBe(false);
    const ev = runUntil(s, 'telegraphLand', 3);
    expect(ofType(ev, 'telegraphLand')[0]!.hit).toBe(false);
    expect(s.traveller.flame).toBe(100);
  });

  it('lets only so many wind up at once', () => {
    const s = createCombat(arena('ringworks', { maxAttackers: 1 }), kit(), 3);
    for (let i = 0; i < 4; i++) foe(s, 'stalker', 200, -150 + i * 100);
    let most = 0;
    for (let i = 0; i < 600; i++) {
      stepCombat(s, { ...NO_INPUT, sidestep: true, moveY: i % 120 < 60 ? 1 : -1 }, DT);
      most = Math.max(most, s.hollows.filter((h) => h.state === 'windup').length);
    }
    expect(most).toBe(1);
  });

  it('a Wick shields the Hollows near it until it is snuffed', () => {
    const s = setup();
    const st = dummy(s, 100);
    const wick = dummy(s, 0, 100, 'wick', 20);
    run(s, DT);
    expect(st.shielded).toBe(true);
    expect(wick.shielded).toBe(false);
    expect(s.objective.id).toBe('followPath'); // no encounter is active in this test field
    let ev = run(s, 0.25, { strike: true, aim: { x: 1, y: 0 } });
    expect(ofType(ev, 'shielded')).toHaveLength(1);
    expect(st.hp).toBe(1000);
    run(s, 1);
    ev = runUntil(s, 'broken', 3, { strike: true, aim: { x: 0, y: 1 } });
    expect(ofType(ev, 'broken')[0]!.kind).toBe('wick');
    run(s, 1);
    ev = run(s, 0.25, { strike: true, aim: { x: 1, y: 0 } });
    expect(ofType(ev, 'hit')).toHaveLength(1);
    expect(st.hp).toBe(988);
  });

  it('a Brute reels from a full combo', () => {
    const s = setup();
    const b = dummy(s, 120, 0, 'brute', 90);
    const ev = run(s, 1.0, { strike: true });
    expect(ofType(ev, 'stagger')).toHaveLength(1);
    expect(b.state).toBe('stagger');
    expect(b.hp).toBe(90 - 44);
    run(s, HOLLOW_RULES.bruteStagger + 0.1);
    expect(b.state).not.toBe('stagger');
  });
});

describe('regional twists', () => {
  it('gusts (High Draught) shove without hurting', () => {
    const s = createCombat(arena('highDraught'), kit(), 5);
    expect(s.twist).toBe('gusts');
    // No wind crosses an empty glade: the gust belongs to a fight.
    const calm = run(s, TWIST_RULES.gusts.every * 2 + 1);
    expect(ofType(calm, 'telegraphStart')).toHaveLength(0);
    s.encounters[0]!.state = 'active';
    dummy(s, 900, 600);
    const ev = runUntil(s, 'telegraphStart', TWIST_RULES.gusts.every + 1);
    expect(ofType(ev, 'telegraphStart')[0]!.attack).toBe('gust');
    expect(s.telegraphs[0]!.duration).toBeGreaterThanOrEqual(0.5);
    const { x, y } = s.traveller;
    run(s, TWIST_RULES.gusts.windup + 0.5);
    expect(Math.hypot(s.traveller.x - x, s.traveller.y - y)).toBeCloseTo(
      TWIST_RULES.gusts.travellerShove,
      0,
    );
    expect(s.traveller.flame).toBe(100);
  });

  it('thorns (Greenwake) are left by a broken Hollow and hold the traveller', () => {
    const s = setup();
    s.twist = 'thorns';
    dummy(s, 100, 0, 'stalker', 10);
    runUntil(s, 'broken', 2, { strike: true });
    expect(s.hazards.map((h) => h.kind)).toEqual(['thorns']);
    run(s, TWIST_RULES.thorns.armIn + 0.1);
    const ev = run(s, 0.4, { moveX: 1 });
    expect(ofType(ev, 'status')[0]).toMatchObject({ target: 'traveller', status: 'rooted' });
    const x = s.traveller.x;
    run(s, 0.5, { moveX: 1 });
    expect(s.traveller.x).toBe(x);
    run(s, 0.6, { moveX: 1 });
    expect(s.traveller.x).toBeGreaterThan(x);
  });

  it('puddles (Low Fens) and cinders (Cinder Steps) stay where an attack landed', () => {
    for (const [twist, kind] of [
      ['puddles', 'puddle'],
      ['cinders', 'burning'],
    ] as const) {
      const s = setup();
      s.twist = twist;
      foe(s, 'stalker', 180);
      runUntil(s, 'telegraphLand', 8);
      expect(s.hazards.map((h) => h.kind)).toEqual([kind]);
    }
  });

  it('burning ground costs flame while you stand in it', () => {
    const s = setup();
    s.twist = 'cinders';
    foe(s, 'brute', 120);
    runUntil(s, 'telegraphLand', 8);
    s.hollows.length = 0;
    const ground = s.hazards[0]!.shape;
    if (ground.kind !== 'circle') throw new Error('burning ground is a circle');
    s.traveller.x = ground.x;
    s.traveller.y = ground.y;
    const flame = s.traveller.flame;
    const ev = run(s, 2);
    const burns = ofType(ev, 'hurt').filter((e) => e.source === 'burning');
    expect(burns.length).toBeGreaterThanOrEqual(3);
    expect(s.traveller.flame).toBe(flame - burns.length * TWIST_RULES.cinders.damage);
  });

  it('plating (Shalefall) dulls plain strikes until a heavy blow cracks it', () => {
    const s = setup();
    s.twist = 'plated';
    const d = dummy(s, 100);
    expect(d.plated).toBe(true);
    const ev = run(s, 1.3, { strike: true });
    const hits = ofType(ev, 'hit').map((e) => e.amount);
    expect(hits[0]).toBeCloseTo(12 * HOLLOW_RULES.platedFactor, 5);
    expect(hits[1]).toBeCloseTo(12 * HOLLOW_RULES.platedFactor, 5);
    expect(hits[2]).toBe(20);
    expect(hits[3]).toBe(12);
    expect(ofType(ev, 'plateCracked')).toHaveLength(1);
    expect(d.plated).toBe(false);
  });

  it('a broken Stormfield Hollow discharges after a telegraph', () => {
    const s = setup();
    s.twist = 'discharge';
    dummy(s, 100, 0, 'stalker', 10);
    runUntil(s, 'broken', 2, { strike: true });
    const tg = s.telegraphs[0]!;
    expect(tg.attack).toBe('discharge');
    expect(tg.duration).toBe(TWIST_RULES.discharge.windup);
    const ev = runUntil(s, 'telegraphLand', 2);
    expect(ofType(ev, 'hurt')[0]!.amount).toBe(TWIST_RULES.discharge.damage);
  });
});

describe('encounters', () => {
  const stage = STAGES.highDraught[0]!;

  it('wake when the traveller comes near, wave after wave, and clear the stage', () => {
    const s = createCombat(stage, kit(), 1);
    expect(s.objective.id).toBe('followPath');
    // The marker stands at the first bend of the path; the pack is further along it.
    expect(s.pathMarker).toEqual(stage.route![0]);
    const ev = runUntil(s, 'encounterStart', 10, { moveX: 1 });
    expect(ofType(ev, 'encounterStart')[0]).toEqual({
      type: 'encounterStart',
      index: 0,
      hunted: false,
    });
    expect(ofType(ev, 'hint')[0]!.id).toBe('hint.sidestep');
    expect(s.objective).toMatchObject({ id: 'breakHollows', left: 1 });
    expect(s.pathMarker).toBeNull();
  });

  it('come hunting if the traveller dawdles', () => {
    const later = STAGES.highDraught[1]!;
    const s = createCombat(later, kit(), 1);
    const ev = runUntil(s, 'encounterStart', later.restless + 1);
    expect(s.time).toBeCloseTo(later.restless, 0);
    // The pack on the side way stays where it is; the first one on the main way comes.
    expect(later.encounters[0]!.optional).toBe(true);
    expect(ofType(ev, 'encounterStart')[0]).toMatchObject({ index: 1, hunted: true });
    expect(s.encounters[0]!.state).toBe('waiting');
    expect(s.encounters[1]!.hunted).toBe(true);
  });

  it('the first glade of the road is gentle: nothing hunts a reader, and blows come slowly', () => {
    expect(isFirstGlade(stage)).toBe(true);
    const s = createCombat(stage, kit(), 1);
    const quiet = run(s, stage.restless * 3);
    expect(ofType(quiet, 'encounterStart')).toHaveLength(0);
    expect(s.traveller.flame).toBe(100);
    // Walk in and then just stand there: the first frost mark is a good while coming, and
    // after a blow lands nothing else begins for a breath.
    runUntil(s, 'encounterStart', 10, { moveX: 1 });
    const woke = s.time;
    runUntil(s, 'telegraphStart', 20);
    expect(s.time - woke).toBeGreaterThanOrEqual(FIRST_GLADE.firstPause);
    runUntil(s, 'hurt', 20);
    expect(s.respite).toBeCloseTo(FIRST_GLADE.respite, 1);
    const hurtAt = s.time;
    const after = run(s, FIRST_GLADE.respite - 0.2);
    expect(ofType(after, 'telegraphStart')).toHaveLength(0);
    // A player who stands and reads for twenty seconds in the middle of it is still standing.
    run(s, 20 - (s.time - hurtAt));
    expect(s.status).toBe('active');
    expect(s.traveller.flame).toBeGreaterThan(40);
  });

  it('after a blow lands, no Hollow begins an attack for a breath (every region)', () => {
    const s = setup();
    foe(s, 'stalker', 150);
    foe(s, 'stalker', -150);
    foe(s, 'stalker', 0, 150);
    runUntil(s, 'hurt', 10);
    expect(s.respite).toBeCloseTo(HOLLOW_SCALE.highDraught.respite, 1);
    const ev = run(s, HOLLOW_SCALE.highDraught.respite - 0.1);
    expect(ofType(ev, 'telegraphStart')).toHaveLength(0);
  });
});

describe('the way on', () => {
  const node = { x: 1200, y: 850, resource: 'wood' as const, amount: 2 };
  function cleared(exit: { x: number; y: number }, nodes = [node]) {
    const s = createCombat(arena('ringworks', { exit, nodes }), kit(), 1);
    s.status = 'cleared';
    return s;
  }

  it('walking into the open exit leaves the stage', () => {
    const s = cleared({ x: 1400, y: 850 });
    const ev = run(s, 1.5, { moveX: 1 });
    expect(ofType(ev, 'exitReached')).toHaveLength(1);
    expect(s.status).toBe('left');
  });

  it('does not carry you off if it opens under your feet with things left to gather', () => {
    const s = cleared({ x: 1010, y: 850 });
    run(s, 1);
    expect(s.status).toBe('cleared');
    expect(s.exitArmed).toBe(false);
    run(s, 0.5, { moveX: 1 }); // step clear, toward the node
    expect(s.exitArmed).toBe(true);
    expect(s.status).toBe('cleared');
    const ev = run(s, 1, { moveX: -1 });
    expect(ofType(ev, 'exitReached')).toHaveLength(1);
  });

  it('but takes you after a few seconds of staying put, or at once when nothing is left', () => {
    const s = cleared({ x: 1010, y: 850 });
    const ev = run(s, 4.2);
    expect(ofType(ev, 'exitReached')).toHaveLength(1);
    const bare = cleared({ x: 1010, y: 850 }, []);
    run(bare, 0.1);
    expect(bare.status).toBe('left');
  });
});

describe('Wardens', () => {
  function withWarden(id: keyof typeof WARDEN_DEFS, loadout = [carry('tideWall', 1)]) {
    const s = setup(loadout);
    const w = spawnWarden(s, id, s.traveller.x + 110, s.traveller.y, 0);
    const comp = s.hollows.find((h) => h.companion)!;
    // These tests are about what a blow does once it lands: hold the guard open.
    w.boss!.openFor = 1e9;
    return { s, w, comp };
  }

  it('cannot be pushed past a phase in one blow; the last blow breaks the ring, and nobody dies', () => {
    const { s, w, comp } = withWarden('gale');
    const def = WARDEN_DEFS.gale;
    damageHollow(s, w, 99999, 'strike');
    expect(w.hp).toBeCloseTo(def.guard * def.phases[0]!.until, 5);
    expect(w.boss!.phase).toBe(1);
    expect(w.state).toBe('stagger');
    expect(s.events.some((e) => e.type === 'wardenPhase')).toBe(true);
    expect(s.events.some((e) => e.type === 'say' && e.id === 'warden.gale.phase2')).toBe(true);
    damageHollow(s, w, 99999, 'strike');
    expect(w.state).toBe('kneel');
    expect(comp.state).toBe('still');
    expect(w.broken).toBe(false);
    expect(s.status).toBe('cleared');
    expect(s.events.some((e) => e.type === 'wardenBroken')).toBe(true);
    expect(s.events.some((e) => e.type === 'say' && e.id === 'warden.gale.after')).toBe(true);
    expect(s.events.some((e) => e.type === 'stageCleared')).toBe(true);
    run(s, 3);
    expect(s.telegraphs).toHaveLength(0);
    expect(s.hollows).toHaveLength(2);
  });

  it('a stilled companion stays down for the fight, and its Warden reels', () => {
    const { s, w, comp } = withWarden('briar');
    w.boss!.openFor = 0;
    damageHollow(s, comp, 99999, 'strike');
    expect(comp.state).toBe('still');
    expect(comp.broken).toBe(false);
    expect(s.events.some((e) => e.type === 'companionStilled')).toBe(true);
    expect(w.state).toBe('stagger');
    expect(w.stateDuration).toBe(WARDEN_RULES.companionDown);
    const ev = run(s, 40, { moveX: -1 });
    expect(ofType(ev, 'broken')).toHaveLength(0);
    expect(comp.state).toBe('still');
    expect(comp.hp).toBe(0);
  });

  it('summons are finite: a long fight calls up only so many Wicks and flits', () => {
    for (const [id, kind, most] of [
      ['sluice', 'wick', MOVE_RULES.summonWick.total],
      ['glass', 'flit', MOVE_RULES.summonFlits.total * MOVE_RULES.summonFlits.most],
    ] as const) {
      const { s, w } = withWarden(id, []);
      // Into its last phase, where it calls for help.
      for (let i = 1; i < WARDEN_DEFS[id].phases.length; i++) damageHollow(s, w, 99999, 'strike');
      w.boss!.openFor = 0;
      s.traveller.maxFlame = 1e9;
      s.traveller.flame = 1e9;
      const ev = run(s, 240);
      const called = ofType(ev, 'spawn').filter((e) => e.kind === kind).length;
      expect(called, id).toBeGreaterThan(0);
      expect(called, id).toBeLessThanOrEqual(most);
      expect(s.status, id).toBe('active');
    }
  });

  it('the strike prefers the Warden to its companion when both are in range', () => {
    const { s, w, comp } = withWarden('gale');
    const t = s.traveller;
    w.state = 'stagger';
    w.stateDuration = 99;
    comp.speed = 0;
    comp.pause = 1e9;
    // The companion is nearer and dead ahead; the Warden is off to the side.
    comp.x = t.x + 110;
    comp.y = t.y;
    w.x = t.x - 60;
    w.y = t.y + 190;
    run(s, DT);
    expect(t.target).toBe(w.id);
    const ev = run(s, 0.2, { strike: true });
    expect(ofType(ev, 'hit')[0]!.id).toBe(w.id);
  });

  it('each round has a bar of its own: full when it starts, empty when it ends', () => {
    const { s, w } = withWarden('gale', []);
    expect(wardenRoundLeft(s)).toBe(1);
    // Round 1 of Gale runs from the full guard down to half of it.
    damageHollow(s, w, w.maxHp * 0.25, 'strike');
    expect(wardenRoundLeft(s)).toBeCloseTo(0.5, 5);
    damageHollow(s, w, w.maxHp, 'strike');
    expect(w.boss!.phase).toBe(1);
    // Round 2 opens on a full bar, though the Warden's guard is half spent.
    expect(w.hp / w.maxHp).toBeCloseTo(0.5, 5);
    expect(wardenRoundLeft(s)).toBe(1);
    damageHollow(s, w, w.maxHp * 0.125, 'strike');
    expect(wardenRoundLeft(s)).toBeCloseTo(0.75, 5);
  });

  it('the strike takes the Warden over a flit in its path, whenever it can be hurt', () => {
    const { s, w, comp } = withWarden('gale');
    const t = s.traveller;
    w.state = 'stagger';
    w.stateDuration = 99;
    comp.x = t.x + 900;
    comp.speed = 0;
    comp.pause = 1e9;
    // Walking at the Warden, at the edge of a swing and its step-in, with a flit in between.
    const flit = dummy(s, -30, 0, 'flit');
    w.x = t.x - (TRAVELLER.strikeReach + TRAVELLER.stepIn.distance - 40) - w.radius;
    w.y = t.y;
    run(s, DT, { moveX: -1 });
    expect(t.target).toBe(w.id);
    // Lit by a cold wick, it cannot be hurt: the flit is the better swing.
    w.shielded = true;
    run(s, DT, { moveX: -1 });
    expect(t.target).toBe(flit.id);
    // Unlit again, but the player walks the other way: they mean the flit, not the Warden.
    w.shielded = false;
    flit.x = t.x + 40;
    run(s, DT, { moveX: 1 });
    expect(t.target).toBe(flit.id);
  });

  it('never aims at the companion once it is out of the fight, and turns to the Warden instead', () => {
    const { s, w, comp } = withWarden('gale');
    const t = s.traveller;
    w.state = 'stagger';
    w.stateDuration = 99;
    comp.state = 'still';
    comp.speed = 0;
    // The stilled companion is right in front; the Warden is out of reach behind.
    comp.x = t.x + 90;
    comp.y = t.y;
    t.fx = 1;
    t.fy = 0;
    w.x = t.x - 600;
    w.y = t.y;
    run(s, DT);
    expect(t.target).not.toBe(comp.id);
    const ev = run(s, 0.3, { strike: true });
    expect(ofType(ev, 'hit').filter((e) => e.id === comp.id)).toHaveLength(0);
    expect(t.fx).toBeLessThan(-0.9);
  });

  it("Cairn's shell turns plain strikes; a full combo cracks a layer", () => {
    const { s, w } = withWarden('cairn', []);
    s.hollows.splice(s.hollows.indexOf(w) + 1); // just the Warden
    w.boss!.shell = WARDEN_RULES.shellLayers;
    w.boss!.stepT = 99;
    const ev = run(s, 1.05, { strike: true, aim: { x: 1, y: 0 } });
    expect(ofType(ev, 'shielded').length).toBeGreaterThanOrEqual(2);
    expect(ofType(ev, 'shellCrack')[0]!.left).toBe(WARDEN_RULES.shellLayers - 1);
    expect(w.hp).toBe(w.maxHp);
  });

  it("Tide Wall breaks Cairn's shell outright and leaves them reeling", () => {
    const { s, w } = withWarden('cairn');
    w.boss!.shell = WARDEN_RULES.shellLayers;
    w.boss!.stepT = 99;
    const ev = run(s, 0.5, { aim: { x: 1, y: 0 } }, { blessing: 0 });
    expect(ofType(ev, 'shellBroken')).toHaveLength(1);
    expect(w.boss!.shell).toBe(0);
    expect(w.state).toBe('stagger');
  });

  it('Ashmother: the cracked ring is handed back to her Hollow', () => {
    const { s, w, comp } = withWarden('ashmother');
    damageHollow(s, w, 99999, 'strike');
    damageHollow(s, w, 99999, 'strike');
    damageHollow(s, w, 99999, 'strike');
    expect(s.status).toBe('ringReturn');
    run(s, DT);
    expect(s.objective.id).toBe('returnRing');
    expect(s.pathMarker).toEqual({ x: comp.x, y: comp.y });
    s.traveller.x = comp.x - 100;
    s.traveller.y = comp.y;
    const ev = run(s, TRAVELLER.returnRing.hold + 0.1, { interact: true });
    expect(ofType(ev, 'ringReturned')).toHaveLength(1);
    expect(ev.some((e) => e.type === 'say' && e.id === 'warden.ashmother.returned')).toBe(true);
    expect(comp.state).toBe('warmed');
    expect(s.status).toBe('cleared');
  });

  it('Ashmother: letting go of the ring drains the hold, it does not snap to empty', () => {
    const { s, w, comp } = withWarden('ashmother');
    damageHollow(s, w, 99999, 'strike');
    damageHollow(s, w, 99999, 'strike');
    damageHollow(s, w, 99999, 'strike');
    expect(s.status).toBe('ringReturn');
    s.traveller.x = comp.x - 100;
    s.traveller.y = comp.y;
    run(s, TRAVELLER.returnRing.hold * 0.8, { interact: true });
    const full = s.traveller.holdProgress;
    expect(full).toBeGreaterThan(0.7);
    expect(full).toBeLessThan(1);
    // One step after letting go the ring is a little lower, not gone.
    run(s, DT);
    expect(s.traveller.holdProgress).toBeCloseTo(full - DT / GATHER.drain, 5);
    // Holding again picks it up from where it had drained to.
    const mid = s.traveller.holdProgress;
    run(s, DT, { interact: true });
    expect(s.traveller.holdProgress).toBeGreaterThan(mid);
    // Let go for the whole drain: empty, and nothing was given back.
    const ev = run(s, full * GATHER.drain + 0.1);
    expect(s.traveller.holdProgress).toBe(0);
    expect(s.traveller.holdNode).toBe(-1);
    expect(ofType(ev, 'ringReturned')).toHaveLength(0);
    expect(s.status).toBe('ringReturn');
  });

  it('the Ringwright spends six rings in order, then all, and ends in the choice', () => {
    const { s, w } = withWarden('ringwright');
    const rings: string[] = [];
    for (let i = 0; i < 7; i++) {
      expect(s.status).toBe('active');
      damageHollow(s, w, 99999, 'strike');
      for (const e of s.events) if (e.type === 'ringBroken') rings.push(e.element);
      s.events.length = 0;
    }
    expect(rings).toEqual(['wind', 'leaf', 'water', 'stone', 'fire', 'spark']);
    expect(s.status).toBe('choice');
    run(s, DT);
    expect(s.objective.id).toBe('choice');
  });

  it('every blessing has its cooldown and raises its keeper’s echo', () => {
    for (const id of Object.keys(BLESSING_META) as (keyof typeof BLESSING_META)[]) {
      const s = setup([carry(id, 2, true)]);
      dummy(s, 150);
      const ev = run(s, DT, {}, { blessing: 0 });
      const cast = ofType(ev, 'blessingCast')[0]!;
      expect(cast).toMatchObject({ blessing: id, tier: 2, keeper: BLESSING_META[id].keeper });
      const slot = s.traveller.slots[0]!;
      expect(slot.dimmed).toBe(true);
      expect(slot.cooldownMax).toBe(BLESSING_META[id].cooldown);
      expect(slot.cooldown).toBeGreaterThan(BLESSING_META[id].cooldown - 0.1);
      expect(s.traveller.echo).toBe(BLESSING_META[id].keeper);
      // On cooldown: a second press does nothing.
      expect(ofType(run(s, 0.5, {}, { blessing: 0 }), 'blessingCast')).toHaveLength(0);
      // Stone Skin starts to come back only once its shell has cracked or faded.
      if (id === 'stoneSkin') {
        run(s, 3);
        expect(slot.cooldown).toBeGreaterThan(BLESSING_META[id].cooldown - 0.6);
        run(s, STONE_SKIN.seconds);
        expect(s.traveller.shieldHits).toBe(0);
      }
      run(s, BLESSING_META[id].cooldown);
      expect(slot.cooldown).toBe(0);
      expect(s.traveller.echo).toBeNull();
    }
  });
});
