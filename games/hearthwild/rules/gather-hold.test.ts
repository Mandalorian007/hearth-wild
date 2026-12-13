import { describe, expect, it } from 'vitest';
import { GATHER } from '../content/gather';
import { dropGatherHold, newGatherHold, stepGatherHold } from './gather-hold';

const DT = 1 / 60;

/** Step for `seconds`; how many picks completed. */
function run(h: ReturnType<typeof newGatherHold>, seconds: number, held: boolean, node: number) {
  let picks = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) if (stepGatherHold(h, held, node, DT)) picks++;
  return picks;
}

describe('the gather hold', () => {
  it('is short enough not to drag, and drains faster than it fills', () => {
    expect(GATHER.hold).toBeGreaterThanOrEqual(0.3);
    expect(GATHER.hold).toBeLessThanOrEqual(0.7);
    expect(GATHER.drain).toBeLessThan(GATHER.hold);
    expect(GATHER.drain).toBeGreaterThan(0.1);
  });

  it('a tap picks nothing: the ring starts, then drains', () => {
    const h = newGatherHold();
    expect(run(h, 0.1, true, 3)).toBe(0);
    expect(h.holdNode).toBe(3);
    expect(h.holdProgress).toBeGreaterThan(0.1);
    expect(h.holdProgress).toBeLessThan(0.5);
    const before = h.holdProgress;
    stepGatherHold(h, false, 3, DT);
    // It falls back, it does not snap.
    expect(h.holdProgress).toBeGreaterThan(0);
    expect(h.holdProgress).toBeLessThan(before);
    expect(run(h, GATHER.drain, false, 3)).toBe(0);
    expect(h).toEqual({ holdProgress: 0, holdNode: -1 });
  });

  it('a hold of the shared duration picks one; holding on keeps picking', () => {
    const h = newGatherHold();
    expect(run(h, GATHER.hold - 2 * DT, true, 0)).toBe(0);
    expect(run(h, 4 * DT, true, 0)).toBe(1);
    expect(h.holdNode).toBe(0);
    const more = newGatherHold();
    expect(run(more, GATHER.hold * 3 + 0.1, true, 0)).toBe(3);
  });

  it('a brief slip is forgiven, a long one is not', () => {
    const h = newGatherHold();
    run(h, GATHER.hold * 0.8, true, 0);
    run(h, 2 * DT, false, 0);
    expect(h.holdProgress).toBeGreaterThan(0.6);
    expect(run(h, GATHER.hold * 0.4, true, 0)).toBe(1);
    run(h, GATHER.hold * 0.8, true, 0);
    run(h, GATHER.drain, false, 0);
    expect(h.holdProgress).toBe(0);
  });

  it('starts again on another node, drains out of reach, and can be dropped', () => {
    const h = newGatherHold();
    run(h, GATHER.hold * 0.8, true, 0);
    stepGatherHold(h, true, 1, DT);
    expect(h.holdNode).toBe(1);
    expect(h.holdProgress).toBeLessThan(0.1);
    run(h, GATHER.hold * 0.5, true, 1);
    const before = h.holdProgress;
    stepGatherHold(h, true, -1, DT);
    expect(h.holdProgress).toBeLessThan(before);
    expect(h.holdNode).toBe(1);
    dropGatherHold(h);
    expect(h).toEqual({ holdProgress: 0, holdNode: -1 });
  });
});
