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

// ---- the walk-home question ----
//
// The pause panel's "Walk home" calls `flow.retreat()` at once. While a stage or a meadow is on
// the page that call must ask first, so the scene puts a question in front of it for as long as
// it lives. One wrapper per flow, however many scenes come and go:
//
//   flow.retreat ─▶ wrapper ─▶ the newest scene's question   (a scene is on the page)
//                          └▶ the flow's own retreat          (none is)
//
// The wrapper goes on with the first question and comes off with the last, so the flow is left
// exactly as it was found whatever order scenes enter and exit in.

export interface RetreatQuestion {
  /** The question's words. */
  body: string;
  /** What the scene hands back when the answer is yes (a stage's result; a meadow has none). */
  result?(): StageResult | undefined;
}

interface Asker {
  ask(): void;
}

interface Wrapped {
  /** Whether the flow had `retreat` as its own property (not its class's) before. */
  own: boolean;
  before: unknown;
  wrapper: (result?: StageResult) => void;
  askers: Asker[];
}

const wrapped = new WeakMap<object, Wrapped>();

function wrap(flow: Record<string, unknown>): Wrapped {
  let w = wrapped.get(flow);
  if (w) return w;
  const own = Object.hasOwn(flow, 'retreat');
  const before = flow.retreat;
  const made: Wrapped = {
    own,
    before,
    askers: [],
    wrapper: (result) => {
      const top = made.askers[made.askers.length - 1];
      if (top) top.ask();
      else if (typeof before === 'function') before.call(flow, result);
    },
  };
  w = made;
  flow.retreat = w.wrapper;
  wrapped.set(flow, w);
  return w;
}

function unwrap(flow: Record<string, unknown>, w: Wrapped): void {
  wrapped.delete(flow);
  // Somebody else has replaced `retreat` since: it is theirs now, leave it be.
  if (flow.retreat !== w.wrapper) return;
  if (w.own) flow.retreat = w.before;
  else delete flow.retreat;
}

/**
 * Ask before walking home, for as long as the calling scene lives. Returns `release`: call it
 * from the scene's `exit` (calling it twice is fine). Releasing closes a question still open
 * and takes the wrapper off when no other scene needs it.
 */
export function guardRetreat(ctx: GameCtx, question: RetreatQuestion): () => void {
  const flow = ctx.flow as unknown as Record<string, unknown>;
  const w = wrap(flow);
  let panel: PanelHandle | null = null;
  let live = true;

  const release = (): void => {
    if (!live) return;
    live = false;
    if (panel?.open) panel.close();
    panel = null;
    const i = w.askers.indexOf(asker);
    if (i >= 0) w.askers.splice(i, 1);
    if (w.askers.length === 0) unwrap(flow, w);
  };

  const asker: Asker = {
    ask() {
      if (!live || panel?.open) return;
      panel = confirmPanel(ctx, {
        title: line('ui.pause.toHearth'),
        body: question.body,
        yes: line('expedition.retreat.yes'),
        no: line('expedition.retreat.no'),
        onYes: () => {
          if (!live) return;
          // Straight to the flow's own retreat: no question is asked twice. The guard stays
          // until the scene exits, so a walk home that does not happen leaves it in place.
          if (typeof w.before === 'function') w.before.call(flow, question.result?.());
        },
      });
      panel.element.setAttribute('data-confirm', 'retreat');
    },
  };
  w.askers.push(asker);
  return release;
}
