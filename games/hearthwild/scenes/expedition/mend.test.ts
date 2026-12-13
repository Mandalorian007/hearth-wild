import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../rules/types';
import { frontAt, MEND, MEND_FRONT, mendLooksDiffer } from './mend';

const rgb = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

/** Frost is harm and nothing else (`#bfeee6`): how far a colour is from it. */
function fromFrost(hex: string): number {
  const [r, g, b] = rgb(hex);
  return Math.hypot(r - 0xbf, g - 0xee, b - 0xe6);
}

describe('the mended glade', () => {
  it('every region mends in its own colours', () => {
    expect(mendLooksDiffer()).toBe(true);
    expect(MEND.highDraught.ground).not.toBe(MEND.cinderSteps.ground);
    expect(MEND.highDraught.petals).not.toEqual(MEND.cinderSteps.petals);
  });

  it('nothing in a mended glade is frost, or near it', () => {
    for (const region of REGIONS) {
      const m = MEND[region];
      for (const c of [m.ground, m.tuft, m.heart, ...m.petals]) {
        expect(c, `${region} ${c}`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(fromFrost(c), `${region} ${c}`).toBeGreaterThan(40);
      }
    }
  });

  it('the front runs out from the Warden, only ever outward, and has covered the page before the end', () => {
    expect(frontAt(0)).toBe(0);
    let last = 0;
    for (let m = 0; m <= 1.0001; m += 0.02) {
      const f = frontAt(m);
      expect(f).toBeGreaterThanOrEqual(last);
      last = f;
    }
    expect(frontAt(MEND_FRONT)).toBe(1);
    expect(frontAt(1)).toBe(1);
    // Quick from the Warden: half the run is past the middle of the page.
    expect(frontAt(MEND_FRONT / 2)).toBeGreaterThan(0.5);
  });
});
