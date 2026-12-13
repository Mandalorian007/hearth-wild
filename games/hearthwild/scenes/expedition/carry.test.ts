import { describe, expect, it } from 'vitest';
import { lootLine } from './carry';

describe('the carry line', () => {
  it('is empty with nothing gathered', () => {
    expect(lootLine({}, {})).toBe('');
  });

  it('keeps what earlier stages banked, so loot never seems lost on a new stage', () => {
    expect(lootLine({ wood: 3 }, {})).toBe(' · 3 wood');
  });

  it("adds this stage's goods to the banked ones, and lists new goods after", () => {
    expect(lootLine({ wood: 3 }, { wood: 2, stone: 1 })).toBe(' · 5 wood · 1 stone');
  });
});
