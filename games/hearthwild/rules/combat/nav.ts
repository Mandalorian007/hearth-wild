/**
 * Finding the way round walls: a coarse grid over the stage and flood-filled distance fields
 * ("how far is every cell from this goal"). The Hollows, the bot and the gold arrow all ask the
 * same question of it, so they always agree about which way is on.
 *
 * It is a cache, not state: it is rebuilt from `CombatState` alone whenever a wall changes, lives
 * outside the state (which stays plain JSON), and never changes what the rules decide between
 * two runs of the same fight. A stage without walls never builds one.
 */
import type { CombatState } from './types';
import { clearLine } from './walls';

/** Grid cell, px. Roads are at least 240 wide, so at least four cells. */
export const NAV_CELL = 40;
/** A cell is closed when its centre is this near a wall (about a body's half-width). */
const WALL_PAD = 22;
const ROCK_PAD = 18;
/** How wide a body the straight-line test allows for. */
const BODY = 20;
/** Goal fields kept at once (the marker, the exit, a few nodes and stones). */
const POOL = 16;
/** How many cells down the slope to look for the farthest point in plain sight. */
const LOOK = 18;

interface Field {
  /** Goal cell, or -1 for an unused field. */
  goal: number;
  version: number;
  used: number;
  /** Steps to the goal for each cell; -1 where there is no way. */
  dist: Int16Array;
}

interface Nav {
  cols: number;
  rows: number;
  version: number;
  blocked: Uint8Array;
  queue: Int32Array;
  traveller: Field;
  goals: Field[];
  tick: number;
}

const NAVS = new WeakMap<CombatState, Nav>();

/** True when the stage has walls to find a way round. */
export function hasNav(s: CombatState): boolean {
  return s.walls.length > 0;
}

function newField(n: number): Field {
  return { goal: -1, version: -1, used: 0, dist: new Int16Array(n) };
}

function navOf(s: CombatState): Nav {
  let nav = NAVS.get(s);
  if (!nav) {
    const cols = Math.ceil(s.stage.width / NAV_CELL);
    const rows = Math.ceil(s.stage.height / NAV_CELL);
    const n = cols * rows;
    nav = {
      cols,
      rows,
      version: -1,
      blocked: new Uint8Array(n),
      queue: new Int32Array(n),
      traveller: newField(n),
      goals: [],
      tick: 0,
    };
    NAVS.set(s, nav);
  }
  if (nav.version !== s.wallVersion) {
    nav.version = s.wallVersion;
    const { cols, rows, blocked } = nav;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * NAV_CELL;
        const y = (j + 0.5) * NAV_CELL;
        let shut = 0;
        for (const w of s.walls) {
          if (!w.solid) continue;
          if (
            x > w.x - WALL_PAD &&
            x < w.x + w.w + WALL_PAD &&
            y > w.y - WALL_PAD &&
            y < w.y + w.h + WALL_PAD
          ) {
            shut = 1;
            break;
          }
        }
        if (!shut) {
          for (const o of s.stage.obstacles) {
            const r = o.r + ROCK_PAD;
            if ((x - o.x) * (x - o.x) + (y - o.y) * (y - o.y) < r * r) {
              shut = 1;
              break;
            }
          }
        }
        blocked[j * cols + i] = shut;
      }
    }
  }
  return nav;
}

/** The open cell at or nearest (x, y), or -1. */
function cellAt(nav: Nav, x: number, y: number): number {
  const { cols, rows, blocked } = nav;
  const ci = Math.max(0, Math.min(cols - 1, Math.floor(x / NAV_CELL)));
  const cj = Math.max(0, Math.min(rows - 1, Math.floor(y / NAV_CELL)));
  if (!blocked[cj * cols + ci]) return cj * cols + ci;
  let best = -1;
  let bestD = Number.POSITIVE_INFINITY;
  for (let ring = 1; ring <= 4 && best < 0; ring++) {
    for (let j = cj - ring; j <= cj + ring; j++) {
      if (j < 0 || j >= rows) continue;
      for (let i = ci - ring; i <= ci + ring; i++) {
        if (i < 0 || i >= cols || blocked[j * cols + i]) continue;
        const dx = (i + 0.5) * NAV_CELL - x;
        const dy = (j + 0.5) * NAV_CELL - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = j * cols + i;
        }
      }
    }
  }
  return best;
}

function flood(nav: Nav, f: Field, goal: number): void {
  const { cols, rows, blocked, queue } = nav;
  const dist = f.dist;
  dist.fill(-1);
  f.goal = goal;
  f.version = nav.version;
  if (goal < 0) return;
  let head = 0;
  let tail = 0;
  dist[goal] = 0;
  queue[tail++] = goal;
  while (head < tail) {
    const c = queue[head++]!;
    const d = dist[c]! + 1;
    const i = c % cols;
    const j = (c - i) / cols;
    if (i > 0 && !blocked[c - 1] && dist[c - 1]! < 0) {
      dist[c - 1] = d;
      queue[tail++] = c - 1;
    }
    if (i < cols - 1 && !blocked[c + 1] && dist[c + 1]! < 0) {
      dist[c + 1] = d;
      queue[tail++] = c + 1;
    }
    if (j > 0 && !blocked[c - cols] && dist[c - cols]! < 0) {
      dist[c - cols] = d;
      queue[tail++] = c - cols;
    }
    if (j < rows - 1 && !blocked[c + cols] && dist[c + cols]! < 0) {
      dist[c + cols] = d;
      queue[tail++] = c + cols;
    }
  }
}

function fieldTo(nav: Nav, x: number, y: number): Field {
  const goal = cellAt(nav, x, y);
  nav.tick += 1;
  let spare: Field | null = null;
  for (const f of nav.goals) {
    if (f.goal === goal && f.version === nav.version) {
      f.used = nav.tick;
      return f;
    }
    if (!spare || f.used < spare.used) spare = f;
  }
  if (nav.goals.length < POOL) {
    spare = newField(nav.blocked.length);
    nav.goals.push(spare);
  }
  flood(nav, spare!, goal);
  spare!.used = nav.tick;
  return spare!;
}

function travellerField(s: CombatState, nav: Nav): Field {
  const f = nav.traveller;
  const goal = cellAt(nav, s.traveller.x, s.traveller.y);
  if (f.goal !== goal || f.version !== nav.version) flood(nav, f, goal);
  return f;
}

function distIn(nav: Nav, f: Field, x: number, y: number): number {
  const c = cellAt(nav, x, y);
  if (c < 0) return Number.POSITIVE_INFINITY;
  const d = f.dist[c]!;
  return d < 0 ? Number.POSITIVE_INFINITY : d * NAV_CELL;
}

/**
 * How far it is to walk from (x0, y0) to (x1, y1), px (along the grid, so a little long);
 * Infinity when there is no way. Without walls: the straight distance.
 */
export function walkDistance(
  s: CombatState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number {
  if (!hasNav(s)) return Math.hypot(x1 - x0, y1 - y0);
  const nav = navOf(s);
  return distIn(nav, fieldTo(nav, x1, y1), x0, y0);
}

/** How far it is to walk from (x, y) to the traveller; Infinity when there is no way. */
export function walkToTraveller(s: CombatState, x: number, y: number): number {
  if (!hasNav(s)) return Math.hypot(s.traveller.x - x, s.traveller.y - y);
  const nav = navOf(s);
  return distIn(nav, travellerField(s, nav), x, y);
}

function descend(
  s: CombatState,
  nav: Nav,
  f: Field,
  x: number,
  y: number,
  out: { x: number; y: number },
): boolean {
  const { cols, rows } = nav;
  let c = cellAt(nav, x, y);
  if (c < 0 || f.dist[c]! < 0) return false;
  let found = false;
  for (let step = 0; step < LOOK; step++) {
    const d = f.dist[c]!;
    if (d === 0) break;
    const i = c % cols;
    const j = (c - i) / cols;
    let next = -1;
    // Prefer the neighbour that keeps the heading (fewer zig-zags), any one that is nearer.
    if (i > 0 && f.dist[c - 1] === d - 1) next = c - 1;
    if (i < cols - 1 && f.dist[c + 1] === d - 1) {
      if (next < 0 || Math.abs((i + 1.5) * NAV_CELL - x) > Math.abs((i - 0.5) * NAV_CELL - x))
        next = c + 1;
    }
    const mx = next;
    let my = -1;
    if (j > 0 && f.dist[c - cols] === d - 1) my = c - cols;
    if (j < rows - 1 && f.dist[c + cols] === d - 1) {
      if (my < 0 || Math.abs((j + 1.5) * NAV_CELL - y) > Math.abs((j - 0.5) * NAV_CELL - y))
        my = c + cols;
    }
    // Alternate axes by step parity so the staircase hugs the diagonal.
    next = mx >= 0 && my >= 0 ? (step % 2 === 0 ? mx : my) : mx >= 0 ? mx : my;
    if (next < 0) break;
    const nx = ((next % cols) + 0.5) * NAV_CELL;
    const ny = (Math.floor(next / cols) + 0.5) * NAV_CELL;
    if (found && !clearLine(s, x, y, nx, ny, BODY)) break;
    out.x = nx;
    out.y = ny;
    found = true;
    c = next;
  }
  return found;
}

/**
 * Where to head from (x, y) to get to (gx, gy): the goal itself when it is in plain sight, else
 * the farthest point down the way that is. Writes `out`; false when there is no way at all
 * (`out` is then the goal). Without walls: always the goal.
 */
export function wayToward(
  s: CombatState,
  x: number,
  y: number,
  gx: number,
  gy: number,
  out: { x: number; y: number },
): boolean {
  out.x = gx;
  out.y = gy;
  if (!hasNav(s) || clearLine(s, x, y, gx, gy, BODY)) return true;
  const nav = navOf(s);
  const f = fieldTo(nav, gx, gy);
  const c = cellAt(nav, x, y);
  if (c < 0 || f.dist[c]! < 0) return false;
  descend(s, nav, f, x, y, out);
  return true;
}

/** `wayToward` the traveller (one shared field: every Hollow asks this each step). */
export function wayToTraveller(
  s: CombatState,
  x: number,
  y: number,
  out: { x: number; y: number },
): boolean {
  const t = s.traveller;
  out.x = t.x;
  out.y = t.y;
  if (!hasNav(s) || clearLine(s, x, y, t.x, t.y, BODY)) return true;
  const nav = navOf(s);
  const f = travellerField(s, nav);
  const c = cellAt(nav, x, y);
  if (c < 0 || f.dist[c]! < 0) return false;
  descend(s, nav, f, x, y, out);
  return true;
}
