import { describe, expect, it } from 'vitest';
import { type PackItem, packShelves } from './atlas';
import { R, setSeed } from './ink';

function items(n: number, seed: number): PackItem[] {
  setSeed(seed);
  const out: PackItem[] = [];
  for (let i = 0; i < n; i++)
    out.push({ w: 8 + Math.floor(R() * 300), h: 8 + Math.floor(R() * 260) });
  return out;
}

describe('packShelves', () => {
  it('keeps every item on a page, inside the padding, and apart from the others', () => {
    const size = 1024;
    const pad = 2;
    const list = items(400, 7);
    const { slots, heights } = packShelves(list, size, pad);
    expect(slots).toHaveLength(list.length);
    for (let i = 0; i < list.length; i++) {
      const s = slots[i]!;
      const it = list[i]!;
      expect(s.page).toBeGreaterThanOrEqual(0);
      expect(s.page).toBeLessThan(heights.length);
      expect(s.x).toBeGreaterThanOrEqual(pad);
      expect(s.y).toBeGreaterThanOrEqual(pad);
      expect(s.x + it.w + pad).toBeLessThanOrEqual(size);
      expect(s.y + it.h + pad).toBeLessThanOrEqual(heights[s.page]!);
      expect(heights[s.page]!).toBeLessThanOrEqual(size);
    }
    for (let a = 0; a < list.length; a++) {
      for (let b = a + 1; b < list.length; b++) {
        const A = slots[a]!;
        const B = slots[b]!;
        if (A.page !== B.page) continue;
        const apart =
          A.x + list[a]!.w + pad <= B.x ||
          B.x + list[b]!.w + pad <= A.x ||
          A.y + list[a]!.h + pad <= B.y ||
          B.y + list[b]!.h + pad <= A.y;
        expect(apart, `items ${a} and ${b} overlap`).toBe(true);
      }
    }
  });

  it('is deterministic and uses one page when everything fits', () => {
    const list = items(20, 3);
    const a = packShelves(list, 4096, 2);
    const b = packShelves(list, 4096, 2);
    expect(a).toEqual(b);
    expect(a.heights).toHaveLength(1);
  });

  it('packs nothing into no pages', () => {
    expect(packShelves([], 512, 2)).toEqual({ slots: [], heights: [] });
  });
});
