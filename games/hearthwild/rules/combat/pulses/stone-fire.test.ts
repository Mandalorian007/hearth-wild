import { describe, expect, it } from 'vitest';
import { STAGES, type StageDef } from '../../../content/regions';
import { KILN, kiln, VENT_BEAT, vent } from '../../../content/regions/cinder-steps';
import { fall, STONE_BEAT, STONE_RADIUS } from '../../../content/regions/shalefall';
import { createCombat } from '../sim';
import { arena, dummy, kit, ofType, run, runUntil } from '../testkit';
import { lightStone } from '../traversal';
import type { CombatState } from '../types';
import { inWall } from '../walls';
import { pulseFlameLeft, STONE_FIRE } from './stone';

/** A quiet field (the traveller stands at 1000, 850) with this ground on a beat. */
function field(over: Partial<StageDef> = {}): CombatState {
  const s = createCombat(arena('highDraught', over), kit(), 7);
  s.twist = null;
  return s;
}

const lost = (s: CombatState) => s.traveller.maxFlame - s.traveller.flame;

describe('falling stone (Shalefall)', () => {
  it('shows its true size for a second, then takes ten flame from whoever stands in it', () => {
    const s = field({ pulses: [fall('f', 1000, 850)] });
    runUntil(s, 'pulseWarn', STONE_BEAT.period + 1);
    expect(s.telegraphs).toHaveLength(1);
    expect(s.telegraphs[0]!.shape).toMatchObject({ kind: 'circle', x: 1000, y: 850 });
    expect(s.telegraphs[0]!.shape).toHaveProperty('r', STONE_RADIUS);
    expect(s.telegraphs[0]!.duration).toBe(STONE_BEAT.warn);
    expect(lost(s)).toBe(0);
    const ev = runUntil(s, 'pulseLand', 2);
    expect(ofType(ev, 'pulseLand')[0]).toMatchObject({ kind: 'stone', hit: true });
    expect(lost(s)).toBe(STONE_FIRE.stone.flame);
  });

  it('misses a traveller who stepped off the ring', () => {
    const s = field({ pulses: [fall('f', 1000, 850)] });
    s.traveller.x = 1000 + STONE_RADIUS + s.traveller.radius + 20;
    const ev = runUntil(s, 'pulseLand', STONE_BEAT.period + 2);
    expect(ofType(ev, 'pulseLand')[0]!.hit).toBe(false);
    expect(lost(s)).toBe(0);
  });

  it('takes twenty from a Hollow under it and cracks its plate', () => {
    const s = field({ pulses: [fall('f', 1000, 450)] });
    const h = dummy(s, 0, -400, 'brute');
    h.plated = true;
    const ev = runUntil(s, 'pulseLand', STONE_BEAT.period + 2);
    // (`hit` says whether it found the traveller.)
    expect(ofType(ev, 'pulseLand')[0]!.hit).toBe(false);
    expect(ofType(ev, 'plateCracked')).toHaveLength(1);
    expect(h.plated).toBe(false);
    expect(h.maxHp - h.hp).toBe(STONE_FIRE.stone.hollow);
    expect(lost(s)).toBe(0);
  });

  it('falls on the same beat every time: same seed or another', () => {
    const at = (seed: number) => {
      const s = createCombat(
        arena('highDraught', { pulses: [fall('f', 1000, 850, 1.3)] }),
        kit(),
        seed,
      );
      runUntil(s, 'pulseLand', 12);
      return s.time;
    };
    expect(at(1)).toBe(at(2));
  });
});

describe('vents (Cinder Steps)', () => {
  const V = () => vent('v', 900, 850, 1, 0, 150, 0);

  it('hisses first, then burns three flame every half second while the fire is up', () => {
    const s = field({ pulses: [V()] });
    runUntil(s, 'pulseWarn', VENT_BEAT.period + 1);
    expect(s.telegraphs).toHaveLength(1);
    expect(lost(s)).toBe(0);
    runUntil(s, 'pulseLand', 2);
    expect(lost(s)).toBe(STONE_FIRE.burn.flame);
    // The fire is on the ground for anything that reads it, and for the scene to draw.
    expect(s.hazards.some((z) => z.kind === 'burning' && !z.friendly)).toBe(true);
    const ev = run(s, VENT_BEAT.on + 0.2);
    const hurts = ofType(ev, 'hurt');
    for (const h of hurts) expect(h.amount).toBe(STONE_FIRE.burn.flame);
    expect(lost(s)).toBeGreaterThanOrEqual(12);
    expect(lost(s)).toBeLessThanOrEqual(15);
    // And then it is out until the next beat.
    const after = lost(s);
    run(s, 1);
    expect(lost(s)).toBe(after);
  });

  it('walking across between breaths costs nothing', () => {
    const s = field({ pulses: [V()] });
    s.traveller.y = 850 + 300;
    runUntil(s, 'pulseLand', VENT_BEAT.period + 1);
    run(s, VENT_BEAT.on + 0.2);
    s.traveller.y = 850;
    run(s, 1);
    expect(lost(s)).toBe(0);
  });

  it('burns a Hollow standing on it, and sets it alight', () => {
    const s = field({ pulses: [vent('v', 900, 450, 1, 0, 150, 0)] });
    const h = dummy(s, 0, -400);
    runUntil(s, 'pulseLand', VENT_BEAT.period + 1);
    run(s, VENT_BEAT.on);
    expect(h.maxHp - h.hp).toBeGreaterThanOrEqual(4 * STONE_FIRE.burn.hollow);
    expect(lost(s)).toBe(0);
  });

  it('all the ground of one glade takes thirty flame at most, and is quiet once the glade is freed', () => {
    const s = field({ pulses: [V(), vent('w', 900, 850, 1, 0, 150, 2.5), fall('f', 1000, 850)] });
    run(s, 60);
    expect(lost(s)).toBe(STONE_FIRE.cap);
    expect(pulseFlameLeft(s)).toBe(0);
    const q = field({ pulses: [V(), fall('f', 1000, 850)] });
    q.status = 'cleared';
    const ev = run(q, 14);
    expect(ofType(ev, 'hurt')).toHaveLength(0);
    expect(q.telegraphs).toHaveLength(0);
    expect(lost(q)).toBe(0);
  });

  it('a freed glade says so at once: every stone, vent and kiln is stopped for good, with no warning after', () => {
    const s = field({ pulses: [V(), fall('f', 1000, 850), kiln('k', 1000, 500, 0)] });
    run(s, 1);
    expect(s.pulses.some((p) => p.stopped)).toBe(false);
    s.status = 'cleared';
    const ev = run(s, 12);
    for (const p of s.pulses) {
      expect(p.stopped).toBe(true);
      expect(p.phase).toBe('idle');
    }
    // Nothing is heard to gather or to land in a glade that is safe.
    expect(ofType(ev, 'pulseWarn')).toHaveLength(0);
    expect(ofType(ev, 'hurt')).toHaveLength(0);
  });
});

describe('the turning kiln (Cinder Steps)', () => {
  it('turns an eighth of a round each second, and burns only where its breath is', () => {
    // The kiln is 350 px above the traveller: the breath starts pointing right, and comes round.
    const s = field({ pulses: [kiln('k', 1000, 500, 0)] });
    run(s, 1);
    expect(s.pulses[0]!.a).toBeCloseTo(KILN.turn, 1);
    expect(lost(s)).toBe(0);
    // Its middle crosses straight down at 2 s; it is 60 degrees wide.
    run(s, 2.2);
    expect(lost(s)).toBeGreaterThanOrEqual(2 * STONE_FIRE.burn.flame);
    expect(lost(s)).toBeLessThanOrEqual(4 * STONE_FIRE.burn.flame);
    const after = lost(s);
    run(s, 3);
    expect(lost(s)).toBe(after);
    // A full round later it is back.
    run(s, KILN.round - 3);
    expect(lost(s)).toBeGreaterThan(after);
  });

  it('does not reach past its length', () => {
    const s = field({ pulses: [kiln('k', 1000, 850 - KILN.reach - 60, 0)] });
    run(s, KILN.round);
    expect(lost(s)).toBe(0);
  });

  it('banking its plate puts it out for good, and opens the lane to the next yard', () => {
    const stage = STAGES.cinderSteps[1]!;
    const s = createCombat(stage, kit(), 3);
    const gate = stage.gates![0]!.wall;
    const gx = gate.x + gate.w / 2;
    const gy = gate.y + gate.h / 2;
    expect(inWall(s, gx, gy)).toBe(true);
    expect(s.pulses[0]!.stopped).toBe(false);
    lightStone(s, 0);
    expect(s.pulses[0]!.stopped).toBe(true);
    run(s, 1.2);
    expect(inWall(s, gx, gy)).toBe(false);
    // The other two still turn.
    expect(s.pulses[1]!.stopped).toBe(false);
    expect(s.hazards.filter((z) => z.shape.kind === 'cone')).toHaveLength(2);
  });
});
