/** Hollow behaviour: approach, circle, wind up (a frost telegraph), attack, recover. */
import { GALE_STEP, KILN_BREATH, STATUS, TIDE_WALL } from '../../content/blessings';
import {
  CHARGER,
  HOLLOW_DEFS,
  HOLLOW_RULES,
  HOLLOW_SCALE,
  type HollowKind,
} from '../../content/enemies';
import { WARDEN_DEFS, WARDEN_RULES } from '../../content/wardens';
import { range } from '../rng';
import { stepBoss } from './boss';
import {
  addTelegraph,
  applyPush,
  cancelTelegraphsOf,
  companionMode,
  damageHollow,
  emit,
  findHollow,
  isLive,
  resolveBody,
  setState,
  sweepBody,
} from './core';
import { hasNav, wayToTraveller } from './nav';
import type { CombatState, Hollow } from './types';
import { clearLine, fliesOver } from './walls';

/** Scratch: where a Hollow behind a wall heads next. */
const WAY = { x: 0, y: 0 };

/** Walk toward a point at the Hollow's pace (statuses applied). Returns the distance left. */
export function walkToward(h: Hollow, x: number, y: number, pace: number, dt: number): number {
  const dx = x - h.x;
  const dy = y - h.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.001) return 0;
  h.fx = dx / d;
  h.fy = dy / d;
  const step = Math.min(d, paceOf(h, pace) * dt);
  h.x += h.fx * step;
  h.y += h.fy * step;
  return d - step;
}

function paceOf(h: Hollow, pace: number): number {
  if (h.rooted > 0) return 0;
  let v = pace;
  if (h.soaked > 0) v *= 1 - TIDE_WALL.soakSlow;
  if (h.slowed > 0) v *= 1 - GALE_STEP.galeSlow;
  return v;
}

function face(h: Hollow, x: number, y: number): number {
  const dx = x - h.x;
  const dy = y - h.y;
  const d = Math.hypot(dx, dy);
  if (d > 0.001) {
    h.fx = dx / d;
    h.fy = dy / d;
  }
  return d;
}

function attackersNow(s: CombatState): number {
  let n = 0;
  for (const h of s.hollows) {
    if (h.broken || h.boss) continue;
    if (h.state === 'windup' || h.state === 'hesitate') n += 1;
  }
  return n;
}

function canAttack(s: CombatState, h: Hollow): boolean {
  if (s.status !== 'active' || h.pause > 0 || s.respite > 0) return false;
  if (h.rooted > 0 && (h.kind === 'stalker' || h.kind === 'flit')) return false;
  return attackersNow(s) < s.stage.maxAttackers;
}

/** Begin an attack, unless this is a companion that flinches first (Shalefall). */
function beginAttack(s: CombatState, h: Hollow): void {
  if (h.companion) {
    const w = findHollow(s, s.wardenId);
    if (w?.boss && WARDEN_DEFS[w.boss.warden].companion.hesitates && h.hesitated !== w.boss.phase) {
      h.hesitated = w.boss.phase;
      setState(h, 'hesitate', WARDEN_RULES.hesitate);
      emit(s, { type: 'hesitate', id: h.id });
      return;
    }
  }
  windUp(s, h);
}

/**
 * A stilled companion keeps out of the fight for as long as it lasts: when the traveller or the
 * Warden comes near, it shuffles off, so "out of the fight" is never said from inside it.
 */
function keepAside(s: CombatState, h: Hollow, dt: number, room: number): void {
  const t = s.traveller;
  const w = findHollow(s, s.wardenId);
  let nx = t.x;
  let ny = t.y;
  let near = Math.hypot(h.x - t.x, h.y - t.y);
  if (w && w !== h && !w.broken) {
    const d = Math.hypot(h.x - w.x, h.y - w.y);
    if (d < near) {
      near = d;
      nx = w.x;
      ny = w.y;
    }
  }
  if (near >= room) return;
  const edge = 150;
  // Away from whoever is nearest; along the wall when a wall is in the way.
  let ax = near > 0.001 ? (h.x - nx) / near : 1;
  let ay = near > 0.001 ? (h.y - ny) / near : 0;
  const go = WARDEN_RULES.asideSpeed * dt;
  const x = h.x + ax * go;
  const y = h.y + ay * go;
  if (x < edge || x > s.stage.width - edge) {
    ax = 0;
    ay = ay >= 0 ? 1 : -1;
  } else if (y < edge || y > s.stage.height - edge) {
    ay = 0;
    ax = ax >= 0 ? 1 : -1;
  }
  h.x = Math.max(edge, Math.min(s.stage.width - edge, h.x + ax * go));
  h.y = Math.max(edge, Math.min(s.stage.height - edge, h.y + ay * go));
}

function windUp(s: CombatState, h: Hollow): void {
  const t = s.traveller;
  const kind = h.kind as HollowKind;
  const def = HOLLOW_DEFS[kind];
  const d = face(h, t.x, t.y);
  setState(h, 'windup', 0);
  if (h.charger) {
    const c = CHARGER;
    addTelegraph(s, {
      attack: 'charge',
      owners: [h.id],
      shape: { kind: 'band', x: h.x, y: h.y, dx: h.fx, dy: h.fy, len: c.length, half: c.half },
      duration: c.windup,
      damage: h.damage,
      heavy: true,
      carryX: h.x + h.fx * (c.length - h.radius),
      carryY: h.y + h.fy * (c.length - h.radius),
    });
  } else if (kind === 'stalker') {
    addTelegraph(s, {
      attack: 'lunge',
      owners: [h.id],
      shape: { kind: 'band', x: h.x, y: h.y, dx: h.fx, dy: h.fy, len: def.reach, half: def.size },
      duration: def.windup,
      damage: h.damage,
      heavy: def.heavy,
      carryX: h.x + h.fx * (def.reach - h.radius),
      carryY: h.y + h.fy * (def.reach - h.radius),
    });
  } else if (kind === 'flit') {
    const reach = Math.min(d, def.reach);
    const cx = h.x + h.fx * reach;
    const cy = h.y + h.fy * reach;
    addTelegraph(s, {
      attack: 'peck',
      owners: [h.id],
      shape: { kind: 'circle', x: cx, y: cy, r: def.size },
      duration: def.windup,
      damage: h.damage,
      heavy: def.heavy,
      carryX: cx - h.fx * (h.radius + 20),
      carryY: cy - h.fy * (h.radius + 20),
    });
  } else if (kind === 'spitter') {
    const tg = addTelegraph(s, {
      attack: 'shard',
      owners: [h.id],
      shape: { kind: 'circle', x: t.x, y: t.y, r: def.size },
      duration: def.windup,
      damage: h.damage,
      heavy: def.heavy,
    });
    s.projectiles.push({
      id: s.nextId++,
      telegraph: tg.id,
      kind: 'shard',
      fromX: h.x,
      fromY: h.y,
      toX: t.x,
      toY: t.y,
      t: 0,
      duration: def.windup,
    });
  } else if (kind === 'brute') {
    addTelegraph(s, {
      attack: 'slam',
      owners: [h.id],
      shape: { kind: 'circle', x: h.x, y: h.y, r: def.size },
      duration: def.windup,
      damage: h.damage,
      heavy: def.heavy,
    });
  }
}

function hasTelegraph(s: CombatState, id: number): boolean {
  for (const tg of s.telegraphs) if (tg.owners.includes(id)) return true;
  return false;
}

function stepKind(s: CombatState, h: Hollow, dt: number, pushed: boolean): void {
  const t = s.traveller;
  const kind = h.kind as HollowKind;
  const def = HOLLOW_DEFS[kind];
  h.stateT += dt;

  // A companion the Warden holds back, or one that will not strike, stands out of the fight.
  if (h.companion && h.state !== 'still' && h.state !== 'warmed' && h.state !== 'rising') {
    const mode = companionMode(s);
    if (mode !== 'free') {
      if (hasTelegraph(s, h.id)) cancelTelegraphsOf(s, h.id);
      if (h.state !== 'approach') setState(h, 'approach', 0);
      face(h, t.x, t.y);
      if (s.status === 'active')
        keepAside(s, h, dt, mode === 'refuses' ? WARDEN_RULES.refuseAside : WARDEN_RULES.keepAside);
      return;
    }
  }

  switch (h.state) {
    case 'rising':
      if (h.stateT >= h.stateDuration) setState(h, 'approach', 0);
      return;
    case 'stagger':
      if (h.stateT >= h.stateDuration) setState(h, 'approach', 0);
      return;
    case 'still':
      // A stilled companion walks off to the side, then stands.
      if (h.companion && h.stateDuration > 0 && h.stateT <= h.stateDuration + dt) {
        const u = Math.min(1, h.stateT / h.stateDuration);
        const e = u * (2 - u);
        h.x = h.fromX + (h.toX - h.fromX) * e;
        h.y = h.fromY + (h.toY - h.fromY) * e;
        resolveBody(s, h);
      } else if (h.companion && s.status === 'active') keepAside(s, h, dt, WARDEN_RULES.keepAside);
      return;
    case 'warmed':
    case 'kneel':
      return;
    case 'hesitate':
      if (h.stateT >= h.stateDuration) windUp(s, h);
      return;
    case 'channel':
      if (h.stateT >= h.stateDuration) setState(h, 'approach', 0);
      return;
    case 'windup':
      // Ended by the telegraph landing or being cancelled.
      if (!hasTelegraph(s, h.id)) setState(h, 'approach', 0);
      return;
    case 'attack': {
      const u = Math.min(1, h.stateT / h.stateDuration);
      h.x = h.fromX + (h.toX - h.fromX) * u;
      h.y = h.fromY + (h.toY - h.fromY) * u;
      if (u >= 1) setState(h, 'recover', h.charger ? CHARGER.recover : def.recover);
      return;
    }
    case 'recover':
      if (h.stateT >= h.stateDuration) {
        setState(h, 'approach', 0);
        const pause = h.charger ? CHARGER.pause : def.pause;
        h.pause = range(s.rng, pause[0], pause[1]) * HOLLOW_SCALE[s.stage.destination].pause;
      }
      return;
  }
  if (kind === 'wick' || pushed) return;

  // Behind a wall from the lantern: walk the way round (the same way the gold arrow shows).
  if (hasNav(s) && !clearLine(s, h.x, h.y, t.x, t.y, 14, fliesOver(s, h))) {
    if (fliesOver(s, h)) {
      // Only a gate stops a Flit: it waits there.
      face(h, t.x, t.y);
      return;
    }
    if (h.state !== 'approach') setState(h, 'approach', 0);
    if (wayToTraveller(s, h.x, h.y, WAY)) {
      face(h, WAY.x, WAY.y);
      walkToward(h, WAY.x, WAY.y, h.speed, dt);
    }
    return;
  }

  const d = face(h, t.x, t.y);
  if (kind === 'stalker' || kind === 'flit') {
    if (h.state === 'approach') {
      if (d > def.engage) walkToward(h, t.x, t.y, h.speed, dt);
      else setState(h, 'circle', 0);
    } else {
      if (d > def.engage * 1.5) setState(h, 'approach', 0);
      else {
        // Circle: sideways round the traveller, drifting back to the ring it likes.
        const drift = (d - def.engage * 0.9) / def.engage;
        const tx = -h.fy * h.spin + h.fx * drift * 2;
        const ty = h.fx * h.spin + h.fy * drift * 2;
        const pace = paceOf(h, h.speed * 0.7);
        const len = Math.hypot(tx, ty) || 1;
        h.x += (tx / len) * pace * dt;
        h.y += (ty / len) * pace * dt;
      }
    }
    if (d <= def.engage * 1.25 && canAttack(s, h)) beginAttack(s, h);
  } else if (kind === 'spitter') {
    if (d < 300) {
      // Backs away, still facing you.
      const pace = paceOf(h, h.speed);
      h.x -= h.fx * pace * dt;
      h.y -= h.fy * pace * dt;
    } else if (d > def.engage + 100) {
      walkToward(h, t.x, t.y, h.speed, dt);
    } else {
      const pace = paceOf(h, h.speed * 0.5);
      h.x += -h.fy * h.spin * pace * dt;
      h.y += h.fx * h.spin * pace * dt;
    }
    if (d <= def.reach && canAttack(s, h)) beginAttack(s, h);
  } else if (kind === 'brute') {
    if (d > def.engage) walkToward(h, t.x, t.y, h.speed, dt);
    else if (canAttack(s, h)) beginAttack(s, h);
  }
}

/** Scratch: each Hollow's place at the start of a step (x, y pairs; grows with the field). */
const FROM: number[] = [];

export function stepHollows(s: CombatState, dt: number): void {
  // Frost shields from Wicks.
  for (const h of s.hollows) {
    h.shielded = false;
    if (h.broken || h.kind === 'wick' || !isLive(h)) continue;
    for (const w of s.hollows) {
      // A Hollow that carries its Warden's wick shields the Warden, and nothing else.
      // (A wick the lock's wave rolled over is out until it dries.)
      if ((w.kind !== 'wick' && !(w.carries && h.boss)) || !isLive(w) || w.soaked > 0) continue;
      const r = HOLLOW_RULES.wickRadius + h.radius;
      const dx = w.x - h.x;
      const dy = w.y - h.y;
      // A Warden is lit by any cold wick of its own, wherever in its arena it stands.
      if (h.boss ? w.encounter === h.encounter : dx * dx + dy * dy <= r * r) {
        h.shielded = true;
        break;
      }
    }
  }

  const count = s.hollows.length;
  // Where each stood when the step began: the bodies are swept from there at the end, so a
  // shove, a lunge or a crowd never leaves one beyond a thin wall.
  for (let i = 0; i < count; i++) {
    FROM[i * 2] = s.hollows[i]!.x;
    FROM[i * 2 + 1] = s.hollows[i]!.y;
  }
  for (let i = 0; i < count; i++) {
    const h = s.hollows[i]!;
    if (h.broken) continue;
    if (h.rooted > 0) h.rooted = Math.max(0, h.rooted - dt);
    if (h.soaked > 0) h.soaked = Math.max(0, h.soaked - dt);
    if (h.slowed > 0) h.slowed = Math.max(0, h.slowed - dt);
    if (h.pause > 0) h.pause = Math.max(0, h.pause - dt);
    if (h.burning > 0) {
      h.burning = Math.max(0, h.burning - dt);
      h.burnTick -= dt;
      if (h.burnTick <= 0) {
        h.burnTick += STATUS.burnTick;
        damageHollow(s, h, KILN_BREATH.burnPerSecond * STATUS.burnTick, 'burning');
        if (h.broken) continue;
      }
    }
    const pushed = h.state !== 'attack' && applyPush(h, dt);
    if (h.boss) stepBoss(s, h, dt, pushed);
    else stepKind(s, h, dt, pushed);
  }

  // Keep bodies apart, inside the arena and out of the rocks.
  for (let i = 0; i < s.hollows.length; i++) {
    const a = s.hollows[i]!;
    if (a.broken) continue;
    for (let k = i + 1; k < s.hollows.length; k++) {
      const b = s.hollows[k]!;
      if (b.broken) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 0.0001) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / 2;
      const aFixed = a.kind === 'wick' || !isLive(a) || a.state === 'attack';
      const bFixed = b.kind === 'wick' || !isLive(b) || b.state === 'attack';
      if (aFixed && bFixed) continue;
      const pa = aFixed ? 0 : bFixed ? 2 : 1;
      const pb = bFixed ? 0 : aFixed ? 2 : 1;
      a.x -= (dx / d) * push * pa;
      a.y -= (dy / d) * push * pa;
      b.x += (dx / d) * push * pb;
      b.y += (dy / d) * push * pb;
      // Slide round something that will not move, rather than pushing at it forever.
      if (bFixed) {
        a.x += (-dy / d) * push * a.spin;
        a.y += (dx / d) * push * a.spin;
      } else if (aFixed) {
        b.x += (-dy / d) * push * b.spin;
        b.y += (dx / d) * push * b.spin;
      }
    }
    // (A Hollow that rose during this step was put on open ground as it rose.)
    if (i < count) sweepBody(s, a, FROM[i * 2]!, FROM[i * 2 + 1]!, fliesOver(s, a));
    else resolveBody(s, a, fliesOver(s, a));
  }
}
