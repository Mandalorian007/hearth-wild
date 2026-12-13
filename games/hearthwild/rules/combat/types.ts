/**
 * The combat state (contract C3): plain JSON data that exposes everything a scene needs to
 * draw exactly what is true. Positions are px on the stage ground (x right, y down);
 * times are seconds.
 */
import type { HollowKind, TwistId } from '../../content/enemies';
import type { PulseKind, StageDef, StoneSkin } from '../../content/regions';
import type { MoveId, WardenId } from '../../content/wardens';
import type { BlessingId, ElementId, KeeperId, ResourceId, Rng, Tier } from '../types';
import type { FrontState } from './front';
import type { Shape } from './geom';
import type { StrayState } from './stray';

export interface CombatInput {
  /** Move vector; any length (longer than 1 is clamped). */
  moveX: number;
  moveY: number;
  /**
   * Explicit aim direction from the traveller (mouse), or null. It never overrides the
   * auto-target: it only says which way to lean when choosing, and where to swing at nothing.
   */
  aim: { x: number; y: number } | null;
  /** Held or pressed: swings, and continues the combo while held. */
  strike: boolean;
  sidestep: boolean;
  /** Blessing slot pressed this step (0–3), or -1. */
  blessing: number;
  eat: boolean;
  /** Held: gather at a node (a ring fills; full, it picks, and holding on keeps picking); give the ring back. */
  interact: boolean;
}

/** `active` fighting or walking; `ringReturn` Cinder Steps after the fight; `choice` the finale's end. */
export type CombatStatus = 'active' | 'cleared' | 'ringReturn' | 'choice' | 'fell' | 'left';

export interface SlotState {
  blessing: BlessingId;
  tier: Tier;
  dimmed: boolean;
  /** Seconds until it can be cast again (0 = ready), and the full cooldown for the ring sweep. */
  cooldown: number;
  cooldownMax: number;
}

export interface Traveller {
  x: number;
  y: number;
  /** Unit facing vector. */
  fx: number;
  fy: number;
  radius: number;
  moving: boolean;
  flame: number;
  maxFlame: number;
  /** Current swing of the combo: -1 when not swinging, else 0..2. */
  swing: number;
  swingT: number;
  swingDuration: number;
  swingLanded: boolean;
  /**
   * What the next strike will turn to and hit: a Hollow's id, or -1 when nothing is in range
   * (the swing then goes where the traveller faces). Kept up to date every step, so the scene
   * can mark it. While a swing is in the air it is that swing's target.
   */
  target: number;
  /** The step-in of the swing in progress: displacement still to travel toward the target. */
  stepX: number;
  stepY: number;
  /** Which swing a strike would be now (0..2) and how long that stays true. */
  comboNext: number;
  comboWindow: number;
  /** Sidestep: seconds of hop left, direction, and cooldown left / full. */
  sidestepT: number;
  sidestepX: number;
  sidestepY: number;
  sidestepCooldown: number;
  sidestepCooldownMax: number;
  /**
   * A press kept: a blessing slot (or -1) or a sidestep pressed in the middle of a sidestep or a
   * dash, and the seconds it is still kept. It is taken on the first step the traveller is free.
   */
  keptBlessing: number;
  keptSidestep: boolean;
  keptT: number;
  /** Gale Step: seconds of dash left and direction. */
  dashT: number;
  dashX: number;
  dashY: number;
  dashTier: Tier;
  dashHit: number[];
  /** Seconds of invulnerability left (sidestep, dash). */
  invulnerable: number;
  /** Seconds of mercy left after being hurt (also the hurt flash). */
  hurtT: number;
  /** One entry per open slot, in kit order; null is an open empty slot. */
  slots: (SlotState | null)[];
  /** Stone Skin: hits it will still absorb, seconds left, and the tier it was cast at. */
  shieldHits: number;
  shieldT: number;
  shieldTier: Tier;
  /** The keeper echo standing behind the traveller after a cast. */
  echo: KeeperId | null;
  echoT: number;
  berries: number;
  tonics: number;
  /** What `eat` would use right now. */
  nextEat: 'berry' | 'tonic' | null;
  /** Eating: what, and seconds left (cannot strike). */
  eating: 'berry' | 'tonic' | null;
  eatT: number;
  /** Flame still to be restored by what was eaten, and at what rate. */
  regen: number;
  regenRate: number;
  /** Seconds of tonic strike bonus left. */
  tonicT: number;
  /** Statuses: seconds left. */
  rooted: number;
  soaked: number;
  burning: number;
  slowed: number;
  /** True while standing in brambles. */
  inBramble: boolean;
  /** Being shoved: displacement still to travel. */
  pushX: number;
  pushY: number;
  /** Seconds until the next burn tick, and the flame each tick takes. */
  burnTick: number;
  burnPerTick: number;
  /** Hold-to-gather / hold-to-return progress, 0..1, and what it is aimed at. */
  holdProgress: number;
  holdNode: number;
  /** Light and loot collected in this stage. */
  light: number;
  loot: Partial<Record<ResourceId, number>>;
  /** Total flame lost to hits in this stage (for balance reports). */
  damageTaken: number;
}

export type HollowState =
  | 'rising'
  | 'approach'
  | 'circle'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'stagger'
  | 'hesitate'
  | 'channel'
  /** A companion Hollow, or any Hollow once the Warden's ring breaks: stands quiet. */
  | 'still'
  /** A Warden whose ring has broken. */
  | 'kneel'
  /** The Cinder Steps companion once its ring is returned. */
  | 'warmed';

/**
 * Why a Warden's guard opened. `step`: its move ended without touching the traveller.
 * `tired`: nobody answered for a while. The rest are a move turned on the Warden or its guard
 * broken: a lash caught in its own bramble, a wave over its own wick, a chain with a link
 * broken, a shell cracked through, its last wick put out by hand, its own boulder, its
 * companion stilled, its own blow landing on its own Hollow (`caught`).
 */
export type OpenCause =
  | 'step'
  | 'tired'
  | 'snag'
  | 'drown'
  | 'link'
  | 'shell'
  | 'wick'
  | 'boulder'
  | 'companion'
  | 'caught';

export interface BossState {
  warden: WardenId;
  /** Phase index and how many there are. */
  phase: number;
  phases: number;
  /** The ring this phase spends (the Ringwright), or the Warden's own element. */
  ring: ElementId | null;
  /** Rings already cracked and turned warm (the Ringwright). */
  ringsBroken: ElementId[];
  /** The move in progress, its step, and time until the next step. */
  move: MoveId | null;
  moveIndex: number;
  step: number;
  stepT: number;
  /** Stone shell layers left (0 = none) and the most it can have; seconds until it may be raised. */
  shell: number;
  shellMax: number;
  shellWait: number;
  /** The direction (radians) a multi-part move was aimed along when it began. */
  aim: number;
  /** Summons spent in this fight (each kind has a total: no fight has endless adds). */
  wicks: number;
  flitCalls: number;
  /**
   * Seconds in which no move may begin: while its opening line or a round-change line is being
   * read, and a breath after. Absent on a state made before this rule: read as none.
   */
  quiet?: number;
  /**
   * The duel (D-049): the guard is closed, and nothing hurts it, unless `openFor` is above 0
   * or the Warden reels. `openMax` is how long this opening was when it began.
   */
  openFor: number;
  openMax: number;
  /** Strikes land this much harder for this opening (1 = as usual; a snag gives more). */
  bonus: number;
  /** Moves in a row that earned no opening (it tires at `WardenDef.tireAfter`). */
  unanswered: number;
  /** The move in progress touched the traveller: it earns no opening. */
  moveHurt: boolean;
  /** The move in progress was turned on the Warden, and how; else null. */
  turned: OpenCause | null;
  /** Intro moves of this phase already shown, and whether the move in progress is one. */
  intro: number;
  introMove: boolean;
  /** The Flits the chain being wound up runs through. */
  links: number[];
  /** Hedges grown so far (the first leaves its gap on the side away from the Warden). */
  hedges: number;
  /** Lines: when `hit` was last said, the phase `opened` was last said in, whether `low` was. */
  saidHit: number;
  saidOpened: number;
  saidLow: boolean;
}

export interface Hollow {
  id: number;
  kind: HollowKind | 'warden';
  /** A big Stalker whose attack is a long charge down a frost lane (`CHARGER`). */
  charger?: boolean;
  /** Which encounter it belongs to. */
  encounter: number;
  x: number;
  y: number;
  fx: number;
  fy: number;
  radius: number;
  /** hp; for a Warden this is the guard bar. */
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  state: HollowState;
  /** Seconds in this state, and how long it lasts (0 = open-ended). */
  stateT: number;
  stateDuration: number;
  /** Seconds until it may attack again; which way it circles. */
  pause: number;
  spin: number;
  /** Lunge / hop in progress: where it ends. */
  toX: number;
  toY: number;
  fromX: number;
  fromY: number;
  /** Statuses: seconds left. */
  rooted: number;
  soaked: number;
  burning: number;
  burnTick: number;
  slowed: number;
  /** Frost-shielded by a Wick: cannot be hurt. */
  shielded: boolean;
  /** Shalefall plating not yet cracked. */
  plated: boolean;
  /** Being pushed: displacement still to travel. */
  pushX: number;
  pushY: number;
  /** Swings of the current combo that have landed on it (a Brute reels at 3). */
  comboHits: number;
  /** Size factor for drawing (companions are larger). */
  scale: number;
  /** A Warden's companion Hollow: cannot be broken, only stilled (it stays down for the fight). */
  companion: boolean;
  /** Which keeper's kin a companion is (drawn as that species, hollowed). */
  kin: KeeperId | null;
  /** The last Warden phase in which a hesitating companion flinched. */
  hesitated: number;
  /** A companion carrying its Warden's cold wick: the guard is shielded while it stands. */
  carries: boolean;
  boss: BossState | null;
  /** Set the moment it is broken; broken Hollows are removed before the step returns. */
  broken: boolean;
}

export type AttackId =
  | 'lunge'
  | 'charge'
  | 'peck'
  | 'shard'
  | 'slam'
  | 'gust'
  | 'discharge'
  | 'wardenDash'
  | 'rootPatch'
  | 'lash'
  | 'wave'
  | 'wardenSlam'
  | 'boulder'
  | 'flameCone'
  | 'ember'
  | 'chain'
  | 'bolt';

export type TelegraphEffect = 'none' | 'root' | 'wave' | 'burn' | 'gust';

export interface Telegraph {
  id: number;
  attack: AttackId;
  /** The Hollows it belongs to; it is cancelled if any of them is broken or reels. */
  owners: number[];
  /** Exactly the area that will be hit. */
  shape: Shape;
  /** Seconds elapsed (negative = not yet showing) and the fill time. progress = t / duration. */
  t: number;
  duration: number;
  damage: number;
  heavy: boolean;
  effect: TelegraphEffect;
  /** When it lands, the first owner travels to (carryX, carryY): lunges, hops and dashes. */
  carries: boolean;
  carryX: number;
  carryY: number;
  /** Part of a move whose parts all show at once: which lands first, second, third (1..3). */
  order?: number;
  /** A lash that will catch in this bramble of the Warden's own (a hazard id). */
  turn?: number;
}

/** A lobbed thing in the air: purely for drawing; the telegraph it belongs to does the hitting. */
export interface Projectile {
  id: number;
  telegraph: number;
  kind: 'shard' | 'boulder' | 'ember';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  duration: number;
}

export type HazardKind = 'bramble' | 'puddle' | 'thorns' | 'burning' | 'gale';

export interface Hazard {
  id: number;
  kind: HazardKind;
  shape: Shape;
  /** Seconds until it takes effect (it shows, but is not yet armed). */
  armIn: number;
  /** Seconds left; -1 = part of the stage. */
  ttl: number;
  /** Per-tick damage (burning), and seconds until the next tick. */
  damage: number;
  tick: number;
  /** Thorns: seconds they hold whoever steps in (the patch is spent when it does). */
  hold: number;
  /** Gale Step's gale is yours: it slows Hollows, not you. */
  friendly: boolean;
  /** A Warden's own bramble (the Hollow id): its lash snags in it. */
  owner?: number;
}

/** A blessing's visible effect on the ground: its shape is what it touches. */
export interface Effect {
  id: number;
  blessing: BlessingId;
  tier: Tier;
  shape: Shape;
  t: number;
  duration: number;
  /** Chain Spark: the bolt's path as x, y pairs. */
  points: number[];
  /** Hollows already touched (a wave touches each once). */
  hit: number[];
}

export interface EncounterState {
  state: 'waiting' | 'active' | 'cleared';
  wave: number;
  /** True when the Hollows came hunting rather than being walked into. */
  hunted: boolean;
}

export interface NodeState {
  x: number;
  y: number;
  resource: ResourceId;
  amount: number;
  taken: boolean;
}

/** A wall as the fight sees it: a stage wall, or a gate (which stops being solid when it opens). */
export interface WallState {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Index into `gates`, or -1 for a wall of the stage. */
  gate: number;
  solid: boolean;
}

export interface StoneState {
  lit: boolean;
  /** Stage time it was lit at (-1: not yet; 0: lit from the start). */
  litAt: number;
}

export interface GateState {
  /** 0 shut … 1 open. It stops being solid at 1. */
  open: number;
  opening: boolean;
}

export type PulsePhase = 'idle' | 'warn' | 'on';

export interface PulseState {
  phase: PulsePhase;
  /** 0..1 through the current phase. */
  u: number;
  /** Stopped for good (a stone was lit). */
  stopped: boolean;
  /** Two numbers a skin may keep (a kiln's angle, a count). */
  a: number;
  b: number;
}

export type ObjectiveId =
  | 'followPath'
  | 'lightWay'
  | 'breakHollows'
  | 'snuffWick'
  | 'breakWarden'
  | 'breakRingwright'
  | 'returnRing'
  | 'wayOpen'
  | 'choice'
  | 'fell';

export interface Objective {
  id: ObjectiveId;
  /** Hollows left to break in the encounter. */
  left: number;
  warden: WardenId | null;
  /** `lightWay`: stones lit, and stones in all, of the gate in the way. */
  lit: number;
  of: number;
}

export type DamageSource = 'strike' | BlessingId | 'burning';

export type CombatEvent =
  | { type: 'strike'; step: number }
  /** A swing that touched nothing at all. */
  | { type: 'whiff'; step: number }
  | { type: 'sidestep' }
  | {
      type: 'hit';
      id: number;
      x: number;
      y: number;
      amount: number;
      source: DamageSource;
      heavy: boolean;
    }
  | { type: 'shielded'; id: number; x: number; y: number }
  | { type: 'broken'; id: number; kind: HollowKind; x: number; y: number }
  | { type: 'lightReturned'; x: number; y: number; flame: number; light: number }
  | { type: 'spawn'; id: number; kind: Hollow['kind']; x: number; y: number }
  | { type: 'telegraphStart'; id: number; attack: AttackId; heavy: boolean }
  | { type: 'telegraphLand'; id: number; attack: AttackId; hit: boolean }
  | { type: 'telegraphCancel'; id: number }
  | { type: 'blessingCast'; slot: number; blessing: BlessingId; tier: Tier; keeper: KeeperId }
  | { type: 'hurt'; amount: number; source: AttackId | 'burning'; x: number; y: number }
  | { type: 'evaded'; attack: AttackId }
  | { type: 'shieldAbsorb'; left: number }
  | { type: 'shieldCracked' }
  | { type: 'shieldFaded' }
  | { type: 'status'; target: number | 'traveller'; status: StatusId; seconds: number }
  | { type: 'ate'; food: 'berry' | 'tonic' }
  | { type: 'stagger'; id: number }
  | { type: 'plateCracked'; id: number }
  | { type: 'hesitate'; id: number }
  | { type: 'encounterStart'; index: number; hunted: boolean }
  | { type: 'waveStart'; index: number; wave: number }
  | { type: 'encounterCleared'; index: number }
  | { type: 'hazard'; id: number; kind: HazardKind }
  | { type: 'gathered'; node: number; resource: ResourceId; amount: number }
  | { type: 'wardenPhase'; warden: WardenId; phase: number; phases: number }
  | { type: 'ringBroken'; warden: WardenId; element: ElementId }
  | { type: 'shellUp'; id: number; layers: number }
  | { type: 'shellCrack'; id: number; left: number }
  | { type: 'shellBroken'; id: number }
  | { type: 'companionStilled'; id: number }
  /** A Warden's own blow landed on its Hollow and threw it down (it gets up again). */
  | { type: 'companionCaught'; id: number; x: number; y: number; attack: AttackId }
  /** A round begins and the Warden calls its stilled Hollow back up. */
  | { type: 'companionCalled'; id: number; carries: boolean }
  /** A blessing of the ring's own element, cast in that ring's opening, cracked it at once. */
  | { type: 'ringAnswered'; warden: WardenId; element: ElementId }
  | { type: 'wardenBroken'; warden: WardenId; x: number; y: number }
  /** A blow met a closed guard (or a companion that is held back): it did nothing. */
  | { type: 'wardenKnock'; id: number; x: number; y: number }
  /** The guard opened, for how long, and why. */
  | { type: 'wardenOpened'; id: number; x: number; y: number; seconds: number; cause: OpenCause }
  | { type: 'wardenClosed'; id: number }
  | { type: 'ringReturned'; id: number }
  | { type: 'choice' }
  | { type: 'say'; id: string; warden: WardenId }
  | { type: 'hint'; id: string }
  | { type: 'stoneLit'; stone: number; skin: StoneSkin; x: number; y: number }
  | { type: 'gateOpening'; gate: number; x: number; y: number }
  | { type: 'gateOpened'; gate: number; x: number; y: number }
  | { type: 'pulseWarn'; pulse: number; kind: PulseKind }
  | { type: 'pulseLand'; pulse: number; kind: PulseKind; hit: boolean }
  /** The cold of the murk reached the flame (once each time it does). */
  | { type: 'chilled' }
  /** Slices B and C: what a front or a stray did, by name (their files say which names). */
  | { type: 'front'; what: string; x: number; y: number }
  | { type: 'stray'; what: string; x: number; y: number }
  | { type: 'stageCleared' }
  | { type: 'exitReached' }
  | { type: 'fell' };

export type StatusId = 'rooted' | 'soaked' | 'burning' | 'slowed';

export interface CombatState {
  stage: StageDef;
  twist: TwistId | null;
  /** From the kit: 0 untempered … 4 forge-lit III. */
  staffLevel: number;
  status: CombatStatus;
  /** Seconds simulated. */
  time: number;
  rng: Rng;
  traveller: Traveller;
  hollows: Hollow[];
  telegraphs: Telegraph[];
  projectiles: Projectile[];
  hazards: Hazard[];
  effects: Effect[];
  encounters: EncounterState[];
  nodes: NodeState[];
  hintsShown: boolean[];
  objective: Objective;
  /**
   * True once walking into the exit will leave. False while the stage is uncleared, and when it
   * cleared with the traveller already standing on the exit and nodes still ungathered: then it
   * arms when they step off, or after a few seconds of staying put (`exitWait` counts them).
   */
  exitArmed: boolean;
  exitWait: number;
  /** The gold marker: the next encounter while walking, the exit once cleared, else null. */
  pathMarker: { x: number; y: number } | null;
  /** The one object `pathMarker` points at when it is not null (reused: nothing is allocated). */
  marker: { x: number; y: number };
  /** The stage's walls and gates. `wallVersion` goes up whenever one stops being solid. */
  walls: WallState[];
  wallVersion: number;
  stones: StoneState[];
  gates: GateState[];
  pulses: PulseState[];
  /** The cold of the murk, 0..1: it bites the flame at 1. */
  chill: number;
  /** True while the traveller stands in murk away from any lit stone. */
  inMurk: boolean;
  /** The next point of `stage.route` not yet reached (its length once walked). */
  routeAt: number;
  /** Slice B: the thing that comes down the road behind you (`front.ts`). */
  front: FrontState | null;
  /** Slice C: the frightened small one (`stray.ts`). */
  stray: StrayState | null;
  /** Seconds of quiet left before the next pack comes hunting. */
  restless: number;
  /** Seconds in which no Hollow starts a new attack: a breath after a blow lands on you. */
  respite: number;
  /** Seconds until the next gust (High Draught). */
  gustIn: number;
  /** The Warden on this stage once risen (id into `hollows`), else -1. */
  wardenId: number;
  nextId: number;
  /** Events of the last step. The array is reused: read it before stepping again. */
  events: CombatEvent[];
}
