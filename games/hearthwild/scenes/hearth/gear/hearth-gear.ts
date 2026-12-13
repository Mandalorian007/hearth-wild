/**
 * Gear at the hearth, as the scene sees it (craft-r7): one object the hearth scene calls into,
 * so its own file changes by a line here and there. It owns
 *
 *  - the bench prompt and the start hold (./bench.ts), and the store's workbench spot;
 *  - the "being made" chip (./chip.ts);
 *  - what the objective chip says about gear (./goal.ts), and the opening's staff step;
 *  - the reveal of finished gear and of a keeper come home, held for a safe moment.
 *
 * Nothing here allocates per frame: `atBench`, `addSpot` and `tick` reuse what they hold.
 */
import { BUILDING_DEFS } from '../../../content/buildings';
import { GEAR_DEFS } from '../../../content/gear';
import { line } from '../../../content/lines';
import { RESOURCE_NAMES } from '../../../content/lines/hearth';
import type { GameCtx } from '../../../game/ctx';
import type { HearthState } from '../../../rules/hearth';
import {
  benchGear,
  buildingOf,
  gearOwed,
  gearProgress,
  markGearShown,
} from '../../../rules/hearth';
import { nextDestination } from '../../../rules/progress';
import {
  BLESSING_OF_KEEPER,
  type BuildingId,
  GEAR,
  type GearId,
  type KeeperId,
} from '../../../rules/types';
import type { Goal } from '../guide';
import { gearMoment, keeperMoment } from '../moments';
import { CELL, nearestNode, SIGN, type Spot } from '../world';
import { addBenchSpot, Bench, type BenchHost, workbenchAt } from './bench';
import { GearChip } from './chip';
import { type GearSay, gearGoal, newGearSay } from './goal';
import { ensureGearStyles } from './styles';
import { benchName, gearWord } from './words';

/** Seconds of quiet at home before something won is shown: never the instant a page closes. */
const REVEAL_AFTER = 0.5;
/** Wood the first staff takes. */
const STAFF_WOOD = GEAR_DEFS.staff[0]?.cost.wood ?? 0;

export interface HearthGearHost {
  state(): HearthState;
  prompt(text: string, kind: string): void;
  hint(text: string): void;
  /** Open the gear panel; `here` is the piece of the bench stood at. */
  openGear(here: GearId | null): void;
  /** A first-time note under the chip. */
  note(id: string): void;
  /** The hearth changed: save soon, redraw the HUD. */
  changed(): void;
}

/** What the chip should say and point at for a gear goal. Reused. */
export interface GearGoalWords {
  text: string;
  count: string;
  /** Where the gold marker goes; `at` false leaves the scene's own. */
  at: boolean;
  x: number;
  y: number;
}

export class HearthGear {
  private readonly bench = new Bench();
  private readonly benchHost: BenchHost;
  private chip: GearChip | null = null;
  private readonly sayNow: GearSay = newGearSay();
  private saidSig = 0;
  private readonly words: GearGoalWords = { text: '', count: '', at: false, x: 0, y: 0 };
  private here: GearId | null = null;
  private revealT = 0;
  private welcome: KeeperId | null = null;
  private firstNote = false;

  constructor(
    private readonly ctx: GameCtx,
    private readonly host: HearthGearHost,
  ) {
    this.benchHost = {
      prompt: (text, kind) => host.prompt(text, kind),
      hint: (text) => host.hint(text),
      openGear: () => host.openGear(this.here),
      // The chip and the bench's own line say it is being made: no toast on top.
      started: () => {
        ctx.sfx('buildKnock');
        host.changed();
      },
    };
  }

  /**
   * A hearth just loaded. One that never kept what was shown (an older save) is taken as seen,
   * so nothing made long ago is revealed again.
   */
  private root: HTMLElement | null = null;
  private wonShown = false;
  /** The look last given to the art module (staff·100 + cloak·10 + pack), or -1. */
  private wornKey = -1;

  adopt(state: HearthState): void {
    state.gearShown ??= { staff: state.gear.staff, cloak: state.gear.cloak, pack: state.gear.pack };
  }

  /** The HUD is up: add the chip to it. */
  attach(root: HTMLElement): void {
    ensureGearStyles();
    this.chip = new GearChip(root);
    this.root = root;
    this.wornKey = -1;
    this.wonShown = false;
  }

  // ── The bench ─────────────────────────────────────────────────────────────────────────

  /** After the world's own spots: the store's workbench. Returns the new count. */
  addSpot(spots: Spot[], n: number): number {
    return addBenchSpot(this.host.state(), spots, n);
  }

  /** One frame at the bench of building `uid`. Returns the hold ring, 0..1. */
  atBench(uid: number, pressed: boolean, held: boolean, dt: number, still: boolean): number {
    const state = this.host.state();
    const b = buildingOf(state, uid);
    if (!b) return 0;
    this.here = benchGear(state, b.kind);
    return this.bench.step(this.benchHost, state, b.kind, pressed, held, dt, still);
  }

  /** The traveller is not at a bench. */
  away(): void {
    this.bench.rest();
  }

  /** The feet of the store's workbench, and the piece lying on it (or null). Reused. */
  workbench(): { x: number; y: number; on: boolean } {
    return workbenchAt(this.host.state());
  }

  /** The piece being made at the store's workbench, or null. */
  onWorkbench(): GearId | null {
    const state = this.host.state();
    const queue = state.gearQueue;
    for (let i = 0; i < queue.length; i++) {
      const job = queue[i]!;
      if (GEAR_DEFS[job.gear][job.toLevel - 1]?.at === 'storeShelf') return job.gear;
    }
    return null;
  }

  // ── The chips ─────────────────────────────────────────────────────────────────────────

  /** At the HUD's cadence. `still`: the clock is not running (the opening). */
  hud(still: boolean): void {
    const state = this.host.state();
    this.chip?.update(state, still);
    this.wear(state);
    // `data-won`: something won is owed and not yet shown (it waits for a safe moment).
    let won = this.welcome !== null;
    for (let i = 0; i < GEAR.length && !won; i++) won = gearOwed(state, GEAR[i]!) >= 0;
    if (won !== this.wonShown && this.root) {
      this.wonShown = won;
      if (won) this.root.dataset.won = '';
      else delete this.root.dataset.won;
    }
  }

  /**
   * The traveller wears what has been handed over (not a piece still owed its moment), here and
   * on every road after: the art module repaints the traveller when a level changed.
   * `data-wearing` on the HUD says it: `staff,cloak,pack`.
   */
  private wear(state: HearthState): void {
    const shown = state.gearShown ?? state.gear;
    const key = shown.staff * 100 + shown.cloak * 10 + shown.pack;
    if (key === this.wornKey) return;
    this.wornKey = key;
    this.ctx.art?.wear(shown.staff, shown.cloak, shown.pack);
    if (this.root) this.root.dataset.wearing = `${shown.staff},${shown.cloak},${shown.pack}`;
  }

  /** The opening's staff step: gather the wood, then bind it at the workbench. */
  staffGoal(): Goal {
    const state = this.host.state();
    const short = STAFF_WOOD - state.stock.wood;
    return short > 0
      ? { step: 'gatherForGear', gear: 'staff', level: 1, res: 'wood', short }
      : { step: 'makeGear', gear: 'staff', level: 1, at: 'storeShelf' };
  }

  /** The opening's staff step is done: the staff is started (or, somehow, already made). */
  staffStarted(): boolean {
    const state = this.host.state();
    return state.gear.staff > 0 || gearProgress(state, 'staff') >= 0;
  }

  /** The guide's goal as gear would have it (see ./goal.ts). At the HUD's cadence. */
  goal(goal: Goal): Goal {
    const p = this.ctx.save.get().progress;
    return gearGoal(
      goal,
      this.host.state(),
      { next: nextDestination(p), freed: p.freed, ended: p.ending !== null },
      this.sayNow,
    );
  }

  /** The words changed since the chip was last written (the step alone may not have). */
  goalChanged(): boolean {
    return this.sayNow.sig !== this.saidSig;
  }

  /**
   * The chip's words for `goal` where gear has its own, else null. `opening`: the first staff,
   * said as a step of the first visit.
   */
  goalWords(goal: Goal, opening: boolean, hx: number, hy: number): GearGoalWords | null {
    const state = this.host.state();
    const w = this.words;
    w.count = '';
    w.at = false;
    const say = this.sayNow;
    this.saidSig = say.sig;
    if (goal.step === 'gatherForGear' && opening) {
      w.text = line('gear.objective.wood');
      w.count = line('tutorial.progress.count', {
        have: Math.min(STAFF_WOOD, state.stock.wood),
        need: STAFF_WOOD,
      });
      const n = nearestNode(state, 'wood', hx, hy);
      if (n) {
        w.at = true;
        w.x = n.x;
        w.y = n.y;
      }
      return w;
    }
    if (goal.step === 'makeGear') {
      w.text = opening
        ? line('gear.objective.bind')
        : line('gear.objective.start', {
            piece: gearWord(goal.gear, goal.level),
            building: benchName(goal.at),
          });
      this.pointAtBench(goal.at, w);
      return w;
    }
    if (say.kind === null) return null;
    const piece = gearWord(say.gear, say.level);
    const res = RESOURCE_NAMES[say.res][1];
    switch (say.kind) {
      case 'road':
        w.text = line('gear.objective.road', { piece });
        this.pointAtSign(w);
        break;
      case 'roadFor':
        w.text = line('gear.objective.roadFor', { piece, res });
        this.pointAtSign(w);
        break;
      case 'freedFor':
        w.text = line('gear.objective.freedFor', { piece, res });
        this.pointAtSign(w);
        break;
      case 'restFor':
        w.text = line('gear.objective.restFor', { piece, res });
        w.at = true;
        w.x = 0;
        w.y = 0;
        break;
      case 'waitsOn':
        w.text = line(`gear.objective.waitsOn.${say.res}`, { piece });
        break;
      case 'allDone':
        w.text = line('gear.objective.allDone');
        break;
    }
    return w;
  }

  private pointAtSign(w: GearGoalWords): void {
    w.at = true;
    w.x = SIGN.x;
    w.y = SIGN.y;
  }

  /** The marker stands where the prompt is: at the workbench for the store, else the bench. */
  private pointAtBench(at: BuildingId, w: GearGoalWords): void {
    const state = this.host.state();
    if (at === 'storeShelf') {
      const bench = workbenchAt(state);
      if (!bench.on) return;
      w.at = true;
      w.x = bench.x;
      w.y = bench.y + 24;
      return;
    }
    const buildings = state.buildings;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i]!;
      if (b.kind !== at || !b.built) continue;
      const def = BUILDING_DEFS[at];
      w.at = true;
      w.x = (b.x + def.w / 2) * CELL;
      w.y = (b.y + def.h) * CELL;
      return;
    }
  }

  // ── Things won ────────────────────────────────────────────────────────────────────────

  /** The homecoming page says this keeper came home: welcome it once the hearth is in view. */
  cameHome(keeper: KeeperId | null): void {
    if (keeper) this.welcome = keeper;
    this.revealT = 0;
  }

  /**
   * Once a frame at home. `safe`: the traveller is free and nothing threatens (no panel, no
   * Hollow, not the opening, no plan in hand). Shows what is owed after a short quiet: the
   * keeper come home, then each finished piece. They queue (ui/moment.ts).
   */
  tick(dt: number, safe: boolean): void {
    if (!safe) {
      this.revealT = 0;
      return;
    }
    const state = this.host.state();
    let owed = this.welcome !== null;
    for (let i = 0; i < GEAR.length && !owed; i++) owed = gearOwed(state, GEAR[i]!) >= 0;
    if (!owed) return;
    this.revealT += dt;
    if (this.revealT < REVEAL_AFTER) return;
    this.revealT = 0;
    // A hold just begun at the bench is not a tap when the moment breaks it off.
    this.bench.rest();
    if (this.welcome) {
      const keeper = this.welcome;
      this.welcome = null;
      void keeperMoment(this.ctx, keeper, BLESSING_OF_KEEPER[keeper], state);
    }
    for (let i = 0; i < GEAR.length; i++) {
      const gear = GEAR[i]!;
      const from = gearOwed(state, gear);
      if (from < 0) continue;
      const to = state.gear[gear];
      // The first thing the bench ever made: say, once it is taken, how that came about.
      const first = !this.firstNote && gear === 'staff' && to === 1;
      markGearShown(state, gear);
      const worn = state.gearShown ?? state.gear;
      const shown = gearMoment(this.ctx, gear, from, to, {
        staff: worn.staff,
        cloak: worn.cloak,
        pack: worn.pack,
      });
      if (first) {
        this.firstNote = true;
        void shown.then(() => this.host.note('gear.note.first'));
      }
    }
    this.host.changed();
  }
}
