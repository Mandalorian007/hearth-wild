/** Hearth sim state, events and results (contract C2). Plain JSON-serialisable data only. */
import type { HearthLineId, LineParams } from '../../content/lines/hearth';
import type {
  BlessingId,
  BuildingId,
  GearId,
  JobId,
  KeeperId,
  ResourceId,
  Rng,
  Stock,
  Tier,
} from '../types';

export type Phase = 'day' | 'dusk' | 'night';

/** What a keeper is doing right now. */
export type Activity = 'work' | 'raise' | 'craft' | 'supper' | 'sleep' | 'idle';

/** Why a keeper cannot do (one of) its jobs. */
export type BlockReason =
  | 'noBuilding'
  | 'needsOre'
  | 'needsBerries'
  /** The store has no room for anything this job makes. The one reason a making building idles. */
  | 'storeFull'
  | 'nothingToGather'
  /** There is plenty of what the job makes (wood, tonics): the keeper rests, its day done. */
  | 'plenty';

/**
 * Where a keeper is headed, so a scene can walk it there. `uid` is a building uid for
 * 'worksite' | 'store' | 'nest', a wild node id for 'wild', and -1 for 'hearth'.
 * `keeperTargetPos` turns it into world px.
 */
export interface KeeperTarget {
  place: 'worksite' | 'store' | 'nest' | 'hearth' | 'wild';
  uid: number;
}

export interface KeeperState {
  id: KeeperId;
  arrivedDay: number;
  /** Ate at the last supper. False = Hungry: half pace, blessing dimmed. */
  fed: boolean;
  /** Slept in a nest last night. False = Tired: half pace, blessing dimmed. */
  rested: boolean;
  /**
   * Set each dawn: hungry or tired, but a mending bench stands, so its blessing is whole
   * again until it next goes without. Pace and learning stay slowed. Absent in old saves.
   */
  mended?: boolean;
  /** Good work days so far; thresholds give mastery and the blessing's tier. */
  skill: number;
  /** The job it is pinned to, or null for Auto. */
  pin: JobId | null;
  activity: Activity;
  /** The job being worked when `activity` is 'work', else null. */
  job: JobId | null;
  /** Building uid of the worksite / building site / gear bench in use, else -1. */
  site: number;
  target: KeeperTarget;
  /** The most useful thing in the way of its work, if any (shown in the ledger). */
  blocked: BlockReason | null;
  /** The job `blocked` is about. */
  blockedJob: JobId | null;
  /** Progress toward the next unit gathered. */
  acc: number;
  /** Seconds of useful work since dawn. */
  workedToday: number;
  /** Worked through last night; naps in the morning. */
  workedNight: boolean;
}

export interface BuildingState {
  uid: number;
  kind: BuildingId;
  /** Top-left grid cell. */
  x: number;
  y: number;
  level: number;
  /** False while it is still a plan being raised. */
  built: boolean;
  /** True while a paid upgrade is being raised. The building keeps working meanwhile. */
  upgrading: boolean;
  /** Effort put in so far toward `effortOf(building)`. */
  progress: number;
  /** Fractions of the next unit of each output. */
  acc: number[];
  /**
   * Units of each output a Hollow's cold still costs: the next that many made here are lost
   * and never reach the store (`HEARTH.snuffShare`). All zero when the building is warm.
   */
  cold: number[];
  /** Inputs for one unit have been taken from the store (brewing, smelting). */
  batch: boolean;
  /** Dynamo only: nights of lamplight stored. */
  charge: number;
  /** Nest only: who sleeps here. */
  owner: KeeperId | null;
  /** What the plan cost when it was set down (returned if it is taken back). */
  paid: Partial<Stock>;
}

export interface WildNodeState {
  id: number;
  res: ResourceId;
  x: number;
  y: number;
  amount: number;
  max: number;
  regrow: number;
}

export interface GearJob {
  gear: GearId;
  toLevel: number;
  progress: number;
}

export type HollowOutcome = 'light' | 'lamps' | 'watch' | 'snuffed' | 'prowled';

/** A Hollow at the edge of the light tonight, for the scene to show. */
export interface HollowVisit {
  outcome: HollowOutcome;
  /** Building uid it went for, or -1 when it turned back at the edge. */
  target: number;
}

export interface NewsItem {
  id: HearthLineId;
  params: LineParams;
}

/**
 * Running totals that make the books checkable: stock = into − out. `made` is what the
 * buildings put in the store (part of `into`); `snuffed` is what a Hollow's cold cost, which
 * never reached it.
 */
export interface Tally {
  into: Stock;
  out: Stock;
  made: Stock;
  snuffed: Stock;
}

export interface HearthState {
  version: 1;
  rng: Rng;
  /** Day count, from 1. */
  day: number;
  /** Seconds into the day, 0 = dawn. Whole ticks. */
  time: number;
  /** Seconds stepped but not yet ticked. */
  acc: number;
  stock: Stock;
  /** Resources the store has ever held (stock chips show only these). */
  seen: ResourceId[];
  keepers: KeeperState[];
  buildings: BuildingState[];
  nextUid: number;
  nodes: WildNodeState[];
  /** Plans the traveller may place. */
  plans: BuildingId[];
  /** Carried blessings by slot; always `MAX_SLOTS` long. */
  loadout: (BlessingId | null)[];
  gear: Record<GearId, number>;
  gearQueue: GearJob[];
  /**
   * The level of each piece the traveller has been shown (the reveal, D-049.5). A finished
   * piece counts at once; its reveal is owed while this is behind `gear`. Absent on a hearth
   * that has shown nothing yet.
   */
  gearShown?: Record<GearId, number>;
  pack: { berries: number; tonics: number };
  /** Light returned from the blight, in total. */
  light: number;
  /** Cached rank and open slots, so a rise is noticed once. */
  rank: number;
  slots: number;
  /**
   * The level whose light the traveller has watched arrive (the scene's level-up moment). A
   * level won while away is owed until then. Absent in older saves: taken as `rank`.
   */
  rankShown?: number;
  /** Kilnback's kindling, 0..1. */
  kindle: number;
  lampsLit: boolean;
  /** The keeper working tonight's lamp-lit shift, if any. */
  nightShift: KeeperId | null;
  hollow: HollowVisit | null;
  /** Things that are new since `markSeen`. */
  news: NewsItem[];
  /** Events not yet drained by `stepHearth`. */
  events: HearthEvent[];
  tally: Tally;
}

export type HearthEvent =
  | { type: 'dawn'; day: number }
  | { type: 'dusk'; day: number }
  | { type: 'night'; day: number }
  /** `late`: a keeper that went hungry at dusk ate once the store held its supper. */
  | { type: 'ate'; keeper: KeeperId; berries: number; late?: true }
  | { type: 'wentHungry'; keeper: KeeperId }
  | { type: 'sleptRough'; keeper: KeeperId }
  | { type: 'lampsLit' }
  | { type: 'lampsDark'; reason: 'charge' | 'hungry' }
  | { type: 'nightShift'; keeper: KeeperId }
  | {
      type: 'hollow';
      outcome: HollowOutcome;
      /** Building uid, or -1. */
      building: number;
      kind: BuildingId | null;
      /** 'snuffed' only: the goods the cold will cost, the next the building makes. */
      lost: Partial<Stock>;
    }
  /**
   * A picture cue and nothing else: a keeper's work has just put these goods in the store.
   * They are in the stock already; a scene may draw the keeper carrying a bundle in. `from` is
   * the building that made them; `wild` marks goods a keeper picked in the meadow (no `from`).
   * `by` is never 'traveller' now (hands put goods in the store with no event).
   */
  | {
      type: 'hauled';
      by: KeeperId | 'traveller';
      goods: Partial<Stock>;
      from?: number;
      wild?: true;
    }
  | { type: 'built'; uid: number; kind: BuildingId }
  | { type: 'upgraded'; uid: number; kind: BuildingId; level: number }
  /** `keeper` is the piece's maker, or null when the bench made it with nobody needed. */
  | { type: 'gearFinished'; gear: GearId; level: number; keeper: KeeperId | null }
  | { type: 'tierRose'; keeper: KeeperId; blessing: BlessingId; tier: Tier }
  | { type: 'rankRose'; rank: number }
  | { type: 'slotOpened'; slots: number }
  | { type: 'planUnlocked'; plan: BuildingId };

/** An action's answer: ok (with extras), or the line id that says why not. */
export type Ok<T = Record<never, never>> = { ok: true } & T;
export interface No {
  ok: false;
  reason: HearthLineId;
  params: LineParams;
}
export type Result<T = Record<never, never>> = Ok<T> | No;

export type Tone = 'good' | 'care' | 'neutral';

export interface ReportLine {
  id: HearthLineId;
  params: LineParams;
  tone: Tone;
}

export interface HomecomingReport {
  kind: 'away' | 'rest';
  /** Days asked for (0 for a rest). */
  days: number;
  fromDay: number;
  toDay: number;
  /** Net change of the store while away, per resource. */
  delta: Stock;
  lines: ReportLine[];
  /** Everything that happened, in order, for a scene that wants to replay it. */
  events: HearthEvent[];
}

export interface BlessingStatus {
  blessing: BlessingId;
  /** Tier from the keeper's mastery. */
  tier: Tier;
  /** Tier as carried: one lower (never below I) while dimmed. */
  effectiveTier: Tier;
  dimmed: boolean;
  /** Why the keeper is uncared for. Still set when the mending bench keeps the blessing whole. */
  reason: 'hungry' | 'tired' | null;
  /** The keeper is hungry or tired, but the mending bench made the blessing whole at dawn. */
  mended: boolean;
}

export interface LineRef {
  id: HearthLineId;
  params: LineParams;
}

export interface LedgerRow {
  keeper: KeeperId;
  doing: LineRef;
  state: LineRef;
  /** What would fix it, when something is wrong. */
  fix: LineRef | null;
  jobs: readonly JobId[];
  pin: JobId | null;
  blessing: BlessingStatus;
  /** 0..1 toward the next tier (1 at Tier III). */
  skillProgress: number;
}

export interface PlanRow {
  kind: BuildingId;
  /** Building uid when this row is an upgrade of something standing, else -1. */
  upgradeOf: number;
  /** Level this row builds. */
  level: number;
  cost: Partial<Stock>;
  /** What the store holds of each resource in `cost`. */
  have: Partial<Stock>;
  affordable: boolean;
  /** Why it cannot be chosen right now (rank, limit), or null. */
  locked: LineRef | null;
  w: number;
  h: number;
}

export interface GearRow {
  gear: GearId;
  level: number;
  /** The next step, or null at the top. */
  next: {
    level: number;
    cost: Partial<Stock>;
    have: Partial<Stock>;
    affordable: boolean;
    /** Who makes it faster; null when nobody is needed. */
    maker: KeeperId | null;
    at: BuildingId;
    locked: LineRef | null;
    /** What the store still lacks for it, or null when it can pay. */
    short: Partial<Stock> | null;
  } | null;
  /** 0..1 when a step is being made, else null. */
  progress: number | null;
  /** The step being made: when it will be ready and who is at it. Null when none is. */
  making: GearMaking | null;
}

/** When a started piece will be ready, in the words the player is told (never seconds). */
export type GearWhen = 'minute1' | 'minute2' | 'nightfall' | 'morning' | 'tomorrow';

export interface GearMaking {
  /** The level being made. */
  level: number;
  /** The bench it is made at. */
  at: BuildingId;
  /** Whole seconds left at the pace of this moment (the bench, and its maker if at it). */
  seconds: number;
  when: GearWhen;
  /** The maker, when it is at the bench right now; else null (the bench works alone). */
  keeper: KeeperId | null;
}

export interface StockChip {
  res: ResourceId;
  n: number;
  cap: number;
}
