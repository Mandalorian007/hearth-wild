/**
 * The expedition run seam (contract C9): what the traveller carries in, and what a stage hands
 * back when it is cleared, when the lantern gutters, and when the traveller walks home early.
 *
 * Journey implements C9 in `game/flow.ts`. Until it has, `flow.expeditionRun` is absent and the
 * flow's `stageCleared`, `fall` and `retreat` take no arguments: this file falls back to the kit
 * the story expects at that destination and still passes the result (an extra argument the
 * current methods ignore), so nothing here changes when journey lands.
 */
import type { GameCtx } from '../../game/ctx';
import { campaignKits } from '../../rules/campaign';
import type { CombatState } from '../../rules/combat';
import { isFreed } from '../../rules/progress';
import type { DestinationId, ExpeditionKit, Stock } from '../../rules/types';

export interface StageResult {
  flame: number;
  berries: number;
  tonics: number;
  /** Gathered in this stage only. */
  loot: Partial<Stock>;
  /** Light returned in this stage only. */
  light: number;
}

export interface RunCarry {
  flame: number;
  berries: number;
  tonics: number;
}

export interface ExpeditionRun {
  kit: ExpeditionKit;
  /** What is left from the stage before, or null at the start of a run. */
  carry: RunCarry | null;
}

/** The flow as C9 defines it. */
interface RunFlow {
  expeditionRun?(): ExpeditionRun;
  stageCleared(result?: StageResult): void;
  fall(result?: StageResult): void;
  retreat(result?: StageResult): void;
}

const runFlow = (ctx: GameCtx): RunFlow => ctx.flow as unknown as RunFlow;

/** The kit for a stage opened without a run (a dev route): what the campaign expects there. */
function defaultKit(destination: DestinationId): ExpeditionKit {
  const kit = campaignKits()[destination];
  if (kit) return kit;
  // No entry: the bare traveller (a lantern and nothing else), so the stage still opens.
  return { maxFlame: 100, staffLevel: 0, loadout: [], berries: 0, tonics: 0 };
}

/**
 * A kit with blessings dimmed the way a hungry or tired keeper dims them: one tier lower, never
 * below I. `which` is `all` or a slot number from 1 (the dev route's `&dim=`); anything else
 * returns the kit as it is. Dev routes only: in the story the hearth decides what is dimmed.
 */
export function dimKit(kit: ExpeditionKit, which: string | null): ExpeditionKit {
  if (!which) return kit;
  const one = Number(which);
  if (which !== 'all' && !(Number.isInteger(one) && one >= 1)) return kit;
  return {
    ...kit,
    loadout: kit.loadout.map((slot, i) =>
      slot && !slot.dimmed && (which === 'all' || i === one - 1)
        ? { ...slot, dimmed: true, tier: Math.max(1, slot.tier - 1) as typeof slot.tier }
        : slot,
    ),
  };
}

/** The kit and carry-over for the stage about to start. */
export function openRun(ctx: GameCtx, destination: DestinationId): ExpeditionRun {
  const flow = runFlow(ctx);
  // A stage opened straight from a dev route has no story behind it: give it the kit the
  // campaign expects there (`&kit=save` keeps the saved hearth's kit; `&dim=all` or `&dim=2`
  // dims its blessings, so a dimmed slot can be seen without starving a keeper first).
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(location.search);
    const scene = q.get('scene');
    if ((scene === 'expedition' || scene === 'befriend') && q.get('kit') !== 'save') {
      return { kit: dimKit(defaultKit(destination), q.get('dim')), carry: null };
    }
  }
  if (typeof flow.expeditionRun === 'function') {
    const run = flow.expeditionRun();
    if (run?.kit) return { kit: run.kit, carry: run.carry ?? null };
  }
  return { kit: defaultKit(destination), carry: null };
}

/** What earlier stages of this run already banked (loot and Light), so the HUD keeps showing it. */
export interface Banked {
  loot: Partial<Stock>;
  light: number;
}

/**
 * The loot and Light banked by the stages before this one in the run now under way (empty at a
 * run's first stage, or on a dev route with no run behind it).
 */
export function bankedSoFar(ctx: GameCtx, destination: DestinationId): Banked {
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(location.search);
    if (q.get('scene') === 'expedition' && q.get('kit') !== 'save') return { loot: {}, light: 0 };
  }
  const run = ctx.save.get().run;
  if (!run || run.destination !== destination) return { loot: {}, light: 0 };
  return { loot: { ...run.loot }, light: run.light };
}

/** What this stage hands back, read from the sim as it stands. */
export function resultOf(s: CombatState): StageResult {
  const t = s.traveller;
  return {
    flame: Math.max(0, t.flame),
    berries: t.berries,
    tonics: t.tonics,
    loot: { ...t.loot },
    light: t.light,
  };
}

export function stageCleared(ctx: GameCtx, result: StageResult): void {
  runFlow(ctx).stageCleared(result);
}

/** A keeper is still to befriend on this, the region's last stage (see `flow.creatureWaits`). */
export function creatureWaits(ctx: GameCtx): boolean {
  return ctx.flow.creatureWaits();
}

/**
 * A region already freed is being walked again: its keeper is home and its ring was carried
 * there long ago, so nothing here may say the ring breaks, is taken, or the region wakes.
 */
export function walkedAgain(ctx: GameCtx, destination: DestinationId): boolean {
  return destination !== 'ringworks' && isFreed(ctx.save.get().progress, destination);
}

/**
 * The Warden fell with a keeper to befriend: the stage is banked and the befriending follows on
 * the same ground (see `flow.wardenFell`). False when the scene should walk on as before.
 */
export function wardenFell(ctx: GameCtx, result: StageResult): boolean {
  return ctx.flow.wardenFell(result);
}

export function fall(ctx: GameCtx, result: StageResult): void {
  runFlow(ctx).fall(result);
}

/**
 * The berries in the pack when the meadow opens: what the last stage left, or the kit's before
 * any stage. (The meadow's dev route has no run behind it: it gets the campaign kit's, as a
 * stage's dev route does; `&kit=save` keeps the saved pack.)
 */
export function packBerries(ctx: GameCtx, destination: DestinationId): number {
  const flow = runFlow(ctx);
  let run: ExpeditionRun | null = null;
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(location.search);
    if (q.get('scene') === 'befriend' && q.get('kit') !== 'save') {
      run = { kit: defaultKit(destination), carry: null };
    }
  }
  if (!run && typeof flow.expeditionRun === 'function') run = flow.expeditionRun();
  return Math.max(0, Math.floor(run?.carry?.berries ?? run?.kit?.berries ?? 0));
}

/**
 * The keeper trusts the traveller. The berries offered are passed along (an extra argument
 * today's `finishBefriend()` ignores: see the Requests in the workstream log).
 */
export function finishBefriend(ctx: GameCtx, berriesSpent: number): void {
  (
    ctx.flow as unknown as { finishBefriend(spent?: { berriesSpent: number }): void }
  ).finishBefriend({ berriesSpent });
}
