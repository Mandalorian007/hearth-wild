import { describe, expect, it } from 'vitest';
import type { StageDef } from '../../../content/regions';
import { bolt, rodLamps } from '../../../content/regions/stormfield';
import { createCombat } from '../sim';
import { arena, dummy, kit, ofType, run, runUntil } from '../testkit';
import { lightStone } from '../traversal';
import type { CombatState } from '../types';
import { BOLT, boltFlameTaken } from './bolt';
import { pulseClock } from './index';

/** A rod pair straight through the traveller (who stands at 1000, 850), firing at 0.7 s. */
const PAIR = bolt('pair', 1000, 540, 1000, 1160, 0);

function field(over: Partial<StageDef> = {}): CombatState {
  const s = createCombat(
    arena('stormfield', { pulses: [PAIR], stones: rodLamps(PAIR), ...over }),
    kit(),
    7,
  );
  s.twist = null;
  return s;
}

describe('the bolt', () => {
  it('is a band 620 by 72 on a 4 s beat with 0.7 s of warning: Glass’s bolt', () => {
    const sh = PAIR.shape;
    expect(sh.kind === 'band' && [sh.len, sh.half * 2]).toEqual([620, 72]);
    expect([PAIR.period, PAIR.warn]).toEqual([4, 0.7]);
  });

  it('its phase is a pure function of the time', () => {
    expect(pulseClock(PAIR, 0.3).phase).toBe('warn');
    expect(pulseClock(PAIR, 0.8).phase).toBe('on');
    expect(pulseClock(PAIR, 2).phase).toBe('idle');
    expect(pulseClock(PAIR, 4.3).phase).toBe('warn');
  });

  it('shows its true shape in the warn, then takes 12 flame, once', () => {
    const s = field();
    const t = s.traveller;
    const warn = run(s, 0.3);
    expect(ofType(warn, 'pulseWarn')[0]).toMatchObject({ pulse: 0, kind: 'bolt' });
    expect(s.telegraphs).toHaveLength(1);
    expect(s.telegraphs[0]).toMatchObject({ attack: 'bolt', shape: PAIR.shape, damage: 0 });
    const ev = runUntil(s, 'pulseLand', 2);
    expect(ofType(ev, 'pulseLand')[0]).toMatchObject({ kind: 'bolt', hit: true });
    expect(ofType(ev, 'telegraphLand')[0]).toMatchObject({ attack: 'bolt', hit: true });
    expect(ofType(ev, 'hurt')[0]).toMatchObject({ source: 'bolt', amount: BOLT.damage });
    expect(t.flame).toBe(t.maxFlame - BOLT.damage);
    expect(s.telegraphs).toHaveLength(0);
    // The rest of the crack takes nothing more.
    run(s, 1);
    expect(t.flame).toBe(t.maxFlame - BOLT.damage);
  });

  it('misses whoever stands beside it', () => {
    const s = field();
    s.traveller.x = 1000 + 36 + 4;
    const ev = runUntil(s, 'pulseLand', 2);
    expect(ofType(ev, 'pulseLand')[0]!.hit).toBe(false);
    expect(s.traveller.flame).toBe(s.traveller.maxFlame);
  });

  it('a sidestep through the crack is not caught', () => {
    const s = field();
    run(s, 0.7 - 0.1);
    const ev = run(s, 0.3, {}, { sidestep: true });
    expect(ofType(ev, 'pulseLand')[0]!.hit).toBe(false);
    expect(s.traveller.flame).toBe(s.traveller.maxFlame);
  });

  it('takes 12 from a Hollow in it and stops it for half a second; one beside it is untouched', () => {
    const s = field();
    s.traveller.x = 1300;
    const inIt = dummy(s, -300, 100);
    const beside = dummy(s, -150, 100);
    runUntil(s, 'pulseLand', 2);
    expect(inIt.hp).toBe(1000 - BOLT.hollow);
    expect(inIt.state).toBe('stagger');
    expect(beside.hp).toBe(1000);
    run(s, BOLT.stop + 0.1);
    expect(inIt.state).not.toBe('stagger');
  });

  it('takes no more than 30 flame in a stage: after that it cracks and takes nothing', () => {
    const s = field();
    const t = s.traveller;
    const taken: number[] = [];
    for (let i = 0; i < 5; i++) {
      const before = t.flame;
      runUntil(s, 'pulseLand', 5);
      taken.push(before - t.flame);
      run(s, 1.5); // past the mercy after a hurt
    }
    expect(taken).toEqual([12, 12, 6, 0, 0]);
    expect(boltFlameTaken(s)).toBe(BOLT.cap);
  });

  it('lighting the lamp on either rod earths the pair for good', () => {
    for (const lamp of [0, 1]) {
      const s = field();
      lightStone(s, lamp);
      expect(s.pulses[0]!.stopped).toBe(true);
      const ev = run(s, 9);
      expect(ofType(ev, 'pulseWarn')).toHaveLength(0);
      expect(ofType(ev, 'pulseLand')).toHaveLength(0);
      expect(s.telegraphs).toHaveLength(0);
      expect(s.traveller.flame).toBe(s.traveller.maxFlame);
    }
  });

  it('a lamp lit in the middle of the warn takes the frost off the ground at once', () => {
    const s = field();
    run(s, 0.3);
    expect(s.telegraphs).toHaveLength(1);
    lightStone(s, 0);
    expect(s.telegraphs).toHaveLength(0);
    expect(s.events.filter((e) => e.type === 'telegraphCancel')).toHaveLength(1);
    run(s, 2);
    expect(s.traveller.flame).toBe(s.traveller.maxFlame);
  });

  it('the rod lamps stand clear of the band: lighting one is never done under the bolt', () => {
    const [a, b] = rodLamps(PAIR);
    expect(a.y).toBeLessThan(540 - 36);
    expect(b.y).toBeGreaterThan(1160 + 36);
  });

  it('once the glade is cleared the storm is spent: no more cracks', () => {
    const s = field();
    s.traveller.x = 1400;
    run(s, 1);
    s.status = 'cleared';
    const ev = run(s, 9);
    expect(ofType(ev, 'pulseLand')).toHaveLength(0);
    expect(s.telegraphs).toHaveLength(0);
  });
});
