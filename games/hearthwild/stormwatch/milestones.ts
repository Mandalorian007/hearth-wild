/**
 * The milestones this game tells Stormwatch (D-058), and how they are found: by comparing the
 * save with a record of what has been told already. Pure (no DOM, no engine), so it runs in Node.
 *
 * Every event is a fact about the story and nothing else: no name, nothing the player typed
 * (the game has no text entry), no device details. docs/stormwatch.md lists them for the hub.
 *
 * Reading the save, not the scenes, means no scene or rule knows Stormwatch exists, a milestone
 * reached while the hub was switched off is told the first time it is on, and a milestone is
 * told once however the player got there.
 */
import type { HearthState } from '../rules/hearth';
import { BEAT, type EndingChoice, isCleared, type ProgressState } from '../rules/progress';
import {
  GEAR,
  type GearId,
  KEEPER_OF_REGION,
  type KeeperId,
  REGIONS,
  type RegionId,
} from '../rules/types';

/** Event type → payload. Types are `<game id>.<name>`; all numbers are whole. */
export interface Milestones {
  /** The story was opened: the first page read. */
  'hearthwild.story_begun': Record<string, never>;
  /** A region's Warden was freed (its last stage cleared). `wardens` counts this one. */
  'hearthwild.warden_freed': { region: RegionId; wardens: number; day: number; falls: number };
  /** A keeper came home to the hearth. `keepers` counts this one. */
  'hearthwild.keeper_home': { keeper: KeeperId; keepers: number };
  /** The hearth reached a new level (2 and up; a new hearth is level 1). */
  'hearthwild.hearth_level': { level: number; day: number };
  /** A piece of gear was made or bettered (level 1 and up). */
  'hearthwild.gear_made': { gear: GearId; level: number };
  /** An ending was chosen. Each of the two is told once. */
  'hearthwild.ending_reached': {
    ending: EndingChoice;
    days: number;
    falls: number;
    play_seconds: number;
    keepers: number;
    hearth_level: number;
  };
}

export type MilestoneType = keyof Milestones;

export const MILESTONE_TYPES: readonly MilestoneType[] = [
  'hearthwild.story_begun',
  'hearthwild.warden_freed',
  'hearthwild.keeper_home',
  'hearthwild.hearth_level',
  'hearthwild.gear_made',
  'hearthwild.ending_reached',
];

/** What has been told so far. Kept beside the outbox, only while Stormwatch is on. */
export interface Told {
  v: 1;
  begun: boolean;
  wardens: RegionId[];
  keepers: KeeperId[];
  rank: number;
  gear: Record<GearId, number>;
  endings: EndingChoice[];
}

export function newTold(): Told {
  return {
    v: 1,
    begun: false,
    wardens: [],
    keepers: [],
    rank: 1,
    gear: { staff: 0, cloak: 0, pack: 0 },
    endings: [],
  };
}

const KEEPERS: readonly KeeperId[] = REGIONS.map((r) => KEEPER_OF_REGION[r]);
const ENDINGS: readonly EndingChoice[] = ['mend', 'keep'];
const whole = (v: unknown, min: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : min;
const pick = <T>(raw: unknown, allowed: readonly T[]): T[] =>
  Array.isArray(raw) ? allowed.filter((a) => raw.includes(a)) : [];

/** A stored record made safe: anything unreadable counts as "not told". */
export function repairTold(raw: unknown): Told {
  const t = newTold();
  if (typeof raw !== 'object' || raw === null) return t;
  const r = raw as Record<string, unknown>;
  t.begun = r.begun === true;
  t.wardens = pick(r.wardens, REGIONS);
  t.keepers = pick(r.keepers, KEEPERS);
  t.rank = whole(r.rank, 1);
  const gear = (typeof r.gear === 'object' && r.gear !== null ? r.gear : {}) as Record<
    string,
    unknown
  >;
  for (const g of GEAR) t.gear[g] = whole(gear[g], 0);
  t.endings = pick(r.endings, ENDINGS);
  return t;
}

function reset(t: Told): void {
  t.begun = false;
  t.wardens.length = 0;
  t.keepers.length = 0;
  t.rank = 1;
  for (const g of GEAR) t.gear[g] = 0;
  t.endings.length = 0;
}

const begun = (p: ProgressState): boolean => p.beats.includes(BEAT.prologue) || p.tutorialDone;

/** The record names something the save no longer holds: the story was reset. */
function isBehind(t: Told, p: ProgressState, hearth: HearthState | null): boolean {
  if (t.begun && !begun(p)) return true;
  for (const r of t.wardens) if (!isCleared(p, r)) return true;
  for (const k of t.keepers) if (!p.befriended.includes(k)) return true;
  if ((hearth?.rank ?? 1) < t.rank) return true;
  for (const g of GEAR) if ((hearth?.gear[g] ?? 0) < t.gear[g]) return true;
  return false;
}

export type Emit = <K extends MilestoneType>(type: K, payload: Milestones[K]) => void;

/**
 * Tell every milestone the save holds that `told` does not, in story order, and mark it told
 * (`told` is changed in place). Returns whether anything changed. Allocates nothing when there
 * is nothing new, so it can run after every save change.
 */
export function tellNew(
  told: Told,
  progress: ProgressState,
  hearth: HearthState | null,
  emit: Emit,
): boolean {
  let changed = false;
  if (isBehind(told, progress, hearth)) {
    reset(told);
    changed = true;
  }
  const day = whole(hearth?.day, 1);
  const falls = whole(progress.stats.falls, 0);

  if (!told.begun && begun(progress)) {
    told.begun = true;
    changed = true;
    emit('hearthwild.story_begun', {});
  }
  for (const region of REGIONS) {
    if (told.wardens.includes(region) || !isCleared(progress, region)) continue;
    told.wardens.push(region);
    changed = true;
    emit('hearthwild.warden_freed', { region, wardens: told.wardens.length, day, falls });
  }
  for (const keeper of KEEPERS) {
    if (told.keepers.includes(keeper) || !progress.befriended.includes(keeper)) continue;
    told.keepers.push(keeper);
    changed = true;
    emit('hearthwild.keeper_home', { keeper, keepers: told.keepers.length });
  }
  if (hearth) {
    const rank = whole(hearth.rank, 1);
    if (rank > told.rank) {
      told.rank = rank;
      changed = true;
      emit('hearthwild.hearth_level', { level: rank, day });
    }
    for (const gear of GEAR) {
      const level = whole(hearth.gear[gear], 0);
      if (level <= told.gear[gear]) continue;
      told.gear[gear] = level;
      changed = true;
      emit('hearthwild.gear_made', { gear, level });
    }
  }
  const ending = progress.ending;
  if (ending !== null && !told.endings.includes(ending)) {
    told.endings.push(ending);
    changed = true;
    emit('hearthwild.ending_reached', {
      ending,
      days: day,
      falls,
      play_seconds: whole(progress.stats.timeMs / 1000, 0),
      keepers: progress.befriended.length,
      hearth_level: whole(hearth?.rank, 1),
    });
  }
  return changed;
}
