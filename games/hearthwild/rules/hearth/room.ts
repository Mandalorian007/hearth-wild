/**
 * Measures the room at the hearth through the story (docs/design/hearth-space.md): free lit
 * cells and the legal places for the next worksite as the traveller walks in at each
 * homecoming. The table in docs/workstreams/space-r7.md and the floors in room.test.ts both
 * come from here. Not used by the game.
 */
import { BUILDING_DEFS } from '../../content/buildings';
import { GRID, HEARTH } from '../../content/hearth';
import type { BuildingId, DestinationId } from '../types';
import { canPlace } from './core';
import { cellLit, freeLitCells, litCells } from './selectors';
import { playStory } from './story';
import type { HearthState } from './types';

/** The worksite each homecoming's new keeper needs. */
export const NEXT_WORKSITE: Record<DestinationId, BuildingId> = {
  highDraught: 'sawmill',
  greenwake: 'gardenBed',
  lowFens: 'still',
  shalefall: 'quarry',
  cinderSteps: 'forge',
  stormfield: 'dynamo',
  ringworks: 'mendingBench',
};

export interface RoomRow {
  from: DestinationId;
  rank: number;
  radius: number;
  lit: number;
  freeLit: number;
  next: BuildingId;
  /** Legal places for the next worksite with its middle in the light. */
  spots: number;
  /** Of those, places with every cell in the light. */
  whollyLit: number;
  /** How many of it could stand side by side (greedy, row by row). */
  atOnce: number;
  /** Lit places left for a second of the same size after the first: worst and middle case. */
  secondWorst: number;
  secondMiddle: number;
}

/** The circle's radius for a given base and step (so the old numbers can be measured too). */
export function radiusWith(state: HearthState, base: number, perRank: number): number {
  return base + perRank * (state.rank - 1) + HEARTH.warmKindle * state.kindle;
}

function spotsOf(state: HearthState, kind: BuildingId, radius: number): { x: number; y: number }[] {
  const def = BUILDING_DEFS[kind];
  const out: { x: number; y: number }[] = [];
  for (let y = GRID.minY; y <= GRID.maxY; y++) {
    for (let x = GRID.minX; x <= GRID.maxX; x++) {
      if (!canPlace(state, kind, x, y).ok) continue;
      const cx = (x + def.w / 2) * GRID.cell;
      const cy = (y + def.h / 2) * GRID.cell;
      if (Math.hypot(cx, cy) <= radius) out.push({ x, y });
    }
  }
  return out;
}

function whollyLit(kind: BuildingId, x: number, y: number, radius: number): boolean {
  const def = BUILDING_DEFS[kind];
  for (let j = 0; j < def.h; j++) {
    for (let i = 0; i < def.w; i++) if (!cellLit(x + i, y + j, radius)) return false;
  }
  return true;
}

/** Stand a pretend building of `kind` at (x, y) while `fn` runs. */
function withBuilding<T>(
  state: HearthState,
  kind: BuildingId,
  x: number,
  y: number,
  fn: () => T,
): T {
  const ghost = { ...state.buildings[0]!, uid: -99, kind, x, y };
  state.buildings.push(ghost);
  try {
    return fn();
  } finally {
    state.buildings.pop();
  }
}

/** One row for the hearth as it stands, with a circle of `base` px plus `perRank` a level. */
export function measureRoom(
  state: HearthState,
  from: DestinationId,
  base: number = HEARTH.warmBase,
  perRank: number = HEARTH.warmPerRank,
): RoomRow {
  const radius = radiusWith(state, base, perRank);
  const next = NEXT_WORKSITE[from];
  const spots = spotsOf(state, next, radius);
  let freeLit = 0;
  if (base === HEARTH.warmBase && perRank === HEARTH.warmPerRank) freeLit = freeLitCells(state);
  else {
    // The same count with another circle: nests are 1 by 1, so its places are the free cells.
    freeLit = spotsOf(state, 'nest', radius).length;
  }
  const seconds: number[] = [];
  for (const s of spots) {
    seconds.push(withBuilding(state, next, s.x, s.y, () => spotsOf(state, next, radius).length));
  }
  seconds.sort((a, b) => a - b);
  // Greedy: set one down at each place in turn that is still free.
  let atOnce = 0;
  const placed: { x: number; y: number }[] = [];
  const def = BUILDING_DEFS[next];
  for (const s of spots) {
    const clash = placed.some(
      (p) => s.x < p.x + def.w && p.x < s.x + def.w && s.y < p.y + def.h && p.y < s.y + def.h,
    );
    if (clash) continue;
    placed.push(s);
    atOnce++;
  }
  return {
    from,
    rank: state.rank,
    radius: Math.round(radius),
    lit: litCells(radius),
    freeLit,
    next,
    spots: spots.length,
    whollyLit: spots.filter((s) => whollyLit(next, s.x, s.y, radius)).length,
    atOnce,
    secondWorst: seconds[0] ?? 0,
    secondMiddle: seconds[Math.floor(seconds.length / 2)] ?? 0,
  };
}

/** The story's table: one row per homecoming, as the traveller walks in. */
export function roomThroughStory(
  seed = 7,
  base: number = HEARTH.warmBase,
  perRank: number = HEARTH.warmPerRank,
): RoomRow[] {
  const rows: RoomRow[] = [];
  playStory('ideal', seed, {
    onHomecoming: (h, state) => rows.push(measureRoom(state, h.from, base, perRank)),
  });
  return rows;
}
