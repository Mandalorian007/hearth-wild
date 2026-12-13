import { describe, expect, it } from 'vitest';
import { createHearth, type HearthState } from '../rules/hearth';
import { freeRegion, markBeat, newProgress, type ProgressState } from '../rules/progress';
import { KEEPER_OF_REGION, REGIONS } from '../rules/types';
import { MILESTONE_TYPES, newTold, repairTold, tellNew } from './milestones';

type Sent = [string, Record<string, unknown>];

function collect() {
  const sent: Sent[] = [];
  return { sent, emit: (type: string, payload: object) => sent.push([type, { ...payload }]) };
}

const begun = (): ProgressState => markBeat(newProgress(), 'prologue');
const hearth = (over: Partial<HearthState> = {}): HearthState => ({ ...createHearth(1), ...over });

describe('stormwatch milestones', () => {
  it('tells nothing for a blank story, and allocates no record change', () => {
    const { sent, emit } = collect();
    const told = newTold();
    expect(tellNew(told, newProgress(), null, emit)).toBe(false);
    expect(sent).toEqual([]);
    expect(told).toEqual(newTold());
  });

  it('tells each milestone once, in story order', () => {
    const { sent, emit } = collect();
    const told = newTold();
    let p = begun();
    expect(tellNew(told, p, null, emit)).toBe(true);
    expect(sent).toEqual([['hearthwild.story_begun', {}]]);
    expect(tellNew(told, p, null, emit)).toBe(false);

    p = freeRegion(p, 'highDraught');
    p = { ...p, stats: { timeMs: 754_900, falls: 2 } };
    const h = hearth({ day: 4, rank: 2, gear: { staff: 1, cloak: 0, pack: 0 } });
    tellNew(told, p, h, emit);
    expect(sent.slice(1)).toEqual([
      ['hearthwild.warden_freed', { region: 'highDraught', wardens: 1, day: 4, falls: 2 }],
      ['hearthwild.keeper_home', { keeper: KEEPER_OF_REGION.highDraught, keepers: 1 }],
      ['hearthwild.hearth_level', { level: 2, day: 4 }],
      ['hearthwild.gear_made', { gear: 'staff', level: 1 }],
    ]);
    expect(tellNew(told, p, h, emit)).toBe(false);
    expect(sent).toHaveLength(5);

    p = { ...p, ending: 'mend' };
    tellNew(told, p, h, emit);
    expect(sent[5]).toEqual([
      'hearthwild.ending_reached',
      { ending: 'mend', days: 4, falls: 2, play_seconds: 754, keepers: 1, hearth_level: 2 },
    ]);
    // The page turned back and the other ending chosen: that one is told too, each once.
    tellNew(told, { ...p, ending: null }, h, emit);
    tellNew(told, { ...p, ending: 'keep' }, h, emit);
    tellNew(told, { ...p, ending: 'mend' }, h, emit);
    expect(sent.map(([t]) => t).filter((t) => t === 'hearthwild.ending_reached')).toHaveLength(2);
  });

  it('catches up a story played while Stormwatch was off, highest level only', () => {
    const { sent, emit } = collect();
    let p = begun();
    for (const r of REGIONS) p = freeRegion(p, r);
    tellNew(newTold(), p, hearth({ rank: 5, gear: { staff: 3, cloak: 2, pack: 0 } }), emit);
    const types = sent.map(([t]) => t);
    expect(types.filter((t) => t === 'hearthwild.warden_freed')).toHaveLength(6);
    expect(types.filter((t) => t === 'hearthwild.keeper_home')).toHaveLength(6);
    expect(types.filter((t) => t === 'hearthwild.hearth_level')).toHaveLength(1);
    expect(types.filter((t) => t === 'hearthwild.gear_made')).toHaveLength(2);
    expect(sent.at(-1)).toEqual(['hearthwild.gear_made', { gear: 'cloak', level: 2 }]);
  });

  it('starts over when the story is reset', () => {
    const { sent, emit } = collect();
    const told = newTold();
    tellNew(told, freeRegion(begun(), 'highDraught'), hearth({ rank: 3 }), emit);
    sent.length = 0;
    // Reset: a blank story. The record is cleared and nothing is told.
    expect(tellNew(told, newProgress(), null, emit)).toBe(true);
    expect(told).toEqual(newTold());
    expect(sent).toEqual([]);
    // The new story is told from its own beginning.
    tellNew(told, begun(), null, emit);
    expect(sent).toEqual([['hearthwild.story_begun', {}]]);
  });

  it('sends only story facts: known keys, whole numbers, ids from the game', () => {
    const { sent, emit } = collect();
    let p = begun();
    for (const r of REGIONS) p = freeRegion(p, r);
    p = { ...p, ending: 'keep', stats: { timeMs: 3_600_500.7, falls: 3 } };
    tellNew(
      newTold(),
      p,
      hearth({ day: 12, rank: 4, gear: { staff: 1, cloak: 1, pack: 1 } }),
      emit,
    );
    const allowed = new Set([
      'region',
      'wardens',
      'day',
      'falls',
      'keeper',
      'keepers',
      'level',
      'gear',
      'ending',
      'days',
      'play_seconds',
      'hearth_level',
    ]);
    for (const [type, payload] of sent) {
      expect(MILESTONE_TYPES).toContain(type);
      for (const [key, value] of Object.entries(payload)) {
        expect(allowed.has(key)).toBe(true);
        if (typeof value === 'number') expect(Number.isInteger(value)).toBe(true);
        else expect(value).toMatch(/^[A-Za-z]{2,20}$/);
      }
    }
    expect(new Set(sent.map(([t]) => t)).size).toBe(MILESTONE_TYPES.length);
  });

  it('repairs a stored record, treating what it cannot read as not told', () => {
    expect(repairTold(null)).toEqual(newTold());
    expect(repairTold('x')).toEqual(newTold());
    expect(
      repairTold({
        begun: true,
        wardens: ['greenwake', 'nowhere', 7],
        keepers: 'all',
        rank: 3.7,
        gear: { staff: 2, cloak: -1, pack: 'x' },
        endings: ['keep', 'other'],
      }),
    ).toEqual({
      v: 1,
      begun: true,
      wardens: ['greenwake'],
      keepers: [],
      rank: 3,
      gear: { staff: 2, cloak: 0, pack: 0 },
      endings: ['keep'],
    });
  });
});
