/**
 * The slide (traversal §3.6): a line across the gully that starts behind the traveller and
 * comes down the road. It warns, then rolls at its own pace to its end point, short of the last
 * room. What it reaches in the gully it takes: a Hollow breaks (and gives its Light), the
 * traveller loses flame and is carried forward, never back, and is then left alone for a
 * while as the slide waits. After `maxCatches` it settles for good. The alcoves are outside
 * the gully's width, so stepping into one lets it pass; the ground behind it is walkable.
 *
 * A stage with a front is reached, not cleared: once the traveller is past the slide's end
 * point with nothing woken left to fight, packs that were never met are let go and the way
 * opens.
 *
 * Events: `{ type: 'front', what }` with `what` one of `warn` (the line is drawn, it has not
 * moved), `start`, `catch`, `settle`; (x, y) is the middle of its leading edge.
 */
import type { StageDef } from '../../content/regions';
import { damageHollow, damageTraveller, emit, isLive, pushTraveller } from './core';
import type { BandShape, ConeShape } from './geom';
import type { CombatState } from './types';

export const FRONT = {
  /** How deep the rolling wall is, px: what is this far behind its edge is behind it. */
  depth: 130,
  /** Seconds of its travel that are marked on the ground ahead of it. */
  ahead: 1,
  /** Seconds the traveller cannot be caught again, and seconds the slide waits, after a catch. */
  safe: 1.5,
  hold: 1,
} as const;

/** Plain data only (the whole fight is JSON). */
export interface FrontState {
  /** Where its leading edge is. */
  x: number;
  /** Seconds until it starts once triggered (-1: not triggered). */
  wait: number;
  catches: number;
  /** The gully it runs in: the open ground between these two heights at its starting line. */
  y0: number;
  y1: number;
  moving: boolean;
  /** It has stopped for good: rubble, and nothing more. */
  settled: boolean;
  /** Seconds it stands still after a catch. */
  hold: number;
  /** Seconds the traveller is safe from it after a catch. */
  safe: number;
  /** The ids of its two patches in `hazards` (0: none yet): the wall, and the ground ahead. */
  body: number;
  mark: number;
}

/** Called once by `createCombat`. */
export function createFront(stage: StageDef): FrontState | null {
  const def = stage.front;
  if (!def) return null;
  // The gully at the starting line: from the start's own height out to the nearest wall each way.
  let y0 = 0;
  let y1 = stage.height;
  for (const w of stage.walls ?? []) {
    if (def.fromX < w.x || def.fromX > w.x + w.w) continue;
    if (w.y + w.h <= stage.start.y) y0 = Math.max(y0, w.y + w.h);
    else if (w.y >= stage.start.y) y1 = Math.min(y1, w.y);
  }
  return {
    x: def.fromX,
    wait: -1,
    catches: 0,
    y0,
    y1,
    moving: false,
    settled: false,
    hold: 0,
    safe: 0,
    body: 0,
    mark: 0,
  };
}

/** True where the slide's wall is right now (its edge and `depth` behind it, across the gully). */
export function inFront(f: FrontState, x: number, y: number, pad = 0): boolean {
  return x <= f.x && x > f.x - FRONT.depth && y > f.y0 - pad && y < f.y1 + pad;
}

/** A patch of harm in `hazards` that never arms: the slide itself does the catching. */
function patch(s: CombatState, shape: BandShape | ConeShape): number {
  const id = s.nextId++;
  s.hazards.push({
    id,
    kind: 'burning',
    shape,
    armIn: 1e9,
    ttl: 0.25,
    damage: 0,
    tick: 0,
    hold: 0,
    friendly: false,
  });
  return id;
}

/**
 * What anything that reads the ground is told. The wall itself is a band of harm across the
 * gully (the scene draws it as frost, like any other). The stretch it covers in the next
 * second is a half-round laid back from the line it will reach, hardly wider than the gully:
 * the way out of it is forward, and the back of an alcove is never in it. (The scene draws
 * that line itself.)
 */
function mark(s: CombatState, f: FrontState, reach: number): void {
  let body: BandShape | null = null;
  let ahead: ConeShape | null = null;
  for (const hz of s.hazards) {
    if (hz.id === f.body && hz.shape.kind === 'band') {
      body = hz.shape;
      hz.ttl = 0.25;
    } else if (hz.id === f.mark && hz.shape.kind === 'cone') {
      ahead = hz.shape;
      hz.ttl = 0.25;
    }
  }
  const mid = (f.y0 + f.y1) / 2;
  const half = (f.y1 - f.y0) / 2;
  if (!body) {
    body = { kind: 'band', x: 0, y: mid, dx: 1, dy: 0, len: FRONT.depth, half };
    f.body = patch(s, body);
  }
  if (!ahead) {
    ahead = {
      kind: 'cone',
      x: 0,
      y: mid,
      dir: Math.PI,
      half: Math.PI / 2 - 0.02,
      r: Math.min(FRONT.depth + reach, half + 110),
    };
    f.mark = patch(s, ahead);
  }
  body.x = f.x - FRONT.depth;
  ahead.x = f.x + reach;
}

function settle(s: CombatState, f: FrontState): void {
  f.settled = true;
  f.moving = false;
  emit(s, { type: 'front', what: 'settle', x: f.x, y: (f.y0 + f.y1) / 2 });
}

/** Called every sub-step after the traveller has moved, before the Hollows do. */
export function stepFront(s: CombatState, dt: number): void {
  const f = s.front;
  const def = s.stage.front;
  if (!f || !def) return;
  const t = s.traveller;
  const live = s.status === 'active';
  const mid = (f.y0 + f.y1) / 2;

  // Reached, not cleared: past the slide's end with nothing woken left, the rest are let go.
  if (live && t.x >= def.toX) {
    let fighting = false;
    for (const e of s.encounters) if (e.state === 'active') fighting = true;
    if (!fighting) for (const e of s.encounters) if (e.state === 'waiting') e.state = 'cleared';
  }
  if (f.settled) return;
  // The road is won (or lost): it has nothing left to chase.
  if (s.status !== 'active') {
    if (f.wait >= 0 && s.status !== 'fell') settle(s, f);
    return;
  }

  if (f.wait < 0) {
    if (t.x < def.triggerX) return;
    f.wait = def.delay;
    emit(s, { type: 'front', what: 'warn', x: f.x, y: mid });
  }
  if (!f.moving) {
    mark(s, f, def.speed * FRONT.ahead);
    f.wait -= dt;
    if (f.wait > 0) return;
    f.wait = 0;
    f.moving = true;
    emit(s, { type: 'front', what: 'start', x: f.x, y: mid });
  }

  if (f.safe > 0) f.safe = Math.max(0, f.safe - dt);
  if (f.hold > 0) f.hold = Math.max(0, f.hold - dt);
  else f.x = Math.min(def.toX, f.x + def.speed * dt);

  for (const h of s.hollows) {
    if (!isLive(h) || h.boss || h.companion || !inFront(f, h.x, h.y, h.radius)) continue;
    h.shielded = false;
    h.plated = false;
    damageHollow(s, h, h.hp + 1, 'burning');
  }

  if (f.safe <= 0 && t.invulnerable <= 0 && inFront(f, t.x, t.y)) {
    f.catches += 1;
    f.safe = FRONT.safe;
    f.hold = FRONT.hold;
    damageTraveller(s, def.damage, 'slam');
    pushTraveller(s, 1, 0, f.x - t.x + def.carry);
    emit(s, { type: 'front', what: 'catch', x: f.x, y: t.y });
    if (f.catches >= def.maxCatches) {
      settle(s, f);
      return;
    }
  }
  if (f.x >= def.toX) {
    settle(s, f);
    return;
  }
  mark(s, f, def.speed * FRONT.ahead);
}
