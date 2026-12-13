/**
 * The hearth meadow as geometry (hearth-scene): where things stand, what the traveller can
 * reach, what is in the way, and how the day reads in the sky. Pure TypeScript over the hearth
 * rules and content, so it runs in Node and is unit tested; the scene draws what this says.
 *
 * World px, hearthstone at the origin, y down. The placement grid is `GRID` (content/hearth).
 */
import { TRAVELLER } from '../../content/blessings';
import { BUILDING_DEFS } from '../../content/buildings';
import { HOLLOW_DEFS } from '../../content/enemies';
import { GATHER } from '../../content/gather';
import { GRID, HEARTH } from '../../content/hearth';
import { JOB_DEFS } from '../../content/keepers';
import {
  type BuildingState,
  buildingOf,
  craftAt,
  dayFraction,
  type HearthState,
  type KeeperState,
  underWork,
  warmRadius,
} from '../../rules/hearth';
import {
  type BuildingId,
  JOBS_OF_KEEPER,
  KEEPERS,
  type KeeperId,
  type ResourceId,
} from '../../rules/types';

export const CELL = GRID.cell;

/** The meadow the grid covers. */
export const MEADOW = {
  x0: GRID.minX * CELL,
  y0: GRID.minY * CELL,
  x1: (GRID.maxX + 1) * CELL,
  y1: (GRID.maxY + 1) * CELL,
} as const;

/** The road leaves the meadow to the south; the sign stands on it, off the grid. */
export const SIGN = { x: 0, y: MEADOW.y1 + 120 } as const;

/** Half the width of the road stub below the meadow, world px. */
const ROAD_HALF = 260;

/** Where the traveller may walk: the meadow and the stub of road down to the sign. */
export const WALK = {
  x0: MEADOW.x0 + 40,
  y0: MEADOW.y0 + 70,
  x1: MEADOW.x1 - 40,
  y1: SIGN.y + 90,
} as const;

export const HERO_RADIUS = TRAVELLER.radius;
const STONE_RADIUS = 66;
/** A wild node's solid part: a box about its sprite, which stands on the cell's lower half. */
const NODE_BOX = { hw: 46, up: 26, down: 40 } as const;
const SIGN_RADIUS = 22;

export interface Vec {
  x: number;
  y: number;
}

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A building's footprint in world px. */
export function footprint(b: { kind: BuildingId; x: number; y: number }, out: Rect): Rect {
  const def = BUILDING_DEFS[b.kind];
  out.x0 = b.x * CELL;
  out.y0 = b.y * CELL;
  out.x1 = (b.x + def.w) * CELL;
  out.y1 = (b.y + def.h) * CELL;
  return out;
}

/** Middle of a wild node's cell. */
export const nodeX = (n: { x: number }): number => (n.x + 0.5) * CELL;
export const nodeY = (n: { y: number }): number => (n.y + 0.5) * CELL;

/** Distance from a point to a box given by its centre and half sizes (0 inside). */
export function boxDistance(
  px: number,
  py: number,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
): number {
  const dx = Math.max(0, Math.abs(px - cx) - hw);
  const dy = Math.max(0, Math.abs(py - cy) - hh);
  return Math.hypot(dx, dy);
}

function pushFromCircle(p: Vec, cx: number, cy: number, r: number): void {
  const dx = p.x - cx;
  const dy = p.y - cy;
  const d = Math.hypot(dx, dy);
  if (d >= r) return;
  if (d < 0.001) {
    p.y = cy + r;
    return;
  }
  p.x = cx + (dx / d) * r;
  p.y = cy + (dy / d) * r;
}

function pushFromRect(p: Vec, x0: number, y0: number, x1: number, y1: number, r: number): void {
  const nx = Math.max(x0, Math.min(x1, p.x));
  const ny = Math.max(y0, Math.min(y1, p.y));
  const dx = p.x - nx;
  const dy = p.y - ny;
  const d = Math.hypot(dx, dy);
  if (d >= r) return;
  if (d > 0.001) {
    p.x = nx + (dx / d) * r;
    p.y = ny + (dy / d) * r;
    return;
  }
  // Inside: leave by the nearest side.
  const l = p.x - x0;
  const rt = x1 - p.x;
  const t = p.y - y0;
  const b = y1 - p.y;
  const m = Math.min(l, rt, t, b);
  if (m === l) p.x = x0 - r;
  else if (m === rt) p.x = x1 + r;
  else if (m === t) p.y = y0 - r;
  else p.y = y1 + r;
}

/** How far a raised building's solid part sits inside its footprint. */
const SOLID = { side: 26, top: 56, bottom: 34 } as const;

/** A plan going up is solid a little further forward, so whoever helps stands in front of it. */
const SITE_BOTTOM = 6;

/**
 * Keep the traveller out of solid things and inside the meadow. Buildings (raised or going
 * up), the hearthstone, wild nodes and the road sign are solid; keepers are not. Moves `p`.
 */
export function resolveWalk(p: Vec, state: HearthState): Vec {
  const r = HERO_RADIUS;
  for (let pass = 0; pass < 2; pass++) {
    pushFromCircle(p, 0, 0, STONE_RADIUS + r);
    pushFromCircle(p, SIGN.x, SIGN.y, SIGN_RADIUS + r);
    const nodes = state.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      const nx = nodeX(n);
      const ny = nodeY(n);
      pushFromRect(p, nx - NODE_BOX.hw, ny - NODE_BOX.up, nx + NODE_BOX.hw, ny + NODE_BOX.down, r);
    }
    const buildings = state.buildings;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i]!;
      const def = BUILDING_DEFS[b.kind];
      pushFromRect(
        p,
        b.x * CELL + SOLID.side,
        b.y * CELL + SOLID.top,
        (b.x + def.w) * CELL - SOLID.side,
        (b.y + def.h) * CELL - (b.built ? SOLID.bottom : SITE_BOTTOM),
        r,
      );
    }
  }
  p.x = Math.max(WALK.x0, Math.min(WALK.x1, p.x));
  p.y = Math.max(WALK.y0, Math.min(WALK.y1, p.y));
  // The road is a narrow stub below the meadow. Past the meadow's bottom edge and off the stub,
  // the nearer edge stops the walk: the meadow's edge for a walk down beside the road (never a
  // slide sideways onto it), the stub's side for a step sideways on the road.
  const edge = MEADOW.y1 - 30;
  const over = Math.abs(p.x - SIGN.x) - ROAD_HALF;
  if (p.y > edge && over > 0) {
    if (p.y - edge <= over) p.y = edge;
    else p.x = SIGN.x + (p.x < SIGN.x ? -ROAD_HALF : ROAD_HALF);
  }
  return p;
}

// ── Things the traveller can use ─────────────────────────────────────────────────────────

export type SpotKind =
  'hearthstone' | 'store' | 'node' | 'site' | 'building' | 'bench' | 'craft' | 'keeper' | 'sign';

/** Something within reach of E. `id` is a building uid, a node id or a keeper's index. */
export interface Spot {
  kind: SpotKind;
  id: number;
  /** Centre, and half sizes of its box (0 for a point). */
  x: number;
  y: number;
  hw: number;
  hh: number;
  /** How close the traveller must stand, measured from the box. */
  reach: number;
  /** Nothing to do here just now (a picked-clean node): any live thing in reach comes first. */
  dull: boolean;
}

const newSpot = (): Spot => ({
  kind: 'sign',
  id: -1,
  x: 0,
  y: 0,
  hw: 0,
  hh: 0,
  reach: 0,
  dull: false,
});

/**
 * Reach is measured from a box about what is drawn, so standing where the picture says you
 * touch the thing offers it: the hearthstone's box runs down to its drawn foot, the
 * road sign's up its post from `SIGN`.
 */
export const STONE_BOX = { y: 10, hw: 60, hh: 40 } as const;
export const SIGN_BOX = { up: 60, hw: 50, hh: 70 } as const;

export const REACH = {
  hearthstone: 180,
  /** From the drawn box's edge: a step short of the walls, as the picture promises. */
  building: 115,
  /** From the node's box, so standing beside it anywhere is near enough. */
  node: GATHER.reach - NODE_BOX.hw,
  /** From the keeper's middle: a keeper's body is ~70 px across, so ~90 px from its fur. */
  keeper: 125,
  sign: 120,
} as const;

/** What a dull spot gives up to a live one: more than any reach, so the live one always wins. */
const DULL = 1000;

/** Buildings whose bench makes gear (the forge panel opens there). */
const BENCHES: readonly BuildingId[] = ['sawmill', 'forge', 'gardenBed', 'storeShelf'];

function put(out: Spot[], n: number, kind: SpotKind, id: number, x: number, y: number): Spot {
  let s = out[n];
  if (!s) {
    s = newSpot();
    out[n] = s;
  }
  s.kind = kind;
  s.id = id;
  s.x = x;
  s.y = y;
  s.hw = 0;
  s.hh = 0;
  s.reach = 0;
  s.dull = false;
  return s;
}

/**
 * Fill `out` with everything usable right now and return how many. Reuses the objects in
 * `out`. `keeperPos` is where each keeper is drawn, in `state.keepers` order.
 */
export function collectSpots(state: HearthState, keeperPos: readonly Vec[], out: Spot[]): number {
  let n = 0;
  const stone = put(out, n++, 'hearthstone', -1, 0, STONE_BOX.y);
  stone.hw = STONE_BOX.hw;
  stone.hh = STONE_BOX.hh;
  stone.reach = REACH.hearthstone;
  const sign = put(out, n++, 'sign', -1, SIGN.x, SIGN.y - SIGN_BOX.up);
  sign.hw = SIGN_BOX.hw;
  sign.hh = SIGN_BOX.hh;
  sign.reach = REACH.sign;
  const nodes = state.nodes;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!;
    const s = put(out, n++, 'node', node.id, nodeX(node), nodeY(node) + 7);
    s.hw = NODE_BOX.hw;
    s.hh = (NODE_BOX.up + NODE_BOX.down) / 2;
    s.reach = REACH.node;
    s.dull = node.amount < 1;
  }
  const buildings = state.buildings;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i]!;
    let kind = spotKindOf(b);
    if (!kind) continue;
    // Gear in the making here: the bench says so (it works alone, D-049.5).
    if (kind === 'bench' && craftAt(state, b.uid)) kind = 'craft';
    const def = BUILDING_DEFS[b.kind];
    const s = put(out, n++, kind, b.uid, (b.x + def.w / 2) * CELL, (b.y + def.h / 2) * CELL);
    s.hw = (def.w * CELL) / 2 - SOLID.side;
    s.hh = (def.h * CELL) / 2 - SOLID.bottom;
    s.reach = REACH.building;
  }
  for (let i = 0; i < state.keepers.length; i++) {
    const p = keeperPos[i];
    if (!p) continue;
    put(out, n++, 'keeper', i, p.x, p.y).reach = REACH.keeper;
  }
  return n;
}

/** What E does at a building, or null when there is nothing to do there. */
export function spotKindOf(b: BuildingState): SpotKind | null {
  if (underWork(b) && !b.built) return 'site';
  if (!b.built) return null;
  if (b.kind === 'storeShelf') return 'store';
  if (BENCHES.includes(b.kind)) return 'bench';
  // Every building that stands is a place to look at (menus.md §5).
  return 'building';
}

export function spotDistance(s: Spot, x: number, y: number): number {
  return boxDistance(x, y, s.x, s.y, s.hw, s.hh);
}

/**
 * The traveller as drawn, from the feet (where they stand): half as wide, and as tall. A thing
 * the body touches is in reach, so the prompt and the gold ring come when the picture says the
 * traveller is next to it, not a step later when they stand on it (walking up to a thing from
 * below, the hat reaches it long before the feet do).
 */
export const BODY = { hw: 40, tall: 190, touch: 24 } as const;

/** The gap between the traveller's drawn body, standing at (x, y), and a spot's box. */
export function bodyGap(s: Spot, x: number, y: number): number {
  return boxDistance(x, y - BODY.tall / 2, s.x, s.y, s.hw + BODY.hw, s.hh + BODY.tall / 2);
}

/**
 * Within reach: near enough by the spot's own measure, or (a fixed thing) touched by the
 * traveller's body. One rule for keys, a stick and a tap walk.
 */
export function inReach(s: Spot, x: number, y: number): boolean {
  if (spotDistance(s, x, y) <= s.reach) return true;
  return s.kind !== 'keeper' && bodyGap(s, x, y) <= BODY.touch;
}

/**
 * The nearest spot within its reach, or null.
 *
 * `keptKind`/`keptId` name the spot that has the prompt while the traveller stands still. If it
 * is a fixed thing (not a keeper), still in reach and still of use, no keeper is offered: the
 * prompt changes because the traveller moved, never because a keeper walked by.
 */
export function nearestSpot(
  spots: readonly Spot[],
  n: number,
  x: number,
  y: number,
  keptKind: SpotKind | null = null,
  keptId = -1,
): Spot | null {
  let noKeepers = false;
  if (keptKind !== null && keptKind !== 'keeper') {
    for (let i = 0; i < n; i++) {
      const s = spots[i]!;
      if (s.kind !== keptKind || s.id !== keptId) continue;
      noKeepers = !s.dull && inReach(s, x, y);
      break;
    }
  }
  let best: Spot | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < n; i++) {
    const s = spots[i]!;
    if (noKeepers && s.kind === 'keeper') continue;
    if (!inReach(s, x, y)) continue;
    const d = spotDistance(s, x, y);
    // A keeper standing at a building should not hide the building: prefer the smaller box.
    // Nor should one waiting by the hearthstone take the hearthstone's place under E.
    // A picked-clean node never talks over something that can be used.
    const score =
      d + (s.kind === 'keeper' ? 30 : s.kind === 'hearthstone' ? -60 : 0) + (s.dull ? DULL : 0);
    if (score < bestD) {
      bestD = score;
      best = s;
    }
  }
  return best;
}

// ── Plans ────────────────────────────────────────────────────────────────────────────────

/** The top-left cell of a plan held a step in front of the traveller. */
export function ghostCell(
  heroX: number,
  heroY: number,
  faceX: number,
  faceY: number,
  kind: BuildingId,
  out: Vec,
): Vec {
  const def = BUILDING_DEFS[kind];
  const ahead = 0.5 * CELL + 70;
  const cx = heroX + faceX * (ahead + (def.w * CELL) / 2 - CELL / 2);
  const cy = heroY + faceY * (ahead + (def.h * CELL) / 2 - CELL / 2);
  out.x = Math.round(cx / CELL - def.w / 2);
  out.y = Math.round(cy / CELL - def.h / 2);
  return out;
}

/** The top-left cell of a plan held with its middle at (x, y), world px: under the pointer. */
export function ghostAt(x: number, y: number, kind: BuildingId, out: Vec): Vec {
  const def = BUILDING_DEFS[kind];
  out.x = Math.round(x / CELL - def.w / 2);
  out.y = Math.round(y / CELL - def.h / 2);
  return out;
}

/** The keepers whose work happens at this kind of building. */
export function workersOf(kind: BuildingId): KeeperId[] {
  const out: KeeperId[] = [];
  for (const k of KEEPERS) {
    if (JOBS_OF_KEEPER[k].some((job) => JOB_DEFS[job].site === kind)) out.push(k);
  }
  return out;
}

// ── Keepers ──────────────────────────────────────────────────────────────────────────────

/** Where a keeper stands for what it is doing (world px). Writes into `out`. */
export function keeperSpot(state: HearthState, k: KeeperState, index: number, out: Vec): Vec {
  const t = k.target;
  if (t.place === 'wild') {
    let n: HearthState['nodes'][number] | undefined;
    for (let i = 0; i < state.nodes.length; i++) {
      if (state.nodes[i]!.id === t.uid) n = state.nodes[i];
    }
    if (n) {
      out.x = nodeX(n) + 58;
      out.y = nodeY(n) + 34;
      return out;
    }
  } else if (t.place !== 'hearth') {
    const b = buildingOf(state, t.uid);
    if (b) {
      const def = BUILDING_DEFS[b.kind];
      const lane = (index % 3) - 1;
      if (!b.built) {
        // Raising a plan: stand at its side, so what goes up is not hidden behind the builder.
        const side = index % 2 === 0 ? -1 : 1;
        out.x = (b.x + def.w / 2) * CELL + side * ((def.w * CELL) / 2 + 12 + (index >> 1) * 40);
        out.y = (b.y + def.h) * CELL - 20;
        return out;
      }
      out.x = (b.x + def.w / 2) * CELL + lane * 52;
      out.y = (b.y + def.h) * CELL + (t.place === 'nest' ? -18 : 12 + Math.abs(lane) * 10);
      return out;
    }
  }
  const a = 0.7 + index * 1.05;
  out.x = Math.cos(a) * 190;
  out.y = Math.sin(a) * 110 + 70;
  return out;
}

/**
 * The building a keeper rests beside because the store has plenty of what it makes (the saw at
 * `HEARTH.woodTarget`, the still at `HEARTH.tonicTarget`): it is drawn there, by the full pile,
 * so a keeper that is not working is never a puzzle. null when it is not resting at plenty.
 */
export function restingAt(state: HearthState, k: KeeperState): BuildingState | null {
  if (k.activity !== 'idle' || k.blocked !== 'plenty') return null;
  const jobs = JOBS_OF_KEEPER[k.id];
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i]!;
    if (job !== 'lumber' && job !== 'brewing') continue;
    const kind = JOB_DEFS[job].site;
    if (!kind) continue;
    const buildings = state.buildings;
    for (let j = 0; j < buildings.length; j++) {
      const b = buildings[j]!;
      if (b.kind === kind && b.built) return b;
    }
  }
  return null;
}

/** What a keeper resting at plenty has plenty of. */
export function plentyOf(b: BuildingState): ResourceId {
  return b.kind === 'still' ? 'tonics' : 'wood';
}

/** The keeper sprite pose for what it is doing once it has arrived. */
export function keeperPose(k: KeeperState): 'idle' | 'work' | 'eat' | 'sleep' {
  switch (k.activity) {
    case 'work':
    case 'raise':
    case 'craft':
      return 'work';
    case 'supper':
      // A keeper that went hungry is not drawn eating: the picture tells the truth.
      return k.fed ? 'eat' : 'idle';
    case 'sleep':
      return 'sleep';
    default:
      return 'idle';
  }
}

// ── The day ──────────────────────────────────────────────────────────────────────────────

export type SkyId = 'day' | 'gold' | 'dusk' | 'night';

export interface Sky {
  from: SkyId;
  to: SkyId;
  /** 0..1 from `from` to `to`. */
  u: number;
  /** 0 = full day, 1 = full night: how much the lamps and windows matter. */
  dark: number;
}

const ramp = (f: number, a: number, b: number): number =>
  Math.max(0, Math.min(1, (f - a) / (b - a)));

/** The sky for a fraction of the day: dawn, day, a long golden hour, dusk, night. */
export function skyAt(f: number, out: Sky): Sky {
  const dusk = HEARTH.duskAt;
  const night = HEARTH.nightAt;
  const goldFrom = dusk * 0.7;
  if (f < 0.05) {
    out.from = 'night';
    out.to = 'day';
    out.u = ramp(f, 0, 0.05);
    out.dark = 1 - out.u;
  } else if (f < goldFrom) {
    out.from = 'day';
    out.to = 'day';
    out.u = 0;
    out.dark = 0;
  } else if (f < dusk) {
    out.from = 'day';
    out.to = 'gold';
    out.u = ramp(f, goldFrom, dusk);
    out.dark = out.u * 0.25;
  } else if (f < night) {
    out.from = 'gold';
    out.to = 'dusk';
    out.u = ramp(f, dusk, night);
    out.dark = 0.25 + out.u * 0.4;
  } else {
    const end = night + (1 - night) * 0.25;
    out.from = 'dusk';
    out.to = 'night';
    out.u = ramp(f, night, end);
    out.dark = 0.65 + out.u * 0.35;
  }
  return out;
}

export type ClockPhase = 'dawn' | 'day' | 'dusk' | 'night';

/** The word on the clock. Dawn is the first sliver of the day. */
export function clockPhase(f: number): ClockPhase {
  if (f < 0.05) return 'dawn';
  if (f < HEARTH.duskAt) return 'day';
  if (f < HEARTH.nightAt) return 'dusk';
  return 'night';
}

/** Whether tonight's Hollow is at the edge right now. */
export function hollowShowing(state: HearthState): boolean {
  if (!state.hollow) return false;
  const f = dayFraction(state);
  return f >= HEARTH.hollowAt && f < HEARTH.hollowGoneAt;
}

/** Where tonight's Hollow stands: by the building it went for, or at the edge of the light. */
export function hollowSpot(state: HearthState, out: Vec): Vec {
  const b =
    state.hollow && state.hollow.target >= 0 ? buildingOf(state, state.hollow.target) : null;
  if (b) {
    const def = BUILDING_DEFS[b.kind];
    out.x = (b.x + def.w) * CELL + 60;
    out.y = (b.y + def.h) * CELL + 30;
    return out;
  }
  const a = 2.2 + state.day * 1.9;
  const r = warmRadius(state) + 130;
  out.x = Math.max(WALK.x0, Math.min(WALK.x1, Math.cos(a) * r));
  out.y = Math.max(WALK.y0, Math.min(MEADOW.y1 - 40, Math.sin(a) * r * 0.8));
  return out;
}

/**
 * Where the first Hollow stands: outside the hearthstone's circle, on the diagonal nearest
 * the traveller that is not on top of them. Cold light stays out of the warm.
 */
export function firstHollowSpot(state: HearthState, heroX: number, heroY: number, out: Vec): Vec {
  const r = warmRadius(state) + 120;
  let bestD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const x = Math.max(WALK.x0, Math.min(WALK.x1, Math.cos(a) * r));
    const y = Math.max(WALK.y0, Math.min(MEADOW.y1 - 40, Math.sin(a) * r));
    const d = Math.hypot(x - heroX, y - heroY);
    if (i === 0 || (d >= 380 && d < bestD)) {
      if (d >= 380) bestD = d;
      out.x = x;
      out.y = y;
    }
  }
  return out;
}

// ── Striking the hearth's Hollow ─────────────────────────────────────────────────────────

/** How far a swing reaches the Hollow, centre to centre: the staff plus its body. */
export const FOE_REACH = TRAVELLER.strikeReach + HOLLOW_DEFS.stalker.radius;
/**
 * A strike turns to the Hollow from this far (centre to centre), like the road's turn but
 * further: it is the only one about, and a swing that turns away from it teaches the wrong fight.
 */
export const FOE_TURN = 520;

/** Where to stand to strike a Hollow at (x, y): a step toward the hearthstone, in the warm. */
export function strikeStand(x: number, y: number, out: Vec): Vec {
  const d = Math.hypot(x, y);
  const back = 122;
  if (d < back + 1) {
    out.x = x;
    out.y = y + back;
    return out;
  }
  out.x = x - (x / d) * back;
  out.y = y - (y / d) * back;
  return out;
}

/** How the keepers are faring, for the ledger's summary. */
export function comfortOf(state: HearthState): 'good' | 'fair' | 'poor' {
  const n = state.keepers.length;
  if (n === 0) return 'good';
  let well = 0;
  for (const k of state.keepers) if (k.fed && k.rested) well++;
  return well === n ? 'good' : well * 2 >= n ? 'fair' : 'poor';
}

/** The nearest wild node of a resource that still has something on it, or null. */
export function nearestNode(
  state: HearthState,
  res: ResourceId,
  x: number,
  y: number,
): { id: number; x: number; y: number } | null {
  let best: { id: number; x: number; y: number } | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const n of state.nodes) {
    if (n.res !== res || n.amount < 1) continue;
    const d = Math.hypot(nodeX(n) - x, nodeY(n) - y);
    if (d < bestD) {
      bestD = d;
      best = { id: n.id, x: nodeX(n), y: nodeY(n) };
    }
  }
  return best;
}

/** Whether a saved value looks like a hearth this build can run. */
export function isHearthState(v: unknown): v is HearthState {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Partial<HearthState>;
  return (
    s.version === 1 &&
    Array.isArray(s.keepers) &&
    Array.isArray(s.buildings) &&
    Array.isArray(s.nodes) &&
    Array.isArray(s.loadout) &&
    Array.isArray(s.events) &&
    typeof s.time === 'number' &&
    typeof s.stock === 'object' &&
    s.stock !== null
  );
}

/** How full the Warmth bar is: warmth of the next level's need, as its words say it. */
export function warmthFill(warmth: number, next: number | null): number {
  if (next === null) return 1;
  return Math.max(0, Math.min(1, warmth / Math.max(1, next)));
}

/** How near the road sign the camera starts to lean toward it, world px. */
export const SIGN_LEAN = 750;

/**
 * Where the camera looks near the road sign: drawn toward the sign, so the sign sits in the
 * middle of the page and never in a bottom corner, under the Plans and Ledger buttons or a
 * thumb's controls. Writes into `out`; returns it.
 */
export function signLean(x: number, y: number, out: Vec): Vec {
  const dx = SIGN.x - x;
  const dy = SIGN.y - 40 - y;
  const w = Math.max(0, 1 - Math.hypot(dx, dy) / SIGN_LEAN) * 0.85;
  out.x = x + dx * w;
  out.y = y + dy * w;
  return out;
}
