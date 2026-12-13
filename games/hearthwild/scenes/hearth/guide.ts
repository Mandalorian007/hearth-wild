/**
 * What to do next at home (hearth-scene): the one objective on the chip, worked out from the
 * hearth's state so it is always true. Pure; the scene turns a `Goal` into words and a place.
 *
 * The first visit runs the fixed beat sheet (game-design §6); after that the goal is whatever
 * the hearth most needs from the traveller before the road.
 */
import {
  blessingStatus,
  type HearthState,
  ledgerRows,
  nestOf,
  openSlots,
  planCost,
  planLock,
  underWork,
} from '../../rules/hearth';
import {
  BLESSING_OF_KEEPER,
  type BlessingId,
  type BuildingId,
  type KeeperId,
  RESOURCES,
  type ResourceId,
} from '../../rules/types';

/** The first visit, in order. */
export const TUTORIAL_STEPS = [
  'carryFlame',
  'lightHearthstone',
  'pickBerries',
  'strikeHollow',
  'takeRoad',
] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

export type Goal =
  | { step: 'carryFlame' | 'lightHearthstone' | 'strikeHollow' }
  | { step: 'pickBerries'; have: number; need: number }
  | { step: 'placePlan'; building: BuildingId }
  | { step: 'raisePlan'; building: BuildingId; uid: number }
  | { step: 'openPlans'; keeper: KeeperId }
  | { step: 'gatherFor'; building: BuildingId; res: ResourceId; short: number }
  | { step: 'chooseBlessing' }
  | { step: 'carryBlessing'; blessing: BlessingId }
  | { step: 'fillPack' }
  | { step: 'pickForPack' }
  | { step: 'openLedger' }
  | { step: 'takeRoad' }
  | { step: 'stay' };

export type GoalStep = Goal['step'];

/** What the scene knows that the hearth state does not. */
export interface GuideView {
  /** A plan is being carried. */
  placing: BuildingId | null;
  /** The hearthstone panel is open. */
  atHearthstone: boolean;
  /** The ledger has been opened this visit. */
  ledgerSeen: boolean;
  /** There is still a road to take. */
  roadAhead: boolean;
}

/** How many berries the first visit asks for: two handfuls, or what the pack holds. */
export function berriesWanted(packSize: number, handful: number): number {
  return Math.max(1, Math.min(packSize, handful * 2));
}

/** The first keeper with no nest standing or going up for it, or null. */
export function keeperWithoutNest(state: HearthState): KeeperId | null {
  let spare = 0;
  for (const b of state.buildings) if (b.kind === 'nest' && b.owner === null) spare++;
  for (const k of state.keepers) {
    if (nestOf(state, k.id)) continue;
    if (spare > 0) {
      spare--;
      continue;
    }
    return k.id;
  }
  return null;
}

/** The first blessing a keeper lends that is not carried, when a slot stands empty; else null. */
export function blessingToCarry(state: HearthState): BlessingId | null {
  const open = openSlots(state);
  let empty = false;
  for (let i = 0; i < open; i++) if (!state.loadout[i]) empty = true;
  if (!empty) return null;
  for (const k of state.keepers) {
    const b = BLESSING_OF_KEEPER[k.id];
    if (!state.loadout.includes(b) && blessingStatus(state, k.id)) return b;
  }
  return null;
}

/** A plan nobody is raising: the traveller's hands are wanted. */
function planWantingHands(state: HearthState): { kind: BuildingId; uid: number } | null {
  for (const b of state.buildings) {
    if (b.built || !underWork(b)) continue;
    const tended = state.keepers.some((k) => k.activity === 'raise' && k.site === b.uid);
    if (!tended || state.keepers.length <= 1) return { kind: b.kind, uid: b.uid };
  }
  return null;
}

/** What the nest plan still lacks, or null when the store can pay for it. */
function shortFor(state: HearthState, kind: BuildingId): { res: ResourceId; short: number } | null {
  const cost = planCost(state, kind);
  for (const res of RESOURCES) {
    const need = cost[res] ?? 0;
    if (need > state.stock[res]) return { res, short: need - state.stock[res] };
  }
  return null;
}

/** The goal once the first visit is behind the traveller. */
export function nextGoal(state: HearthState, view: GuideView): Goal {
  if (view.placing) return { step: 'placePlan', building: view.placing };

  const site = planWantingHands(state);
  if (site) return { step: 'raisePlan', building: site.kind, uid: site.uid };

  const homeless = keeperWithoutNest(state);
  if (homeless && planLock(state, 'nest') === null) {
    const short = shortFor(state, 'nest');
    if (!short) return { step: 'openPlans', keeper: homeless };
    if (state.nodes.some((n) => n.res === short.res)) {
      return { step: 'gatherFor', building: 'nest', res: short.res, short: short.short };
    }
  }

  const blessing = blessingToCarry(state);
  if (blessing) {
    return view.atHearthstone ? { step: 'carryBlessing', blessing } : { step: 'chooseBlessing' };
  }

  if (view.roadAhead && state.pack.berries + state.pack.tonics === 0) {
    if (state.stock.berries + state.stock.tonics > 0) return { step: 'fillPack' };
    if (state.nodes.some((n) => n.res === 'berries' && n.amount >= 1)) {
      return { step: 'pickForPack' };
    }
  }

  if (!view.ledgerSeen && ledgerRows(state).some((r) => r.fix !== null)) {
    return { step: 'openLedger' };
  }

  return view.roadAhead ? { step: 'takeRoad' } : { step: 'stay' };
}

/** Two goals say the same thing (so the chip is not rewritten every tick). */
export function sameGoal(a: Goal | null, b: Goal): boolean {
  if (!a || a.step !== b.step) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  for (const key in y) if (x[key] !== y[key]) return false;
  return true;
}
