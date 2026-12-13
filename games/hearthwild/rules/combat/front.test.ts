import { describe, expect, it } from 'vitest';
import { STAGES, type StageDef } from '../../content/regions';
import { box, carve } from '../../content/regions/kit';
import { campaignKits } from '../campaign';
import { BOT_PROFILES, runStage } from './bot';
import { FRONT, inFront } from './front';
import { createCombat } from './sim';
import { arena, dummy, kit, ofType, run, runUntil } from './testkit';
import type { CombatEvent, CombatState } from './types';
import { inWall } from './walls';

const DEF = {
  triggerX: 1100,
  fromX: 600,
  toX: 2600,
  delay: 2.5,
  speed: 240,
  damage: 12,
  carry: 300,
  maxCatches: 3,
};

/** A gully 500 px wide with one alcove in its upper wall; the traveller stands at 1000, 850. */
function gully(over: Partial<StageDef> = {}): CombatState {
  const walls = carve(3000, 1700, [box(0, 600, 3000, 1100), box(1400, 300, 1700, 600)]);
  const s = createCombat(arena('highDraught', { walls, front: DEF, ...over }), kit(), 7);
  s.twist = null;
  return s;
}

const fronts = (ev: CombatEvent[], what: string) =>
  ofType(ev, 'front').filter((e) => e.what === what);
const lost = (s: CombatState) => s.traveller.maxFlame - s.traveller.flame;

describe('the slide (Shalefall)', () => {
  it('waits where it is until the traveller passes the mark, warns, and then comes', () => {
    const s = gully();
    const f = s.front!;
    run(s, 3);
    expect(f.wait).toBe(-1);
    expect(f.x).toBe(DEF.fromX);
    expect(f.y0).toBe(600);
    expect(f.y1).toBe(1100);
    const ev = run(s, 0.5, { moveX: 1 });
    expect(fronts(ev, 'warn')).toHaveLength(1);
    expect(f.moving).toBe(false);
    const ev2 = run(s, DEF.delay + 0.1);
    expect(fronts(ev2, 'start')).toHaveLength(1);
    const from = f.x;
    s.traveller.x = 2500;
    run(s, 1);
    expect(f.x - from).toBeCloseTo(DEF.speed, 0);
  });

  it('catches a traveller who stands in the gully: twelve flame, carried ahead of it, three times at most', () => {
    const s = gully();
    const t = s.traveller;
    t.x = 1150;
    const ev = runUntil(s, 'front', 1);
    expect(fronts(ev, 'warn')).toHaveLength(1);
    const first = runUntil(s, 'hurt', 12);
    expect(ofType(first, 'hurt')[0]).toMatchObject({ amount: DEF.damage });
    expect(fronts(first, 'catch')).toHaveLength(1);
    const f = s.front!;
    expect(f.catches).toBe(1);
    const held = f.x;
    // It waits a second, and the traveller comes to rest a carry ahead of it, on open ground.
    run(s, FRONT.hold - 0.1);
    expect(f.x).toBeCloseTo(held, 3);
    expect(t.x - f.x).toBeGreaterThan(DEF.carry - 30);
    expect(inFront(f, t.x, t.y)).toBe(false);
    expect(inWall(s, t.x, t.y)).toBe(false);
    // Standing still to the end: caught three times, never more, and still standing.
    const rest = run(s, 30);
    expect(fronts(rest, 'catch')).toHaveLength(DEF.maxCatches - 1);
    expect(fronts(rest, 'settle')).toHaveLength(1);
    expect(lost(s)).toBe(DEF.damage * DEF.maxCatches);
    expect(f.settled).toBe(true);
    expect(s.status).toBe('active');
    const x = f.x;
    run(s, 3);
    expect(f.x).toBe(x);
    expect(lost(s)).toBe(DEF.damage * DEF.maxCatches);
    // Settled, it is no harm on the ground any more.
    expect(s.hazards.filter((z) => !z.friendly)).toHaveLength(0);
  });

  it('passes a traveller who stands in an alcove, and settles at the bottom', () => {
    const s = gully();
    const t = s.traveller;
    t.x = 1150;
    run(s, 0.1);
    t.x = 1550;
    t.y = 420;
    const ev = run(s, 14);
    expect(fronts(ev, 'catch')).toHaveLength(0);
    expect(fronts(ev, 'settle')).toHaveLength(1);
    expect(lost(s)).toBe(0);
    expect(s.front!.x).toBe(DEF.toX);
  });

  it('a sidestep does not cheat it for long: the ground behind the edge is all slide', () => {
    const s = gully();
    const f = s.front!;
    expect(inFront({ ...f, x: 1000 }, 1000 - FRONT.depth / 2, 850)).toBe(true);
    expect(inFront({ ...f, x: 1000 }, 1010, 850)).toBe(false);
    expect(inFront({ ...f, x: 1000 }, 950, 500)).toBe(false);
  });

  it('breaks the Hollows it rolls over, and their light comes home', () => {
    const s = gully();
    const t = s.traveller;
    const h = dummy(s, 500, 0, 'brute', 400);
    h.plated = true;
    t.x = 1150;
    run(s, 0.1);
    t.x = 1550;
    t.y = 420;
    const ev = run(s, 9);
    expect(h.broken).toBe(true);
    expect(ofType(ev, 'lightReturned').length).toBeGreaterThan(0);
  });

  it('reaching the bottom frees the glade: packs left behind do not hold the way shut', () => {
    const s = gully({
      goal: 'reach',
      encounters: [{ x: 1900, y: 850, radius: 1, waves: [[]] }],
    });
    s.traveller.x = DEF.toX - 40;
    run(s, 0.2);
    expect(s.status).toBe('active');
    run(s, 0.6, { moveX: 1 });
    expect(s.status).toBe('cleared');
    expect(s.front!.settled).toBe(true);
  });

  it('on the road: the careful bot ducks nothing and is caught at most once; the standing traveller lives', () => {
    const stage = STAGES.shalefall[1]!;
    const kits = campaignKits(1);
    for (const seed of [1, 2, 3, 4]) {
      const r = runStage(stage, kits.shalefall, seed, BOT_PROFILES.careful);
      expect(r.won).toBe(true);
    }
    const s = createCombat(stage, kits.shalefall, 5);
    s.traveller.x = stage.front!.triggerX + 10;
    s.traveller.invulnerable = 0;
    const ev = run(s, 40);
    expect(fronts(ev, 'catch').length).toBeLessThanOrEqual(stage.front!.maxCatches);
    expect(s.front!.settled).toBe(true);
  });
});
