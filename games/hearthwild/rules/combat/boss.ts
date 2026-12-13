/** Wardens and the Ringwright: phases of cold-mirror moves, each a set of frost telegraphs. */
import { HOLLOW_RULES } from '../../content/enemies';
import { MOVE_RULES, type MoveId, WARDEN_DEFS, WARDEN_RULES } from '../../content/wardens';
import { range } from '../rng';
import { addTelegraph, cancelTelegraphsOf, emit, isLive, setState, spawnHollow } from './core';
import type { CombatState, Hollow, Projectile } from './types';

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

function dashTelegraph(s: CombatState, h: Hollow, windup: number): void {
  const r = MOVE_RULES.dash;
  aimAtTraveller(s, h);
  addTelegraph(s, {
    attack: 'wardenDash',
    owners: [h.id],
    shape: { kind: 'band', x: h.x, y: h.y, dx: h.fx, dy: h.fy, len: r.length, half: r.half },
    duration: windup,
    damage: blow(h, r.damage),
    heavy: windup >= 0.9,
    carryX: h.x + h.fx * (r.length - h.radius),
    carryY: h.y + h.fy * (r.length - h.radius),
  });
}

function waveTelegraph(
  s: CombatState,
  h: Hollow,
  x: number,
  y: number,
  dx: number,
  dy: number,
): void {
  const r = MOVE_RULES.wave;
  addTelegraph(s, {
    attack: 'wave',
    owners: [h.id],
    shape: { kind: 'band', x, y, dx, dy, len: r.length, half: r.half },
    duration: r.windup,
    damage: blow(h, r.damage),
    heavy: true,
    effect: 'wave',
  });
}

function coneTelegraph(s: CombatState, h: Hollow, dir: number, windup: number): void {
  const r = MOVE_RULES.cone;
  addTelegraph(s, {
    attack: 'flameCone',
    owners: [h.id],
    shape: { kind: 'cone', x: h.x, y: h.y, dir, half: r.half, r: r.reach },
    duration: windup,
    damage: blow(h, r.damage),
    heavy: true,
    effect: 'burn',
  });
}

function boltTelegraph(s: CombatState, h: Hollow): void {
  const r = MOVE_RULES.bolt;
  aimAtTraveller(s, h);
  addTelegraph(s, {
    attack: 'bolt',
    owners: [h.id],
    shape: { kind: 'band', x: h.x, y: h.y, dx: h.fx, dy: h.fy, len: r.length, half: r.half },
    duration: r.windup,
    damage: blow(h, r.damage),
    heavy: false,
  });
}

/** Where a scattered patch lands: on the traveller first, then around them. */
function scatterPoint(
  s: CombatState,
  first: boolean,
  near: number,
  far: number,
): { x: number; y: number } {
  const t = s.traveller;
  if (first) return { x: t.x, y: t.y };
  const a = range(s.rng, 0, Math.PI * 2);
  const d = range(s.rng, near, far);
  const st = s.stage;
  return {
    x: Math.max(60, Math.min(st.width - 60, t.x + Math.cos(a) * d)),
    y: Math.max(60, Math.min(st.height - 60, t.y + Math.sin(a) * d)),
  };
}

/**
 * Run one step of a move. Returns the seconds until the next step, or -1 when the move
 * has no more steps.
 */
function runStep(s: CombatState, h: Hollow, move: MoveId, step: number): number {
  const b = h.boss!;
  const t = s.traveller;
  switch (move) {
    case 'dash': {
      if (step > 0) return -1;
      const r = MOVE_RULES.dash;
      dashTelegraph(s, h, r.windup);
      return r.windup + HOLLOW_RULES.lungeSeconds + r.after;
    }
    case 'dash2': {
      if (step > 1) return -1;
      const r = MOVE_RULES.dash2;
      dashTelegraph(s, h, step === 0 ? r.windup : r.second);
      return (step === 0 ? r.windup + 0.2 : r.second + r.after) + HOLLOW_RULES.lungeSeconds;
    }
    case 'rootPatches': {
      if (step > 0) return -1;
      const r = MOVE_RULES.rootPatches;
      aimAtTraveller(s, h);
      const n = r.count[Math.min(b.phase, r.count.length - 1)]!;
      for (let i = 0; i < n; i++) {
        const p = scatterPoint(s, i === 0, r.spread[0], r.spread[1]);
        addTelegraph(s, {
          attack: 'rootPatch',
          owners: [h.id],
          shape: { kind: 'circle', x: p.x, y: p.y, r: r.radius },
          duration: r.windup,
          damage: blow(h, r.damage),
          heavy: true,
          effect: 'root',
        });
      }
      return r.windup + r.after;
    }
    case 'lash': {
      if (step > 0) return -1;
      const r = MOVE_RULES.lash;
      aimAtTraveller(s, h);
      addTelegraph(s, {
        attack: 'lash',
        owners: [h.id],
        shape: { kind: 'band', x: h.x, y: h.y, dx: h.fx, dy: h.fy, len: r.length, half: r.half },
        duration: r.windup,
        damage: blow(h, r.damage),
        heavy: false,
      });
      return r.windup + r.after;
    }
    case 'wave': {
      if (step > 0) return -1;
      const r = MOVE_RULES.wave;
      aimAtTraveller(s, h);
      waveTelegraph(s, h, h.x, h.y, h.fx, h.fy);
      return r.windup + r.after;
    }
    case 'crossWave': {
      const r = MOVE_RULES.wave;
      const c = MOVE_RULES.crossWave;
      if (step === 0) {
        aimAtTraveller(s, h);
        waveTelegraph(s, h, h.x, h.y, h.fx, h.fy);
        return c.gap;
      }
      if (step === 1) {
        // A second wave across the first, rolling through where the traveller stands.
        const side = range(s.rng, 0, 1) < 0.5 ? -1 : 1;
        const px = -h.fy * side;
        const py = h.fx * side;
        waveTelegraph(s, h, t.x + px * c.sideStart, t.y + py * c.sideStart, -px, -py);
        return r.windup + r.after;
      }
      return -1;
    }
    case 'summonWick': {
      if (step > 0) return -1;
      const r = MOVE_RULES.summonWick;
      aimAtTraveller(s, h);
      b.wicks += 1;
      spawnHollow(s, 'wick', h.x - h.fx * r.distance, h.y - h.fy * r.distance, h.encounter);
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
        duration: r.windup,
        damage: blow(h, r.damage),
        heavy: true,
      });
      return r.windup + r.after;
    }
    case 'boulders':
    case 'embers': {
      const r = move === 'boulders' ? MOVE_RULES.boulders : MOVE_RULES.embers;
      const n =
        move === 'boulders'
          ? MOVE_RULES.boulders.count[Math.min(b.phase, MOVE_RULES.boulders.count.length - 1)]!
          : MOVE_RULES.embers.count;
      if (step >= n) return -1;
      aimAtTraveller(s, h);
      const p = scatterPoint(s, step === 0, 90, r.spread);
      const tg = addTelegraph(s, {
        attack: move === 'boulders' ? 'boulder' : 'ember',
        owners: [h.id],
        shape: { kind: 'circle', x: p.x, y: p.y, r: r.radius },
        duration: r.windup,
        damage: blow(h, r.damage),
        heavy: true,
        effect: move === 'embers' ? 'burn' : 'none',
      });
      lob(s, tg.id, move === 'boulders' ? 'boulder' : 'ember', h, p.x, p.y, 0, r.windup);
      return step === n - 1 ? r.windup + r.after : r.gap;
    }
    case 'cone': {
      if (step > 0) return -1;
      const r = MOVE_RULES.cone;
      aimAtTraveller(s, h);
      coneTelegraph(s, h, Math.atan2(h.fy, h.fx), r.windup);
      return r.windup + r.after;
    }
    case 'sweep': {
      if (step > 2) return -1;
      const r = MOVE_RULES.sweep;
      if (step === 0) {
        aimAtTraveller(s, h);
        const side = range(s.rng, 0, 1) < 0.5 ? -1 : 1;
        // Start one turn to the side and sweep through the traveller to the other.
        b.aim = Math.atan2(h.fy, h.fx) - side * r.turn;
        h.spin = side;
      }
      coneTelegraph(s, h, b.aim + h.spin * r.turn * step, r.windup);
      return step === 2 ? r.windup + MOVE_RULES.cone.after : r.gap;
    }
    case 'chain': {
      if (step > 0) return -1;
      const r = MOVE_RULES.chain;
      const members: Hollow[] = [h];
      for (const o of s.hollows) {
        if (o === h || !isLive(o) || o.kind === 'wick' || o.state === 'rising') continue;
        if (o.state === 'stagger' || o.encounter !== h.encounter) continue;
        members.push(o);
      }
      if (members.length < 2) {
        boltTelegraph(s, h);
        return MOVE_RULES.bolt.windup + MOVE_RULES.bolt.after;
      }
      // Join them in a ring, ordered round their middle.
      let cx = 0;
      let cy = 0;
      for (const m of members) {
        cx += m.x / members.length;
        cy += m.y / members.length;
      }
      members.sort((a, c) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(c.y - cy, c.x - cx));
      const links = members.length === 2 ? 1 : members.length;
      for (const m of members) {
        if (m === h) continue;
        cancelTelegraphsOf(s, m.id);
        setState(m, 'channel', r.windup);
      }
      for (let i = 0; i < links; i++) {
        const a = members[i]!;
        const c = members[(i + 1) % members.length]!;
        const len = Math.hypot(c.x - a.x, c.y - a.y);
        if (len < 1) continue;
        addTelegraph(s, {
          attack: 'chain',
          owners: [a.id, c.id],
          shape: {
            kind: 'band',
            x: a.x,
            y: a.y,
            dx: (c.x - a.x) / len,
            dy: (c.y - a.y) / len,
            len,
            half: r.half,
          },
          duration: r.windup,
          damage: blow(h, r.damage),
          heavy: true,
        });
      }
      return r.windup + r.after;
    }
    case 'bolt': {
      if (step > 0) return -1;
      boltTelegraph(s, h);
      return MOVE_RULES.bolt.windup + MOVE_RULES.bolt.after;
    }
    case 'summonFlits': {
      if (step > 0) return -1;
      const r = MOVE_RULES.summonFlits;
      b.flitCalls += 1;
      for (let i = 0; i < r.count; i++) {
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

/** Some moves are skipped when they would do nothing. */
function moveIsUseful(s: CombatState, h: Hollow, move: MoveId): boolean {
  const b = h.boss!;
  if (move === 'shellUp') return b.shell === 0 && b.shellWait <= 0;
  if (move === 'summonWick') {
    if (b.wicks >= MOVE_RULES.summonWick.total) return false;
    for (const o of s.hollows)
      if (o.kind === 'wick' && isLive(o) && o.encounter === h.encounter) return false;
    return true;
  }
  if (move === 'summonFlits') {
    if (b.flitCalls >= MOVE_RULES.summonFlits.total) return false;
    let n = 0;
    for (const o of s.hollows) if (o.kind === 'flit' && isLive(o)) n += 1;
    return n + MOVE_RULES.summonFlits.count <= MOVE_RULES.summonFlits.most;
  }
  return true;
}

export function stepBoss(s: CombatState, h: Hollow, dt: number, pushed: boolean): void {
  const b = h.boss!;
  const def = WARDEN_DEFS[b.warden];
  const t = s.traveller;
  h.stateT += dt;
  if (b.shellWait > 0) b.shellWait = Math.max(0, b.shellWait - dt);
  if (b.quiet) b.quiet = Math.max(0, b.quiet - dt);

  if (h.state === 'kneel') return;
  if (h.state === 'rising') {
    if (h.stateT >= h.stateDuration) setState(h, 'approach', 0);
    return;
  }
  if (h.state === 'stagger') {
    if (h.stateT >= h.stateDuration) setState(h, 'approach', 0);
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
    if (b.stepT > 0) return;
    const wait = runStep(s, h, b.move, b.step);
    if (wait < 0) {
      b.move = null;
      b.stepT = def.phases[b.phase]!.rest;
      setState(h, 'recover', WARDEN_RULES.recover);
    } else {
      b.step += 1;
      b.stepT = wait;
    }
    return;
  }

  // Between moves: stand open for a moment, then drift to the distance they like.
  if (h.state === 'recover') {
    if (h.stateT >= h.stateDuration) setState(h, 'approach', 0);
  } else if (!pushed && h.rooted <= 0 && s.status === 'active') {
    const dx = t.x - h.x;
    const dy = t.y - h.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.001) {
      h.fx = dx / d;
      h.fy = dy / d;
      const slow = h.soaked > 0 ? 0.7 : 1;
      if (d > def.range + 80) {
        h.x += h.fx * h.speed * slow * dt;
        h.y += h.fy * h.speed * slow * dt;
      } else if (d < def.range - 140) {
        h.x -= h.fx * h.speed * 0.5 * slow * dt;
        h.y -= h.fy * h.speed * 0.5 * slow * dt;
      }
    }
  }
  // No move begins while a line of the Warden's is being read.
  if (b.stepT > 0 || (b.quiet ?? 0) > 0 || s.status !== 'active') return;
  const moves = def.phases[b.phase]!.moves;
  for (let tries = 0; tries < moves.length; tries++) {
    const move = moves[b.moveIndex % moves.length]!;
    b.moveIndex += 1;
    if (!moveIsUseful(s, h, move)) continue;
    b.move = move;
    b.step = 0;
    b.stepT = 0;
    setState(h, 'windup', 0);
    return;
  }
  b.stepT = 0.5;
}
