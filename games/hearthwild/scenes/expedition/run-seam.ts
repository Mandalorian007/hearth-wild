/**
 * The expedition run seam (contract C9): what the traveller carries in, and what a stage hands
 * back when it is cleared, when the lantern gutters, and when the traveller walks home early.
 *
 * Journey implements C9 in `game/flow.ts`. Until it has, `flow.expeditionRun` is absent and the
 * flow's `stageCleared`, `fall` and `retreat` take no arguments: this file falls back to the kit
 * the story expects at that destination and still passes the result (an extra argument the
 * current methods ignore), so nothing here changes when journey lands.
 */
import type { PanelHandle } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import * as regions from '../../content/regions';
import type { GameCtx } from '../../game/ctx';
import type { CombatState } from '../../rules/combat';
import type { DestinationId, ExpeditionKit, Stock } from '../../rules/types';
import { confirmPanel } from '../../ui/kit';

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

type Kits = Partial<Record<DestinationId, ExpeditionKit>>;

/**
 * The kit for a stage opened without a run (a dev route, or the flow before journey lands).
 * The table moved while this scene was written: the economy branch replaced `EXPECTED_KIT`
 * (content/regions) with `campaignKits()` (rules/campaign), so both are looked up by name and
 * whichever exists is used. Once journey's `expeditionRun` is in, this is only the dev fallback.
 */
const campaign = import.meta.glob('../../rules/campaign.ts', { eager: true }) as Record<
  string,
  { campaignKits?: () => Kits }
>;
function defaultKit(destination: DestinationId): ExpeditionKit {
  for (const mod of Object.values(campaign)) {
    const kit = mod.campaignKits?.()[destination];
    if (kit) return kit;
  }
  const table = (regions as unknown as { EXPECTED_KIT?: Kits }).EXPECTED_KIT;
  const kit = table?.[destination];
  if (kit) return kit;
  // Neither table: the bare traveller (a lantern and nothing else), so the stage still opens.
  return { maxFlame: 100, staffLevel: 0, loadout: [], berries: 0, tonics: 0 };
}

/** The kit and carry-over for the stage about to start. */
export function openRun(ctx: GameCtx, destination: DestinationId): ExpeditionRun {
  const flow = runFlow(ctx);
  // A stage opened straight from a dev route has no story behind it: give it the kit the
  // campaign expects there (`&kit=save` keeps the saved hearth's kit).
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(location.search);
    if (q.get('scene') === 'expedition' && q.get('kit') !== 'save') {
      return { kit: defaultKit(destination), carry: null };
    }
  }
  if (typeof flow.expeditionRun === 'function') {
    const run = flow.expeditionRun();
    if (run?.kit) return { kit: run.kit, carry: run.carry ?? null };
  }
  return { kit: defaultKit(destination), carry: null };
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

export function fall(ctx: GameCtx, result: StageResult): void {
  runFlow(ctx).fall(result);
}

/**
 * While a stage runs, "Walk home" (the pause panel calls `flow.retreat()`) first asks, then goes
 * home with the stage's result. Returns the function that puts `flow.retreat` back.
 */
export function guardRetreat(ctx: GameCtx, result: () => StageResult): () => void {
  const flow = runFlow(ctx);
  const target = flow as unknown as Record<string, unknown>;
  const own = Object.hasOwn(target, 'retreat');
  const before = target.retreat;
  let asking: PanelHandle | null = null;
  let live = true;
  const guarded = (): void => {
    if (!live || asking?.open) return;
    asking = confirmPanel(ctx, {
      title: line('ui.pause.toHearth'),
      body: line('expedition.retreat.body'),
      yes: line('expedition.retreat.yes'),
      no: line('expedition.retreat.no'),
      onYes: () => {
        restore();
        runFlow(ctx).retreat(result());
      },
    });
    asking.element.setAttribute('data-confirm', 'retreat');
  };
  function restore(): void {
    if (!live) return;
    live = false;
    if (target.retreat !== guarded) return;
    if (own) target.retreat = before;
    else delete target.retreat;
  }
  target.retreat = guarded;
  return restore;
}
