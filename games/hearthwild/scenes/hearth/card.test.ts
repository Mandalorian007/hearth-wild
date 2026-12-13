import { describe, expect, it } from 'vitest';
import { addKeeper, placePlan } from '../../rules/hearth';
import { build, home } from '../../rules/hearth/testkit';
import {
  placeMakes,
  placeName,
  placeOfBuilding,
  placeOfKeeper,
  placeRows,
  placeTitle,
  topLevel,
} from './card';

describe('one card per place (menus.md §5)', () => {
  it('a keeper with nowhere of its own is its own card', () => {
    const state = home();
    addKeeper(state, 'twigjack');
    const place = placeOfKeeper(state, 'twigjack');
    expect(place.key).toBe('k:twigjack');
    expect(place.building).toBeNull();
    expect(placeTitle(place)).toBe('Twigjack');
    expect(placeName(place, true)).toBe('Twigjack');
  });

  it('a building and the keeper who works there open the same card', () => {
    const state = home();
    addKeeper(state, 'twigjack');
    const mill = build(state, 'sawmill');
    const byKeeper = placeOfKeeper(state, 'twigjack');
    const byBuilding = placeOfBuilding(state, mill);
    expect(byKeeper.key).toBe(byBuilding.key);
    expect(byBuilding.keeper).toBe('twigjack');
    expect(placeTitle(byBuilding)).toBe("Twigjack's sawmill");
    expect(placeName(byBuilding, false)).toBe('the sawmill');
  });

  it('a building nobody works at is "The sawmill"', () => {
    const state = home();
    const mill = build(state, 'sawmill');
    const place = placeOfBuilding(state, mill);
    expect(place.keeper).toBeNull();
    expect(placeTitle(place)).toBe('The sawmill');
  });

  it('a nest is its keeper’s place when it has no work building', () => {
    const state = home();
    addKeeper(state, 'twigjack');
    const nest = build(state, 'nest');
    nest.owner = 'twigjack';
    expect(placeTitle(placeOfBuilding(state, nest))).toBe("Twigjack's nest");
    expect(placeOfKeeper(state, 'twigjack').key).toBe(`b:${nest.uid}`);
  });

  it('a site is going up, and has no keeper of its own', () => {
    const state = home();
    addKeeper(state, 'twigjack');
    state.stock.wood = 99;
    state.stock.stone = 99;
    const r = placePlan(state, 'sawmill', 6, 6);
    expect(r.ok).toBe(true);
    const site = state.buildings.find((b) => b.kind === 'sawmill')!;
    const place = placeOfBuilding(state, site);
    expect(place.site).toBe(true);
    expect(place.keeper).toBeNull();
    expect(placeTitle(place)).toBe('The sawmill, going up');
    expect(placeName(place, false)).toBe('the site');
    expect(placeMakes(site)).toBeNull();
  });

  it('says what a building makes, and carries its rows from the one list', () => {
    const state = home();
    addKeeper(state, 'twigjack');
    const mill = build(state, 'sawmill');
    expect(placeMakes(mill)?.res).toBe('wood');
    expect(placeMakes(mill)!.n).toBeGreaterThan(0);
    const rows = placeRows(state, placeOfBuilding(state, mill));
    if (topLevel(mill) > mill.level) expect(rows.level?.placeUid).toBe(mill.uid);
    expect(rows.mastery?.keeper ?? 'twigjack').toBe('twigjack');
    const store = state.buildings.find((b) => b.kind === 'storeShelf')!;
    const storeRows = placeRows(state, placeOfBuilding(state, store));
    expect(storeRows.gear.every((v) => v.at === 'storeShelf')).toBe(true);
    expect(storeRows.gear.length).toBeGreaterThan(0);
    expect(placeTitle(placeOfBuilding(state, store))).toBe('The store');
  });
});
