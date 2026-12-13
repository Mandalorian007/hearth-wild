import { describe, expect, it } from 'vitest';
import { SKILL } from '../../content/keepers';
import { journeyLine } from '../../content/lines/journey';
import { addKeeper, createHearth, type HearthState } from '../../rules/hearth';
import { dimmedCarried, dimmedChip, dimmedNote, emptySlotChip } from './carry';

/** A hearth with Twigjack home (and Kilnback when `two`), their blessings in the slots. */
function hearth(two = false): HearthState {
  const state = createHearth(1);
  addKeeper(state, 'twigjack');
  state.slots = 2;
  state.loadout = ['galeStep', null];
  if (two) {
    addKeeper(state, 'kilnback');
    state.loadout = ['galeStep', 'kilnBreath'];
  }
  return state;
}

const said = (state: HearthState): string => {
  const note = dimmedNote(dimmedCarried(state));
  return note ? journeyLine(note.id, note.params) : '';
};

describe('what the map says about a dimmed blessing', () => {
  it('says nothing while every keeper is cared for', () => {
    const state = hearth();
    expect(dimmedCarried(state)).toEqual([]);
    expect(dimmedNote([])).toBeNull();
  });

  it('names the hungry keeper, the tier lost and what undoes it', () => {
    const state = hearth();
    const k = state.keepers[0];
    if (!k) throw new Error('no keeper');
    k.fed = false;
    k.skill = SKILL.tier2;
    const [d] = dimmedCarried(state);
    expect(d).toMatchObject({ blessing: 'galeStep', reason: 'hungry', tier: 1, full: 2 });
    if (!d) throw new Error('not dimmed');
    const chip = dimmedChip(d);
    expect(journeyLine(chip.id, chip.params)).toBe('Gale Step I, dimmed from II');
    expect(said(state)).toBe(
      'Gale Step is dimmed: Twigjack went hungry. It casts at tier I, not II, until Twigjack eats.',
    );
  });

  it('says a keeper with no nest slept on the ground', () => {
    const state = hearth();
    const k = state.keepers[0];
    if (!k) throw new Error('no keeper');
    k.rested = false;
    k.skill = SKILL.tier3;
    expect(said(state)).toBe(
      'Gale Step is dimmed: Twigjack slept on the ground. It casts at tier II, not III, until Twigjack sleeps in a nest.',
    );
  });

  it('says tier I loses nothing yet, and does not claim a fall on the chip', () => {
    const state = hearth();
    const k = state.keepers[0];
    if (!k) throw new Error('no keeper');
    k.fed = false;
    const [d] = dimmedCarried(state);
    if (!d) throw new Error('not dimmed');
    const chip = dimmedChip(d);
    expect(journeyLine(chip.id, chip.params)).toBe('Gale Step I, dimmed');
    expect(said(state)).toContain('Tier I cannot go lower, so it costs nothing yet.');
    expect(said(state)).toContain('It clears when Twigjack eats.');
  });

  it('counts several dimmed blessings in one line', () => {
    const state = hearth(true);
    for (const k of state.keepers) k.fed = false;
    expect(dimmedCarried(state)).toHaveLength(2);
    expect(said(state)).toContain('2 blessings are dimmed');
    expect(said(state)).toContain('one tier lower (never below I)');
  });

  it('leaves out a dimmed blessing that is not carried, and one the bench has mended', () => {
    const state = hearth(true);
    state.loadout = ['galeStep', null];
    for (const k of state.keepers) k.fed = false;
    expect(dimmedCarried(state).map((d) => d.blessing)).toEqual(['galeStep']);
    const k = state.keepers[0];
    if (!k) throw new Error('no keeper');
    k.mended = true;
    expect(dimmedCarried(state)).toEqual([]);
  });
});

describe('what the map says about a slot with no blessing in it', () => {
  const chipText = (state: HearthState): string => {
    const c = emptySlotChip(state);
    return c ? journeyLine(c.id, c.params) : '';
  };

  it('says nothing when every open slot is set', () => {
    const state = hearth(true);
    expect(emptySlotChip(state)).toBeNull();
  });

  it('says what will fill a slot when no other blessing exists yet', () => {
    // One keeper, its blessing carried, a second slot open: nothing at home can go in it.
    const state = hearth();
    expect(chipText(state)).toBe(
      'An open slot. The next keeper you bring home lends a blessing for it.',
    );
    state.slots = 3;
    state.loadout = ['galeStep', null, null];
    expect(chipText(state)).toBe(
      '2 open slots. Each keeper you bring home lends a blessing for one.',
    );
  });

  it('names the blessing that is waiting at home for the slot', () => {
    const state = hearth();
    addKeeper(state, 'kilnback');
    state.loadout = ['galeStep', null];
    expect(chipText(state)).toBe('An empty slot. Set Kiln Breath in it at the hearthstone.');
    state.loadout = [null, null];
    expect(chipText(state)).toBe('2 empty slots. Set blessings in them at the hearthstone.');
  });
});

describe('the map says what a fall costs', () => {
  it('does not read as a quicker way home', () => {
    const said = journeyLine('journey.map.away', { today: 2, back: 4, fell: 3 });
    expect(said).toBe(
      'It is Day 2. You come home on Day 4, or Day 3 if you fall. A fall starts its stage again.',
    );
  });
});
