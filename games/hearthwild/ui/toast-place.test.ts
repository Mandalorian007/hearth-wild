import { describe, expect, it } from 'vitest';
import { type Box, toastTop } from './toast-place';

const box = (left: number, top: number, w: number, h: number): Box => ({
  left,
  top,
  right: left + w,
  bottom: top + h,
});

describe('toastTop', () => {
  const toast = box(500, 20, 280, 40);

  it('stays put when no chip reaches under it', () => {
    expect(toastTop(toast, [box(20, 16, 400, 44)], 8, 300)).toBe(20);
  });

  it('drops below a long chip that runs under it', () => {
    expect(toastTop(toast, [box(20, 16, 600, 44)], 8, 300)).toBe(68);
  });

  it('drops below a note under the chip too, in any order', () => {
    const chip = box(20, 16, 600, 44);
    const note = box(200, 70, 420, 80);
    expect(toastTop(toast, [note, chip], 8, 300)).toBe(158);
    expect(toastTop(toast, [chip, note], 8, 300)).toBe(158);
  });

  it('leaves a note alone that is lower than the toast reaches', () => {
    expect(toastTop(toast, [box(200, 200, 420, 80)], 8, 300)).toBe(20);
  });

  it('never goes past the lowest place allowed', () => {
    expect(toastTop(toast, [box(20, 16, 600, 400)], 8, 300)).toBe(300);
  });
});
