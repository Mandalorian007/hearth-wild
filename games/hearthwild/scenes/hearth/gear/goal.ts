/**
 * What the chip says about gear once the guide has nothing nearer to ask for (craft-r7).
 *
 * The guide (`../guide.ts`) still decides the step. This looks at its answer and, where gear
 * has something truer to say, changes the step to one the guide already knows and names the
 * words to show in place of that step's own:
 *
 *  - A piece is being made: never "lend a hand" (the bench works alone, D-049.5). The chip sends
 *    the traveller out and says the piece will be ready at the homecoming.
 *  - A piece waits on goods and nothing at home will fetch them: name the good and where it is
 *    found (H-5): the road ahead, a freed road walked again, the meadow by morning, or the
 *    keeper that makes it.
 *  - Every piece is at its best and there is nothing else to do: one warm line, and no more
 *    asking for rest (H-7).
 *
 * Pure. Called at the HUD's cadence, never per frame.
 */
import { regionLoot } from '../../../content/regions';
import type { HearthState } from '../../../rules/hearth';
import { gearAllDone, gearWaits } from '../../../rules/hearth';
import {
  type DestinationId,
  GEAR,
  type GearId,
  RESOURCES,
  type RegionId,
  type ResourceId,
} from '../../../rules/types';
import type { Goal } from '../guide';

export type GearSayKind =
  /** Set out: the piece will be ready when you come home. */
  | 'road'
  /** Set out: the road ahead brings home the good the piece is short of. */
  | 'roadFor'
  /** The story is told: walk a freed road again for the good. */
  | 'freedFor'
  /** The meadow grows the good back by morning. */
  | 'restFor'
  /** A keeper makes the good at home. */
  | 'waitsOn'
  /** Nothing more is made at any bench. */
  | 'allDone';

/** What gear adds to the chip; `kind === null` leaves the guide's own words. Reused. */
export interface GearSay {
  kind: GearSayKind | null;
  gear: GearId;
  /** The level being made or waited for. */
  level: number;
  res: ResourceId;
  /** Changes whenever the words would: the scene rewrites the chip when it does. */
  sig: number;
}

export function newGearSay(): GearSay {
  return { kind: null, gear: 'staff', level: 0, res: 'wood', sig: 0 };
}

/** What the scene knows of the story. */
export interface GearGoalView {
  /** Where the story points next, or null when it is told. */
  next: DestinationId | null;
  /** Regions that can be walked again. */
  freed: readonly RegionId[];
  /** An ending was chosen. */
  ended: boolean;
}

const ROAD: Goal = { step: 'takeRoad', working: true, building: null, res: null, short: 0 };
const REST: Goal = { step: 'rest', whole: false, building: null, res: null, short: 0 };
const STAY: Goal = { step: 'stay' };
const KINDS: readonly GearSayKind[] = [
  'road',
  'roadFor',
  'freedFor',
  'restFor',
  'waitsOn',
  'allDone',
];
/** Goods a keeper makes at home: no road or meadow is the answer to being short of them. */
const MADE: readonly ResourceId[] = ['ingots', 'tonics'];

function set(out: GearSay, kind: GearSayKind, gear: GearId, level: number, res: ResourceId): void {
  out.kind = kind;
  out.gear = gear;
  out.level = level;
  out.res = res;
  out.sig =
    1 + KINDS.indexOf(kind) * 1000 + GEAR.indexOf(gear) * 100 + level * 10 + RESOURCES.indexOf(res);
}

/**
 * The guide's goal, as gear would have it. Fills `out` with the words to use (or clears it) and
 * returns the step to follow.
 */
export function gearGoal(goal: Goal, state: HearthState, view: GearGoalView, out: GearSay): Goal {
  out.kind = null;
  out.sig = 0;

  // The guide's "lend a hand" is no more: a started piece is left to the bench.
  if (goal.step === 'helpGear') {
    if (view.next !== null) {
      set(out, 'road', goal.gear, goal.level, 'wood');
      return ROAD;
    }
    return state.keepers.length > 0 ? REST : STAY;
  }
  if (goal.step !== 'takeRoad' && goal.step !== 'rest' && goal.step !== 'stay') return goal;
  // A plan that waits on goods is named by the guide itself (space-r7): building comes first.
  if (goal.step !== 'stay' && goal.res !== null) return goal;

  const waits = gearWaits(state);
  if (waits) {
    const { gear, level, res } = waits;
    if (view.next !== null && (regionLoot(view.next)[res] ?? 0) > 0) {
      set(out, 'roadFor', gear, level, res);
      return goal.step === 'takeRoad' ? goal : ROAD;
    }
    // The road ahead does not have it. While there is a road, the story comes first.
    if (goal.step === 'takeRoad') return goal;
    if (MADE.includes(res)) {
      set(out, 'waitsOn', gear, level, res);
      return goal;
    }
    if (view.freed.some((r) => (regionLoot(r)[res] ?? 0) > 0)) {
      set(out, 'freedFor', gear, level, res);
      return goal;
    }
    if (state.nodes.some((n) => n.res === res)) {
      set(out, 'restFor', gear, level, res);
      return REST;
    }
    if (res === 'berries') set(out, 'waitsOn', gear, level, res);
    return goal;
  }

  // Nothing left to make and the story told: the hearth is finished. Stop asking for rest.
  if (goal.step === 'rest' && view.ended && gearAllDone(state) && state.gearQueue.length === 0) {
    set(out, 'allDone', 'staff', state.gear.staff, 'wood');
    return STAY;
  }
  return goal;
}
