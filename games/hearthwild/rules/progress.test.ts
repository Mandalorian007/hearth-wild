import { describe, expect, it } from 'vitest';
import {
  addPlayTime,
  allRegionsFreed,
  BEAT,
  chooseEnding,
  completeStage,
  completeTutorial,
  DESTINATIONS,
  freeRegion,
  hasStarted,
  isCleared,
  isUnlocked,
  markBeat,
  newProgress,
  nextDestination,
  type ProgressState,
  recordFall,
  repairProgress,
  resumePoint,
  stageCheckpoint,
  stageCount,
  stagesCleared,
  turnBackPage,
} from './progress';
import { KEEPER_OF_REGION, REGIONS } from './types';

const afterTutorial = (): ProgressState => completeTutorial(markBeat(newProgress(), BEAT.prologue));

const freeAll = (p: ProgressState): ProgressState => REGIONS.reduce(freeRegion, p);

describe('progress', () => {
  it('starts empty and not worth continuing', () => {
    const p = newProgress();
    expect(hasStarted(p)).toBe(false);
    expect(resumePoint(p)).toBe('prologue');
    expect(nextDestination(p)).toBe('highDraught');
    expect(DESTINATIONS).toHaveLength(7);
  });

  it('resumes at the hearth once the prologue is read', () => {
    const p = markBeat(newProgress(), BEAT.prologue);
    expect(hasStarted(p)).toBe(true);
    expect(resumePoint(p)).toBe('hearth');
    expect(markBeat(p, BEAT.prologue)).toBe(p);
  });

  it('locks the map until the tutorial is done, then opens regions in order', () => {
    expect(isUnlocked(newProgress(), 'highDraught')).toBe(false);
    let p = afterTutorial();
    expect(isUnlocked(p, 'highDraught')).toBe(true);
    expect(isUnlocked(p, 'greenwake')).toBe(false);
    expect(isUnlocked(p, 'ringworks')).toBe(false);
    p = freeRegion(p, 'highDraught');
    expect(isUnlocked(p, 'greenwake')).toBe(true);
    expect(isUnlocked(p, 'highDraught')).toBe(true);
    expect(isUnlocked(p, 'lowFens')).toBe(false);
  });

  it('clears stages one at a time and keeps them cleared', () => {
    let p = afterTutorial();
    expect(stageCheckpoint(p, 'highDraught')).toBe(1);
    let r = completeStage(p, 'highDraught');
    expect(r).toMatchObject({ stage: 1, destinationCleared: false });
    p = recordFall(r.progress);
    expect(stageCheckpoint(p, 'highDraught')).toBe(2);
    expect(p.stats.falls).toBe(1);
    r = completeStage(p, 'highDraught');
    r = completeStage(r.progress, 'highDraught');
    expect(r).toMatchObject({ stage: 3, destinationCleared: true });
    expect(isCleared(r.progress, 'highDraught')).toBe(true);
    expect(stageCheckpoint(r.progress, 'highDraught')).toBe(3);
    const again = completeStage(r.progress, 'highDraught');
    expect(again.progress).toBe(r.progress);
    expect(stagesCleared(again.progress, 'highDraught')).toBe(3);
  });

  it('takes stage counts from the combat content: three per region, two for the Ringworks', () => {
    for (const r of REGIONS) expect(stageCount(r)).toBe(3);
    expect(stageCount('ringworks')).toBe(2);
    let p = freeAll(afterTutorial());
    let r = completeStage(p, 'ringworks');
    expect(r).toMatchObject({ stage: 1, destinationCleared: false });
    r = completeStage(r.progress, 'ringworks');
    expect(r).toMatchObject({ stage: 2, destinationCleared: true });
    p = r.progress;
    expect(isCleared(p, 'ringworks')).toBe(true);
    expect(stageCheckpoint(p, 'ringworks')).toBe(2);
    expect(completeStage(p, 'ringworks').progress).toBe(p);
  });

  it('keeps an old save valid: three Ringworks stages read as cleared', () => {
    const p = repairProgress({ tutorialDone: true, stages: { ringworks: 3, highDraught: 3 } });
    expect(p.stages).toEqual({ ringworks: 2, highDraught: 3 });
    expect(isCleared(p, 'ringworks')).toBe(true);
    expect(isCleared(p, 'highDraught')).toBe(true);
  });

  it('does not mutate its input', () => {
    const p = afterTutorial();
    const frozen = JSON.stringify(p);
    completeStage(p, 'greenwake');
    freeRegion(p, 'greenwake');
    recordFall(p);
    addPlayTime(p, 500);
    chooseEnding(p, 'mend');
    expect(JSON.stringify(p)).toBe(frozen);
  });

  it('freeing a region brings its keeper home, once', () => {
    let p = freeRegion(afterTutorial(), 'lowFens');
    p = freeRegion(p, 'lowFens');
    expect(p.freed).toEqual(['lowFens']);
    expect(p.befriended).toEqual([KEEPER_OF_REGION.lowFens]);
    expect(isCleared(p, 'lowFens')).toBe(true);
  });

  it('points at the Ringworks after six regions, and nowhere after an ending', () => {
    let p = freeAll(afterTutorial());
    expect(allRegionsFreed(p)).toBe(true);
    expect(isUnlocked(p, 'ringworks')).toBe(true);
    expect(nextDestination(p)).toBe('ringworks');
    p = chooseEnding(p, 'keep');
    expect(nextDestination(p)).toBeNull();
    p = turnBackPage(p);
    expect(p.ending).toBeNull();
    expect(nextDestination(p)).toBe('ringworks');
  });

  it('adds play time and ignores nonsense', () => {
    const p = addPlayTime(newProgress(), 1500);
    expect(p.stats.timeMs).toBe(1500);
    expect(addPlayTime(p, -5)).toBe(p);
    expect(addPlayTime(p, Number.NaN)).toBe(p);
  });

  it('repairs bad data into a valid state', () => {
    expect(repairProgress(null)).toEqual(newProgress());
    expect(repairProgress('nope')).toEqual(newProgress());
    const p = repairProgress({
      tutorialDone: 'yes',
      beats: ['prologue', 4, 'prologue'],
      freed: ['greenwake', 'atlantis', 'greenwake'],
      stages: { highDraught: 9, lowFens: -2, moon: 2, ringworks: 1.7 },
      befriended: ['nobody'],
      ending: 'explode',
      stats: { timeMs: -4, falls: 2.9 },
    });
    expect(p).toEqual({
      tutorialDone: false,
      beats: ['prologue'],
      freed: ['greenwake'],
      stages: { highDraught: 3, ringworks: 1, greenwake: 3 },
      befriended: ['tumblemoss'],
      ending: null,
      stats: { timeMs: 0, falls: 2 },
    });
  });

  it('round-trips a valid state through repair', () => {
    const p = chooseEnding(freeAll(afterTutorial()), 'mend');
    expect(repairProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
});
