import { describe, expect, it } from 'vitest';
import { BEFRIEND, BEFRIEND_RULES } from '../content/befriend';
import { type BefriendEvent, createBefriend, runBefriend, stepBefriend } from './befriend';
import { KEEPERS } from './types';

const DT = 1 / 30;
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
/** Three kinds of player: quick, unhurried, and slow to let go. */
const POLICIES = [
  { name: 'patient', reaction: 0.25, breath: 0.2 },
  { name: 'relaxed', reaction: 0.4, breath: 0.6 },
  { name: 'slow hands', reaction: 0.7, breath: 0.3 },
];

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

/** Step with `holding` until an event of `type` (or `limit` seconds). */
function until(
  s: ReturnType<typeof createBefriend>,
  holding: boolean,
  type: BefriendEvent['type'],
  limit = 60,
) {
  for (let t = 0; t < limit; t += DT) {
    for (const e of stepBefriend(s, holding, DT)) if (e.type === type) return e;
  }
  throw new Error(`no ${type} within ${limit}s`);
}

describe.each(KEEPERS)('befriending %s', (keeper) => {
  it.each(POLICIES)(
    'a $name player makes a friend in about 30–50 s, on the first berry',
    (policy) => {
      const runs = SEEDS.map((seed) => runBefriend(keeper, seed, policy));
      for (const r of runs) {
        expect(r.done).toBe(true);
        expect(r.attempts).toBe(1);
        expect(r.berriesSpent).toBe(1);
        expect(r.seconds).toBeGreaterThanOrEqual(24);
        expect(r.seconds).toBeLessThanOrEqual(55);
      }
      const mid = median(runs.map((r) => r.seconds));
      expect(mid).toBeGreaterThanOrEqual(30);
      expect(mid).toBeLessThanOrEqual(50);
    },
  );

  it('holding forever never works', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const r = runBefriend(keeper, seed, null, 600);
      expect(r.done).toBe(false);
      expect(r.sprung).toBeGreaterThan(50);
    }
  });

  it('never holding never works either, and costs no berry', () => {
    const s = createBefriend(keeper, 1);
    for (let i = 0; i < 3000; i++) stepBefriend(s, false, DT);
    expect(s.done).toBe(false);
    expect(s.trust).toBe(0);
    expect(s.berriesSpent).toBe(0);
  });

  it('cannot be failed for good: after the ring springs fully open, patience still wins', () => {
    const s = createBefriend(keeper, 3);
    until(s, true, 'restart', 120);
    expect(s.trust).toBe(0);
    expect(s.offering).toBe(false);
    expect(s.done).toBe(false);
    // Now play it properly: let go at each startle, hold when calm.
    let done = false;
    let attempts = 0;
    for (let t = 0; t < 120 && !done; t += DT) {
      for (const e of stepBefriend(s, s.mood === 'calm', DT)) {
        if (e.type === 'done') done = true;
        if (e.type === 'attemptStart') attempts = e.attempt;
      }
    }
    expect(done).toBe(true);
    expect(attempts).toBe(2);
    expect(s.berriesSpent).toBe(2);
    expect(s.trust).toBe(1);
  });

  it('is deterministic for a seed', () => {
    const a = runBefriend(keeper, 11, POLICIES[1]!);
    const b = runBefriend(keeper, 11, POLICIES[1]!);
    expect(a).toEqual(b);
  });
});

describe('the ring of trust', () => {
  it('closes while held and calm, and the creature comes nearer', () => {
    const s = createBefriend('pailican', 1);
    expect(s.distance).toBe(BEFRIEND_RULES.far);
    const first = stepBefriend(s, true, DT);
    expect(first).toEqual([{ type: 'attemptStart', attempt: 1 }]);
    for (let i = 0; i < 29; i++) stepBefriend(s, true, DT);
    expect(s.trust).toBeCloseTo(BEFRIEND.pailican.rate, 3);
    expect(s.distance).toBeLessThan(BEFRIEND_RULES.far);
    expect(s.mood).toBe('calm');
  });

  it('never startles in the first moment of holding', () => {
    for (const keeper of KEEPERS) {
      for (let seed = 1; seed <= 20; seed++) {
        const s = createBefriend(keeper, seed);
        until(s, true, 'startle');
        expect(s.elapsed).toBeGreaterThanOrEqual(BEFRIEND_RULES.firstCalm - DT);
      }
    }
  });

  it('a startle gives a grace beat, then springs the ring by a third if still held', () => {
    const s = createBefriend('kilnback', 2);
    until(s, true, 'startle');
    expect(s.mood).toBe('startled');
    const before = s.trust;
    const t0 = s.elapsed;
    const e = until(s, true, 'sprung');
    expect(s.elapsed - t0).toBeCloseTo(BEFRIEND_RULES.grace, 1);
    expect(s.trust).toBeCloseTo(Math.max(0, before - BEFRIEND_RULES.spring), 6);
    expect(e).toEqual({ type: 'sprung', trust: s.trust });
  });

  it('letting go in time keeps the ring where it was; it settles after a breath', () => {
    const s = createBefriend('tumblemoss', 2);
    until(s, true, 'startle');
    const before = s.trust;
    const t0 = s.elapsed;
    expect(s.distance).toBeCloseTo(
      BEFRIEND_RULES.far + (BEFRIEND_RULES.near - BEFRIEND_RULES.far) * before + BEFRIEND_RULES.hop,
      6,
    );
    until(s, false, 'settled');
    expect(s.elapsed - t0).toBeCloseTo(BEFRIEND.tumblemoss.settle, 1);
    expect(s.trust).toBe(before);
    expect(s.mood).toBe('calm');
  });

  it('the ring drifts open slowly when a calm creature is ignored', () => {
    const s = createBefriend('pailican', 1);
    for (let i = 0; i < 60; i++) stepBefriend(s, true, DT);
    const before = s.trust;
    for (let i = 0; i < 30; i++) stepBefriend(s, false, DT);
    expect(s.trust).toBeCloseTo(before - BEFRIEND_RULES.drift, 4);
  });

  it('Grubble often startles twice in a row; Pailican never does', () => {
    const quick = (keeper: 'grubble' | 'pailican') => {
      let doubles = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const s = createBefriend(keeper, seed);
        until(s, true, 'startle');
        until(s, false, 'settled');
        const t0 = s.elapsed;
        until(s, true, 'startle');
        if (s.elapsed - t0 < 1.3) doubles += 1;
      }
      return doubles;
    };
    expect(quick('grubble')).toBeGreaterThanOrEqual(5);
    expect(quick('pailican')).toBe(0);
  });

  it('Glimmoth comes faster the longer the lantern is held still', () => {
    const s = createBefriend('glimmoth', 1);
    stepBefriend(s, true, DT);
    const early = s.trust;
    for (let i = 0; i < 45; i++) stepBefriend(s, true, DT);
    const before = s.trust;
    stepBefriend(s, true, DT);
    expect(s.trust - before).toBeGreaterThan(early * 2);
  });

  it('does nothing once the friend is made', () => {
    const s = createBefriend('twigjack', 1);
    for (let t = 0; t < 200 && !s.done; t += DT) stepBefriend(s, s.mood === 'calm', DT);
    expect(s.done).toBe(true);
    stepBefriend(s, false, DT);
    const snapshot = JSON.stringify(s);
    expect(stepBefriend(s, true, DT)).toEqual([]);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});
