/**
 * The shape of the road (docs/design/traversal.md §3): the authored way and its gold marker,
 * waystones and the gates they open, and the murk. Walls are in `walls.ts`, way-finding in
 * `nav.ts`, ground that beats in `pulses/`. Pure and deterministic; nothing here allocates
 * after `createCombat`.
 *
 * Every number of these rules is in the one table below.
 */
import { GATHER } from '../../content/gather';
import type { StageDef } from '../../content/regions';
import { emit } from './core';
import { beforeLight, stoneInTurn } from './gates';
import { hasNav, walkDistance } from './nav';
import type { CombatState, GateState, Objective, PulseState, StoneState, WallState } from './types';
import { clearLine } from './walls';

export const TRAVERSAL = {
  /** The marker moves on when the traveller is this near the route point it stands on. */
  routeReach: 160,
  /**
   * A pack behind a wall sleeps on: it wakes only when the walk to it is under its wake
   * radius times this (or it is in plain sight).
   */
  wakeWalk: 1.6,
  wind: {
    /** px/s the blow carries the traveller, a walking Hollow, a Flit. No damage, ever. */
    traveller: 260,
    hollow: 200,
    flit: 320,
  },
  stone: {
    /** Hold Use this near (the gather reach), for the gather hold. */
    reach: GATHER.reach,
    /** A lit stone's warm light: murk does nothing inside it. */
    light: 240,
  },
  /** Seconds a gate takes to open once its stones are lit. */
  gateOpen: 0.6,
  murk: {
    /** Seconds in the dark until the cold bites; seconds in the light until it is gone. */
    chillIn: 4,
    chillOut: 1,
    /** Flame a second at full chill, never below this share of the full lantern. */
    bite: 2,
    floor: 0.25,
    /** The lantern's reach in murk, px (the scene draws it; the bot reads it). */
    lantern: 150,
  },
  wave: {
    push: 260,
    /** Seconds soaked (slowed). No damage. */
    soak: 4,
    /** Seconds a cold wick it rolls over stays out. */
    wick: 6,
  },
} as const;

/** `holdNode` while the ring being filled is on stone `i`: `STONE_HOLD + i`. */
export const STONE_HOLD = 1000;

// ---------------------------------------------------------------- setup

export function createWalls(stage: StageDef): WallState[] {
  const walls: WallState[] = (stage.walls ?? []).map((w) => ({ ...w, gate: -1, solid: true }));
  (stage.gates ?? []).forEach((g, i) => {
    walls.push({ ...g.wall, gate: i, solid: true });
  });
  return walls;
}

export function createStones(stage: StageDef): StoneState[] {
  return (stage.stones ?? []).map((d) => ({ lit: d.lit === true, litAt: d.lit ? 0 : -1 }));
}

export function createGates(stage: StageDef): GateState[] {
  return (stage.gates ?? []).map(() => ({ open: 0, opening: false }));
}

export function createPulses(stage: StageDef): PulseState[] {
  return (stage.pulses ?? []).map(() => ({ phase: 'idle', u: 0, stopped: false, a: 0, b: 0 }));
}

// ---------------------------------------------------------------- stones and gates

/** The unlit stone nearest the traveller within reach, or -1. */
export function stoneInReach(s: CombatState): number {
  const defs = s.stage.stones;
  if (!defs) return -1;
  const t = s.traveller;
  let near = -1;
  let nearD: number = TRAVERSAL.stone.reach;
  for (let i = 0; i < defs.length; i++) {
    if (s.stones[i]!.lit) continue;
    const d = Math.hypot(defs[i]!.x - t.x, defs[i]!.y - t.y);
    if (d <= nearD) {
      near = i;
      nearD = d;
    }
  }
  return near;
}

/** How many of a gate's stones are lit. */
export function gateLit(s: CombatState, gate: number): number {
  const def = s.stage.gates![gate]!;
  const stones = s.stage.stones ?? [];
  let lit = 0;
  for (let i = 0; i < stones.length; i++) {
    if (s.stones[i]!.lit && def.stones.includes(stones[i]!.id)) lit += 1;
  }
  return lit;
}

/** Light a stone. It stays lit. A gate whose stones are all lit starts to open. */
export function lightStone(s: CombatState, index: number): void {
  const def = s.stage.stones?.[index];
  const st = s.stones[index];
  if (!def || !st || st.lit) return;
  if (!beforeLight(s, index)) return;
  st.lit = true;
  st.litAt = s.time;
  emit(s, { type: 'stoneLit', stone: index, skin: def.skin, x: def.x, y: def.y });
  if (def.pulse) {
    const pulses = s.stage.pulses ?? [];
    for (let i = 0; i < pulses.length; i++)
      if (pulses[i]!.id === def.pulse) s.pulses[i]!.stopped = true;
  }
  const gates = s.stage.gates ?? [];
  for (let g = 0; g < gates.length; g++) {
    const gd = gates[g]!;
    const gs = s.gates[g]!;
    if (gs.opening || gs.open >= 1 || !gd.stones.includes(def.id)) continue;
    if (gateLit(s, g) < gd.stones.length) continue;
    gs.opening = true;
    emit(s, {
      type: 'gateOpening',
      gate: g,
      x: gd.wall.x + gd.wall.w / 2,
      y: gd.wall.y + gd.wall.h / 2,
    });
  }
}

function stepGates(s: CombatState, dt: number): void {
  for (let g = 0; g < s.gates.length; g++) {
    const gs = s.gates[g]!;
    if (!gs.opening) continue;
    gs.open = Math.min(1, gs.open + dt / TRAVERSAL.gateOpen);
    if (gs.open < 1) continue;
    gs.opening = false;
    for (const w of s.walls) if (w.gate === g) w.solid = false;
    s.wallVersion += 1;
    const gd = s.stage.gates![g]!;
    emit(s, {
      type: 'gateOpened',
      gate: g,
      x: gd.wall.x + gd.wall.w / 2,
      y: gd.wall.y + gd.wall.h / 2,
    });
  }
}

// ---------------------------------------------------------------- murk

/** True when (x, y) is in the warm light of a lit stone. */
export function inStoneLight(s: CombatState, x: number, y: number): boolean {
  const defs = s.stage.stones;
  if (!defs) return false;
  const r = TRAVERSAL.stone.light;
  for (let i = 0; i < defs.length; i++) {
    if (!s.stones[i]!.lit) continue;
    const dx = defs[i]!.x - x;
    const dy = defs[i]!.y - y;
    if (dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}

/** True when (x, y) is in murk and no lit stone reaches it. */
export function inMurk(s: CombatState, x: number, y: number): boolean {
  const murk = s.stage.murk;
  if (!murk) return false;
  for (const m of murk) {
    if (x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h) return !inStoneLight(s, x, y);
  }
  return false;
}

function stepMurk(s: CombatState, dt: number): void {
  if (!s.stage.murk) return;
  const t = s.traveller;
  const r = TRAVERSAL.murk;
  s.inMurk = inMurk(s, t.x, t.y);
  if (!s.inMurk) {
    s.chill = Math.max(0, s.chill - dt / r.chillOut);
    return;
  }
  const before = s.chill;
  s.chill = Math.min(1, s.chill + dt / r.chillIn);
  if (s.chill < 1 || s.status === 'fell' || s.status === 'left') return;
  if (before < 1) emit(s, { type: 'chilled' });
  // The cold never puts the lantern out: it stops at a quarter, and a fight can still be won.
  const floor = t.maxFlame * r.floor;
  if (t.flame > floor) t.flame = Math.max(floor, t.flame - r.bite * dt);
}

// ---------------------------------------------------------------- the way and its marker

function stepRoute(s: CombatState): void {
  const route = s.stage.route;
  if (!route) return;
  const t = s.traveller;
  const reach = TRAVERSAL.routeReach;
  while (s.routeAt < route.length) {
    const p = route[s.routeAt]!;
    if (Math.hypot(p.x - t.x, p.y - t.y) < reach) {
      s.routeAt += 1;
      continue;
    }
    // Come at the way from the side: any later point underfoot takes the marker past it.
    let later = -1;
    for (let k = route.length - 1; k > s.routeAt; k--) {
      const q = route[k]!;
      if (Math.hypot(q.x - t.x, q.y - t.y) < reach) {
        later = k;
        break;
      }
    }
    if (later >= 0) {
      s.routeAt = later + 1;
      continue;
    }
    // Gone by another way: already nearer the point after than this one is.
    const q = route[s.routeAt + 1];
    if (
      q &&
      walkDistance(s, t.x, t.y, q.x, q.y) < walkDistance(s, p.x, p.y, q.x, q.y) - reach * 0.5
    ) {
      s.routeAt += 1;
      continue;
    }
    break;
  }
}

/** Gates, murk and the route: once a sub-step, after the traveller has moved. */
export function stepTraversal(s: CombatState, dt: number): void {
  if (s.gates.length > 0) stepGates(s, dt);
  stepMurk(s, dt);
  stepRoute(s);
}

/**
 * Where the gold marker stands when nothing is being fought: the next point of the way, the
 * pack still waiting, or the way out. If a shut gate is in the way it stands on the nearest
 * stone that can be lit, and the objective becomes "light the way". Writes `m` and `o`;
 * false when there is nothing to point at.
 */
export function wayMarker(s: CombatState, o: Objective, m: { x: number; y: number }): boolean {
  const stage = s.stage;
  const route = stage.route;
  const cleared = s.status === 'cleared';
  o.id = cleared ? 'wayOpen' : 'followPath';
  let found = false;
  if (route && s.routeAt < route.length) {
    m.x = route[s.routeAt]!.x;
    m.y = route[s.routeAt]!.y;
    found = true;
  } else if (cleared) {
    m.x = stage.exit.x;
    m.y = stage.exit.y;
    found = true;
  } else {
    for (let i = 0; i < s.encounters.length; i++) {
      if (s.encounters[i]!.state !== 'waiting' || stage.encounters[i]!.optional) continue;
      m.x = stage.encounters[i]!.x;
      m.y = stage.encounters[i]!.y;
      found = true;
      break;
    }
  }
  if (!found || s.gates.length === 0 || !hasNav(s)) return found;
  const t = s.traveller;
  if (walkDistance(s, t.x, t.y, m.x, m.y) < Number.POSITIVE_INFINITY) return true;
  // A gate is in the way: point at the nearest stone of a shut gate that can be walked to.
  const stones = stage.stones ?? [];
  const gates = stage.gates ?? [];
  let best = -1;
  let bestGate = -1;
  let bestD = Number.POSITIVE_INFINITY;
  for (let g = 0; g < gates.length; g++) {
    if (s.gates[g]!.opening || s.gates[g]!.open >= 1) continue;
    for (let i = 0; i < stones.length; i++) {
      if (s.stones[i]!.lit || !gates[g]!.stones.includes(stones[i]!.id)) continue;
      if (!stoneInTurn(s, i)) continue;
      const d = walkDistance(s, t.x, t.y, stones[i]!.x, stones[i]!.y);
      if (d < bestD) {
        bestD = d;
        best = i;
        bestGate = g;
      }
    }
  }
  if (best < 0) return true; // A gate is swinging open: the marker waits beyond it.
  o.id = 'lightWay';
  o.lit = gateLit(s, bestGate);
  o.of = gates[bestGate]!.stones.length;
  m.x = stones[best]!.x;
  m.y = stones[best]!.y;
  return true;
}

/**
 * True when the traveller has come to a waiting pack: inside its wake radius and not on the far
 * side of a wall from it.
 */
export function packWakes(s: CombatState, index: number): boolean {
  const def = s.stage.encounters[index]!;
  const t = s.traveller;
  if (Math.hypot(t.x - def.x, t.y - def.y) > def.radius) return false;
  if (!hasNav(s) || clearLine(s, t.x, t.y, def.x, def.y)) return true;
  return walkDistance(s, t.x, t.y, def.x, def.y) <= def.radius * TRAVERSAL.wakeWalk;
}

/** True when a pack can come hunting: there is a way from it to the traveller. */
export function packCanHunt(s: CombatState, index: number): boolean {
  const def = s.stage.encounters[index]!;
  if (def.optional) return false;
  if (!hasNav(s)) return true;
  const t = s.traveller;
  return walkDistance(s, t.x, t.y, def.x, def.y) < Number.POSITIVE_INFINITY;
}
