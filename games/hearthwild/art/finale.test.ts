import { describe, expect, it } from 'vitest';
import { FINALE_BUILDING_ROOM } from '../content/ending';
import { FINALE_LIGHT, FINALE_SLOTS } from './finale';

describe('the last picture', () => {
  it('has a place for every building the cast may bring', () => {
    expect(FINALE_SLOTS.length * 2).toBe(FINALE_BUILDING_ROOM);
  });

  it('keeps every building place inside the picture and clear of the hearthstone', () => {
    for (const [dx, y, s] of FINALE_SLOTS) {
      expect(dx).toBeGreaterThanOrEqual(150);
      expect(331 + dx).toBeLessThan(660);
      expect(y).toBeGreaterThan(190);
      expect(y).toBeLessThan(340);
      expect(s).toBeGreaterThan(0.5);
    }
  });

  it('says where the light starts, inside the picture', () => {
    expect(FINALE_LIGHT.x).toBeGreaterThan(0.4);
    expect(FINALE_LIGHT.x).toBeLessThan(0.6);
    expect(FINALE_LIGHT.y).toBeGreaterThan(0.2);
    expect(FINALE_LIGHT.y).toBeLessThan(0.5);
  });
});
