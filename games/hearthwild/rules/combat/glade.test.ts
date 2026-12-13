import { describe, expect, it } from 'vitest';
import { BEFRIEND, BEFRIEND_RULES } from '../../content/befriend';
import { STAGES } from '../../content/regions';
import { campaignKits } from '../campaign';
import { KEEPER_OF_REGION, REGIONS } from '../types';
import { botInput, createBot } from './bot';
import { gladeSeat, openMended, settleGlade, standOff, walkGlade, wardenGround } from './glade';
import { createCombat, stepCombat } from './sim';
import type { CombatState } from './types';
import { inWall } from './walls';

function wardenStage(region: (typeof REGIONS)[number]) {
  const stages = STAGES[region];
  return stages[stages.length - 1]!;
}

/** Play the Warden's stage with the bot until the Warden falls. */
function fallen(region: (typeof REGIONS)[number], seed = 7) {
  const kit = campaignKits()[region]!;
  const s = createCombat(wardenStage(region), kit, seed);
  const bot = createBot(seed);
  const fall = { x: 0, y: 0, seen: false };
  while (s.time < 420 && s.status !== 'cleared' && s.status !== 'fell' && s.status !== 'left') {
    stepCombat(s, botInput(bot, s), 1 / 30);
    for (const e of s.events) {
      if (e.type === 'wardenBroken') {
        fall.x = e.x;
        fall.y = e.y;
        fall.seen = true;
      }
    }
  }
  return { s, fall };
}

function clearOfRocks(s: CombatState, x: number, y: number, pad: number): boolean {
  for (const o of s.stage.obstacles) {
    if (Math.hypot(o.x - x, o.y - y) < o.r + pad) return false;
  }
  return !inWall(s, x, y, pad);
}

describe('the glade after the Warden (rules)', () => {
  for (const region of REGIONS) {
    it(`${region}: the fight is put to rest and the creature has a clear seat`, () => {
      const { s, fall } = fallen(region);
      expect(s.status).toBe('cleared');
      expect(fall.seen).toBe(true);
      const left = s.nodes.filter((n) => !n.taken);
      const before = { ...s.traveller.loot };
      const taken = settleGlade(s);
      expect(taken).toBe(left.length);
      expect(s.events.filter((e) => e.type === 'gathered')).toHaveLength(left.length);
      for (const n of left) {
        expect(s.traveller.loot[n.resource] ?? 0).toBeGreaterThanOrEqual(
          (before[n.resource] ?? 0) + n.amount,
        );
      }
      expect(s.nodes.every((n) => n.taken)).toBe(true);
      expect(s.hazards).toHaveLength(0);
      expect(s.telegraphs).toHaveLength(0);
      expect(s.projectiles).toHaveLength(0);
      expect(s.pulses.every((p) => p.stopped)).toBe(true);

      const seat = { x: 0, y: 0 };
      gladeSeat(s, fall.x, fall.y, seat);
      const t = s.traveller;
      // On the page with the Warden, clear ground round it, and a walk in to make.
      expect(Math.hypot(seat.x - fall.x, seat.y - fall.y)).toBeLessThanOrEqual(560);
      expect(clearOfRocks(s, seat.x, seat.y, BEFRIEND_RULES.minGap)).toBe(true);
      const gap = Math.hypot(seat.x - t.x, (seat.y - t.y) / BEFRIEND_RULES.squash);
      expect(gap).toBeGreaterThan(BEFRIEND[KEEPER_OF_REGION[region]].reach);
      expect(seat.x).toBeGreaterThan(300);
      expect(seat.x).toBeLessThan(s.stage.width - 300);
    });

    it(`${region}: opened mended, nobody is on it and the traveller stands off the seat`, () => {
      const s = createCombat(wardenStage(region), campaignKits()[region]!, 3);
      const loot = { ...s.traveller.loot };
      const fall = { x: 0, y: 0 };
      openMended(s, fall);
      expect(s.status).toBe('cleared');
      expect(s.hollows).toHaveLength(0);
      expect(s.nodes.every((n) => n.taken)).toBe(true);
      expect(s.traveller.loot).toEqual(loot);
      expect(s.events).toHaveLength(0);
      const where = { x: 0, y: 0 };
      wardenGround(s, where);
      expect(fall).toEqual(where);
      s.traveller.x = fall.x - 300;
      s.traveller.y = fall.y;
      const seat = { x: 0, y: 0 };
      gladeSeat(s, fall.x, fall.y, seat);
      standOff(s, seat, BEFRIEND_RULES.startGap);
      const t = s.traveller;
      const gap = Math.hypot(seat.x - t.x, (seat.y - t.y) / BEFRIEND_RULES.squash);
      expect(gap).toBeGreaterThan(BEFRIEND_RULES.startGap - 80);
      expect(gap).toBeLessThan(BEFRIEND_RULES.startGap + 80);
      expect(clearOfRocks(s, t.x, t.y, t.radius - 1)).toBe(true);
    });
  }

  it('is the same every time (no randomness)', () => {
    const a = fallen('greenwake', 11);
    const b = fallen('greenwake', 11);
    const sa = { x: 0, y: 0 };
    const sb = { x: 0, y: 0 };
    settleGlade(a.s);
    settleGlade(b.s);
    gladeSeat(a.s, a.fall.x, a.fall.y, sa);
    gladeSeat(b.s, b.fall.x, b.fall.y, sb);
    expect(sa).toEqual(sb);
  });

  it('walking is stopped by rocks and the edge, and stepping the walk never harms or gathers', () => {
    const { s } = fallen('highDraught');
    settleGlade(s);
    const t = s.traveller;
    const flame = t.flame;
    const rock = s.stage.obstacles[0]!;
    t.x = rock.x - rock.r - t.radius - 40;
    t.y = rock.y;
    for (let i = 0; i < 120; i++) walkGlade(s, 1, 0, 300, 1 / 60);
    expect(Math.hypot(t.x - rock.x, t.y - rock.y)).toBeGreaterThanOrEqual(rock.r + t.radius - 0.5);
    for (let i = 0; i < 1200; i++) walkGlade(s, -1, 0, 300, 1 / 60);
    expect(t.x).toBeGreaterThanOrEqual(t.radius);
    expect(t.moving).toBe(true);
    expect(t.fx).toBe(-1);
    walkGlade(s, 0, 0, 300, 1 / 60);
    expect(t.moving).toBe(false);
    expect(t.flame).toBe(flame);
    expect(s.status).toBe('cleared');
  });

  it('a diagonal walk is no faster than a straight one', () => {
    const { s } = fallen('highDraught');
    settleGlade(s);
    const t = s.traveller;
    t.x = 1300;
    t.y = 800;
    const x0 = t.x;
    const y0 = t.y;
    walkGlade(s, 1, 1, 300, 0.1);
    expect(Math.hypot(t.x - x0, t.y - y0)).toBeCloseTo(30, 0);
  });
});
