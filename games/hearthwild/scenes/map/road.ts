/**
 * Where the stops sit on the map plate, in the plate's 640×360 units: the hearth, the six
 * regions in road order, the Ringworks. The art module paints its road through the same points
 * (`MAP_POINTS`); they are repeated here so the map does not pull the art module into the first
 * chunk (it is loaded on its own, and the map must work without it). `road.test.ts` keeps the
 * two in step.
 */
import { isFreed, type ProgressState } from '../../rules/progress';
import { type DestinationId, REGIONS, type RegionId } from '../../rules/types';

/** Why a stop the road does not reach yet is closed: the line to say, and the place it names. */
export type LockedReason =
  | { id: 'journey.map.state.lockedRingworks' }
  | { id: 'journey.map.state.lockedFirstDay' }
  | { id: 'journey.map.state.locked'; place: RegionId };

/**
 * The reason a locked stop gives, straight from the progress rules (`isUnlocked`): the first
 * day at the hearth comes before any road, the Ringworks needs all six keepers, and a region
 * needs the one before it freed. There is always a place to name: a region with none before it
 * (the first one) names the first region not yet freed, which is itself.
 */
export function lockedReason(p: ProgressState, dest: DestinationId): LockedReason {
  if (!p.tutorialDone) return { id: 'journey.map.state.lockedFirstDay' };
  if (dest === 'ringworks') return { id: 'journey.map.state.lockedRingworks' };
  const before = REGIONS[REGIONS.indexOf(dest) - 1];
  const place = before ?? REGIONS.find((r) => !isFreed(p, r)) ?? dest;
  return { id: 'journey.map.state.locked', place };
}

export const ROAD_POINTS: readonly (readonly [number, number])[] = [
  [64, 304],
  [150, 236],
  [246, 292],
  [336, 214],
  [430, 276],
  [508, 182],
  [566, 112],
  [606, 62],
];
