/**
 * One card per place (docs/design/menus.md §5, D-056). A place is a building and the keeper who
 * works there: looking at either opens the same card. This file answers which place a thing in
 * the meadow belongs to, what the card is called, and which upgrade rows it carries; the card's
 * DOM is `HomePanels.place` (panels.ts). Pure: rules and content only.
 */
import { BUILDING_DEFS } from '../../content/buildings';
import { JOB_DEFS } from '../../content/keepers';
import { line } from '../../content/lines';
import { BUILDING_NAMES, KEEPER_NAMES } from '../../content/lines/hearth';
import { type BuildingState, type HearthState, keeperOf, nestOf } from '../../rules/hearth';
import { buildingValue, type UpgradeView, upgradesOf } from '../../rules/hearth/upgrades';
import { JOBS_OF_KEEPER, type KeeperId, type ResourceId } from '../../rules/types';

export interface Place {
  /** Stable while the card is the same place: `b:<uid>` or `k:<keeper>`. */
  key: string;
  /** The building or site; null for a keeper with nowhere of its own yet. */
  building: BuildingState | null;
  /** Who works (or lives) here and is home; null when nobody does. */
  keeper: KeeperId | null;
  /** A plan set down and not yet raised. */
  site: boolean;
}

/** The keeper who is home and whose work happens at this kind of building. */
function workerAt(state: HearthState, b: BuildingState): KeeperId | null {
  if (b.kind === 'nest') return b.owner && keeperOf(state, b.owner) ? b.owner : null;
  for (const k of state.keepers) {
    for (const job of JOBS_OF_KEEPER[k.id]) if (JOB_DEFS[job].site === b.kind) return k.id;
  }
  return null;
}

/** The place a building (or site) is. */
export function placeOfBuilding(state: HearthState, b: BuildingState): Place {
  return {
    key: `b:${b.uid}`,
    building: b,
    keeper: b.built ? workerAt(state, b) : null,
    site: !b.built,
  };
}

/**
 * The place a keeper belongs to: the building its work happens at (the one it is working at
 * now when it has several), else its nest, else nothing but itself.
 */
export function placeOfKeeper(state: HearthState, id: KeeperId): Place {
  const k = keeperOf(state, id);
  let at: BuildingState | null = null;
  if (k) {
    const jobs = JOBS_OF_KEEPER[id];
    for (const b of state.buildings) {
      if (!b.built || b.kind === 'nest') continue;
      let works = false;
      for (const job of jobs) if (JOB_DEFS[job].site === b.kind) works = true;
      if (!works) continue;
      const now = k.job !== null && JOB_DEFS[k.job].site === b.kind;
      // Another keeper's place is not this one's (two keepers may share a kind of work).
      if (workerAt(state, b) !== id) continue;
      if (!at || now) at = b;
      if (now) break;
    }
    at ??= nestOf(state, id);
    if (at && !at.built) at = null;
  }
  if (at) return { key: `b:${at.uid}`, building: at, keeper: id, site: false };
  return { key: `k:${id}`, building: null, keeper: id, site: false };
}

/** "Twigjack's sawmill", "The store", "The sawmill, going up", "Twigjack". */
export function placeTitle(place: Place): string {
  const b = place.building;
  if (!b) return place.keeper ? KEEPER_NAMES[place.keeper] : '';
  const building = BUILDING_NAMES[b.kind];
  if (place.site) return line('hearthScene.card.title.site', { building });
  if (place.keeper) {
    return line('hearthScene.card.title.keeper', { keeper: KEEPER_NAMES[place.keeper], building });
  }
  return line('hearthScene.card.title.the', { building });
}

/** How the prompt names it: "the sawmill", "Twigjack", "the site". */
export function placeName(place: Place, asKeeper: boolean): string {
  if (asKeeper && place.keeper) return KEEPER_NAMES[place.keeper];
  const b = place.building;
  if (!b) return place.keeper ? KEEPER_NAMES[place.keeper] : '';
  if (place.site) return line('hearthScene.card.name.site');
  return line('hearthScene.card.name.the', { building: BUILDING_NAMES[b.kind] });
}

/** What a standing building makes a day at its level; null when it makes no goods. */
export function placeMakes(b: BuildingState): { res: ResourceId; n: number } | null {
  if (!b.built) return null;
  const v = buildingValue(b.kind, b.level);
  return v && v.gives === 'makes' && v.res ? { res: v.res, n: v.n } : null;
}

export interface PlaceRows {
  /** Gear made at this building. */
  gear: UpgradeView[];
  /** The building's next level (or the level being raised). */
  level: UpgradeView | null;
  /** The keeper's mastery. */
  mastery: UpgradeView | null;
}

/** The upgrade rows a place's card carries, from the one list every page reads. */
export function placeRows(state: HearthState, place: Place): PlaceRows {
  const out: PlaceRows = { gear: [], level: null, mastery: null };
  const b = place.building;
  for (const v of upgradesOf(state)) {
    if (v.kind === 'gear') {
      if (b?.built && v.at === b.kind) out.gear.push(v);
    } else if (v.kind === 'building') {
      if (b?.built && v.placeUid === b.uid) out.level = v;
    } else if (v.kind === 'mastery') {
      if (place.keeper && v.keeper === place.keeper) out.mastery = v;
    }
  }
  return out;
}

/** How many levels a kind of building has. */
export function topLevel(b: BuildingState): number {
  return BUILDING_DEFS[b.kind].upgrades.length + 1;
}
