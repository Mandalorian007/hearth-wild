/**
 * The words for gear, in one place (craft-r7): a piece's name, its "now" and "next" lines, when
 * a started piece will be ready, and why one cannot be started. The bench prompt, the chip, the
 * gear panel and the reveal all read these, so the same piece is never named two ways.
 *
 * Pure: strings from the hearth's state and the lines. No DOM.
 */
import { GEAR_DEFS } from '../../../content/gear';
import { line } from '../../../content/lines';
import { GEAR_NOW } from '../../../content/lines/gear';
import {
  BUILDING_NAMES,
  GEAR_NAMES,
  KEEPER_NAMES,
  RESOURCE_NAMES,
} from '../../../content/lines/hearth';
import { regionInline } from '../../../content/lines/ui';
import type { GearRow, HearthState } from '../../../rules/hearth';
import { gearMakerOn, gearNumber, gearSecondsLeft, gearWhen } from '../../../rules/hearth';
import {
  type BuildingId,
  type GearId,
  KEEPER_OF_REGION,
  type KeeperId,
  REGIONS,
  RESOURCES,
  type RegionId,
  type ResourceId,
} from '../../../rules/types';

/** The road a keeper is befriended on. */
export function regionOfKeeper(keeper: KeeperId): RegionId {
  for (const r of REGIONS) if (KEEPER_OF_REGION[r] === keeper) return r;
  return REGIONS[0];
}

/** "Bound staff": the piece at this level, as a heading. */
export function gearName(gear: GearId, level: number): string {
  const names = GEAR_NAMES[gear] as readonly string[];
  return names[Math.max(0, Math.min(names.length - 1, level))]!;
}

/** "bound staff": the same inside a sentence (the "I" and "II" of a name are dropped). */
export function gearWord(gear: GearId, level: number): string {
  return gearName(gear, level).toLowerCase().replace(/ i+$/, '');
}

/** "Strike hits for 14". */
export function nowLine(gear: GearId, level: number): string {
  return line(GEAR_NOW[gear], { n: gearNumber(gear, level) });
}

/** "Strike hits for 16, was 14": what the step to `level` gives. */
export function nextLine(gear: GearId, level: number): string {
  return nowLine(gear, level) + line('gear.was', { was: gearNumber(gear, level - 1) });
}

/** Where a piece is made, in words: the store's workbench is not "the store shelf". */
export function benchName(at: BuildingId): string {
  return at === 'storeShelf' ? line('gear.bench') : BUILDING_NAMES[at].toLowerCase();
}

/**
 * When the piece being made is ready. `still`: the clock is not running (the opening, where
 * the bench waits for the traveller to leave), so the only true word is "when you come home".
 */
export function whenWords(state: HearthState, gear: GearId, still: boolean): string {
  if (still) return line('gear.when.home');
  return line(`gear.when.${gearWhen(state, Math.max(0, gearSecondsLeft(state, gear)))}`);
}

/** "Kilnback is on it. Ready in about 1 minute" / "The bench is working. Ready by nightfall". */
export function makingLine(state: HearthState, gear: GearId, still: boolean): string {
  const when = whenWords(state, gear, still);
  const keeper = still ? null : gearMakerOn(state, gear);
  return keeper
    ? line('gear.making.keeper', { keeper: KEEPER_NAMES[keeper], when })
    : line('gear.making.bench', { when });
}

/** "4 more fibre and 2 more ingots". */
export function shortWords(short: Partial<Record<ResourceId, number>>): string {
  const parts: string[] = [];
  for (const res of RESOURCES) {
    const n = short[res] ?? 0;
    if (n > 0) parts.push(line('gear.state.more', { n, res: RESOURCE_NAMES[res][1] }));
  }
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** The first good a step is short of, or null. */
export function firstShort(short: Partial<Record<ResourceId, number>> | null): ResourceId | null {
  if (!short) return null;
  for (const res of RESOURCES) if ((short[res] ?? 0) > 0) return res;
  return null;
}

/**
 * Why the next step of this row cannot be started, in one line; '' when it can be (or there is
 * no next step, or it is being made).
 */
export function stateLine(row: GearRow): string {
  const next = row.next;
  if (!next || row.making) return '';
  const def = GEAR_DEFS[row.gear][row.level];
  const lock = next.locked;
  if (lock) {
    switch (lock.id) {
      case 'no.notHome':
        return next.maker
          ? line('gear.state.maker', {
              keeper: KEEPER_NAMES[next.maker],
              region: line(regionInline(regionOfKeeper(next.maker))),
            })
          : '';
      case 'no.needsBuilding':
        return line('gear.state.bench', { building: BUILDING_NAMES[next.at].toLowerCase() });
      case 'no.needsBuildingLevel':
        return line('gear.state.benchLevel', {
          building: BUILDING_NAMES[next.at].toLowerCase(),
          n: def?.atLevel ?? 1,
        });
      default:
        return '';
    }
  }
  return next.short ? line('gear.state.short', { goods: shortWords(next.short) }) : '';
}

/** A row's state, for tests and styling. */
export type GearRowState = 'can' | 'short' | 'locked' | 'making' | 'best';

export function rowState(row: GearRow): GearRowState {
  if (row.making) return 'making';
  if (!row.next) return 'best';
  if (row.next.locked) return 'locked';
  return row.next.affordable ? 'can' : 'short';
}
