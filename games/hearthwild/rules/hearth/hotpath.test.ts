/**
 * The helpers the hearth scene calls every frame must not allocate. A `for…of` over an array
 * makes an iterator object each call, so these tests make every iterator throw and check the
 * helpers still answer, and answer the same as a plain reference.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { GEAR } from '../../content/gear';
import { type BuildingId, KEEPERS, RESOURCES } from '../types';
import { craftAt, queueUpgrade } from './actions';
import {
  buildingOf,
  canPay,
  countOf,
  firstBuilt,
  firstUnderWork,
  isCold,
  keeperOf,
  nestOf,
  storeRoom,
  underWork,
  warmth,
} from './core';
import { SHOWN_THINGS, shown } from './shown';
import { build, days, home, nestAll } from './testkit';
import type { HearthState } from './types';

const patched: unknown[][] = [];

/** Make iterating this array throw until the test ends. */
function forbidIteration(list: readonly unknown[]): void {
  Object.defineProperty(list, Symbol.iterator, {
    configurable: true,
    value: () => {
      throw new Error('iterator allocated in a hot path');
    },
  });
  patched.push(list as unknown[]);
}

afterEach(() => {
  for (const list of patched) delete (list as { [Symbol.iterator]?: unknown })[Symbol.iterator];
  patched.length = 0;
});

function lived(): HearthState {
  const state = home(['twigjack', 'tumblemoss', 'grubble'], { berries: 60, fibre: 20, wood: 30 });
  nestAll(state);
  build(state, 'sawmill');
  build(state, 'gardenBed');
  build(state, 'quarry');
  days(state, 2);
  queueUpgrade(state, 'staff');
  return state;
}

describe('per-frame helpers', () => {
  it('answer without making an iterator', () => {
    const state = lived();
    const uids = state.buildings.map((b) => b.uid);
    const kinds = state.buildings.map((b) => b.kind);
    forbidIteration(state.buildings);
    forbidIteration(state.keepers);
    forbidIteration(state.gearQueue);
    forbidIteration(state.nodes);
    forbidIteration(RESOURCES);
    forbidIteration(GEAR);
    for (let i = 0; i < uids.length; i++) {
      const b = buildingOf(state, uids[i]!)!;
      expect(b.uid).toBe(uids[i]);
      expect(typeof isCold(b)).toBe('boolean');
      expect(firstBuilt(state, kinds[i]!)).not.toBeNull();
      expect(countOf(state, kinds[i]!)).toBeGreaterThan(0);
      craftAt(state, uids[i]!);
    }
    for (let i = 0; i < SHOWN_THINGS.length; i++) {
      expect(typeof shown(state, SHOWN_THINGS[i]!)).toBe('boolean');
    }
    expect(buildingOf(state, 9999)).toBeNull();
    expect(keeperOf(state, 'twigjack')?.id).toBe('twigjack');
    expect(keeperOf(state, 'glimmoth')).toBeNull();
    expect(nestOf(state, 'twigjack')?.kind).toBe('nest');
    expect(firstUnderWork(state)).toBeNull();
    expect(canPay(state.stock, { wood: 1 })).toBe(true);
    expect(storeRoom(state, 'wood')).toBeGreaterThan(0);
    expect(warmth(state)).toBeGreaterThan(0);
  });

  it('give the same answers as a plain reference, over a lived-in hearth', () => {
    const state = lived();
    // Leave one plan unraised and one building cold, so every branch is exercised.
    state.buildings.push({ ...state.buildings[1]!, uid: 777, built: false, kind: 'still' });
    state.buildings[1]!.cold = [2, 0];
    for (const b of state.buildings) {
      expect(buildingOf(state, b.uid)).toBe(state.buildings.find((x) => x.uid === b.uid));
      expect(isCold(b)).toBe(b.cold.some((n) => n > 0));
    }
    const kindsSeen = new Set<BuildingId>(state.buildings.map((b) => b.kind));
    for (const kind of [...kindsSeen, 'forge' as const]) {
      expect(firstBuilt(state, kind)).toBe(
        state.buildings.find((b) => b.kind === kind && b.built) ?? null,
      );
      expect(countOf(state, kind)).toBe(state.buildings.filter((b) => b.kind === kind).length);
    }
    for (const id of KEEPERS) {
      expect(keeperOf(state, id)).toBe(state.keepers.find((k) => k.id === id) ?? null);
      expect(nestOf(state, id)).toBe(
        state.buildings.find((b) => b.kind === 'nest' && b.built && b.owner === id) ?? null,
      );
    }
    expect(firstUnderWork(state)).toBe(state.buildings.find((b) => underWork(b)) ?? null);
    // The first staff is bound at the store's workbench.
    const store = firstBuilt(state, 'storeShelf')!;
    expect(craftAt(state, store.uid)).toBe(state.gearQueue[0]);
    expect(craftAt(state, firstBuilt(state, 'sawmill')!.uid)).toBeNull();
    expect(craftAt(state, firstBuilt(state, 'quarry')!.uid)).toBeNull();
    expect(canPay(state.stock, { ...state.stock })).toBe(true);
    expect(canPay(state.stock, { ...state.stock, ore: state.stock.ore + 1 })).toBe(false);
  });
});
