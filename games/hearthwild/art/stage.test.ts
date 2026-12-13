import { describe, expect, it } from 'vitest';
import { resetSpriteOpts, spriteOpts } from './stage';

describe('sprite options', () => {
  it('start with every field present, at the default the stage would use', () => {
    expect({ ...spriteOpts() }).toEqual({
      pose: 'idle',
      flip: false,
      scale: 1,
      alpha: 1,
      tint: [1, 1, 1],
      hop: 0,
      frame: Number.NaN,
      progress: 0,
      phase: 0,
      flash: 0,
      grey: 0,
      reveal: 1,
      emissive: 0,
      sortY: Number.NaN,
    });
  });

  it('keep one layout: the same fields in the same order, whatever was written', () => {
    const a = spriteOpts();
    const b = spriteOpts();
    b.pose = 'work';
    b.flip = true;
    b.scale = 0.62;
    b.frame = 3;
    b.sortY = 412.5;
    expect(Object.keys(b)).toEqual(Object.keys(a));
    expect(Object.getPrototypeOf(b)).toBe(Object.getPrototypeOf(a));
    expect(resetSpriteOpts(b)).toBe(b);
    expect({ ...b }).toEqual({ ...a });
  });
});
