/**
 * The hearth's "you got something" moments (D-050), one small helper each, so every lane says a
 * thing won the same way and nothing doubles: the caller drops its own toast and fanfare.
 *
 *   gearMoment      a finished piece is handed over (medium; craft-r7)
 *   keeperMoment    a keeper came home, and what it lends (large)
 *   blessingMoment  a blessing grew a tier (small: it happens mid-work)
 *   buildingMoment  a building is raised or built up (small: it never takes a press)
 *   hearthMoment    the hearth gained a level (large; space-r7 calls it from `rankRose`)
 *
 * Each returns the moment's promise (resolved when it is gone). Moments queue and never stack
 * (ui/moment.ts). The scene calls `clearMoments(ctx)` when it is left.
 */
import { paintGear } from '../../art/painters/gear';
import { line } from '../../content/lines';
import { GEAR_NOW } from '../../content/lines/gear';
import { BLESSING_NAMES, BUILDING_NAMES, KEEPER_NAMES } from '../../content/lines/hearth';
import type { GameCtx } from '../../game/ctx';
import { gearNumber } from '../../rules/hearth';
import type { BlessingId, BuildingId, GearId, KeeperId } from '../../rules/types';
import { type MomentChange, showMoment } from '../../ui/moment';
import { gearName } from './gear/words';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** A finished piece: its picture, its name, and its number going from old to new. */
export function gearMoment(ctx: GameCtx, gear: GearId, from: number, to: number): Promise<void> {
  return showMoment(ctx, {
    kind: 'gear',
    title: gearName(gear, to),
    picture: (g, size) => paintGear(g, size, gear, to),
    changes: [
      { text: line(GEAR_NOW[gear]), from: gearNumber(gear, from), to: gearNumber(gear, to) },
    ],
  });
}

/** A keeper came home. `blessing`: what it lends, when a slot can carry it. */
export function keeperMoment(
  ctx: GameCtx,
  keeper: KeeperId,
  blessing: BlessingId | null,
): Promise<void> {
  const changes: MomentChange[] = [line('moment.keeper.home')];
  if (blessing) changes.push(line('moment.keeper.lends', { blessing: BLESSING_NAMES[blessing] }));
  return showMoment(ctx, {
    kind: 'keeper',
    title: KEEPER_NAMES[keeper],
    picture: `keeper:${keeper}`,
    changes,
  });
}

/** A blessing grew a tier under its keeper's hands. Small: it lands while the day runs. */
export function blessingMoment(ctx: GameCtx, blessing: BlessingId, tier: number): Promise<void> {
  return showMoment(ctx, {
    kind: 'blessing',
    size: 'small',
    title: BLESSING_NAMES[blessing],
    picture: `blessing:${blessing}`,
    changes: [{ text: line('moment.blessing.tier'), from: tier - 1, to: tier }],
  });
}

/** A building is raised (`level` 1) or built up. Small, so it never interrupts work. */
export function buildingMoment(ctx: GameCtx, kind: BuildingId, level: number): Promise<void> {
  return showMoment(ctx, {
    kind: 'building',
    title: cap(BUILDING_NAMES[kind]),
    picture: `building:${kind}`,
    changes:
      level > 1
        ? [{ text: line('moment.building.level'), from: level - 1, to: level }]
        : [line('moment.building.new')],
  });
}

/**
 * The hearth gained a level. `changes`: what grew, in the caller's words (the warm circle's
 * width, the slots); with none given it says the light reaches further. `pause: false` lets the
 * circle be seen growing behind it.
 */
export function hearthMoment(
  ctx: GameCtx,
  rank: number,
  changes?: readonly MomentChange[],
  pause = true,
): Promise<void> {
  return showMoment(ctx, {
    kind: 'hearth',
    title: line('moment.hearth.level', { n: rank }),
    picture: 'sprite:hearth',
    pause,
    changes: changes && changes.length > 0 ? changes : [line('moment.hearth.reach')],
  });
}
