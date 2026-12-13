/**
 * The blight combat simulation (contract C3). Pure and deterministic: the same stage, kit,
 * seed and inputs always give the same fight. Nothing here knows about drawing.
 */
import { STATUS, TRAVELLER } from '../../content/blessings';
import {
  HOLLOW_DEFS,
  HOLLOW_RULES,
  type HollowKind,
  isFirstGlade,
  TWIST_OF,
  TWIST_RULES,
} from '../../content/enemies';
import type { StageDef } from '../../content/regions';
import { MOVE_RULES } from '../../content/wardens';
import { createRng, range } from '../rng';
import type { ExpeditionKit } from '../types';
import { wardenHurt, wardenLanded } from './boss';
import {
  addHazard,
  addTelegraph,
  damageTraveller,
  emit,
  findHollow,
  isLive,
  makeCharger,
  pushHollow,
  pushTraveller,
  say,
  setState,
  spawnHollow,
  spawnWarden,
} from './core';
import { createFront, stepFront } from './front';
import { bandEndX, bandEndY, pointInShape } from './geom';
import { stepHollows } from './hollows';
import { stepPulses } from './pulses';
import { createStray, stepStray } from './stray';
import { stepTraveller } from './traveller';
import {
  createGates,
  createPulses,
  createStones,
  createWalls,
  packCanHunt,
  packWakes,
  stepTraversal,
  wayMarker,
} from './traversal';
import type { CombatEvent, CombatInput, CombatState, Telegraph } from './types';
import { clipMove, fliesOver, riseAt } from './walls';

/** The longest step the sim will take at once; longer `dt`s are split. */
export const MAX_STEP = 1 / 30;

export interface CombatOptions {
  /** Flame carried in from the stage before (defaults to the kit's full flame). */
  flame?: number;
  /** Berries and tonics left from the stage before (default: the kit's). */
  berries?: number;
  tonics?: number;
}

export const NO_INPUT: CombatInput = {
  moveX: 0,
  moveY: 0,
  aim: null,
  strike: false,
  sidestep: false,
  blessing: -1,
  eat: false,
  interact: false,
};

export function createCombat(
  stage: StageDef,
  kit: ExpeditionKit,
  seed: number,
  opts: CombatOptions = {},
): CombatState {
  const flame = Math.max(1, Math.min(kit.maxFlame, opts.flame ?? kit.maxFlame));
  const s: CombatState = {
    stage,
    twist: TWIST_OF[stage.destination],
    staffLevel: kit.staffLevel,
    status: 'active',
    time: 0,
    rng: createRng(seed),
    traveller: {
      x: stage.start.x,
      y: stage.start.y,
      fx: 1,
      fy: 0,
      radius: TRAVELLER.radius,
      moving: false,
      flame,
      maxFlame: kit.maxFlame,
      swing: -1,
      swingT: 0,
      swingDuration: 0,
      swingLanded: false,
      comboNext: 0,
      comboWindow: 0,
      sidestepT: 0,
      sidestepX: 0,
      sidestepY: 0,
      sidestepCooldown: 0,
      sidestepCooldownMax: TRAVELLER.sidestep.cooldown,
      keptBlessing: -1,
      keptSidestep: false,
      keptT: 0,
      dashT: 0,
      dashX: 0,
      dashY: 0,
      dashTier: 1,
      dashHit: [],
      invulnerable: 0,
      hurtT: 0,
      slots: kit.loadout.map((c) =>
        c
          ? { blessing: c.blessing, tier: c.tier, dimmed: c.dimmed, cooldown: 0, cooldownMax: 0 }
          : null,
      ),
      shieldHits: 0,
      shieldT: 0,
      shieldTier: 1,
      echo: null,
      echoT: 0,
      berries: opts.berries ?? kit.berries,
      tonics: opts.tonics ?? kit.tonics,
      nextEat: null,
      eating: null,
      eatT: 0,
      regen: 0,
      regenRate: 0,
      tonicT: 0,
      rooted: 0,
      soaked: 0,
      burning: 0,
      slowed: 0,
      inBramble: false,
      pushX: 0,
      pushY: 0,
      burnTick: 0,
      burnPerTick: 0,
      holdProgress: 0,
      holdNode: -1,
      target: -1,
      stepX: 0,
      stepY: 0,
      light: 0,
      loot: {},
      damageTaken: 0,
    },
    hollows: [],
    telegraphs: [],
    projectiles: [],
    hazards: [],
    effects: [],
    encounters: stage.encounters.map(() => ({ state: 'waiting', wave: 0, hunted: false })),
    nodes: stage.nodes.map((n) => ({ ...n, taken: false })),
    hintsShown: stage.hints.map(() => false),
    objective: { id: 'followPath', left: 0, warden: null, lit: 0, of: 0 },
    pathMarker: null,
    marker: { x: 0, y: 0 },
    walls: createWalls(stage),
    wallVersion: 0,
    stones: createStones(stage),
    gates: createGates(stage),
    pulses: createPulses(stage),
    chill: 0,
    inMurk: false,
    routeAt: 0,
    front: createFront(stage),
    stray: createStray(stage),
    exitArmed: false,
    exitWait: 0,
    restless: stage.restless,
    respite: 0,
    gustIn: TWIST_RULES.gusts.every,
    wardenId: -1,
    nextId: 1,
    events: [],
  };
  for (const b of stage.brambles) {
    addHazard(
      s,
      'bramble',
      { kind: 'band', x: b.x, y: b.y + b.h / 2, dx: 1, dy: 0, len: b.w, half: b.h / 2 },
      -1,
    );
  }
  for (const p of stage.puddles)
    addHazard(s, 'puddle', { kind: 'circle', x: p.x, y: p.y, r: p.r }, -1);
  s.events.length = 0;
  updateObjective(s);
  return s;
}

/**
 * Advance the fight by `dt` seconds. Returns the events of this step (the same array each
 * time: read it before stepping again).
 */
export function stepCombat(s: CombatState, input: CombatInput, dt: number): CombatEvent[] {
  s.events.length = 0;
  let left = Math.max(0, Math.min(dt, 0.25));
  let first = true;
  while (left > 0.000001) {
    const h = Math.min(left, MAX_STEP);
    // Presses belong to the first slice only; holds carry through.
    subStep(s, first ? input : heldOnly(input), h);
    first = false;
    left -= h;
  }
  return s.events;
}

const held: CombatInput = { ...NO_INPUT };
function heldOnly(input: CombatInput): CombatInput {
  held.moveX = input.moveX;
  held.moveY = input.moveY;
  held.aim = input.aim;
  held.strike = input.strike;
  held.interact = input.interact;
  return held;
}

function subStep(s: CombatState, input: CombatInput, dt: number): void {
  s.time += dt;
  stepTraveller(s, input, dt);
  // The road itself: gates, murk, the route; ground that beats; what slices B and C add.
  stepTraversal(s, dt);
  stepPulses(s, dt);
  if (s.front) stepFront(s, dt);
  if (s.stray) stepStray(s, dt);
  stepTelegraphs(s, dt);
  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const p = s.projectiles[i]!;
    p.t += dt;
    if (p.t >= p.duration) s.projectiles.splice(i, 1);
  }
  stepHollows(s, dt);
  stepEncounters(s, dt);
  if (s.twist === 'gusts' && s.status === 'active') stepGusts(s, dt);
  if (s.respite > 0) s.respite = Math.max(0, s.respite - dt);
  stepHints(s);
  for (let i = s.hollows.length - 1; i >= 0; i--) if (s.hollows[i]!.broken) s.hollows.splice(i, 1);
  updateObjective(s);
}

// ---------------------------------------------------------------- telegraphs

function stepTelegraphs(s: CombatState, dt: number): void {
  for (let i = 0; i < s.telegraphs.length; i++) {
    const tg = s.telegraphs[i]!;
    const before = tg.t;
    tg.t += dt;
    if (before < 0 && tg.t >= 0) {
      emit(s, { type: 'telegraphStart', id: tg.id, attack: tg.attack, heavy: tg.heavy });
    }
    if (tg.t < tg.duration) continue;
    // Landing may cancel other telegraphs (a Warden's ring breaking cannot happen here, but
    // a fall can), so find it again by identity.
    land(s, tg);
    const at = s.telegraphs.indexOf(tg);
    if (at >= 0) {
      s.telegraphs.splice(at, 1);
      if (at <= i) i -= 1;
    }
  }
}

function land(s: CombatState, tg: Telegraph): void {
  const t = s.traveller;
  const inside = pointInShape(tg.shape, t.x, t.y);
  let hit = false;
  if (inside && s.status === 'active') {
    const open = t.invulnerable <= 0;
    hit = tg.damage > 0 ? damageTraveller(s, tg.damage, tg.attack) : open;
    if (!open && tg.damage <= 0) emit(s, { type: 'evaded', attack: tg.attack });
    if (open) applyEffect(s, tg);
  }
  emit(s, { type: 'telegraphLand', id: tg.id, attack: tg.attack, hit });
  // A Warden's own move: was it answered, and was it turned on the Warden?
  const w = s.wardenId >= 0 && tg.owners.includes(s.wardenId) ? findHollow(s, s.wardenId) : null;
  if (w?.boss && isLive(w)) {
    if (hit) wardenHurt(s, w);
    wardenLanded(s, w, tg, inside && t.invulnerable <= 0);
  }
  if (tg.effect === 'gust' && tg.shape.kind === 'band') {
    for (const h of s.hollows) {
      if (isLive(h) && pointInShape(tg.shape, h.x, h.y, h.radius)) {
        pushHollow(h, tg.shape.dx, tg.shape.dy, TWIST_RULES.gusts.shove);
      }
    }
  }
  leaveBehind(s, tg);

  const owner = tg.owners.length > 0 ? findHollow(s, tg.owners[0]!) : null;
  if (!owner) return;
  if (tg.carries) {
    owner.fromX = owner.x;
    owner.fromY = owner.y;
    const st = s.stage;
    owner.toX = Math.max(owner.radius, Math.min(st.width - owner.radius, tg.carryX));
    owner.toY = Math.max(owner.radius, Math.min(st.height - owner.radius, tg.carryY));
    if (s.walls.length > 0) {
      // A lunge or a charge ends at a wall, never on the far side of it.
      const u = clipMove(
        s,
        owner.x,
        owner.y,
        owner.toX,
        owner.toY,
        owner.radius,
        fliesOver(s, owner),
      );
      owner.toX = owner.x + (owner.toX - owner.x) * u;
      owner.toY = owner.y + (owner.toY - owner.y) * u;
    }
    setState(owner, 'attack', HOLLOW_RULES.lungeSeconds);
  } else if (!owner.boss && owner.state === 'windup') {
    setState(owner, 'recover', HOLLOW_DEFS[owner.kind as HollowKind].recover);
  }
}

function applyEffect(s: CombatState, tg: Telegraph): void {
  const t = s.traveller;
  if (s.status !== 'active') return;
  if (tg.effect === 'root') {
    const hold = MOVE_RULES.rootPatches.hold;
    t.rooted = Math.max(t.rooted, hold);
    emit(s, { type: 'status', target: 'traveller', status: 'rooted', seconds: hold });
  } else if (tg.effect === 'wave' && tg.shape.kind === 'band') {
    const r = MOVE_RULES.wave;
    pushTraveller(s, tg.shape.dx, tg.shape.dy, r.push);
    t.soaked = Math.max(t.soaked, r.soak);
    t.burning = 0;
    emit(s, { type: 'status', target: 'traveller', status: 'soaked', seconds: r.soak });
  } else if (tg.effect === 'burn') {
    const r = MOVE_RULES.cone;
    if (t.burning <= 0) t.burnTick = STATUS.burnTick;
    t.burning = Math.max(t.burning, r.burn);
    t.burnPerTick = r.burnPerSecond * STATUS.burnTick;
    emit(s, { type: 'status', target: 'traveller', status: 'burning', seconds: r.burn });
  } else if (tg.effect === 'gust' && tg.shape.kind === 'band') {
    pushTraveller(s, tg.shape.dx, tg.shape.dy, TWIST_RULES.gusts.travellerShove);
  }
}

/** What an attack leaves on the ground where it landed. */
function leaveBehind(s: CombatState, tg: Telegraph): void {
  const sh = tg.shape;
  let x: number;
  let y: number;
  if (sh.kind === 'band') {
    x = bandEndX(sh);
    y = bandEndY(sh);
  } else if (sh.kind === 'cone') {
    x = sh.x + Math.cos(sh.dir) * sh.r * 0.6;
    y = sh.y + Math.sin(sh.dir) * sh.r * 0.6;
  } else {
    x = sh.x;
    y = sh.y;
  }
  switch (tg.attack) {
    case 'rootPatch': {
      const r = MOVE_RULES.rootPatches;
      // A Warden's patch stays as dull bramble of its own (never frost: it slows, no more).
      const hz = addHazard(s, 'bramble', { kind: 'circle', x, y, r: r.radius * 0.8 }, r.stay);
      if (tg.owners.length > 0) hz.owner = tg.owners[0];
      return;
    }
    case 'wave': {
      const r = MOVE_RULES.wave;
      if (sh.kind !== 'band') return;
      addHazard(
        s,
        'puddle',
        {
          kind: 'circle',
          x: sh.x + sh.dx * sh.len * 0.6,
          y: sh.y + sh.dy * sh.len * 0.6,
          r: r.puddleRadius,
        },
        r.puddleSeconds,
      );
      return;
    }
    case 'flameCone':
    case 'ember': {
      const r = MOVE_RULES.cone;
      addHazard(
        s,
        'burning',
        { kind: 'circle', x, y, r: r.groundRadius },
        r.groundSeconds,
        0.4,
        r.groundDamage,
      );
      return;
    }
    case 'lunge':
    case 'peck':
    case 'shard':
    case 'slam': {
      if (s.twist === 'puddles') {
        const r = TWIST_RULES.puddles;
        addHazard(s, 'puddle', { kind: 'circle', x, y, r: r.radius }, r.seconds);
      } else if (s.twist === 'cinders') {
        const r = TWIST_RULES.cinders;
        addHazard(
          s,
          'burning',
          { kind: 'circle', x, y, r: r.radius },
          r.seconds,
          r.armIn,
          r.damage,
        );
      }
      return;
    }
    default:
      return;
  }
}

// ---------------------------------------------------------------- encounters

function startEncounter(s: CombatState, index: number, hunted: boolean): void {
  const def = s.stage.encounters[index]!;
  const e = s.encounters[index]!;
  e.state = 'active';
  e.wave = 0;
  e.hunted = hunted;
  emit(s, { type: 'encounterStart', index, hunted });
  spawnWave(s, index);
  if (def.warden) {
    spawnWarden(s, def.warden, def.x, def.y, index);
    say(s, def.warden, `warden.${def.warden}.before`);
  }
}

/** Scratch: where a Hollow rises. */
const RISE = { x: 0, y: 0 };

function spawnWave(s: CombatState, index: number): void {
  const def = s.stage.encounters[index]!;
  const e = s.encounters[index]!;
  const wave = def.waves[e.wave] ?? [];
  // They rise on the far side of the encounter from wherever the traveller is.
  const t = s.traveller;
  const flip = t.x > def.x ? -1 : 1;
  for (const sp of wave) {
    riseAt(s, def.x, def.y, def.x + sp.dx * flip, def.y + sp.dy, RISE);
    const h = spawnHollow(s, sp.kind, RISE.x, RISE.y, index);
    if (sp.charger) makeCharger(h);
  }
  emit(s, { type: 'waveStart', index, wave: e.wave });
}

function stepEncounters(s: CombatState, dt: number): void {
  if (s.status !== 'active') return;
  let anyActive = false;
  let firstWaiting = -1;
  for (let i = 0; i < s.encounters.length; i++) {
    const e = s.encounters[i]!;
    const def = s.stage.encounters[i]!;
    if (e.state === 'waiting') {
      if (packWakes(s, i)) startEncounter(s, i, false);
      else if (firstWaiting < 0 && packCanHunt(s, i)) firstWaiting = i;
    }
    if (e.state !== 'active') continue;
    anyActive = true;
    if (def.warden) continue; // Ends only when the Warden's ring breaks.
    let left = 0;
    for (const h of s.hollows) if (!h.broken && h.encounter === i) left += 1;
    if (left > 0) continue;
    if (e.wave + 1 < def.waves.length) {
      e.wave += 1;
      spawnWave(s, i);
    } else {
      e.state = 'cleared';
      s.restless = s.stage.restless;
      emit(s, { type: 'encounterCleared', index: i });
    }
  }
  if (!anyActive && firstWaiting >= 0 && !isFirstGlade(s.stage)) {
    s.restless -= dt;
    if (s.restless <= 0) {
      s.restless = s.stage.restless;
      startEncounter(s, firstWaiting, true);
    }
  }
  // A pack on a side way need not be met; one that was woken must be finished.
  let allCleared = true;
  for (let i = 0; i < s.encounters.length; i++) {
    const st = s.encounters[i]!.state;
    if (st === 'cleared' || (st === 'waiting' && s.stage.encounters[i]!.optional)) continue;
    allCleared = false;
  }
  if (allCleared && s.status === 'active') {
    s.status = 'cleared';
    emit(s, { type: 'stageCleared' });
  }
}

function stepGusts(s: CombatState, dt: number): void {
  // The wind is a Hollow's doing: it only blows across a fight, never an empty glade.
  let fighting = false;
  for (const e of s.encounters) if (e.state === 'active') fighting = true;
  if (!fighting) {
    s.gustIn = Math.max(s.gustIn, TWIST_RULES.gusts.every * 0.5);
    return;
  }
  s.gustIn -= dt;
  if (s.gustIn > 0) return;
  const r = TWIST_RULES.gusts;
  s.gustIn = r.every;
  const t = s.traveller;
  const a = range(s.rng, 0, Math.PI * 2);
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const off = range(s.rng, -r.half * 0.6, r.half * 0.6);
  addTelegraph(s, {
    attack: 'gust',
    owners: [],
    shape: {
      kind: 'band',
      x: t.x - dx * (r.length / 2) - dy * off,
      y: t.y - dy * (r.length / 2) + dx * off,
      dx,
      dy,
      len: r.length,
      half: r.half,
    },
    duration: r.windup,
    damage: 0,
    heavy: false,
    effect: 'gust',
  });
}

function stepHints(s: CombatState): void {
  const t = s.traveller;
  for (let i = 0; i < s.stage.hints.length; i++) {
    if (s.hintsShown[i]) continue;
    const h = s.stage.hints[i]!;
    if (Math.hypot(t.x - h.x, t.y - h.y) > h.radius) continue;
    s.hintsShown[i] = true;
    emit(s, { type: 'hint', id: h.id });
  }
}

function updateObjective(s: CombatState): void {
  const o = s.objective;
  o.left = 0;
  o.warden = null;
  s.pathMarker = null;
  if (s.status === 'fell') {
    o.id = 'fell';
    return;
  }
  if (s.status === 'choice') {
    o.id = 'choice';
    return;
  }
  if (s.status === 'ringReturn') {
    o.id = 'returnRing';
    for (const h of s.hollows) {
      if (!h.companion) continue;
      s.marker.x = h.x;
      s.marker.y = h.y;
      s.pathMarker = s.marker;
    }
    return;
  }
  if (s.status === 'left') {
    o.id = 'wayOpen';
    return;
  }
  let active = -1;
  if (s.status !== 'cleared') {
    for (let i = 0; i < s.encounters.length; i++) {
      if (s.encounters[i]!.state === 'active' && active < 0) active = i;
    }
  }
  if (active < 0) {
    // Walking: the marker stands on the way on (or on the stone that opens it).
    if (wayMarker(s, o, s.marker)) s.pathMarker = s.marker;
    return;
  }
  let wick = false;
  for (const h of s.hollows) {
    if (h.broken || h.companion || h.boss) continue;
    o.left += 1;
    if (h.kind === 'wick') wick = true;
  }
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  if (wick) o.id = 'snuffWick';
  else if (w?.boss) o.id = w.boss.warden === 'ringwright' ? 'breakRingwright' : 'breakWarden';
  else o.id = 'breakHollows';
  if (w?.boss) o.warden = w.boss.warden;
}
