/**
 * The hearth's "you got something" moments (D-050), one small helper each, so every lane says a
 * thing won the same way and nothing doubles: the caller drops its own toast and fanfare.
 *
 *   gearMoment      a finished piece is handed over (medium; craft-r7)
 *   keeperMoment    a keeper came home, and what it lends (large)
 *   blessingMoment  a blessing grew a tier (small: it happens mid-work)
 *   buildingMoment  a building is raised or built up (small: it never takes a press)
 *
 * The hearth's own level is shown by `scenes/hearth/space.ts` (`showHearthLevel`).
 *
 * Each returns the moment's promise (resolved when it is gone). Moments queue and never stack
 * (ui/moment.ts). The scene calls `clearMoments(ctx)` when it is left.
 */
import { line } from '../../content/lines';
import { GEAR_NOW } from '../../content/lines/gear';
import { BLESSING_NAMES, BUILDING_NAMES, KEEPER_NAMES } from '../../content/lines/hearth';
import type { GameCtx } from '../../game/ctx';
import { gearNumber } from '../../rules/hearth';
import type { BlessingId, BuildingId, GearId, KeeperId } from '../../rules/types';
import { type MomentChange, showMoment } from '../../ui/moment';
import { revealPicture } from './gear/picture';
import { gearName } from './gear/words';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const BARE: Readonly<Record<GearId, number>> = { staff: 0, cloak: 0, pack: 0 };

/**
 * A finished piece: it arrives, a burst of gold, the traveller puts it on (`revealPicture`), its
 * name, and its number going from old to new. `look`: what the traveller wears besides.
 */
export function gearMoment(
  ctx: GameCtx,
  gear: GearId,
  from: number,
  to: number,
  look: Readonly<Record<GearId, number>> = BARE,
): Promise<void> {
  return showMoment(ctx, {
    kind: 'gear',
    title: gearName(gear, to),
    picture: revealPicture(gear, from, to, look, ctx.settings.reducedMotion),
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
