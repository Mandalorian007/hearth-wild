/**
 * Stage data types and the compact authoring helpers every region file uses. One file per region
 * lives beside this one (`high-draught.ts`, …); `content/regions.ts` gathers them. Data and pure
 * helpers only: the helpers run once, at module load, and are deterministic.
 */
import type { DestinationId, RegionId, ResourceId } from '../../rules/types';
import { REGIONS } from '../../rules/types';
import type { HollowKind } from '../enemies';
import type { WardenId } from '../wardens';

export interface Point {
  x: number;
  y: number;
}

export interface CircleDef {
  x: number;
  y: number;
  r: number;
}

/** An axis-aligned strip of brambles: slows the traveller to a crawl; a dash clears it. */
export interface BrambleDef {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpawnDef {
  kind: HollowKind;
  /** Offset from the encounter centre. */
  dx: number;
  dy: number;
  /** A big Stalker that charges down a long lane (`CHARGER` in `enemies.ts`). */
  charger?: boolean;
}

export interface EncounterDef {
  x: number;
  y: number;
  /** The Hollows rise when the traveller comes this close (or when they come hunting). */
  radius: number;
  /** Each wave rises when the one before is broken. */
  waves: readonly (readonly SpawnDef[])[];
  /** The Warden who stands here with their companion Hollow, if any. */
  warden?: WardenId;
  /**
   * A pack on a side way: it does not count toward "the way is open", never comes hunting, and
   * must be finished only if it was woken (traversal §3.1).
   */
  optional?: boolean;
}

export interface NodeDef {
  x: number;
  y: number;
  resource: ResourceId;
  amount: number;
}

/** A one-time prompt shown when the traveller first comes near. */
export interface HintDef {
  x: number;
  y: number;
  radius: number;
  /** Line id in `content/lines/combat.ts`. */
  id: string;
}

// ---- the shape of the road (docs/design/traversal.md §3, §4.1) ----

/** What the ground beyond the walkable part is. Flits and thrown things cross `drop` and `water`. */
export type EdgeKind = 'drop' | 'hedge' | 'water' | 'scree' | 'terrace' | 'open' | 'works';

/** An axis-aligned rectangle nothing walks into (also used for murk and for board decking). */
export interface WallDef {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A signpost at a fork: one board per way, pointing along (dx, dy). */
export interface ForkDef {
  x: number;
  y: number;
  ways: readonly { spots: number; packs: number; dx: number; dy: number }[];
}

export type StoneSkin = 'seed' | 'marsh' | 'field' | 'ring' | 'kilnPlate' | 'rod';

/** A waystone: hold Use beside it to light it. Lit, it stays lit and casts warm light. */
export interface StoneDef {
  id: string;
  x: number;
  y: number;
  skin: StoneSkin;
  /** Lit at the start. */
  lit?: boolean;
  /** For an ordered gate. */
  order?: 1 | 2 | 3;
  /** Lighting it stops this pulse for good. */
  pulse?: string;
}

/** A wall that opens when all its stones are lit. */
export interface GateDef {
  id: string;
  wall: WallDef;
  stones: readonly string[];
  inOrder?: boolean;
}

export type PulseKind = 'wind' | 'wave' | 'stone' | 'vent' | 'kiln' | 'bolt';

/** The same three shapes as `rules/combat/geom.ts` (content may not import it). */
export type PulseShape =
  | { kind: 'circle'; x: number; y: number; r: number }
  | { kind: 'band'; x: number; y: number; dx: number; dy: number; len: number; half: number }
  | { kind: 'cone'; x: number; y: number; dir: number; half: number; r: number };

/** Ground that does something on a beat. Its phase is a pure function of stage time. */
export interface PulseDef {
  id: string;
  kind: PulseKind;
  shape: PulseShape;
  /** Seconds from one warn to the next; the warn starts at `offset` into each period. */
  period: number;
  offset: number;
  warn: number;
  on: number;
  /** Kiln: radians a second. */
  turn?: number;
}

/** Slice B (Shalefall): something comes down the road behind you. Not built yet. */
export interface FrontDef {
  triggerX: number;
  fromX: number;
  toX: number;
  delay: number;
  speed: number;
  damage: number;
  carry: number;
  maxCatches: number;
}

/** Slice C (Stormfield): a frightened small creature. Not built yet. */
export interface StrayDef {
  x: number;
  y: number;
  homeStone: string;
  light: number;
}

/** Scenery that stands on the ground and blocks nothing. */
export type PropKind =
  | 'kitePost'
  | 'thorn'
  | 'beanPoles'
  | 'coldFrame'
  | 'mooring'
  | 'log'
  | 'cairn'
  | 'cart'
  | 'lintel'
  | 'peel'
  | 'ashHeap';
export interface PropDef {
  kind: PropKind;
  x: number;
  y: number;
}

export interface StageDef {
  /** `<destination>-<n>`, n from 1. */
  id: string;
  destination: DestinationId;
  /** 0-based position in the destination's stage list. */
  index: number;
  ground: 'glade' | 'warden' | 'finale';
  width: number;
  height: number;
  start: Point;
  /** Where the way on opens once the stage is cleared. */
  exit: Point;
  obstacles: readonly CircleDef[];
  brambles: readonly BrambleDef[];
  puddles: readonly CircleDef[];
  encounters: readonly EncounterDef[];
  nodes: readonly NodeDef[];
  hints: readonly HintDef[];
  /** Most Hollows that may wind up an attack at once. */
  maxAttackers: number;
  /** Seconds of quiet before the next pack comes hunting for the lantern's warmth. */
  restless: number;
  // Everything below is optional: a stage with none of it plays as an open field.
  /** A short name for the stage (the log and the tests use it; never shown). */
  name?: string;
  edge?: EdgeKind;
  /** Nothing walks into these. */
  walls?: readonly WallDef[];
  /** The main way, start to exit. The gold marker stands at the next point not yet reached. */
  route?: readonly Point[];
  forks?: readonly ForkDef[];
  stones?: readonly StoneDef[];
  gates?: readonly GateDef[];
  /** Dark stretches where the cold bites away from a lit stone. */
  murk?: readonly WallDef[];
  pulses?: readonly PulseDef[];
  props?: readonly PropDef[];
  /** Board decking drawn over the ground (causeways). Picture only. */
  boards?: readonly WallDef[];
  front?: FrontDef;
  stray?: StrayDef;
  /** 'reach': the way opens when the traveller gets there (slice B). Default 'clear'. */
  goal?: 'clear' | 'reach';
}

// ---- compact authoring helpers ----

const KIND_OF: Record<string, HollowKind> = {
  s: 'stalker',
  f: 'flit',
  p: 'spitter',
  b: 'brute',
  w: 'wick',
};
const RING_OF: Record<HollowKind, number> = {
  stalker: 190,
  flit: 130,
  spitter: 320,
  brute: 170,
  wick: 40,
};

const CHARGER_RING = 330;

/** `'s s f'` → spawns fanned out on the far side of the encounter centre. */
function wave(spec: string): SpawnDef[] {
  const tokens = spec.split(' ');
  const kinds = tokens.map((c) => KIND_OF[c.toLowerCase()]!);
  const fan = kinds.filter((k) => k !== 'wick').length;
  let i = 0;
  return kinds.map((kind, n): SpawnDef => {
    if (kind === 'wick') return { kind, dx: RING_OF.wick, dy: 0 };
    const a = fan === 1 ? 0 : -1.4 + (2.8 * i) / (fan - 1);
    i += 1;
    // `S`: the charger, which rises well back so its lane has room to be read.
    const charger = tokens[n] === 'S';
    const r = charger ? CHARGER_RING : RING_OF[kind];
    const at = { kind, dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r) };
    return charger ? { ...at, charger } : at;
  });
}

/** A pack at (x, y): each string is a wave (`s` stalker, `f` flit, `p` spitter, `b` brute, `w` wick). */
export function enc(x: number, y: number, ...waves: string[]): EncounterDef {
  return { x, y, radius: 470, waves: waves.map(wave) };
}

/** A pack on a side way (see `EncounterDef.optional`). */
export function sideEnc(x: number, y: number, ...waves: string[]): EncounterDef {
  return { ...enc(x, y, ...waves), optional: true };
}

export function wardenEnc(x: number, y: number, warden: WardenId): EncounterDef {
  return { x, y, radius: 560, waves: [[]], warden };
}

/** A rectangle from its left, top, right and bottom. */
export function box(x0: number, y0: number, x1: number, y1: number): WallDef {
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The beat of a wind lane (traversal §3.2): 0.8 s of warning, 2.0 s of blow, 1.7 s of lull. */
export const WIND_BEAT = { period: 4.5, warn: 0.8, on: 2.0 } as const;

/** A wind lane from (x, y) blowing along (dx, dy) for `len`, `half` wide each side. */
export function lane(
  id: string,
  x: number,
  y: number,
  dx: number,
  dy: number,
  len: number,
  half: number,
  offset = 0,
): PulseDef {
  return {
    id,
    kind: 'wind',
    shape: { kind: 'band', x, y, dx, dy, len, half },
    ...WIND_BEAT,
    offset,
  };
}

/** The beat of the lock's wave (traversal §3.5): every 8 s, 1 s of warning. */
export const WAVE_BEAT = { period: 8, warn: 1, on: 0.6 } as const;

/** One band of the lock's wave: from (x, y) rolling along +x for `len`, `half` wide each side. */
export function swell(
  id: string,
  x: number,
  y: number,
  len: number,
  half: number,
  offset = 0,
): PulseDef {
  return {
    id,
    kind: 'wave',
    shape: { kind: 'band', x, y, dx: 1, dy: 0, len, half },
    ...WAVE_BEAT,
    offset,
  };
}

/**
 * Walls from the open ground: everything of the stage that no `open` rectangle covers, as a few
 * large rectangles. Roads and rooms are what an author thinks in; the walls are what is left.
 */
export function carve(width: number, height: number, open: readonly WallDef[]): WallDef[] {
  const cuts = (lo: number, hi: number, at: (o: WallDef) => [number, number]): number[] => {
    const set = new Set<number>([lo, hi]);
    for (const o of open) for (const v of at(o)) if (v > lo && v < hi) set.add(v);
    return [...set].sort((a, b) => a - b);
  };
  const xs = cuts(0, width, (o) => [o.x, o.x + o.w]);
  const ys = cuts(0, height, (o) => [o.y, o.y + o.h]);
  const solid = (i: number, j: number): boolean => {
    const cx = (xs[i]! + xs[i + 1]!) / 2;
    const cy = (ys[j]! + ys[j + 1]!) / 2;
    return !open.some((o) => cx > o.x && cx < o.x + o.w && cy > o.y && cy < o.y + o.h);
  };
  // Runs along each row, then runs of equal span stacked down the rows.
  const rows: WallDef[][] = [];
  for (let j = 0; j < ys.length - 1; j++) {
    const row: WallDef[] = [];
    for (let i = 0; i < xs.length - 1; i++) {
      if (!solid(i, j)) continue;
      let k = i;
      while (k + 1 < xs.length - 1 && solid(k + 1, j)) k += 1;
      row.push({ x: xs[i]!, y: ys[j]!, w: xs[k + 1]! - xs[i]!, h: ys[j + 1]! - ys[j]! });
      i = k;
    }
    rows.push(row);
  }
  const out: WallDef[] = [];
  for (let j = 0; j < rows.length; j++) {
    for (const r of rows[j]!) {
      const up = out.find((o) => o.x === r.x && o.w === r.w && o.y + o.h === r.y);
      if (up) up.h += r.h;
      else out.push({ ...r });
    }
  }
  return out;
}

/** Small deterministic scatter for rocks (not the game RNG: this is authoring). */
function scatter(
  seed: number,
  count: number,
  width: number,
  height: number,
  keepOut: readonly CircleDef[],
  size: readonly [number, number],
): CircleDef[] {
  let s = (seed * 2654435761) >>> 0;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
  const out: CircleDef[] = [];
  for (let tries = 0; out.length < count && tries < 400; tries++) {
    const r = Math.round(size[0] + (size[1] - size[0]) * rnd());
    const x = Math.round(160 + (width - 320) * rnd());
    const y = Math.round(160 + (height - 320) * rnd());
    const clash = [...keepOut, ...out].some((c) => Math.hypot(c.x - x, c.y - y) < c.r + r + 70);
    if (!clash) out.push({ x, y, r });
  }
  return out;
}

/** One gather node: what it holds and how much. */
export type NodeYield = readonly [resource: ResourceId, amount: number];

export interface StageSpec {
  name?: string;
  ground?: StageDef['ground'];
  width?: number;
  height?: number;
  /**
   * A walk-in: this much more ground on the left, before anything. The field (packs, rocks,
   * brambles, puddles, hints) is authored as if it began at 0 and is moved right by this, so the
   * fights stay as they were tuned and nothing waits at the door. `spots`, `start` and `exit`
   * are in final coordinates.
   */
  lead?: number;
  /** Default: the middle of the left edge. */
  start?: Point;
  /** Default: the middle of the right edge. */
  exit?: Point;
  encounters: EncounterDef[];
  /** The stage's gather nodes, in order (see `REGION_NODES`). */
  loot: readonly NodeYield[] | null;
  /**
   * Where the nodes lie, in `loot` order: on the way, in a side pocket, at the end of a side
   * way. Every glade authors them. (A Warden's ground still scatters its own: that lane's call.)
   */
  spots?: readonly Point[];
  brambles?: BrambleDef[];
  puddles?: CircleDef[];
  hints?: HintDef[];
  maxAttackers: number;
  /** How many rocks to scatter (default 7 on an open field, 0 on a stage with walls). */
  rocks?: number;
  /** Rocks placed by hand, as well as the scattered ones. */
  rockAt?: readonly CircleDef[];
  restless?: number;
  edge?: EdgeKind;
  /** The walkable ground as rectangles; the walls are everything else (`carve`). */
  open?: readonly WallDef[];
  route?: readonly Point[];
  forks?: readonly ForkDef[];
  stones?: readonly StoneDef[];
  gates?: readonly GateDef[];
  murk?: readonly WallDef[];
  pulses?: readonly PulseDef[];
  props?: readonly PropDef[];
  boards?: readonly WallDef[];
  /** Slice B: what comes down the road behind (`rules/combat/front.ts`). */
  front?: FrontDef;
  /** Slice C: the stray (`rules/combat/stray.ts`). */
  stray?: StrayDef;
  goal?: StageDef['goal'];
}

const ROAD: readonly DestinationId[] = [...REGIONS, 'ringworks'];

/**
 * Build a stage. Rocks are scattered from a seed that is the stage's place on the road (so no
 * stage's rocks move when another region's file changes); nodes lie where `spots` says.
 */
export function stage(destination: DestinationId, index: number, spec: StageSpec): StageDef {
  const lead = spec.lead ?? 0;
  const field = spec.width ?? 3000;
  const width = field + lead;
  const height = spec.height ?? 1700;
  const led = <T extends Point>(at: T): T => (lead === 0 ? at : { ...at, x: at.x + lead });
  const seed = ROAD.indexOf(destination) * 3 + index + 1;
  const start = spec.start ?? { x: 220, y: Math.round(height / 2) };
  const exit = spec.exit ?? { x: width - 180, y: Math.round(height / 2) };
  const brambles = (spec.brambles ?? []).map(led);
  const puddles = (spec.puddles ?? []).map(led);
  const encounters = spec.encounters.map(led);
  const walls = spec.open ? carve(width, height, spec.open) : [];
  const authored: NodeDef[] | null =
    spec.loot && spec.spots
      ? spec.loot.map(([resource, amount], i) => ({ ...spec.spots![i]!, resource, amount }))
      : null;
  const keepOut: CircleDef[] = [
    { ...start, r: 240 },
    { ...exit, r: 200 },
    ...encounters.map((e) => ({ x: e.x, y: e.y, r: e.warden ? 520 : 400 })),
    ...brambles.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: Math.max(b.w, b.h) / 2 })),
    ...puddles,
    ...(authored ?? []).map((n) => ({ x: n.x, y: n.y, r: 110 })),
    ...(spec.route ?? []).map((p) => ({ x: p.x, y: p.y, r: 150 })),
  ];
  const rocks = spec.rocks ?? (walls.length > 0 ? 0 : 7);
  const obstacles = [
    ...(spec.rockAt ?? []),
    ...scatter(
      seed * 7 + 1,
      rocks,
      field,
      height,
      keepOut.map((c) => ({ ...c, x: c.x - lead })),
      [46, 88],
    ).map(led),
  ];
  const nodes: NodeDef[] =
    authored ??
    (spec.loot
      ? scatter(
          seed * 13 + 5,
          spec.loot.length,
          width,
          height,
          [...keepOut, ...obstacles],
          [30, 30],
        ).map((c, i) => ({
          x: c.x,
          y: c.y,
          resource: spec.loot![i]![0],
          amount: spec.loot![i]![1],
        }))
      : []);
  const def: StageDef = {
    id: `${destination}-${index + 1}`,
    destination,
    index,
    ground: spec.ground ?? 'glade',
    width,
    height,
    start,
    exit,
    obstacles,
    brambles,
    puddles,
    encounters,
    nodes,
    hints: (spec.hints ?? []).map(led),
    maxAttackers: spec.maxAttackers,
    restless: spec.restless ?? 22,
  };
  if (spec.name) def.name = spec.name;
  if (spec.edge) def.edge = spec.edge;
  if (walls.length > 0) def.walls = walls;
  if (spec.route) def.route = spec.route;
  if (spec.forks) def.forks = spec.forks;
  if (spec.stones) def.stones = spec.stones;
  if (spec.gates) def.gates = spec.gates;
  if (spec.murk) def.murk = spec.murk;
  if (spec.pulses) def.pulses = spec.pulses;
  if (spec.props) def.props = spec.props;
  if (spec.boards) def.boards = spec.boards;
  if (spec.front) def.front = spec.front;
  if (spec.stray) def.stray = spec.stray;
  if (spec.goal) def.goal = spec.goal;
  return def;
}

/**
 * Where things stand on a Warden's ground: the one place to move them. The Warden's own place
 * (`warden`) is the centre the scene draws its arena around, and the hints and puddles of a
 * Warden's stage are placed from it. (The guards wake from `guards.x - 470`, 130 px after the
 * start at x 220. Moving them on to 1290 was measured in round 8 and left: see
 * docs/workstreams/road-polish-r8.md.)
 */
export const WARDEN_GROUND = {
  width: 2600,
  height: 1600,
  guards: { x: 820, y: 800 },
  warden: { x: 1800, y: 800 },
} as const;

/** A Warden's ground: the guards, then the Warden. Built by the Warden lane. */
export function wardenStage(
  destination: DestinationId,
  index: number,
  warden: WardenId,
  guards: string,
  spec: Partial<StageSpec> & { loot: StageSpec['loot']; maxAttackers: number },
): StageDef {
  return stage(destination, index, {
    ground: 'warden',
    width: WARDEN_GROUND.width,
    height: WARDEN_GROUND.height,
    rocks: 4,
    ...spec,
    encounters: [
      enc(WARDEN_GROUND.guards.x, WARDEN_GROUND.guards.y, guards),
      wardenEnc(WARDEN_GROUND.warden.x, WARDEN_GROUND.warden.y, warden),
    ],
  });
}

/**
 * The one table of what the road hands out (economy). These are the gather nodes of *every*
 * stage of a region (three stages a region), so a region gives three times its row. They are
 * the material the *next* hearth building needs, so its cost is reachable before the keeper
 * that produces it has come home (game-design §5). The stage nodes are built from this and
 * `regionLoot` adds them back up; nothing else states a yield.
 */
export const REGION_NODES: Record<RegionId, readonly NodeYield[]> = {
  // Nest and sawmill (16 wood, 6 stone), with wood left to start the garden bed.
  highDraught: [
    ['wood', 3],
    ['wood', 2],
    ['wood', 2],
    ['stone', 2],
  ],
  // Garden bed, the bound staff and the cloak.
  greenwake: [
    ['fibre', 2],
    ['fibre', 2],
    ['fibre', 2],
    ['wood', 2],
  ],
  // Still.
  lowFens: [
    ['wood', 2],
    ['wood', 2],
    ['stone', 2],
    ['stone', 2],
  ],
  // Quarry, and stone toward the forge.
  shalefall: [
    ['stone', 2],
    ['stone', 2],
    ['stone', 2],
    ['fibre', 2],
  ],
  // Forge (6 ore), ore to smelt, and the first ingots to temper the staff.
  cinderSteps: [
    ['ore', 2],
    ['ore', 2],
    ['ore', 2],
    ['ingots', 2],
  ],
  // Dynamo, mending bench and the last tempering.
  stormfield: [
    ['ingots', 2],
    ['ingots', 2],
    ['ingots', 2],
    ['ore', 2],
  ],
};
