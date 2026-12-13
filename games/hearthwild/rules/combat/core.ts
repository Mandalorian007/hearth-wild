/** World helpers shared by the traveller, the Hollows and the Wardens: every mutation that
 * matters to more than one of them lives here. */
import { ROOT_SNARE, STONE_SKIN, TRAVELLER } from '../../content/blessings';
import {
  CHARGER,
  FIRST_GLADE,
  HOLLOW_DEFS,
  HOLLOW_RULES,
  HOLLOW_SCALE,
  type HollowKind,
  isFirstGlade,
  TWIST_RULES,
} from '../../content/enemies';
import { isCombatLine } from '../../content/lines/combat';
import {
  type CompanionMode,
  WARDEN_DEFS,
  WARDEN_RULES,
  type WardenId,
} from '../../content/wardens';
import { int, range } from '../rng';
import type { ElementId } from '../types';
import type { Shape } from './geom';
import type {
  AttackId,
  CombatEvent,
  CombatState,
  DamageSource,
  Hazard,
  HazardKind,
  Hollow,
  OpenCause,
  Telegraph,
  TelegraphEffect,
} from './types';
import { clearLine, inWall, pushOutOfWalls } from './walls';

/** How fast a shove travels, px/s. */
const PUSH_SPEED = 1100;

export function emit(s: CombatState, e: CombatEvent): void {
  s.events.push(e);
}

export function say(s: CombatState, warden: WardenId, id: string): void {
  if (isCombatLine(id)) emit(s, { type: 'say', id, warden });
}

/** Keep a body inside the arena and out of the rocks and walls (`flies`: only gates stop it). */
export function resolveBody(
  s: CombatState,
  a: { x: number; y: number; radius: number },
  flies = false,
): void {
  const st = s.stage;
  for (const o of st.obstacles) {
    const ox = a.x - o.x;
    const oy = a.y - o.y;
    const min = o.r + a.radius;
    const d2 = ox * ox + oy * oy;
    if (d2 < min * min) {
      const d = Math.sqrt(d2);
      if (d < 0.001) {
        a.x = o.x + min;
      } else {
        a.x = o.x + (ox / d) * min;
        a.y = o.y + (oy / d) * min;
      }
    }
  }
  if (s.walls.length > 0) pushOutOfWalls(s, a, flies);
  if (a.x < a.radius) a.x = a.radius;
  else if (a.x > st.width - a.radius) a.x = st.width - a.radius;
  if (a.y < a.radius) a.y = a.radius;
  else if (a.y > st.height - a.radius) a.y = st.height - a.radius;
}

/** No part of a swept move is longer than this share of the body's radius (see `sweepBody`). */
const SWEEP_STEP = 0.4;

/**
 * A body that has just gone from (x0, y0) to where it stands is put on open ground, on the side
 * of every wall it came from (traversal §3.1: a Sidestep, a Gale Step and any shove stop at a
 * wall). A plain `resolveBody` does for a move that ends where it honestly could; a move that
 * would end across or inside a wall (a Gale Step covers more ground in a step than a hedge is
 * thick) is walked again in steps shorter than the body's radius, kept out of the walls at each
 * one, so it stops at the near face or slides along it.
 */
export function sweepBody(
  s: CombatState,
  a: { x: number; y: number; radius: number },
  x0: number,
  y0: number,
  flies = false,
): void {
  const dx = a.x - x0;
  const dy = a.y - y0;
  resolveBody(s, a, flies);
  if (s.walls.length === 0) return;
  const step = a.radius * SWEEP_STEP;
  const d2 = dx * dx + dy * dy;
  if (d2 <= step * step) return;
  if (clearLine(s, x0, y0, a.x, a.y, 1, flies) && !inWall(s, a.x, a.y, 0, flies)) return;
  const n = Math.ceil(Math.sqrt(d2) / step);
  a.x = x0;
  a.y = y0;
  pushOutOfWalls(s, a, flies);
  for (let i = 0; i < n; i++) {
    a.x += dx / n;
    a.y += dy / n;
    resolveBody(s, a, flies);
    // An inner corner: out of one wall may be into the next.
    pushOutOfWalls(s, a, flies);
  }
}

/** Travel some of a pending shove. Returns true while still being pushed. */
export function applyPush(
  a: { x: number; y: number; pushX: number; pushY: number },
  dt: number,
): boolean {
  const left = Math.hypot(a.pushX, a.pushY);
  if (left < 0.5) {
    a.pushX = 0;
    a.pushY = 0;
    return false;
  }
  const go = Math.min(left, PUSH_SPEED * dt);
  a.x += (a.pushX / left) * go;
  a.y += (a.pushY / left) * go;
  a.pushX -= (a.pushX / left) * go;
  a.pushY -= (a.pushY / left) * go;
  return true;
}

export function findHollow(s: CombatState, id: number): Hollow | null {
  for (const h of s.hollows) if (h.id === id && !h.broken) return h;
  return null;
}

/** True for a Hollow that is in the fight (not broken, not quiet). */
export function isLive(h: Hollow): boolean {
  return !h.broken && h.state !== 'still' && h.state !== 'kneel' && h.state !== 'warmed';
}

// ---------------------------------------------------------------- spawning

export function spawnHollow(
  s: CombatState,
  kind: HollowKind,
  x: number,
  y: number,
  encounter: number,
): Hollow {
  const def = HOLLOW_DEFS[kind];
  const scale = HOLLOW_SCALE[s.stage.destination];
  const hp = Math.round(def.hp * scale.hp);
  const h: Hollow = {
    id: s.nextId++,
    kind,
    encounter,
    x,
    y,
    fx: -1,
    fy: 0,
    radius: def.radius,
    hp,
    maxHp: hp,
    damage: Math.round(def.damage * scale.damage),
    speed: def.speed,
    state: 'rising',
    stateT: 0,
    stateDuration: HOLLOW_RULES.rise,
    pause:
      range(s.rng, 0.2, def.pause[1]) * scale.pause +
      (isFirstGlade(s.stage) ? FIRST_GLADE.firstPause : 0),
    spin: range(s.rng, 0, 1) < 0.5 ? -1 : 1,
    toX: x,
    toY: y,
    fromX: x,
    fromY: y,
    rooted: 0,
    soaked: 0,
    burning: 0,
    burnTick: 0,
    slowed: 0,
    shielded: false,
    plated: s.twist === 'plated' && (kind === 'stalker' || kind === 'spitter' || kind === 'brute'),
    pushX: 0,
    pushY: 0,
    comboHits: 0,
    scale: 1,
    companion: false,
    kin: null,
    hesitated: -1,
    carries: false,
    boss: null,
    broken: false,
  };
  resolveBody(s, h);
  s.hollows.push(h);
  emit(s, { type: 'spawn', id: h.id, kind, x: h.x, y: h.y });
  return h;
}

/** Make a risen Stalker the road's charger: bigger, tougher, and quick to its first charge. */
export function makeCharger(h: Hollow): void {
  h.charger = true;
  h.scale = CHARGER.scale;
  h.radius = Math.round(h.radius * CHARGER.scale);
  h.hp = CHARGER.hp;
  h.maxHp = CHARGER.hp;
  h.damage = CHARGER.damage;
  h.pause = CHARGER.firstPause;
  h.plated = false;
}

/** The Warden, their companion Hollow and any Flits that stand with them. */
export function spawnWarden(
  s: CombatState,
  id: WardenId,
  x: number,
  y: number,
  encounter: number,
): Hollow {
  const def = WARDEN_DEFS[id];
  const w = spawnHollow(s, 'stalker', x, y, encounter);
  w.kind = 'warden';
  w.radius = def.radius;
  w.hp = def.guard;
  w.maxHp = def.guard;
  w.speed = def.speed;
  w.damage = 0;
  w.plated = false;
  w.boss = {
    warden: id,
    phase: 0,
    phases: def.phases.length,
    ring: def.phases[0]!.ring ?? def.element,
    ringsBroken: [],
    move: null,
    moveIndex: 0,
    step: 0,
    stepT: 1.2,
    shell: 0,
    shellMax: WARDEN_RULES.shellLayers,
    shellWait: 0,
    aim: 0,
    wicks: 0,
    flitCalls: 0,
    quiet: WARDEN_RULES.openingQuiet,
    openFor: 0,
    openMax: 0,
    bonus: 1,
    unanswered: 0,
    moveHurt: false,
    turned: null,
    intro: 0,
    introMove: false,
    links: [],
    hedges: 0,
    saidHit: -1000,
    saidOpened: -1,
    saidLow: false,
  };
  s.events[s.events.length - 1] = { type: 'spawn', id: w.id, kind: 'warden', x: w.x, y: w.y };
  s.wardenId = w.id;

  const c = def.companion;
  const comp = spawnHollow(s, c.base, x + 170, y + 130, encounter);
  const scale = HOLLOW_SCALE[s.stage.destination];
  comp.companion = true;
  comp.kin = c.kin;
  comp.scale = c.scale;
  comp.radius = Math.round(comp.radius * c.scale);
  comp.hp = c.hp;
  comp.maxHp = c.hp;
  comp.damage = Math.round(HOLLOW_DEFS[c.base].damage * scale.damage * c.damage);
  comp.plated = false;
  // Nothing of the Warden's strikes while its opening line is being read.
  comp.pause = Math.max(comp.pause, WARDEN_RULES.openingQuiet);
  for (let i = 0; i < def.flits; i++) {
    spawnHollow(s, 'flit', x - 120 + i * 240, y - 190, encounter);
  }
  return w;
}

// ---------------------------------------------------------------- telegraphs and hazards

export interface TelegraphSpec {
  attack: AttackId;
  owners: number[];
  shape: Shape;
  duration: number;
  damage: number;
  heavy: boolean;
  effect?: TelegraphEffect;
  /** Seconds before it starts to show. */
  delay?: number;
  carryX?: number;
  carryY?: number;
  order?: number;
  turn?: number;
}

export function addTelegraph(s: CombatState, spec: TelegraphSpec): Telegraph {
  const tg: Telegraph = {
    id: s.nextId++,
    attack: spec.attack,
    owners: spec.owners,
    shape: spec.shape,
    t: -(spec.delay ?? 0),
    duration: spec.duration,
    damage: spec.damage,
    heavy: spec.heavy,
    effect: spec.effect ?? 'none',
    carries: spec.carryX !== undefined,
    carryX: spec.carryX ?? 0,
    carryY: spec.carryY ?? 0,
  };
  if (spec.order !== undefined) tg.order = spec.order;
  if (spec.turn !== undefined) tg.turn = spec.turn;
  s.telegraphs.push(tg);
  if (tg.t >= 0) emit(s, { type: 'telegraphStart', id: tg.id, attack: tg.attack, heavy: tg.heavy });
  return tg;
}

/** Cancel every telegraph that belongs to a Hollow (it was broken, rooted or made to reel). */
export function cancelTelegraphsOf(s: CombatState, ownerId: number): void {
  for (let i = s.telegraphs.length - 1; i >= 0; i--) {
    const tg = s.telegraphs[i]!;
    if (!tg.owners.includes(ownerId)) continue;
    s.telegraphs.splice(i, 1);
    emit(s, { type: 'telegraphCancel', id: tg.id });
    for (let p = s.projectiles.length - 1; p >= 0; p--) {
      if (s.projectiles[p]!.telegraph === tg.id) s.projectiles.splice(p, 1);
    }
    // Anything else that was standing in this telegraph goes back to what it was doing.
    for (const id of tg.owners) {
      const o = id === ownerId ? null : findHollow(s, id);
      if (o && !o.boss && (o.state === 'channel' || o.state === 'windup'))
        setState(o, 'approach', 0);
    }
  }
}

export function addHazard(
  s: CombatState,
  kind: HazardKind,
  shape: Shape,
  ttl: number,
  armIn = 0,
  damage = 0,
  friendly = false,
): Hazard {
  const hz: Hazard = {
    id: s.nextId++,
    kind,
    shape,
    armIn,
    ttl,
    damage,
    tick: 0,
    hold: 0,
    friendly,
  };
  s.hazards.push(hz);
  emit(s, { type: 'hazard', id: hz.id, kind });
  return hz;
}

// ---------------------------------------------------------------- the traveller is hurt

/** A telegraphed hit on the traveller. Returns true only if flame was lost. */
export function damageTraveller(s: CombatState, amount: number, source: AttackId): boolean {
  const t = s.traveller;
  if (s.status !== 'active') return false;
  if (t.invulnerable > 0) {
    emit(s, { type: 'evaded', attack: source });
    return false;
  }
  if (t.hurtT > 0) return false;
  if (t.shieldHits > 0) {
    t.shieldHits -= 1;
    t.hurtT = 0.2;
    emit(s, { type: 'shieldAbsorb', left: t.shieldHits });
    if (t.shieldHits === 0) crackShield(s);
    return false;
  }
  loseFlame(s, amount, source);
  t.hurtT = TRAVELLER.hurtMercy;
  s.respite = isFirstGlade(s.stage)
    ? FIRST_GLADE.respite
    : HOLLOW_SCALE[s.stage.destination].respite;
  return true;
}

/** Burning ticks: not a "hit" (no shield, no mercy), but a sidestep still clears them. */
export function burnTraveller(s: CombatState, amount: number): void {
  if (s.status !== 'active' || s.traveller.invulnerable > 0) return;
  loseFlame(s, amount, 'burning');
}

function loseFlame(s: CombatState, amount: number, source: AttackId | 'burning'): void {
  const t = s.traveller;
  t.flame -= amount;
  t.damageTaken += amount;
  t.holdProgress = 0;
  emit(s, { type: 'hurt', amount, source, x: t.x, y: t.y });
  if (t.flame <= 0) {
    t.flame = 0;
    s.status = 'fell';
    emit(s, { type: 'fell' });
  }
}

function crackShield(s: CombatState): void {
  const t = s.traveller;
  t.shieldT = 0;
  emit(s, { type: 'shieldCracked' });
  if (t.shieldTier < STONE_SKIN.staggerFromTier) return;
  for (const h of s.hollows) {
    if (!isLive(h) || h.boss || h.kind === 'wick') continue;
    if (Math.hypot(h.x - t.x, h.y - t.y) - h.radius <= STONE_SKIN.staggerRadius) {
      staggerHollow(s, h, STONE_SKIN.staggerSeconds);
    }
  }
}

export function pushTraveller(s: CombatState, dx: number, dy: number, dist: number): void {
  s.traveller.pushX += dx * dist;
  s.traveller.pushY += dy * dist;
}

// ---------------------------------------------------------------- Hollows are hurt

export function setState(h: Hollow, state: Hollow['state'], duration: number): void {
  h.state = state;
  h.stateT = 0;
  h.stateDuration = duration;
}

export function staggerHollow(s: CombatState, h: Hollow, seconds: number): void {
  if (!isLive(h) || h.kind === 'wick') return;
  cancelTelegraphsOf(s, h.id);
  if (h.boss) {
    h.boss.move = null;
    h.boss.stepT = 0.5;
    h.boss.links.length = 0;
    h.boss.turned = null;
  }
  setState(h, 'stagger', seconds);
  h.comboHits = 0;
  emit(s, { type: 'stagger', id: h.id });
}

export function pushHollow(h: Hollow, dx: number, dy: number, dist: number): void {
  if (h.kind === 'wick') return;
  h.pushX += dx * dist;
  h.pushY += dy * dist;
}

export function rootHollow(s: CombatState, h: Hollow, seconds: number): void {
  if (!isLive(h) || h.kind === 'wick') return;
  const time = h.boss ? seconds * ROOT_SNARE.wardenFactor : seconds;
  h.rooted = Math.max(h.rooted, time);
  emit(s, { type: 'status', target: h.id, status: 'rooted', seconds: time });
  // Rooted Hollows cannot lunge: a lunge or peck being wound up is called off.
  if (!h.boss && (h.kind === 'stalker' || h.kind === 'flit')) {
    if (h.state === 'windup' || h.state === 'hesitate') {
      cancelTelegraphsOf(s, h.id);
      setState(h, 'approach', 0);
    }
  }
}

export function soakHollow(s: CombatState, h: Hollow, seconds: number): void {
  if (!isLive(h)) return;
  h.soaked = Math.max(h.soaked, seconds);
  h.burning = 0;
  emit(s, { type: 'status', target: h.id, status: 'soaked', seconds });
}

export function burnHollow(s: CombatState, h: Hollow, seconds: number): void {
  if (!isLive(h)) return;
  if (h.burning <= 0) h.burnTick = 0.5;
  h.burning = Math.max(h.burning, seconds);
  emit(s, { type: 'status', target: h.id, status: 'burning', seconds });
}

/**
 * Hurt a Hollow (or a Warden's guard). `step` is the combo swing (0..2) for strikes, else -1.
 * Returns the damage actually done.
 */
export function damageHollow(
  s: CombatState,
  h: Hollow,
  amount: number,
  source: DamageSource,
  step = -1,
): number {
  if (!isLive(h)) return 0;
  if (h.shielded) {
    emit(s, { type: 'shielded', id: h.id, x: h.x, y: h.y });
    return 0;
  }
  // A companion that is held back, or will not strike, is not in the fight.
  if (h.companion && companionMode(s) !== 'free') {
    if (source !== 'burning') emit(s, { type: 'wardenKnock', id: h.id, x: h.x, y: h.y });
    return 0;
  }
  // A full combo is three swings in a row landing on the same Hollow.
  let fullCombo = false;
  if (step >= 0) {
    h.comboHits = step === 0 ? 1 : h.comboHits === step ? step + 1 : 0;
    fullCombo = h.comboHits === 3;
    if (fullCombo) h.comboHits = 0;
  }
  const heavy = step === 2 || (step < 0 && source !== 'burning');
  let dealt = amount;

  const b = h.boss;
  if (b && b.shell > 0) {
    if (source === 'tideWall' || source === 'kilnBreath') b.shell = 0;
    else if (fullCombo) b.shell -= 1;
    else {
      emit(s, { type: 'shielded', id: h.id, x: h.x, y: h.y });
      return 0;
    }
    emit(s, { type: 'shellCrack', id: h.id, left: b.shell });
    if (b.shell === 0) {
      emit(s, { type: 'shellBroken', id: h.id });
      b.shellWait = WARDEN_RULES.shellAgain;
      reelOpen(s, h, WARDEN_RULES.shellBrokenStagger, 'shell');
    }
    return 0;
  }
  // The duel: a closed guard takes nothing, and says so every time.
  if (b && !wardenOpen(h)) {
    if (source !== 'burning') emit(s, { type: 'wardenKnock', id: h.id, x: h.x, y: h.y });
    return 0;
  }

  if (h.plated) {
    if (heavy) {
      h.plated = false;
      emit(s, { type: 'plateCracked', id: h.id });
    } else if (source === 'strike') {
      dealt *= HOLLOW_RULES.platedFactor;
    }
  }
  if (source === 'strike' && h.rooted > 0) dealt *= 1 + ROOT_SNARE.strikeBonus;
  if (source === 'strike' && b && b.openFor > 0) dealt *= b.bonus;

  let floor = 0;
  if (b) {
    floor = WARDEN_DEFS[b.warden].phases[b.phase]!.until * h.maxHp;
    if (h.hp - dealt < floor) dealt = h.hp - floor;
  }
  h.hp -= dealt;
  emit(s, { type: 'hit', id: h.id, x: h.x, y: h.y, amount: dealt, source, heavy });

  if (b) {
    if (h.hp <= floor + 0.001) {
      if (b.phase >= b.phases - 1) breakWarden(s, h);
      else nextPhase(s, h);
    }
    if (!b.saidLow && h.hp > 0 && h.hp <= h.maxHp * WARDEN_RULES.lowLine) {
      b.saidLow = true;
      say(s, b.warden, `warden.${b.warden}.low`);
    }
    return dealt;
  }
  if (h.hp <= 0) {
    if (h.companion) stillCompanion(s, h);
    else breakHollow(s, h);
    return dealt;
  }
  if (fullCombo && h.kind === 'brute') staggerHollow(s, h, HOLLOW_RULES.bruteStagger);
  return dealt;
}

function stillCompanion(s: CombatState, h: Hollow): void {
  cancelTelegraphsOf(s, h.id);
  h.hp = 0;
  h.carries = false;
  // It stays down for the rest of the fight, and its Warden reels: the way to the ring is open.
  // It walks off to the side, away from the traveller, so the fight is not a heap of bodies.
  const t = s.traveller;
  let ax = h.x - t.x;
  let ay = h.y - t.y;
  const ad = Math.hypot(ax, ay);
  if (ad < 0.001) {
    ax = 1;
    ay = 0;
  } else {
    ax /= ad;
    ay /= ad;
  }
  const edge = 150;
  h.fromX = h.x;
  h.fromY = h.y;
  h.toX = Math.max(edge, Math.min(s.stage.width - edge, h.x + ax * WARDEN_RULES.aside));
  h.toY = Math.max(edge, Math.min(s.stage.height - edge, h.y + ay * WARDEN_RULES.aside));
  setState(h, 'still', WARDEN_RULES.asideSeconds);
  emit(s, { type: 'companionStilled', id: h.id });
  const w = findHollow(s, s.wardenId);
  if (w?.boss && isLive(w)) reelOpen(s, w, WARDEN_RULES.companionDown, 'companion');
}

/** A Warden's own wave rolls over its cold wick and puts it out. */
export function drownWick(s: CombatState, h: Hollow): void {
  if (h.kind === 'wick' && !h.broken) breakHollow(s, h, true);
}

function breakHollow(s: CombatState, h: Hollow, drowned = false): void {
  const t = s.traveller;
  h.broken = true;
  h.hp = 0;
  cancelTelegraphsOf(s, h.id);
  const kind = h.kind as HollowKind;
  emit(s, { type: 'broken', id: h.id, kind, x: h.x, y: h.y });
  const def = HOLLOW_DEFS[kind];
  const light = int(s.rng, def.light[0], def.light[1]);
  t.light += light;
  t.flame = Math.min(t.maxFlame, t.flame + TRAVELLER.flamePerBreak);
  emit(s, { type: 'lightReturned', x: h.x, y: h.y, flame: TRAVELLER.flamePerBreak, light });
  if (kind === 'wick') {
    // The last cold wick of a Warden's put out by hand: it reels, in the dark.
    const w = drowned || s.wardenId < 0 ? null : findHollow(s, s.wardenId);
    if (!w?.boss || !isLive(w) || w.encounter !== h.encounter) return;
    for (const o of s.hollows)
      if (o !== h && o.kind === 'wick' && !o.broken && o.encounter === h.encounter) return;
    w.shielded = false;
    reelOpen(s, w, WARDEN_RULES.wickBrokenStagger, 'wick');
    return;
  }
  if (s.twist === 'thorns') {
    const r = TWIST_RULES.thorns;
    const hz = addHazard(
      s,
      'thorns',
      { kind: 'circle', x: h.x, y: h.y, r: r.radius },
      r.seconds,
      r.armIn,
    );
    hz.hold = r.hold;
  } else if (s.twist === 'discharge') {
    const r = TWIST_RULES.discharge;
    addTelegraph(s, {
      attack: 'discharge',
      owners: [],
      shape: { kind: 'circle', x: h.x, y: h.y, r: r.radius },
      duration: r.windup,
      damage: r.damage,
      heavy: false,
    });
  }
}

// ---------------------------------------------------------------- Wardens

/** A Warden's guard can be hurt right now: it is in an opening, or it reels. */
export function wardenOpen(h: Hollow): boolean {
  const b = h.boss;
  return b !== null && ((b.openFor ?? 0) > 0 || h.state === 'stagger');
}

/** What the Warden's companion does in this phase (`free` when no Warden stands). */
export function companionMode(s: CombatState): CompanionMode {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  if (!w?.boss) return 'free';
  return WARDEN_DEFS[w.boss.warden].phases[w.boss.phase]?.companion ?? 'free';
}

/** The `opened` line: the first time the guard opens by an answer in each phase. */
function openedLine(s: CombatState, h: Hollow, cause: OpenCause): void {
  const b = h.boss!;
  if (cause === 'tired' || cause === 'companion' || b.saidOpened === b.phase) return;
  b.saidOpened = b.phase;
  if (cause === 'caught') {
    say(s, b.warden, `warden.${b.warden}.caught`);
    return;
  }
  const dry = `warden.${b.warden}.opened.dry`;
  // Sluice with no wick yet has nothing to mourn: its plain line.
  if (cause === 'step' && isCombatLine(dry)) say(s, b.warden, dry);
  else say(s, b.warden, `warden.${b.warden}.opened`);
}

/** Open a Warden's guard for a while: it kneels, and every hit counts. */
export function openWarden(
  s: CombatState,
  h: Hollow,
  seconds: number,
  cause: OpenCause,
  bonus = 1,
): void {
  const b = h.boss!;
  b.openFor = seconds;
  b.openMax = seconds;
  b.bonus = bonus;
  b.unanswered = 0;
  setState(h, 'recover', seconds);
  emit(s, { type: 'wardenOpened', id: h.id, x: h.x, y: h.y, seconds, cause });
  openedLine(s, h, cause);
}

/** Knock a Warden reeling: whatever it was doing stops, and it is open for as long as it reels. */
export function reelOpen(s: CombatState, h: Hollow, seconds: number, cause: OpenCause): void {
  const b = h.boss!;
  staggerHollow(s, h, seconds);
  b.unanswered = 0;
  b.openFor = 0;
  b.bonus = 1;
  emit(s, { type: 'wardenOpened', id: h.id, x: h.x, y: h.y, seconds, cause });
  openedLine(s, h, cause);
}

function nextPhase(s: CombatState, h: Hollow): void {
  const b = h.boss!;
  const def = WARDEN_DEFS[b.warden];
  const spent = def.phases[b.phase]!.ring;
  b.phase += 1;
  const phase = def.phases[b.phase]!;
  b.ring = phase.ring ?? def.element;
  b.moveIndex = 0;
  b.shell = 0;
  b.shellWait = 0;
  b.openFor = 0;
  b.bonus = 1;
  b.unanswered = 0;
  b.intro = 0;
  b.introMove = false;
  b.turned = null;
  b.links.length = 0;
  // A spent ring's cold wicks go out with it.
  if (spent) for (const o of s.hollows) if (o.encounter === h.encounter) drownWick(s, o);
  staggerHollow(s, h, WARDEN_RULES.phaseStagger);
  b.quiet = spent ? WARDEN_RULES.ringQuiet : WARDEN_RULES.phaseQuiet;
  if (spent) {
    b.ringsBroken.push(spent);
    emit(s, { type: 'ringBroken', warden: b.warden, element: spent });
    say(s, b.warden, `warden.${b.warden}.ring.${spent}`);
  }
  emit(s, { type: 'wardenPhase', warden: b.warden, phase: b.phase, phases: b.phases });
  const line = phase.line === undefined ? `phase${b.phase + 1}` : phase.line;
  if (line) say(s, b.warden, `warden.${b.warden}.${line}`);
  if (b.phase === b.phases - 1) say(s, b.warden, `warden.${b.warden}.all`);
  // The round's call: its stilled Hollow is called back up (once for each phase that calls,
  // so never without end), and in a carrier's round it comes carrying the cold wick.
  for (const o of s.hollows) {
    if (!o.companion || o.broken || o.encounter !== h.encounter) continue;
    o.carries = false;
    if (o.state === 'warmed' || o.state === 'kneel') continue;
    if (phase.call && o.state === 'still') {
      o.hp = o.maxHp;
      setState(o, 'rising', HOLLOW_RULES.rise);
      o.pause = Math.max(o.pause, WARDEN_RULES.phaseQuiet + WARDEN_RULES.calledPause);
      o.carries = phase.carrier === true;
      emit(s, { type: 'companionCalled', id: o.id, carries: o.carries });
      say(s, b.warden, `warden.${b.warden}.call`);
    } else if (phase.carrier && o.state !== 'still') o.carries = true;
  }
}

/**
 * A Warden's own blow lands on its own Hollow: the Hollow is thrown down for a while (it gets
 * up again; only the traveller's hand stills it), and a cold wick it carried goes out.
 */
export function catchCompanion(
  s: CombatState,
  o: Hollow,
  attack: AttackId,
  dx: number,
  dy: number,
): void {
  o.carries = false;
  staggerHollow(s, o, WARDEN_RULES.caughtDown);
  pushHollow(o, dx, dy, WARDEN_RULES.caughtThrow);
  emit(s, { type: 'companionCaught', id: o.id, x: o.x, y: o.y, attack });
}

/**
 * The Ringwright's stolen rings: a blessing of the ring's own element, cast while that ring's
 * guard is open, cracks the ring at once.
 */
export function answerRing(s: CombatState, element: ElementId): void {
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const b = w?.boss;
  if (!w || !b || !isLive(w) || !wardenOpen(w) || w.shielded || b.shell > 0) return;
  const phase = WARDEN_DEFS[b.warden].phases[b.phase]!;
  if (phase.ring !== element || b.phase >= b.phases - 1) return;
  // One ring an opening: the reel after a ring cracks is not an opening for the next.
  if ((b.quiet ?? 0) > 0) return;
  const floor = phase.until * w.maxHp;
  const dealt = w.hp - floor;
  if (dealt <= 0) return;
  w.hp = floor;
  b.openFor = 0;
  emit(s, { type: 'ringAnswered', warden: b.warden, element });
  emit(s, { type: 'hit', id: w.id, x: w.x, y: w.y, amount: dealt, source: 'strike', heavy: true });
  nextPhase(s, w);
}

/** The ring breaks: the Warden kneels, every Hollow stills, nobody dies (D-007). */
function breakWarden(s: CombatState, h: Hollow): void {
  const b = h.boss!;
  const def = WARDEN_DEFS[b.warden];
  const t = s.traveller;
  h.hp = 0;
  b.move = null;
  b.shell = 0;
  b.openFor = 0;
  b.bonus = 1;
  if (def.element && !b.ringsBroken.includes(def.element)) b.ringsBroken.push(def.element);
  for (const tg of s.telegraphs) emit(s, { type: 'telegraphCancel', id: tg.id });
  s.telegraphs.length = 0;
  s.projectiles.length = 0;
  for (let i = s.hazards.length - 1; i >= 0; i--) {
    const hz = s.hazards[i]!;
    if (hz.ttl >= 0 && !hz.friendly) s.hazards.splice(i, 1);
  }
  for (const o of s.hollows) {
    if (o.broken) continue;
    o.shielded = false;
    o.rooted = 0;
    o.burning = 0;
    o.pushX = 0;
    o.pushY = 0;
    setState(o, o === h ? 'kneel' : 'still', 0);
  }
  for (let i = 0; i < s.encounters.length; i++) {
    const e = s.encounters[i]!;
    if (e.state !== 'cleared') {
      e.state = 'cleared';
      emit(s, { type: 'encounterCleared', index: i });
    }
  }
  t.light += def.light;
  t.flame = Math.min(t.maxFlame, t.flame + def.flame);
  t.burning = 0;
  t.rooted = 0;
  emit(s, { type: 'wardenBroken', warden: b.warden, x: h.x, y: h.y });
  emit(s, { type: 'lightReturned', x: h.x, y: h.y, flame: def.flame, light: def.light });
  say(s, b.warden, `warden.${b.warden}.after`);
  if (def.ending === 'ringReturn') {
    s.status = 'ringReturn';
  } else if (def.ending === 'choice') {
    s.status = 'choice';
    emit(s, { type: 'choice' });
  } else {
    s.status = 'cleared';
    emit(s, { type: 'stageCleared' });
  }
}
