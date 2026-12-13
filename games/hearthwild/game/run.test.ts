import { describe, expect, it } from 'vitest';
import { isJourneyLine, journeyLine } from '../content/lines/journey';
import { createHearth } from '../rules/hearth';
import { newProgress, type ProgressState, stageCount } from '../rules/progress';
import { REGIONS } from '../rules/types';
import { suggest } from './run';

/** Every region freed; the Ringworks walked `stages` stages. */
const lateGame = (stages: number): ProgressState => ({
  ...newProgress(),
  tutorialDone: true,
  freed: [...REGIONS],
  stages: { ringworks: stages },
});

describe('what the homecoming says to do next, late in the book', () => {
  it('sends the traveller up the road while the Ringworks is still to walk', () => {
    const next = suggest(createHearth(1), lateGame(0), [], null);
    expect(next).toEqual({ id: 'journey.next.road', params: { destination: 'ringworks' } });
  });

  it('points at the last page once the Ringworks is walked and nothing is chosen', () => {
    const next = suggest(createHearth(1), lateGame(stageCount('ringworks')), [], null);
    expect(next.id).toBe('journey.next.lastPage');
    if (!isJourneyLine(next.id)) throw new Error(`no line for ${next.id}`);
    expect(journeyLine(next.id, next.params)).toContain('last page');
  });

  it('says the hearth is yours once the last page is chosen', () => {
    const done = { ...lateGame(stageCount('ringworks')), ending: 'mend' as const };
    expect(suggest(createHearth(1), done, [], null).id).toBe('journey.next.tend');
  });

  it('has copy for each of them', () => {
    for (const id of ['journey.next.road', 'journey.next.lastPage', 'journey.next.tend']) {
      expect(isJourneyLine(id), id).toBe(true);
    }
  });
});
