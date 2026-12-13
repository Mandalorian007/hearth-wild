import { describe, expect, it } from 'vitest';
import {
  createGlade,
  createMendedGlade,
  GLADE_TIMES,
  gladeDone,
  gladeFall,
  ringDrawn,
  steppedOut,
  stepGlade,
} from './glade-phase';

const DT = 1 / 60;
const on = { cleared: true, creature: true, reducedMotion: false };

function run(g: ReturnType<typeof createGlade>, seconds: number, input = on): string[] {
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += DT) {
    const p = stepGlade(g, DT, input);
    if (p) seen.push(p);
  }
  return seen;
}

describe('the glade after the Warden', () => {
  it('stays a fight until the Warden falls', () => {
    const g = createGlade();
    expect(run(g, 5)).toEqual([]);
    expect(g.phase).toBe('fight');
    expect(g.mend).toBe(0);
    expect(ringDrawn(g)).toBe(0);
  });

  it('mends, draws the ring, lets the creature out, then befriends, in that order', () => {
    const g = createGlade();
    gladeFall(g);
    expect(g.phase).toBe('mending');
    run(g, GLADE_TIMES.mend / 2);
    expect(g.phase).toBe('mending');
    expect(g.mend).toBeGreaterThan(0.4);
    expect(g.mend).toBeLessThan(0.6);
    expect(run(g, GLADE_TIMES.mend / 2 + 0.1)).toEqual(['ring']);
    expect(g.mend).toBe(1);
    run(g, GLADE_TIMES.draw / 2 - 0.1);
    expect(ringDrawn(g)).toBeGreaterThan(0.3);
    expect(ringDrawn(g)).toBeLessThan(0.6);
    expect(steppedOut(g)).toBe(0);
    expect(run(g, 4)).toEqual(['befriend']);
    expect(ringDrawn(g)).toBe(1);
    expect(steppedOut(g)).toBe(1);
  });

  it('takes two to three seconds to mend and under three more to bring the creature', () => {
    expect(GLADE_TIMES.mend).toBeGreaterThanOrEqual(2);
    expect(GLADE_TIMES.mend).toBeLessThanOrEqual(3);
    expect(GLADE_TIMES.draw + GLADE_TIMES.close + GLADE_TIMES.step).toBeLessThan(3);
  });

  it('says once that the ring closed, before the creature steps out', () => {
    const g = createMendedGlade();
    let closes = 0;
    let outAtClose = -1;
    for (let t = 0; t < 4; t += DT) {
      stepGlade(g, DT, on);
      if (g.closed) {
        closes++;
        outAtClose = steppedOut(g);
      }
    }
    expect(closes).toBe(1);
    expect(outAtClose).toBe(0);
  });

  it('waits for the rules to clear the stage (a ring to give back) before the ring', () => {
    const g = createGlade();
    gladeFall(g);
    expect(run(g, 6, { ...on, cleared: false })).toEqual([]);
    expect(g.phase).toBe('mending');
    expect(g.mend).toBe(1);
    expect(run(g, 0.1)).toEqual(['ring']);
  });

  it('ends with no ring where no creature follows', () => {
    const g = createGlade();
    gladeFall(g);
    expect(run(g, 4, { ...on, creature: false })).toEqual(['done']);
    expect(ringDrawn(g)).toBe(1);
  });

  it('a ground opened mended starts at the ring, fully mended', () => {
    const g = createMendedGlade();
    expect(g.phase).toBe('ring');
    expect(g.mend).toBe(1);
    expect(run(g, 4)).toEqual(['befriend']);
  });

  it('a second fall changes nothing, and done is final', () => {
    const g = createMendedGlade();
    gladeFall(g);
    expect(g.phase).toBe('ring');
    run(g, 4);
    gladeDone(g);
    expect(run(g, 4)).toEqual([]);
    expect(g.phase).toBe('done');
  });

  it('with motion reduced everything is there within a quarter second', () => {
    const g = createGlade();
    gladeFall(g);
    const seen = run(g, 0.25, { ...on, reducedMotion: true });
    expect(seen).toEqual(['ring', 'befriend']);
  });
});
