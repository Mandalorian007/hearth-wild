import { describe, expect, it } from 'vitest';
import {
  CHAIN_SPARK,
  GALE_STEP,
  KILN_BREATH,
  ROOT_SNARE,
  STONE_SKIN,
  TIDE_WALL,
} from '../../content/blessings';
import type { Tier } from '../types';
import { addTelegraph } from './core';
import { carry, DT, dummy, foe, ofType, run, runUntil, setup } from './testkit';
import type { CombatState } from './types';

const TIERS: Tier[] = [1, 2, 3];

function frost(s: CombatState, after: number, damage = 10) {
  const t = s.traveller;
  addTelegraph(s, {
    attack: 'slam',
    owners: [],
    shape: { kind: 'circle', x: t.x, y: t.y, r: 900 },
    duration: after,
    damage,
    heavy: true,
  });
}

describe.each(TIERS)('blessings at tier %i', (tier) => {
  const ti = tier - 1;

  it('Gale Step dashes 420 px through Hollows, cutting each, unhurt on the way', () => {
    const s = setup([carry('galeStep', tier)]);
    const inPath = dummy(s, 200);
    const offPath = dummy(s, 200, 300);
    frost(s, 0.1);
    const ev = run(s, 0.4, {}, { blessing: 0, moveX: 1 });
    expect(s.traveller.x).toBeCloseTo(1000 + GALE_STEP.distance, 0);
    const hits = ofType(ev, 'hit');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      id: inPath.id,
      amount: GALE_STEP.damage[ti],
      source: 'galeStep',
    });
    expect(offPath.hp).toBe(1000);
    expect(ofType(ev, 'evaded')).toHaveLength(1);
    expect(s.traveller.flame).toBe(100);
    const gale = s.hazards.filter((h) => h.kind === 'gale');
    expect(gale).toHaveLength(tier >= GALE_STEP.galeFromTier ? 1 : 0);
    if (gale.length > 0) {
      expect(gale[0]!.friendly).toBe(true);
      run(s, 0.1);
      expect(inPath.slowed).toBeGreaterThan(0);
      expect(s.traveller.slowed).toBe(0);
    }
  });

  it('Root Snare holds every Hollow within 260 px', () => {
    const s = setup([carry('rootSnare', tier)]);
    const near = dummy(s, 200);
    const far = dummy(s, ROOT_SNARE.radius + 80);
    run(s, DT, {}, { blessing: 0 });
    expect(near.rooted).toBeCloseTo(ROOT_SNARE.seconds[ti]!, 1);
    expect(far.rooted).toBe(0);
    run(s, ROOT_SNARE.seconds[ti]! + 0.1);
    expect(near.rooted).toBe(0);
  });

  it('Tide Wall rolls out, hurts, pushes back 240 px and soaks', () => {
    const s = setup([carry('tideWall', tier)]);
    const front = dummy(s, 200);
    const side = dummy(s, 200, TIDE_WALL.half + 120);
    const behind = dummy(s, -200);
    const x = front.x;
    const ev = run(s, 0.8, { aim: { x: 1, y: 0 } }, { blessing: 0 });
    const hits = ofType(ev, 'hit');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      id: front.id,
      amount: TIDE_WALL.damage[ti],
      source: 'tideWall',
    });
    expect(front.x - x).toBeCloseTo(TIDE_WALL.push, 0);
    expect(front.soaked).toBeGreaterThan(TIDE_WALL.soakSeconds - 1);
    expect(side.hp).toBe(1000);
    expect(behind.hp).toBe(1000);
    expect(s.effects).toHaveLength(0);
  });

  it('Stone Skin swallows whole hits, then cracks', () => {
    const s = setup([carry('stoneSkin', tier)]);
    const near = dummy(s, 150);
    const n = STONE_SKIN.hits[ti]!;
    run(s, DT, {}, { blessing: 0 });
    expect(s.traveller.shieldHits).toBe(n);
    for (let i = 0; i < n; i++) {
      frost(s, 0.1);
      const ev = run(s, 0.7);
      expect(ofType(ev, 'shieldAbsorb')[0]!.left).toBe(n - i - 1);
      expect(ofType(ev, 'hurt')).toHaveLength(0);
      if (i === n - 1) {
        expect(ofType(ev, 'shieldCracked')).toHaveLength(1);
        expect(ofType(ev, 'stagger')).toHaveLength(tier >= STONE_SKIN.staggerFromTier ? 1 : 0);
        expect(near.id).toBeGreaterThan(0);
      }
    }
    expect(s.traveller.flame).toBe(100);
    frost(s, 0.1);
    expect(ofType(run(s, 0.3), 'hurt')).toHaveLength(1);
  });

  it('Stone Skin fades after 12 s unused', () => {
    const s = setup([carry('stoneSkin', tier)]);
    run(s, DT, {}, { blessing: 0 });
    const ev = run(s, STONE_SKIN.seconds + 0.1);
    expect(ofType(ev, 'shieldFaded')).toHaveLength(1);
    expect(s.traveller.shieldHits).toBe(0);
  });

  it('Kiln Breath burns a 90° cone, and what it touches keeps burning', () => {
    const s = setup([carry('kilnBreath', tier)]);
    const front = dummy(s, 200);
    const wide = dummy(s, 100, 200);
    const beyond = dummy(s, KILN_BREATH.reach + 80);
    const ev = run(s, DT, { aim: { x: 1, y: 0 } }, { blessing: 0 });
    const hits = ofType(ev, 'hit');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      id: front.id,
      amount: KILN_BREATH.damage[ti],
      source: 'kilnBreath',
    });
    expect(front.burning).toBeGreaterThan(0);
    const later = run(s, KILN_BREATH.burnSeconds + 0.5);
    const burned = ofType(later, 'hit').reduce(
      (sum, e) => sum + (e.source === 'burning' ? e.amount : 0),
      0,
    );
    expect(burned).toBeGreaterThanOrEqual(KILN_BREATH.burnPerSecond * KILN_BREATH.burnSeconds - 2);
    expect(burned).toBeLessThanOrEqual(KILN_BREATH.burnPerSecond * KILN_BREATH.burnSeconds);
    expect(front.hp).toBeCloseTo(1000 - KILN_BREATH.damage[ti]! - burned, 5);
    expect(front.burning).toBe(0);
    expect(wide.hp).toBe(1000);
    expect(beyond.hp).toBe(1000);
  });

  it('Chain Spark strikes the nearest Hollow and jumps on', () => {
    const s = setup([carry('chainSpark', tier)]);
    const row = Array.from({ length: 8 }, (_, i) => dummy(s, 150 + i * 150));
    const ev = run(s, DT, {}, { blessing: 0 });
    const hits = ofType(ev, 'hit');
    expect(hits).toHaveLength(1 + CHAIN_SPARK.jumps[ti]!);
    expect(hits.map((h) => h.id)).toEqual(row.slice(0, hits.length).map((h) => h.id));
    for (const h of hits) expect(h.amount).toBe(CHAIN_SPARK.damage[ti]);
    expect(s.effects[0]!.points).toHaveLength(2 * (hits.length + 1));
  });
});

describe('blessing combos and edges', () => {
  it('Chain Spark does double to the soaked', () => {
    const s = setup([carry('chainSpark', 1)]);
    const wet = dummy(s, 150);
    const dry = dummy(s, 300);
    wet.soaked = 3;
    const ev = run(s, DT, {}, { blessing: 0 });
    const hits = ofType(ev, 'hit');
    expect(hits.find((h) => h.id === wet.id)!.amount).toBe(
      CHAIN_SPARK.damage[0] * CHAIN_SPARK.soakedFactor,
    );
    expect(hits.find((h) => h.id === dry.id)!.amount).toBe(CHAIN_SPARK.damage[0]);
  });

  it('Tide Wall then Chain Spark: the combo works end to end', () => {
    const s = setup([carry('tideWall', 1), carry('chainSpark', 1)]);
    dummy(s, 120);
    run(s, 0.6, { aim: { x: 1, y: 0 } }, { blessing: 0 });
    const ev = run(s, DT, {}, { blessing: 1 });
    expect(ofType(ev, 'hit')[0]!.amount).toBe(CHAIN_SPARK.damage[0] * 2);
  });

  it('Chain Spark is not spent on nothing', () => {
    const s = setup([carry('chainSpark', 1)]);
    dummy(s, CHAIN_SPARK.range + 200);
    const ev = run(s, DT, {}, { blessing: 0 });
    expect(ofType(ev, 'blessingCast')).toHaveLength(0);
    expect(s.traveller.slots[0]!.cooldown).toBe(0);
  });

  it('the rooted take +25% from strikes and cannot lunge', () => {
    const s = setup([carry('rootSnare', 1)]);
    dummy(s, 100);
    const stalker = foe(s, 'stalker', 200, 60);
    runUntil(s, 'telegraphStart', 6);
    let ev = run(s, DT, {}, { blessing: 0 });
    expect(ofType(ev, 'telegraphCancel')).toHaveLength(1);
    expect(stalker.rooted).toBeGreaterThan(0);
    const { x, y } = stalker;
    ev = run(s, 1.0, { strike: true, aim: { x: 1, y: 0 } });
    expect(ofType(ev, 'hit')[0]!.amount).toBeCloseTo(12 * (1 + ROOT_SNARE.strikeBonus), 5);
    expect(ofType(ev, 'telegraphStart')).toHaveLength(0);
    expect(stalker.x).toBe(x);
    expect(stalker.y).toBe(y);
  });

  it('Gale Step pulls the traveller free of roots and sails over brambles', () => {
    const s = setup([carry('galeStep', 1)]);
    s.traveller.rooted = 3;
    run(s, 0.2, { moveX: 1 });
    expect(s.traveller.x).toBe(1000);
    run(s, 0.4, { moveX: 1 }, { blessing: 0 });
    expect(s.traveller.rooted).toBe(0);
    expect(s.traveller.x).toBeGreaterThan(1000 + GALE_STEP.distance);
  });

  it('Tide Wall douses burning ground and a burning Hollow', () => {
    const s = setup([carry('kilnBreath', 1), carry('tideWall', 1)]);
    const d = dummy(s, 200);
    run(s, DT, { aim: { x: 1, y: 0 } }, { blessing: 0 });
    expect(d.burning).toBeGreaterThan(0);
    s.hazards.push({
      id: 999,
      kind: 'burning',
      shape: { kind: 'circle', x: s.traveller.x + 250, y: s.traveller.y, r: 60 },
      armIn: 0,
      ttl: 30,
      damage: 3,
      tick: 0,
      hold: 0,
      friendly: false,
    });
    run(s, 0.6, { aim: { x: 1, y: 0 } }, { blessing: 1 });
    expect(d.burning).toBe(0);
    expect(s.hazards).toHaveLength(0);
  });

  it('an empty slot or a slot that is not open does nothing', () => {
    const s = setup([null]);
    expect(ofType(run(s, DT, {}, { blessing: 0 }), 'blessingCast')).toHaveLength(0);
    expect(ofType(run(s, DT, {}, { blessing: 3 }), 'blessingCast')).toHaveLength(0);
  });
});
