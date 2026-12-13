import { describe, expect, it } from 'vitest';
import { MAP_POINTS } from '../../art/painters/backdrops';
import { journeyLine } from '../../content/lines/journey';
import { DESTINATIONS, newProgress } from '../../rules/progress';
import { REGIONS } from '../../rules/types';
import { lockedReason, ROAD_POINTS } from './road';

describe('the map road', () => {
  it('puts the stops where the art module paints its road', () => {
    expect(ROAD_POINTS).toEqual(MAP_POINTS);
  });

  it('has the hearth and one stop for every destination', () => {
    expect(ROAD_POINTS).toHaveLength(DESTINATIONS.length + 1);
  });
});

describe('why a stop is closed', () => {
  const fresh = newProgress();
  const begun = { ...fresh, tutorialDone: true };

  it('always has words, with no hole in them, for every stop in every state of the road', () => {
    const states = [fresh, begun];
    let p = begun;
    for (const r of REGIONS) {
      p = { ...p, freed: [...p.freed, r] };
      states.push(p);
    }
    for (const state of states) {
      for (const dest of DESTINATIONS) {
        const why = lockedReason(state, dest);
        const text = journeyLine(why.id, 'place' in why ? { place: why.place } : {});
        expect(text).not.toMatch(/undefined|[{}]/);
        if ('place' in why) expect(REGIONS).toContain(why.place);
      }
    }
  });

  it('says the first day comes first while the tutorial is not done', () => {
    for (const dest of DESTINATIONS) {
      expect(lockedReason(fresh, dest).id).toBe('journey.map.state.lockedFirstDay');
    }
  });

  it('names the region before a closed one, and the keepers for the Ringworks', () => {
    expect(lockedReason(begun, 'shalefall')).toEqual({
      id: 'journey.map.state.locked',
      place: 'lowFens',
    });
    expect(lockedReason(begun, 'ringworks').id).toBe('journey.map.state.lockedRingworks');
    // The first stop is never closed once the road is open; asked anyway, it names itself.
    expect(lockedReason(begun, 'highDraught')).toEqual({
      id: 'journey.map.state.locked',
      place: 'highDraught',
    });
  });
});
