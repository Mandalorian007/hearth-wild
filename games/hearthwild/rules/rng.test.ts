import { describe, expect, it } from 'vitest';
import { createRng, int, next, pick, range } from './rng';

describe('rng', () => {
  it('is deterministic for a seed and serialises as one number', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 5 }, () => next(a));
    const seqB = Array.from({ length: 5 }, () => next(b));
    expect(seqA).toEqual(seqB);
    const resumed = JSON.parse(JSON.stringify(a));
    expect(next(resumed)).toBe(next(a));
  });

  it('stays in range', () => {
    const r = createRng(7);
    for (let i = 0; i < 500; i++) {
      const f = range(r, 2, 5);
      expect(f).toBeGreaterThanOrEqual(2);
      expect(f).toBeLessThan(5);
      const n = int(r, 1, 3);
      expect([1, 2, 3]).toContain(n);
      expect(['a', 'b']).toContain(pick(r, ['a', 'b']));
    }
  });
});
