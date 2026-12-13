/**
 * Standing at a bench (craft-r7, D-049.5): what the prompt says, the one-second hold that starts
 * a piece, and the store's own workbench (where it stands, and the spot the traveller uses).
 *
 * Start and leave: the hold pays for the piece and the bench then works alone. There is no
 * labour hold. A tap opens the gear panel from any bench.
 *
 * Hot path: `Bench.step` runs every frame the traveller stands at a bench. It allocates nothing
 * unless what it says has changed (texts are kept by a numeric signature).
 */
import { BUILDING_DEFS } from '../../../content/buildings';
import { BENCH, GEAR_DEFS } from '../../../content/gear';
import { line } from '../../../content/lines';
import { goodsList } from '../../../content/lines/hearth';
import type { HearthState } from '../../../rules/hearth';
import {
  benchGear,
  gearMakerOn,
  gearProgress,
  gearRows,
  gearSecondsLeft,
  gearStartable,
  gearWhen,
  queueUpgrade,
} from '../../../rules/hearth';
import { type BuildingId, GEAR, type GearId, KEEPERS } from '../../../rules/types';
import { CELL, type Spot } from '../world';
import { gearName, gearWord, makingLine, stateLine } from './words';

/** A press let go before this is a tap (it opens the panel); held longer, it is a start. */
const TAP = 0.22;
/** How often the "why not" line is worked out again while the traveller stands there. */
const WHY_EVERY = 0.4;

// ── The store's workbench ───────────────────────────────────────────────────────────────────

/** Where the workbench stands, from the store's cell: to the right of its front, feet on the grass. */
const BENCH_DX = 100;
const BENCH_DY = -28;
export const WORKBENCH_SCALE = 0.8;

const at = { x: 0, y: 0, on: false };

/**
 * The feet of the store's workbench (it moves with the store). `on` is false before the store
 * stands. The returned object is reused.
 */
export function workbenchAt(state: HearthState): { x: number; y: number; on: boolean } {
  at.on = false;
  const buildings = state.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    if (b.kind !== 'storeShelf' || !b.built) continue;
    const def = BUILDING_DEFS.storeShelf;
    at.x = (b.x + def.w / 2) * CELL + BENCH_DX;
    at.y = (b.y + def.h) * CELL + BENCH_DY;
    at.on = true;
    break;
  }
  return at;
}

/** The uid of the built store, or -1. */
function storeUid(state: HearthState): number {
  const buildings = state.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    if (b.kind === 'storeShelf' && b.built) return b.uid;
  }
  return -1;
}

/**
 * Add the workbench to the spots the traveller can use, after the world's own: a `bench` spot
 * whose id is the store's uid. Returns the new count.
 */
export function addBenchSpot(state: HearthState, spots: Spot[], n: number): number {
  const w = workbenchAt(state);
  if (!w.on) return n;
  let s = spots[n];
  if (!s) {
    s = { kind: 'bench', id: -1, x: 0, y: 0, hw: 0, hh: 0, reach: 0, dull: false };
    spots[n] = s;
  }
  s.kind = 'bench';
  s.id = storeUid(state);
  s.x = w.x;
  s.y = w.y - 16;
  s.hw = 44;
  s.hh = 22;
  s.reach = 84;
  s.dull = false;
  return n + 1;
}

// ── The prompt and the hold ─────────────────────────────────────────────────────────────────

export interface BenchHost {
  /** The gold prompt with the Use key; `kind` is what tests and the scene read (`data-prompt`). */
  prompt(text: string, kind: string): void;
  /** The quiet line above the prompt. */
  hint(text: string): void;
  openGear(): void;
  /** A piece was started here: sound, a word, save. */
  started(gear: GearId, level: number): void;
}

export class Bench {
  private holdT = 0;
  private whyT = 0;
  private sig = -1;
  private promptText = '';
  private hintText = '';

  /** The traveller is not at a bench: a hold begun there does not carry over. */
  rest(): void {
    this.holdT = 0;
    this.whyT = 0;
  }

  /**
   * One frame at a bench of kind `kind`. `pressed`/`held`: the Use key this frame. `still`: the
   * hearth's clock is not running (the opening). Returns how full the hold ring is, 0..1.
   */
  step(
    host: BenchHost,
    state: HearthState,
    kind: BuildingId,
    pressed: boolean,
    held: boolean,
    dt: number,
    still: boolean,
  ): number {
    const gear = benchGear(state, kind);
    if (gear === null) {
      this.holdT = 0;
      if (this.sig !== 0) {
        this.sig = 0;
        this.promptText = line('gear.prompt.look');
        this.hintText = '';
      }
      host.prompt(this.promptText, 'bench');
      if (pressed) host.openGear();
      return 0;
    }
    const g = GEAR.indexOf(gear);
    const level = state.gear[gear];

    // Being made here: say who is at it and when it is ready. Nothing to hold.
    if (gearProgress(state, gear) >= 0) {
      this.holdT = 0;
      const maker = still ? null : gearMakerOn(state, gear);
      const when = still ? 9 : whenIndex(state, gear);
      const sig = 1000 + g * 100 + (maker ? KEEPERS.indexOf(maker) + 1 : 0) * 10 + when;
      if (this.sig !== sig) {
        this.sig = sig;
        this.promptText = line('gear.prompt.look');
        this.hintText = line('gear.named', {
          gear: gearName(gear, level + 1),
          text: makingLine(state, gear, still),
        });
      }
      host.prompt(this.promptText, 'bench-making');
      host.hint(this.hintText);
      if (pressed) host.openGear();
      return 0;
    }

    // Can be started: hold for a second. A tap opens the panel.
    if (gearStartable(state, gear)) {
      const sig = 2000 + g * 100 + level;
      if (this.sig !== sig) {
        this.sig = sig;
        this.promptText = line('gear.prompt.start', { piece: gearWord(gear, level + 1) });
        this.hintText = line('gear.hint.cost', {
          goods: goodsList(GEAR_DEFS[gear][level]!.cost),
        });
      }
      host.prompt(this.promptText, 'bench-start');
      host.hint(this.hintText);
      if (held) {
        this.holdT += dt;
        if (this.holdT >= BENCH.startHoldSeconds) {
          this.holdT = 0;
          const r = queueUpgrade(state, gear);
          if (r.ok) host.started(gear, r.level);
          return 0;
        }
      } else {
        const tapped = this.holdT > 0 && this.holdT < TAP;
        this.holdT = 0;
        if (tapped) host.openGear();
      }
      return this.holdT / BENCH.startHoldSeconds;
    }

    // Waiting on something: say what, and offer the panel.
    this.holdT = 0;
    const sig = 3000 + g * 100 + level;
    this.whyT -= dt;
    if (this.sig !== sig || this.whyT <= 0) {
      this.sig = sig;
      this.whyT = WHY_EVERY;
      this.promptText = line('gear.prompt.look');
      let why = '';
      const rows = gearRows(state);
      for (let i = 0; i < rows.length; i++) if (rows[i]!.gear === gear) why = stateLine(rows[i]!);
      this.hintText = why ? line('gear.named', { gear: gearName(gear, level + 1), text: why }) : '';
    }
    host.prompt(this.promptText, 'bench');
    if (this.hintText) host.hint(this.hintText);
    if (pressed) host.openGear();
    return 0;
  }
}

const WHEN = ['minute1', 'minute2', 'nightfall', 'morning', 'tomorrow'] as const;

function whenIndex(state: HearthState, gear: GearId): number {
  return WHEN.indexOf(gearWhen(state, Math.max(0, gearSecondsLeft(state, gear))));
}
