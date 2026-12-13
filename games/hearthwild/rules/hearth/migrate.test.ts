import { describe, expect, it } from 'vitest';
import { RESOURCES } from '../types';
import { setPin } from './actions';
import { carryToStore } from './migrate';
import { simulateAway } from './report';
import { auditBooks, build, days, home, nestAll } from './testkit';
import type { HearthState } from './types';

const none = () => Object.fromEntries(RESOURCES.map((r) => [r, 0]));

/**
 * A hearth as version 1 saved it: goods waiting at two buildings, a load in Twigjack's arms,
 * Twigjack pinned to hauling, food in the pack, and the old `taken` tally.
 */
function oldSave(): Record<string, unknown> {
  const state = home(['twigjack', 'tumblemoss'], { berries: 12, wood: 5, tonics: 1 });
  nestAll(state);
  build(state, 'sawmill');
  build(state, 'gardenBed');
  days(state, 1);
  const raw = JSON.parse(JSON.stringify(state));
  for (const b of raw.buildings) {
    delete b.cold;
    b.waiting = none();
  }
  raw.buildings.find((b: { kind: string }) => b.kind === 'sawmill').waiting.wood = 9;
  raw.buildings.find((b: { kind: string }) => b.kind === 'gardenBed').waiting.berries = 4;
  // Old books: what was made and not yet taken waits at the building or is in a keeper's arms.
  raw.tally.made.wood += 9 + 3;
  raw.tally.made.berries += 4;
  raw.tally.taken = { ...none(), wood: 3 };
  for (const k of raw.keepers) k.haul = null;
  const twig = raw.keepers[0];
  twig.pin = 'hauling';
  twig.job = 'hauling';
  twig.activity = 'work';
  twig.haul = { site: 2, phase: 'back', t: 4, load: { ...none(), wood: 3 } };
  raw.pack = { berries: 3, tonics: 2 };
  return raw;
}

describe('old saves (D-055)', () => {
  it('moves goods waiting at buildings, in a keeper’s arms and in the pack into the store', () => {
    const old = oldSave();
    const stock = old.stock as Record<string, number>;
    const before = { ...stock };
    const state = carryToStore(old) as HearthState;
    expect(state.stock.wood).toBe(before.wood! + 9 + 3);
    expect(state.stock.berries).toBe(before.berries! + 4 + 3);
    expect(state.stock.tonics).toBe(before.tonics! + 2);
    expect(state.pack).toEqual({ berries: 0, tonics: 0 });
    for (const b of state.buildings) {
      expect('waiting' in b).toBe(false);
      expect(b.cold).toEqual([0, 0]);
    }
    for (const k of state.keepers) expect('haul' in k).toBe(false);
    expect(state.keepers[0]).toMatchObject({ pin: null, job: null, activity: 'idle' });
    expect('taken' in state.tally).toBe(false);
    expect(auditBooks(state)).toEqual([]);
    // The save it was given is not touched.
    expect(old.pack).toEqual({ berries: 3, tonics: 2 });
  });

  it('leaves the pack alone while the traveller is on the road', () => {
    const state = carryToStore(oldSave(), false) as HearthState;
    expect(state.pack).toEqual({ berries: 3, tonics: 2 });
    expect(auditBooks(state)).toEqual([]);
  });

  it('gives a hearth that plays on: days pass, goods are made, the books balance', () => {
    const state = carryToStore(oldSave()) as HearthState;
    const wood = state.stock.wood;
    expect(setPin(state, 'twigjack', 'lumber').ok).toBe(true);
    const report = simulateAway(state, 2);
    expect(report.lines.length).toBeGreaterThan(0);
    expect(state.stock.wood).toBeGreaterThan(wood);
    expect(auditBooks(state)).toEqual([]);
  });

  it('changes nothing in a hearth that is already new, and is safe on anything', () => {
    const state = home(['twigjack'], { berries: 12 });
    nestAll(state);
    build(state, 'sawmill');
    days(state, 2);
    expect(carryToStore(state)).toEqual(state);
    const once = carryToStore(oldSave());
    expect(carryToStore(once)).toEqual(once);
    expect(carryToStore(null)).toBeNull();
    expect(carryToStore('x')).toBe('x');
    expect(carryToStore({ day: 3 })).toEqual({ day: 3 });
  });
});
