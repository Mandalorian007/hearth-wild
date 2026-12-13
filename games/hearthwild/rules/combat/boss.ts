/**
 * Wardens and the Ringwright: phases of cold-mirror moves, each a set of frost telegraphs.
 *
 * The duel (D-049): a Warden's guard is closed until a move of its own is answered. When a move
 * ends without having touched the traveller, the guard opens for that move's time; a move turned
 * on the Warden (its lash in its own bramble, its wave over its own wick, a chain with a link
 * broken) opens it longer. Moves that earn nothing pile up, and after a few it tires and opens
 * anyway, briefly.
 */
import { HOLLOW_RULES } from '../../content/enemies';
import {
  MOVE_OPEN,
  MOVE_RULES,
  type MoveId,
  WARDEN_DEFS,
  WARDEN_RULES,
} from '../../content/wardens';
import { range } from '../rng';
import {
  addTelegraph,
  cancelTelegraphsOf,
  catchCompanion,
  companionMode,
  drownWick,
  emit,
  findHollow,
  isLive,
  openWarden,
  reelOpen,
  say,
  setState,
  spawnHollow,
} from './core';
import { pointInShape } from './geom';
import type { CombatState, Hollow, OpenCause, Projectile, Telegraph } from './types';

/** Extra seconds on every telegraph of the phase in progress (the Ringwright's cracked rings). */
let slow = 0;

function lob(
  s: CombatState,
  telegraph: number,
  kind: Projectile['kind'],
  h: Hollow,
  x: number,
  y: number,
  delay: number,
  duration: number,
): void {
  s.projectiles.push({
    id: s.nextId++,
    telegraph,
    kind,
    fromX: h.x,
    fromY: h.y,
    toX: x,
    toY: y,
    t: -delay,
    duration,
  });
}

/** What a move's blow costs from this Warden (`WardenDef.power`). */
function blow(h: Hollow, damage: number): number {
  return Math.round(damage * WARDEN_DEFS[h.boss!.warden].power);
}

function aimAtTraveller(s: CombatState, h: Hollow): number {
  const t = s.traveller;
  const dx = t.x - h.x;
  const dy = t.y - h.y;
  const d = Math.hypot(dx, dy);
  if (d > 0.001) {
    h.fx = dx / d;
    h.fy = dy / d;
  }
  return d;
}

/** A lane the Warden will run down: it ends up at the far end. */
function dashLane(
  s: CombatState,
  h: Hollow,
  x: number,
  y: number,
  dx: number,
  dy: number,
  len: number,
  duration: number,
  order?: number,
): void {
  const r = MOVE_RULES.dash;
  addTelegraph(s, {
    attack: 'wardenDash',
    owners: [h.id],
    shape: { kind: 'band', x, y, dx, dy, len, half: r.half },
    duration,
    damage: blow(h, r.damage),
    heavy: true,
    carryX: x + dx * (len - h.radius),
    carryY: y + dy * (len - h.radius),
    order,
  });
}

/** The run-through: two lanes shown at once. Returns when the second lands. */
function runThrough(s: CombatState, h: Hollow): number {
  const t = s.traveller;
  const r = MOVE_RULES.dash;
  const r2 = MOVE_RULES.dash2;
  aimAtTraveller(s, h);
  const first = r.windup + slow;
  dashLane(s, h, h.x, h.y, h.fx, h.fy, r.length, first, 1);
  // Where the first lane leaves the Warden (the arena wall may cut it short).
  const st = s.stage;
  const ex = Math.max(h.radius, Math.min(st.width - h.radius, h.x + h.fx * (r.length - h.radius)));
  const ey = Math.max(h.radius, Math.min(st.height - h.radius, h.y + h.fy * (r.length - h.radius)));
  const side = range(s.rng, 0, 1) < 0.5 ? -1 : 1;
  let ax = t.x - h.fy * side * r2.offset - ex;
  let ay = t.y + h.fx * side * r2.offset - ey;
  const al = Math.hypot(ax, ay);
  if (al < 1) {
    ax = -h.fx;
    ay = -h.fy;
  } else {
    ax /= al;
    ay /= al;
  }
  const second = first + HOLLOW_RULES.lungeSeconds + r2.second;
  dashLane(s, h, ex, ey, ax, ay, r2.length2, second, 2);
  b_aim(h, ex + ax * (r2.length2 - h.radius), ey + ay * (r2.length2 - h.radius), ax, ay);
  return second;
}

/** Scratch: where a multi-part move leaves the Warden, and which way it was going. */
const after = { x: 0, y: 0, dx: 0, dy: 0 };
function b_aim(_h: Hollow, x: number, y: number, dx: number, dy: number): void {
  after.x = x;
  after.y = y;
  after.dx = dx;
  after.dy = dy;
}

function waveTelegraph(
  s: CombatState,
  h: Hollow,
  x: number,
  y: number,
  dx: number,
  dy: number,
  duration: number,
  order?: number,
): void {
  const r = MOVE_RULES.wave;
  addTelegraph(s, {
    attack: 'wave',
    owners: [h.id],
    shape: { kind: 'band', x, y, dx, dy, len: r.length, half: r.half },
    duration,
    damage: blow(h, r.damage),
    heavy: true,
    effect: 'wave',
    order,
  });
}

function coneTelegraph(
  s: CombatState,
  h: Hollow,
  x: number,
  y: number,
  dir: number,
  duration: number,
  order?: number,
): void {
  const r = MOVE_RULES.cone;
  addTelegraph(s, {
    attack: 'flameCone',
    owners: [h.id],
    shape: { kind: 'cone', x, y, dir, half: r.half, r: r.reach },
    duration,
    damage: blow(h, r.damage),
    heavy: true,
    effect: 'burn',
    order,
  });
}

function boltTelegraph(s: CombatState, h: Hollow, dir: number, duration: number): void {
  const r = MOVE_RULES.bolt;
  addTelegraph(s, {
    attack: 'bolt',
    owners: [h.id],
    shape: {
      kind: 'band',
      x: h.x,
      y: h.y,
      dx: Math.cos(dir),
      dy: Math.sin(dir),
      len: r.length,
      half: r.half,
    },
    duration,
    damage: blow(h, r.damage),
    heavy: false,
  });
}

function patch(s: CombatState, h: Hollow, x: number, y: number, duration: number): void {
  const r = MOVE_RULES.rootPatches;
  addTelegraph(s, {
    attack: 'rootPatch',
    owners: [h.id],
    shape: { kind: 'circle', x, y, r: r.radius },
    duration,
    damage: blow(h, r.damage),
    heavy: true,
    effect: 'root',
  });
}

function chainBand(
  s: CombatState,
  h: Hollow,
  owners: number[],
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  extend: number,
  duration: number,
  order?: number,
): void {
  const r = MOVE_RULES.chain;
  const len = Math.hypot(cx - ax, cy - ay);
  if (len < 1) return;
  addTelegraph(s, {
    attack: 'chain',
    owners,
    shape: {
      kind: 'band',
      x: ax,
      y: ay,
      dx: (cx - ax) / len,
      dy: (cy - ay) / len,
      len: len + extend,
      half: r.half,
    },
    duration,
    damage: blow(h, r.damage),
    heavy: true,
    order,
  });
}

const point = { x: 0, y: 0 };

/** Where a scattered patch lands: on the traveller first, then around them. */
function scatterPoint(
  s: CombatState,
  first: boolean,
  near: number,
  far: number,
): { x: number; y: number } {
  const t = s.traveller;
  if (first) {
    point.x = t.x;
    point.y = t.y;
    return point;
  }
  const a = range(s.rng, 0, Math.PI * 2);
  const d = range(s.rng, near, far);
  const st = s.stage;
  point.x = Math.max(60, Math.min(st.width - 60, t.x + Math.cos(a) * d));
  point.y = Math.max(60, Math.min(st.height - 60, t.y + Math.sin(a) * d));
  return point;
}

/** The Warden's own bramble a lash from here along its facing would catch in, or null. */
function snagOf(s: CombatState, h: Hollow, reach: number): { id: number; along: number } | null {
  const r = MOVE_RULES.lash;
  let best = -1;
  let bestAlong = reach;
  for (const hz of s.hazards) {
    if (hz.kind !== 'bramble' || hz.owner !== h.id || hz.shape.kind !== 'circle') continue;
    const ox = hz.shape.x - h.x;
    const oy = hz.shape.y - h.y;
    const along = ox * h.fx + oy * h.fy;
    const side = Math.abs(-ox * h.fy + oy * h.fx);
    if (along < hz.shape.r + h.radius || along >= bestAlong) continue;
    if (side > hz.shape.r + r.half * 0.5) continue;
    best = hz.id;
    bestAlong = along;
  }
  if (best < 0) return null;
  snag.id = best;
  snag.along = bestAlong;
  return snag;
}
const snag = { id: 0, along: 0 };

/**
 * Run one step of a move. Returns the seconds until the next step, or -1 when the move
 * has no more steps.
 */
function runStep(s: CombatState, h: Hollow, move: MoveId, step: number): number {
  const b = h.boss!;
  const t = s.traveller;
  const lunge = HOLLOW_RULES.lungeSeconds;
  switch (move) {
    case 'dash': {
      if (step > 0) return -1;
      const r = MOVE_RULES.dash;
      aimAtTraveller(s, h);
      dashLane(s, h, h.x, h.y, h.fx, h.fy, r.length, r.windup + slow);
      return r.windup + slow + lunge + r.after;
    }
    case 'dash2': {
      if (step > 0) return -1;
      return runThrough(s, h) + lunge + MOVE_RULES.dash.after;
    }
    case 'windFire': {
      // Wind with fire: the two lanes, then a breath back down the last of them.
      if (step > 0) return -1;
      const breath = runThrough(s, h) + lunge + MOVE_RULES.pair.gap;
      coneTelegraph(s, h, after.x, after.y, Math.atan2(-after.dy, -after.dx), breath, 3);
      return breath + MOVE_RULES.cone.after;
    }
    case 'rootPatches': {
      if (step > 0) return -1;
      const r = MOVE_RULES.rootPatches;
      aimAtTraveller(s, h);
      const n = r.count[Math.min(b.phase, r.count.length - 1)]!;
      for (let i = 0; i < n; i++) {
        const p = scatterPoint(s, i === 0, r.spread[0], r.spread[1]);
        patch(s, h, p.x, p.y, r.windup + slow);
      }
      return r.windup + slow + r.after;
    }
    case 'leafSpark': {
      // Leaf with spark: two patches, and a chain that runs through them.
      if (step > 0) return -1;
      const r = MOVE_RULES.rootPatches;
      aimAtTraveller(s, h);
      const first = r.windup + slow;
      const second = first + MOVE_RULES.pair.gap;
      const ax = t.x;
      const ay = t.y;
      patch(s, h, ax, ay, first);
      const p = scatterPoint(s, false, 200, 300);
      const cx = p.x;
      const cy = p.y;
      patch(s, h, cx, cy, first);
      chainBand(s, h, [h.id], h.x, h.y, ax, ay, 0, second, 2);
      chainBand(s, h, [h.id], ax, ay, cx, cy, 0, second, 2);
      return second + MOVE_RULES.chain.after;
    }
    case 'hedge': {
      if (step > 0) return -1;
      const r = MOVE_RULES.hedge;
      const st = s.stage;
      aimAtTraveller(s, h);
      // The gap: on the side away from the Warden the first time, anywhere after; never
      // through the arena wall.
      let gap = Math.atan2(h.fy, h.fx);
      if (b.hedges > 0) gap += (Math.PI * 2 * Math.floor(range(s.rng, 0, r.places))) / r.places;
      b.hedges += 1;
      for (let k = 0; k < r.places; k++) {
        const gx = t.x + Math.cos(gap) * (r.ring + 60);
        const gy = t.y + Math.sin(gap) * (r.ring + 60);
        if (gx > 40 && gy > 40 && gx < st.width - 40 && gy < st.height - 40) break;
        gap += (Math.PI * 2) / r.places;
      }
      b.aim = gap;
      patch(s, h, t.x, t.y, r.windup + slow);
      for (let i = 1; i < r.places; i++) {
        const a = gap + (Math.PI * 2 * i) / r.places;
        const x = t.x + Math.cos(a) * r.ring;
        const y = t.y + Math.sin(a) * r.ring;
        if (x < 0 || y < 0 || x > st.width || y > st.height) continue;
        patch(s, h, x, y, r.windup + slow);
      }
      return r.windup + slow + r.after;
    }
    case 'lash': {
      if (step > 0) return -1;
      const r = MOVE_RULES.lash;
      const d = aimAtTraveller(s, h);
      // A bramble of its own standing between it and the traveller catches the whip: the
      // band stops there, and the Warden is hauled up against it.
      const caught = snagOf(s, h, Math.min(r.length, d - 20));
      const len = caught ? caught.along : r.length;
      addTelegraph(s, {
        attack: 'lash',
        owners: [h.id],
        shape: { kind: 'band', x: h.x, y: h.y, dx: h.fx, dy: h.fy, len, half: r.half },
        duration: r.windup + slow,
        damage: blow(h, r.damage),
        heavy: false,
        turn: caught ? caught.id : undefined,
        carryX: caught ? h.x + h.fx * (len + h.radius) : undefined,
        carryY: caught ? h.y + h.fy * (len + h.radius) : undefined,
      });
      return r.windup + slow + (caught ? lunge : 0) + r.after;
    }
    case 'wave': {
      if (step > 0) return -1;
      const r = MOVE_RULES.wave;
      aimAtTraveller(s, h);
      waveTelegraph(s, h, h.x, h.y, h.fx, h.fy, r.windup + slow);
      return r.windup + slow + r.after;
    }
    case 'crossWave': {
      if (step > 0) return -1;
      const r = MOVE_RULES.wave;
      const c = MOVE_RULES.crossWave;
      aimAtTraveller(s, h);
      waveTelegraph(s, h, h.x, h.y, h.fx, h.fy, r.windup + slow, 1);
      // A second wave across the first, rolling through where the traveller stands.
      const side = range(s.rng, 0, 1) < 0.5 ? -1 : 1;
      const px = -h.fy * side;
      const py = h.fx * side;
      const second = r.windup + slow + c.gap;
      waveTelegraph(s, h, t.x + px * c.sideStart, t.y + py * c.sideStart, -px, -py, second, 2);
      return second + r.after;
    }
    case 'waterStone': {
      // Water with stone: the shell goes up, and a wave rolls out from inside it.
      if (step > 0) return -1;
      const r = MOVE_RULES.wave;
      aimAtTraveller(s, h);
      if (b.shell === 0) {
        b.shell = b.shellMax;
        emit(s, { type: 'shellUp', id: h.id, layers: b.shell });
      }
      const at = r.windup + slow + MOVE_RULES.pair.gap;
      waveTelegraph(s, h, h.x, h.y, h.fx, h.fy, at);
      return at + r.after;
    }
    case 'summonWick': {
      if (step > 0) return -1;
      const r = MOVE_RULES.summonWick;
      const st = s.stage;
      aimAtTraveller(s, h);
      b.wicks += 1;
      let x: number;
      let y: number;
      if (b.warden === 'ringwright') {
        // Behind the traveller: the wave that is coming will roll over it.
        x = t.x + h.fx * 200;
        y = t.y + h.fy * 200;
      } else {
        // Off to one side: the traveller has to bring the wave round to it.
        const a = Math.atan2(h.fy, h.fx) + (range(s.rng, 0, 1) < 0.5 ? -1 : 1) * r.turn;
        x = h.x + Math.cos(a) * r.distance;
        y = h.y + Math.sin(a) * r.distance;
      }
      x = Math.max(90, Math.min(st.width - 90, x));
      y = Math.max(90, Math.min(st.height - 90, y));
      spawnHollow(s, 'wick', x, y, h.encounter);
      return r.time;
    }
    case 'shellUp': {
      if (step > 0) return -1;
      b.shell = b.shellMax;
      emit(s, { type: 'shellUp', id: h.id, layers: b.shell });
      return MOVE_RULES.shellUp.time;
    }
    case 'slam': {
      if (step > 0) return -1;
      const r = MOVE_RULES.slam;
      aimAtTraveller(s, h);
      addTelegraph(s, {
        attack: 'wardenSlam',
        owners: [h.id],
        shape: { kind: 'circle', x: h.x, y: h.y, r: r.radius },
        duration: r.windup + slow,
        damage: blow(h, r.damage),
        heavy: true,
      });
      return r.windup + slow + r.after;
    }
    case 'boulders': {
      // One at a time, each at where the traveller stands when it is thrown.
      const r = MOVE_RULES.boulders;
      if (step >= r.count) return -1;
      aimAtTraveller(s, h);
      const tg = addTelegraph(s, {
        attack: 'boulder',
        owners: [h.id],
        shape: { kind: 'circle', x: t.x, y: t.y, r: r.radius },
        duration: r.windup + slow,
        damage: blow(h, r.damage),
        heavy: true,
      });
      lob(s, tg.id, 'boulder', h, t.x, t.y, 0, r.windup + slow);
      return step === r.count - 1 ? r.windup + slow + r.after : r.gap;
    }
    case 'embers': {
      const r = MOVE_RULES.embers;
      if (step >= r.count) return -1;
      aimAtTraveller(s, h);
      const p = scatterPoint(s, step === 0, 90, r.spread);
      // Never close to her: there is always a way in to her back.
      const ox = p.x - h.x;
      const oy = p.y - h.y;
      const od = Math.hypot(ox, oy);
      if (od < r.clear) {
        const ux = od > 1 ? ox / od : h.fx;
        const uy = od > 1 ? oy / od : h.fy;
        p.x = h.x + ux * r.clear;
        p.y = h.y + uy * r.clear;
      }
      const tg = addTelegraph(s, {
        attack: 'ember',
        owners: [h.id],
        shape: { kind: 'circle', x: p.x, y: p.y, r: r.radius },
        duration: r.windup + slow,
        damage: blow(h, r.damage),
        heavy: true,
        effect: 'burn',
      });
      lob(s, tg.id, 'ember', h, p.x, p.y, 0, r.windup + slow);
      return step === r.count - 1 ? r.windup + slow + r.after : r.gap;
    }
    case 'cone': {
      if (step > 0) return -1;
      const r = MOVE_RULES.cone;
      aimAtTraveller(s, h);
      coneTelegraph(s, h, h.x, h.y, Math.atan2(h.fy, h.fx), r.windup + slow);
      return r.windup + slow + r.after;
    }
    case 'sweep': {
      if (step > 0) return -1;
      const r = MOVE_RULES.sweep;
      aimAtTraveller(s, h);
      const side = range(s.rng, 0, 1) < 0.5 ? -1 : 1;
      // Start one turn to the side and sweep through the traveller to the other.
      b.aim = Math.atan2(h.fy, h.fx) - side * r.turn;
      h.spin = side;
      for (let i = 0; i < 3; i++) {
        coneTelegraph(
          s,
          h,
          h.x,
          h.y,
          b.aim + side * r.turn * i,
          r.windup + slow + r.gap * i,
          i + 1,
        );
      }
      return r.windup + slow + r.gap * 2 + MOVE_RULES.cone.after;
    }
    case 'chain': {
      if (step > 0) return -1;
      const r = MOVE_RULES.chain;
      // From the Warden to the nearest Flit, to the next, and on to the traveller.
      b.links.length = 0;
      let fx = h.x;
      let fy = h.y;
      for (let n = 0; n < r.links; n++) {
        let next: Hollow | null = null;
        let nd = Number.POSITIVE_INFINITY;
        for (const o of s.hollows) {
          if (o.kind !== 'flit' || !isLive(o) || o.encounter !== h.encounter) continue;
          if (o.state === 'stagger' || b.links.includes(o.id)) continue;
          const d = Math.hypot(o.x - fx, o.y - fy);
          if (d < nd) {
            next = o;
            nd = d;
          }
        }
        if (!next) break;
        b.links.push(next.id);
        fx = next.x;
        fy = next.y;
      }
      if (b.links.length === 0) {
        aimAtTraveller(s, h);
        boltTelegraph(s, h, Math.atan2(h.fy, h.fx), MOVE_RULES.bolt.windup + slow);
        return MOVE_RULES.bolt.windup + slow + MOVE_RULES.bolt.after;
      }
      aimAtTraveller(s, h);
      const windup = r.windup + slow;
      fx = h.x;
      fy = h.y;
      let from = h.id;
      for (const id of b.links) {
        const o = findHollow(s, id)!;
        cancelTelegraphsOf(s, o.id);
        setState(o, 'channel', windup);
        chainBand(
          s,
          h,
          from === h.id ? [h.id, o.id] : [from, o.id, h.id],
          fx,
          fy,
          o.x,
          o.y,
          0,
          windup,
        );
        fx = o.x;
        fy = o.y;
        from = o.id;
      }
      chainBand(s, h, [from, h.id], fx, fy, t.x, t.y, r.past, windup);
      return windup + r.after;
    }
    case 'bolt': {
      if (step > 0) return -1;
      const r = MOVE_RULES.bolt;
      aimAtTraveller(s, h);
      boltTelegraph(s, h, Math.atan2(h.fy, h.fx), r.windup + slow);
      return r.windup + slow + r.after;
    }
    case 'fork': {
      // Two bolts in a V with the traveller between them: standing still is the answer.
      if (step > 0) return -1;
      const r = MOVE_RULES.fork;
      const d = aimAtTraveller(s, h);
      b.aim = Math.atan2(h.fy, h.fx);
      // However close the traveller stands, the lanes pass `clear` to either side of them.
      const need = (MOVE_RULES.bolt.half + r.clear) / Math.max(1, d);
      const spread = Math.max(r.spread, Math.asin(Math.min(0.95, need)));
      boltTelegraph(s, h, b.aim - spread, r.windup + slow);
      boltTelegraph(s, h, b.aim + spread, r.windup + slow);
      return r.windup + slow + r.after;
    }
    case 'summonFlits': {
      if (step > 0) return -1;
      const r = MOVE_RULES.summonFlits;
      b.flitCalls += 1;
      for (let i = flitsStanding(s, h); i < r.most; i++) {
        const a = range(s.rng, 0, Math.PI * 2);
        spawnHollow(
          s,
          'flit',
          h.x + Math.cos(a) * r.distance,
          h.y + Math.sin(a) * r.distance,
          h.encounter,
        );
      }
      return r.time;
    }
  }
}

function flitsStanding(s: CombatState, h: Hollow): number {
  let n = 0;
  for (const o of s.hollows)
    if (o.kind === 'flit' && isLive(o) && o.encounter === h.encounter) n += 1;
  return n;
}

/** Some moves are skipped when they would do nothing. */
function moveIsUseful(s: CombatState, h: Hollow, move: MoveId): boolean {
  const b = h.boss!;
  if (move === 'shellUp') return b.shell === 0 && b.shellWait <= 0;
  if (move === 'summonWick') {
    if (b.wicks >= MOVE_RULES.summonWick.total) return false;
    for (const o of s.hollows)
      if ((o.kind === 'wick' || o.carries) && isLive(o) && o.encounter === h.encounter)
        return false;
    return true;
  }
  if (move === 'summonFlits') {
    if (b.flitCalls >= MOVE_RULES.summonFlits.total) return false;
    return flitsStanding(s, h) < MOVE_RULES.summonFlits.most;
  }
  return true;
}

/**
 * One of the Warden's own telegraphs has landed. `touched`: the traveller stood in it (a
 * sidestep through it does not count). This is where a move is turned on the Warden.
 */
export function wardenLanded(s: CombatState, h: Hollow, tg: Telegraph, touched: boolean): void {
  const b = h.boss!;
  if (touched) b.moveHurt = true;
  if (tg.attack === 'lash' && tg.turn !== undefined) {
    for (let i = s.hazards.length - 1; i >= 0; i--) {
      if (s.hazards[i]!.id === tg.turn) s.hazards.splice(i, 1);
    }
    b.turned = 'snag';
  } else if (tg.attack === 'wave') {
    for (const o of s.hollows) {
      if (o.kind !== 'wick' || o.broken || o.encounter !== h.encounter) continue;
      if (!pointInShape(tg.shape, o.x, o.y, o.radius)) continue;
      drownWick(s, o);
      b.turned = 'drown';
    }
  } else if (tg.attack === 'boulder' && pointInShape(tg.shape, h.x, h.y, h.radius)) {
    // Its own stone comes down on it: a shell layer cracks, or with none it reels.
    if (b.shell > 1) {
      b.shell -= 1;
      emit(s, { type: 'shellCrack', id: h.id, left: b.shell });
    } else if (b.shell === 1) {
      b.shell = 0;
      emit(s, { type: 'shellCrack', id: h.id, left: 0 });
      emit(s, { type: 'shellBroken', id: h.id });
      b.shellWait = WARDEN_RULES.shellAgain;
      reelOpen(s, h, WARDEN_RULES.shellBrokenStagger, 'shell');
    } else {
      reelOpen(s, h, WARDEN_RULES.boulderStagger, 'boulder');
    }
  }
  // Its own blow lands on its own Hollow: the Hollow is thrown down, and the guard opens wide.
  if (tg.damage > 0 && companionMode(s) === 'free') {
    for (const o of s.hollows) {
      if (!o.companion || o.encounter !== h.encounter || !isLive(o)) continue;
      if (o.state === 'rising' || o.state === 'stagger') continue;
      if (!pointInShape(tg.shape, o.x, o.y)) continue;
      const carried = o.carries;
      let dx = o.x - h.x;
      let dy = o.y - h.y;
      if (tg.shape.kind === 'band') {
        dx = tg.shape.dx;
        dy = tg.shape.dy;
      }
      const d = Math.hypot(dx, dy) || 1;
      catchCompanion(s, o, tg.attack, dx / d, dy / d);
      if (carried) {
        h.shielded = false;
        b.turned = 'drown';
      } else if (b.turned === null) b.turned = 'caught';
    }
  }
}

/** The `hit` line: the first time a move of the Warden's costs flame, then now and again. */
export function wardenHurt(s: CombatState, h: Hollow): void {
  const b = h.boss!;
  if (s.time - b.saidHit < WARDEN_RULES.hitLineEvery) return;
  b.saidHit = s.time;
  say(s, b.warden, `warden.${b.warden}.hit`);
}

/** A move is over: was it answered? Open the guard, or count it toward tiring. */
function endMove(s: CombatState, h: Hollow): void {
  const b = h.boss!;
  const def = WARDEN_DEFS[b.warden];
  const phase = def.phases[b.phase]!;
  const move = b.move!;
  const t = s.traveller;
  b.move = null;
  b.links.length = 0;
  const rule = MOVE_OPEN[move];
  // A shell, or a cold wick still burning, stands between an answer and the guard.
  const blocked = b.shell > 0 || h.shielded;
  let open = 0;
  let cause: OpenCause = 'step';
  let bonus = 1;
  if (!blocked && !b.moveHurt) {
    if (b.turned === 'snag') {
      open = WARDEN_RULES.snagOpen;
      bonus = 1 + WARDEN_RULES.snagBonus;
      cause = 'snag';
    } else if (b.turned === 'drown') {
      open = WARDEN_RULES.drownOpen;
      cause = 'drown';
    } else if (b.turned === 'link') {
      open = WARDEN_RULES.linkOpen;
      cause = 'link';
    } else if (b.turned === 'caught') {
      open = WARDEN_RULES.caughtOpen;
      bonus = 1 + WARDEN_RULES.caughtBonus;
      cause = 'caught';
    } else if (rule.open > 0) {
      open = phase.open ?? rule.open;
      if (rule.near !== undefined && Math.hypot(t.x - h.x, t.y - h.y) > rule.near) {
        open = WARDEN_RULES.openFar;
      }
    }
  }
  if (open <= 0 && rule.open > 0 && !blocked) {
    b.unanswered += 1;
    if (b.unanswered >= def.tireAfter) {
      open = def.tireOpen;
      cause = 'tired';
    }
  }
  const rest = phase.rest * (b.introMove ? WARDEN_RULES.introRest : 1);
  b.turned = null;
  b.introMove = false;
  b.stepT = open + rest;
  if (open > 0) openWarden(s, h, open, cause, bonus);
  else setState(h, 'recover', WARDEN_RULES.recover);
}

function startMove(h: Hollow, move: MoveId, intro: boolean): void {
  const b = h.boss!;
  b.move = move;
  b.step = 0;
  b.stepT = 0;
  b.moveHurt = false;
  b.turned = null;
  b.introMove = intro;
  setState(h, 'windup', 0);
}

export function stepBoss(s: CombatState, h: Hollow, dt: number, pushed: boolean): void {
  const b = h.boss!;
  const def = WARDEN_DEFS[b.warden];
  const phase = def.phases[b.phase]!;
  const t = s.traveller;
  h.stateT += dt;
  if (b.shellWait > 0) b.shellWait = Math.max(0, b.shellWait - dt);
  if (b.quiet) b.quiet = Math.max(0, b.quiet - dt);

  if (h.state === 'kneel') return;
  if (b.openFor > 0) {
    b.openFor = Math.max(0, b.openFor - dt);
    if (b.openFor === 0) {
      b.bonus = 1;
      emit(s, { type: 'wardenClosed', id: h.id });
    }
  }
  if (h.state === 'rising') {
    if (h.stateT >= h.stateDuration) setState(h, 'approach', 0);
    return;
  }
  if (h.state === 'stagger') {
    if (h.stateT >= h.stateDuration) {
      setState(h, 'approach', 0);
      emit(s, { type: 'wardenClosed', id: h.id });
    }
    return;
  }
  if (h.state === 'attack') {
    const u = Math.min(1, h.stateT / h.stateDuration);
    h.x = h.fromX + (h.toX - h.fromX) * u;
    h.y = h.fromY + (h.toY - h.fromY) * u;
    if (u >= 1) setState(h, b.move ? 'windup' : 'recover', WARDEN_RULES.recover);
    return;
  }

  b.stepT -= dt;
  if (b.move) {
    if (b.move === 'chain' && b.links.length > 0) {
      // A link broken before it fires: the chain has nowhere to go but back.
      let whole = true;
      for (const id of b.links) if (!findHollow(s, id)) whole = false;
      if (!whole) {
        cancelTelegraphsOf(s, h.id);
        b.turned = 'link';
        endMove(s, h);
        return;
      }
    }
    if (b.stepT > 0) return;
    slow = phase.slow ?? 0;
    const wait = runStep(s, h, b.move, b.step);
    if (wait < 0) endMove(s, h);
    else {
      b.step += 1;
      b.stepT = wait;
    }
    return;
  }

  // Between moves: kneel through an opening, then drift to the distance they like.
  if (h.state === 'recover') {
    if (h.stateT >= h.stateDuration) setState(h, 'approach', 0);
  } else if (!pushed && h.rooted <= 0 && s.status === 'active') {
    const dx = t.x - h.x;
    const dy = t.y - h.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.001) {
      h.fx = dx / d;
      h.fy = dy / d;
      const slowed = h.soaked > 0 ? 0.7 : 1;
      if (d > def.range + 80) {
        h.x += h.fx * h.speed * slowed * dt;
        h.y += h.fy * h.speed * slowed * dt;
      }
      // It holds its ground when the traveller closes in: a duel is fought close, and a
      // Warden that backs away ends up in a corner.
    }
  }
  // No move begins while a line of the Warden's is being read, or while its guard is open.
  if (b.stepT > 0 || (b.quiet ?? 0) > 0 || b.openFor > 0 || s.status !== 'active') return;
  // A phase's new move is shown once, alone, before the round begins.
  const intro = phase.intro;
  while (intro && b.intro < intro.length) {
    const move = intro[b.intro]!;
    b.intro += 1;
    if (!moveIsUseful(s, h, move)) continue;
    startMove(h, move, true);
    return;
  }
  const moves = phase.moves;
  for (let tries = 0; tries < moves.length; tries++) {
    const move = moves[b.moveIndex % moves.length]!;
    b.moveIndex += 1;
    if (!moveIsUseful(s, h, move)) continue;
    startMove(h, move, false);
    return;
  }
  b.stepT = 0.5;
}
