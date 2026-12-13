import { describe, expect, it } from 'vitest';
import { MAP_POINTS } from '../../art/painters/backdrops';
import { DESTINATIONS } from '../../rules/progress';
import { ROAD_POINTS } from './road';

describe('the map road', () => {
  it('puts the stops where the art module paints its road', () => {
    expect(ROAD_POINTS).toEqual(MAP_POINTS);
  });

  it('has the hearth and one stop for every destination', () => {
    expect(ROAD_POINTS).toHaveLength(DESTINATIONS.length + 1);
  });
});
