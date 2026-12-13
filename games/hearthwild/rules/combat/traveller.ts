/** The traveller: movement, the lantern strike, the sidestep, the pack and the six blessings. */
import {
  BLESSING_META,
  CHAIN_SPARK,
  ECHO_SECONDS,
  GALE_STEP,
  KILN_BREATH,
  ROOT_SNARE,
  STATUS,
  STONE_SKIN,
  TIDE_WALL,
  TRAVELLER,
} from '../../content/blessings';
import { GATHER } from '../../content/gather';
import { dropGatherHold, stepGatherHold } from '../gather-hold';
import type { Tier } from '../types';
import {
  addHazard,
  answerRing,
  applyPush,
  burnHollow,
  burnTraveller,
  damageHollow,
  emit,
  findHollow,
  isLive,
  pushHollow,
  rootHollow,
  soakHollow,
  sweepBody,
  wardenOpen,
} from './core';
import { angleDiff, type BandShape, pointInShape, type Shape } from './geom';
import { lightStone, STONE_HOLD, stoneInReach } from './traversal';
import type { CombatInput, CombatState, Effect, Hollow } from './types';

function addEffect(
  s: CombatState,
  blessing: Effect['blessing'],
  tier: Tier,
  shape: Shape,
  duration: number,
): Effect {
  const e: Effect = { id: s.nextId++, blessing, tier, shape, t: 0, duration, points: [], hit: [] };
  s.effects.push(e);
  return e;
}

/** Which way the player is pointing: the aim if there is one, else the walk, else the facing. */
const wish = { x: 1, y: 0 };
function readWish(s: CombatState, input: CombatInput): void {
  const t = s.traveller;
  let x = t.fx;
  let y = t.fy;
  if (input.aim && Math.hypot(input.aim.x, input.aim.y) > 0.001) {
    x = input.aim.x;
    y = input.aim.y;
  } else if (Math.hypot(input.moveX, input.moveY) > 0.1) {
    x = input.moveX;
    y = input.moveY;
  }
  const len = Math.hypot(x, y) || 1;
  wish.x = x / len;
  wish.y = y / len;
}

/**
 * The auto-target: the best Hollow or Warden within `range` (edge distance) anywhere around
 * the traveller, or null. One rule for the strike and for every aimed blessing: nearest wins,
 * leaning toward where the player points; the Warden is preferred over its companion and its
 * adds; what cannot be hurt right now comes last.
 */
function pickTarget(s: CombatState, input: CombatInput, range: number): Hollow | null {
  const t = s.traveller;
  const a = TRAVELLER.autoAim;
  readWish(s, input);
  const dir = Math.atan2(wish.y, wish.x);
  // A Warden that can be hurt and is within a swing and its step-in is always the target: the
  // flits and the companion at its side never pull the staff away from it.
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  if (w && isLive(w) && !w.shielded && (wardenOpen(w) || (w.boss?.shell ?? 0) > 0)) {
    const d = Math.hypot(w.x - t.x, w.y - t.y) - w.radius;
    const off = Math.abs(angleDiff(Math.atan2(w.y - t.y, w.x - t.x), dir));
    if (
      d <= Math.min(range, TRAVELLER.strikeReach + TRAVELLER.stepIn.distance) &&
      off < Math.PI / 2
    )
      return w;
  }
  let best: Hollow | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const h of s.hollows) {
    // Only what is in the fight: never a broken Hollow, a kneeling Warden or a stilled companion.
    if (!isLive(h)) continue;
    const dx = h.x - t.x;
    const dy = h.y - t.y;
    const d = Math.hypot(dx, dy) - h.radius;
    if (d > range) continue;
    let score = d + Math.abs(angleDiff(Math.atan2(dy, dx), dir)) * a.lean;
    if (h.boss) score += wardenOpen(h) || h.boss.shell > 0 ? -a.warden : a.shielded;
    if (h.companion) score += a.companion;
    if (h.shielded) score += a.shielded;
    if (score < bestScore) {
      best = h;
      bestScore = score;
    }
  }
  return best;
}

function faceToward(s: CombatState, x: number, y: number): void {
  const t = s.traveller;
  const d = Math.hypot(x - t.x, y - t.y);
  if (d > 0.001) {
    t.fx = (x - t.x) / d;
    t.fy = (y - t.y) / d;
  }
}

/** Turn to the auto-target within `range`; with nothing there, to where the player points. */
function takeAim(s: CombatState, input: CombatInput, range: number): Hollow | null {
  const t = s.traveller;
  const best = range > 0 ? pickTarget(s, input, range) : null;
  const w = s.wardenId >= 0 ? findHollow(s, s.wardenId) : null;
  const pointing =
    (input.aim !== null && Math.hypot(input.aim.x, input.aim.y) > 0.001) ||
    Math.hypot(input.moveX, input.moveY) > 0.1;
  if (best) faceToward(s, best.x, best.y);
  else if (range > 0 && !pointing && w && isLive(w)) {
    // A strike with no one in reach and no direction given turns toward the Warden, never
    // toward a stilled companion that happens to stand where the traveller last faced.
    faceToward(s, w.x, w.y);
  } else {
    readWish(s, input);
    t.fx = wish.x;
    t.fy = wish.y;
  }
  return best;
}

function strikeDamage(s: CombatState, step: number): number {
  const t = s.traveller;
  const staff = TRAVELLER.staffDamage[Math.min(TRAVELLER.staffDamage.length - 1, s.staffLevel)]!;
  const tonic = t.tonicT > 0 ? 1 + TRAVELLER.tonic.strikeBonus : 1;
  return TRAVELLER.swings[step]!.damage * staff * tonic;
}

/** Thorns or burning ground at this spot (armed or about to be), that the traveller is not already in. */
function harmfulGround(s: CombatState, x: number, y: number): boolean {
  const t = s.traveller;
  for (const hz of s.hazards) {
    if (hz.friendly || (hz.kind !== 'thorns' && hz.kind !== 'burning')) continue;
    if (pointInShape(hz.shape, x, y, t.radius) && !pointInShape(hz.shape, t.x, t.y)) return true;
  }
  return false;
}

/** Begin a swing: turn to the target and, if it is a little out of reach, step in. */
function beginSwing(s: CombatState, input: CombatInput): void {
  const t = s.traveller;
  const target = takeAim(s, input, TRAVELLER.autoAim.range);
  t.target = target ? target.id : -1;
  t.stepX = 0;
  t.stepY = 0;
  if (target && t.rooted <= 0) {
    const si = TRAVELLER.stepIn;
    const gap = Math.hypot(target.x - t.x, target.y - t.y) - target.radius;
    const go = Math.min(si.distance, gap - (TRAVELLER.strikeReach - si.stop));
    // The step-in never carries the traveller onto ground that would hold or burn them.
    if (go > 0 && !harmfulGround(s, t.x + t.fx * go, t.y + t.fy * go)) {
      t.stepX = t.fx * go;
      t.stepY = t.fy * go;
    }
  }
  t.swing = t.comboNext;
  t.swingT = 0;
  t.swingDuration = TRAVELLER.swings[t.swing]!.duration;
  t.swingLanded = false;
  t.comboWindow = 0;
  emit(s, { type: 'strike', step: t.swing });
}

/** Travel some of the swing's step-in. */
function stepIn(s: CombatState, dt: number): void {
  const t = s.traveller;
  const left = Math.hypot(t.stepX, t.stepY);
  if (left < 0.5 || t.rooted > 0) {
    t.stepX = 0;
    t.stepY = 0;
    return;
  }
  const go = Math.min(left, TRAVELLER.stepIn.speed * dt);
  t.x += (t.stepX / left) * go;
  t.y += (t.stepY / left) * go;
  t.stepX -= (t.stepX / left) * go;
  t.stepY -= (t.stepY / left) * go;
}

function landSwing(s: CombatState): void {
  const t = s.traveller;
  const step = t.swing;
  const dmg = strikeDamage(s, step);
  // The swing follows its target to the moment it lands.
  const target = t.target >= 0 ? findHollow(s, t.target) : null;
  if (target && isLive(target)) faceToward(s, target.x, target.y);
  const facing = Math.atan2(t.fy, t.fx);
  let touched = 0;
  for (const h of s.hollows) {
    if (!isLive(h)) continue;
    const dx = h.x - t.x;
    const dy = h.y - t.y;
    const d = Math.hypot(dx, dy);
    if (d - h.radius > TRAVELLER.strikeReach) continue;
    // Something you are standing right against is hit whichever way the arc points.
    if (d > h.radius + t.radius) {
      const off = Math.abs(angleDiff(Math.atan2(dy, dx), facing));
      const slack = Math.asin(Math.min(1, h.radius / d));
      if (off > TRAVELLER.strikeHalfArc + slack) continue;
    }
    touched += 1;
    const dealt = damageHollow(s, h, dmg, 'strike', step);
    // The last swing of a combo knocks a small Hollow back.
    if (dealt > 0 && step === 2 && isLive(h) && !h.boss && !h.companion && h.kind !== 'brute') {
      if (d > 0.001) pushHollow(h, dx / d, dy / d, TRAVELLER.knock);
    }
  }
  if (touched === 0) emit(s, { type: 'whiff', step });
}

// ---------------------------------------------------------------- blessings

function castBlessing(s: CombatState, input: CombatInput, index: number): void {
  const t = s.traveller;
  const slot = t.slots[index];
  if (!slot || slot.cooldown > 0 || t.dashT > 0 || t.sidestepT > 0) return;
  const tier = slot.tier;
  const ti = tier - 1;
  const moving = Math.hypot(input.moveX, input.moveY) > 0.1;

  switch (slot.blessing) {
    case 'galeStep': {
      let dx = t.fx;
      let dy = t.fy;
      if (moving) {
        const len = Math.hypot(input.moveX, input.moveY);
        dx = input.moveX / len;
        dy = input.moveY / len;
      }
      t.fx = dx;
      t.fy = dy;
      t.dashX = dx;
      t.dashY = dy;
      t.dashT = GALE_STEP.duration;
      t.dashTier = tier;
      t.dashHit.length = 0;
      t.rooted = 0;
      t.swing = -1;
      t.invulnerable = Math.max(t.invulnerable, GALE_STEP.duration + 0.06);
      addEffect(
        s,
        'galeStep',
        tier,
        { kind: 'band', x: t.x, y: t.y, dx, dy, len: GALE_STEP.distance, half: GALE_STEP.half },
        GALE_STEP.duration + 0.25,
      );
      break;
    }
    case 'rootSnare': {
      for (const h of s.hollows) {
        if (!isLive(h)) continue;
        if (Math.hypot(h.x - t.x, h.y - t.y) - h.radius <= ROOT_SNARE.radius) {
          rootHollow(s, h, ROOT_SNARE.seconds[ti]!);
        }
      }
      addEffect(
        s,
        'rootSnare',
        tier,
        { kind: 'circle', x: t.x, y: t.y, r: ROOT_SNARE.radius },
        0.5,
      );
      break;
    }
    case 'tideWall': {
      takeAim(s, input, TIDE_WALL.travel);
      t.burning = 0;
      addEffect(
        s,
        'tideWall',
        tier,
        {
          kind: 'band',
          x: t.x,
          y: t.y,
          dx: t.fx,
          dy: t.fy,
          len: TIDE_WALL.travel,
          half: TIDE_WALL.half,
        },
        TIDE_WALL.travel / TIDE_WALL.speed,
      );
      break;
    }
    case 'stoneSkin': {
      t.shieldHits = STONE_SKIN.hits[ti]!;
      t.shieldT = STONE_SKIN.seconds;
      t.shieldTier = tier;
      addEffect(s, 'stoneSkin', tier, { kind: 'circle', x: t.x, y: t.y, r: 60 }, 0.4);
      break;
    }
    case 'kilnBreath': {
      takeAim(s, input, KILN_BREATH.reach);
      const cone: Shape = {
        kind: 'cone',
        x: t.x,
        y: t.y,
        dir: Math.atan2(t.fy, t.fx),
        half: KILN_BREATH.half,
        r: KILN_BREATH.reach,
      };
      for (const h of s.hollows) {
        if (!isLive(h) || !pointInShape(cone, h.x, h.y, h.radius)) continue;
        damageHollow(s, h, KILN_BREATH.damage[ti]!, 'kilnBreath');
        if (!h.shielded) burnHollow(s, h, KILN_BREATH.burnSeconds);
      }
      // Flame clears thorns.
      for (let i = s.hazards.length - 1; i >= 0; i--) {
        const hz = s.hazards[i]!;
        if (hz.kind === 'thorns' && hz.shape.kind === 'circle') {
          if (pointInShape(cone, hz.shape.x, hz.shape.y, hz.shape.r * 0.5)) s.hazards.splice(i, 1);
        }
      }
      addEffect(s, 'kilnBreath', tier, cone, 0.35);
      break;
    }
    case 'chainSpark': {
      const hit: Hollow[] = [];
      let fromX = t.x;
      let fromY = t.y;
      let reach: number = CHAIN_SPARK.range;
      for (let n = 0; n <= CHAIN_SPARK.jumps[ti]!; n++) {
        let best: Hollow | null = null;
        let bestD = reach;
        for (const h of s.hollows) {
          if (!isLive(h) || hit.includes(h)) continue;
          const d = Math.hypot(h.x - fromX, h.y - fromY) - h.radius;
          if (d <= bestD) {
            best = h;
            bestD = d;
          }
        }
        if (!best) break;
        hit.push(best);
        fromX = best.x;
        fromY = best.y;
        reach = CHAIN_SPARK.jumpRange;
      }
      // Nothing in reach: the spark is not spent.
      if (hit.length === 0) return;
      const e = addEffect(
        s,
        'chainSpark',
        tier,
        { kind: 'circle', x: t.x, y: t.y, r: CHAIN_SPARK.range },
        0.3,
      );
      e.points.push(t.x, t.y);
      for (const h of hit) {
        e.points.push(h.x, h.y);
        e.hit.push(h.id);
        const factor = h.soaked > 0 ? CHAIN_SPARK.soakedFactor : 1;
        damageHollow(s, h, CHAIN_SPARK.damage[ti]! * factor, 'chainSpark');
      }
      break;
    }
  }
  const meta = BLESSING_META[slot.blessing];
  slot.cooldown = meta.cooldown;
  slot.cooldownMax = meta.cooldown;
  t.echo = meta.keeper;
  t.echoT = ECHO_SECONDS;
  emit(s, {
    type: 'blessingCast',
    slot: index,
    blessing: slot.blessing,
    tier,
    keeper: meta.keeper,
  });
  answerRing(s, meta.element);
}

/** Blessing effects that play out over time (the rolling wave), and their lifetimes. */
function stepEffects(s: CombatState, dt: number): void {
  for (let i = s.effects.length - 1; i >= 0; i--) {
    const e = s.effects[i]!;
    e.t += dt;
    if (e.blessing === 'tideWall' && e.shape.kind === 'band') {
      const band = e.shape;
      const front = Math.min(band.len, TIDE_WALL.speed * e.t);
      const ti = e.tier - 1;
      for (const h of s.hollows) {
        if (!isLive(h) || e.hit.includes(h.id)) continue;
        const ox = h.x - band.x;
        const oy = h.y - band.y;
        const along = ox * band.dx + oy * band.dy;
        const side = -ox * band.dy + oy * band.dx;
        if (along < -h.radius || along > front + h.radius) continue;
        if (Math.abs(side) > band.half + h.radius) continue;
        e.hit.push(h.id);
        damageHollow(s, h, TIDE_WALL.damage[ti]!, 'tideWall');
        if (!isLive(h)) continue;
        const heavy = h.boss !== null || h.companion || h.kind === 'brute';
        pushHollow(h, band.dx, band.dy, TIDE_WALL.push * (heavy ? TIDE_WALL.heavyPushFactor : 1));
        soakHollow(s, h, TIDE_WALL.soakSeconds);
      }
      // Water puts out burning ground.
      for (let k = s.hazards.length - 1; k >= 0; k--) {
        const hz = s.hazards[k]!;
        if (hz.kind !== 'burning' || hz.shape.kind !== 'circle') continue;
        const ox = hz.shape.x - band.x;
        const oy = hz.shape.y - band.y;
        const along = ox * band.dx + oy * band.dy;
        const side = -ox * band.dy + oy * band.dx;
        if (along >= 0 && along <= front && Math.abs(side) <= band.half) s.hazards.splice(k, 1);
      }
    }
    if (e.t >= e.duration) s.effects.splice(i, 1);
  }
}

// ---------------------------------------------------------------- the step

function tickDown(v: number, dt: number): number {
  return v > dt ? v - dt : 0;
}

/**
 * A blessing or a sidestep pressed in the middle of a sidestep or a dash is kept this long (s)
 * and taken on the first free step, so a button pressed a moment early is never a dead button.
 * Longer than either move, so a press made anywhere inside one outlives it.
 */
export const PRESS_KEEP = 0.25;

/** Mid-sidestep or mid-dash: remember what was pressed (the latest press wins). */
function keepPress(s: CombatState, input: CombatInput): void {
  const t = s.traveller;
  if (input.blessing >= 0) {
    t.keptBlessing = input.blessing;
    t.keptT = PRESS_KEEP;
  }
  if (input.sidestep) {
    t.keptSidestep = true;
    t.keptT = PRESS_KEEP;
  }
}

function stepDash(s: CombatState, dt: number): void {
  const t = s.traveller;
  const go = Math.min(dt, t.dashT);
  const speed = GALE_STEP.distance / GALE_STEP.duration;
  const x0 = t.x;
  const y0 = t.y;
  t.x += t.dashX * speed * go;
  t.y += t.dashY * speed * go;
  sweepBody(s, t, x0, y0);
  const segX = t.x - x0;
  const segY = t.y - y0;
  const segLen2 = segX * segX + segY * segY;
  const dmg = GALE_STEP.damage[t.dashTier - 1]!;
  for (const h of s.hollows) {
    if (!isLive(h) || t.dashHit.includes(h.id)) continue;
    let u = segLen2 > 0 ? ((h.x - x0) * segX + (h.y - y0) * segY) / segLen2 : 0;
    u = Math.max(0, Math.min(1, u));
    const d = Math.hypot(h.x - (x0 + segX * u), h.y - (y0 + segY * u));
    if (d > GALE_STEP.half + h.radius) continue;
    t.dashHit.push(h.id);
    damageHollow(s, h, dmg, 'galeStep');
  }
  t.dashT -= go;
  if (t.dashT <= 0.0001) {
    t.dashT = 0;
    if (t.dashTier >= GALE_STEP.galeFromTier) {
      // The gale lies along the path just travelled.
      const band: BandShape = {
        kind: 'band',
        x: t.x - t.dashX * GALE_STEP.distance,
        y: t.y - t.dashY * GALE_STEP.distance,
        dx: t.dashX,
        dy: t.dashY,
        len: GALE_STEP.distance,
        half: GALE_STEP.half * 1.6,
      };
      addHazard(s, 'gale', band, GALE_STEP.galeSeconds, 0, 0, true);
    }
  }
}

function stepHazards(s: CombatState, dt: number): void {
  const t = s.traveller;
  t.inBramble = false;
  for (let i = s.hazards.length - 1; i >= 0; i--) {
    const hz = s.hazards[i]!;
    if (hz.armIn > 0) hz.armIn = tickDown(hz.armIn, dt);
    if (hz.ttl >= 0) {
      hz.ttl -= dt;
      if (hz.ttl <= 0) {
        s.hazards.splice(i, 1);
        continue;
      }
    }
    if (hz.armIn > 0) continue;
    if (hz.friendly) {
      for (const h of s.hollows) {
        if (isLive(h) && pointInShape(hz.shape, h.x, h.y, h.radius))
          h.slowed = Math.max(h.slowed, 0.2);
      }
      continue;
    }
    if (!pointInShape(hz.shape, t.x, t.y)) {
      if (hz.kind === 'burning') hz.tick = 0;
      continue;
    }
    if (hz.kind === 'bramble') t.inBramble = true;
    else if (hz.kind === 'puddle') t.slowed = Math.max(t.slowed, 0.15);
    else if (hz.kind === 'thorns') {
      if (t.rooted <= 0 && t.invulnerable <= 0 && s.status === 'active') {
        t.rooted = hz.hold;
        emit(s, { type: 'status', target: 'traveller', status: 'rooted', seconds: hz.hold });
        s.hazards.splice(i, 1);
      }
    } else if (hz.kind === 'burning') {
      hz.tick -= dt;
      if (hz.tick <= 0) {
        hz.tick = STATUS.burnTick;
        burnTraveller(s, hz.damage);
      }
    }
  }
}

/** Walk within this of the open way to leave; step this far clear of it first if it opened under you. */
const EXIT_REACH = 90;
const EXIT_CLEAR = 130;
const EXIT_WAIT = 4;
/** Bodies keep this share of their two radii apart, eased out at this speed (px/s). */
const APART = 0.85;
const APART_SPEED = 260;

export function stepTraveller(s: CombatState, input: CombatInput, dt: number): void {
  const t = s.traveller;

  // Timers.
  t.sidestepCooldown = tickDown(t.sidestepCooldown, dt);
  if (t.keptT > 0) {
    t.keptT = tickDown(t.keptT, dt);
    if (t.keptT === 0) {
      t.keptBlessing = -1;
      t.keptSidestep = false;
    }
  }
  t.invulnerable = tickDown(t.invulnerable, dt);
  t.hurtT = tickDown(t.hurtT, dt);
  t.tonicT = tickDown(t.tonicT, dt);
  t.rooted = tickDown(t.rooted, dt);
  t.soaked = tickDown(t.soaked, dt);
  t.slowed = tickDown(t.slowed, dt);
  if (t.echoT > 0) {
    t.echoT = tickDown(t.echoT, dt);
    if (t.echoT === 0) t.echo = null;
  }
  if (t.comboWindow > 0) {
    t.comboWindow = tickDown(t.comboWindow, dt);
    if (t.comboWindow === 0) t.comboNext = 0;
  }
  for (const slot of t.slots) {
    if (!slot) continue;
    // Stone Skin only starts to come back once its shell has cracked or faded, so the
    // traveller is never under stone without a break (economy: it made late stages trivial).
    if (slot.blessing === 'stoneSkin' && t.shieldHits > 0) continue;
    slot.cooldown = tickDown(slot.cooldown, dt);
  }
  if (t.shieldT > 0) {
    t.shieldT = tickDown(t.shieldT, dt);
    if (t.shieldT === 0 && t.shieldHits > 0) {
      t.shieldHits = 0;
      emit(s, { type: 'shieldFaded' });
    }
  }
  if (t.regen > 0 && s.status !== 'fell') {
    const add = Math.min(t.regen, t.regenRate * dt);
    t.regen -= add;
    t.flame = Math.min(t.maxFlame, t.flame + add);
  }
  if (t.eatT > 0) {
    t.eatT = tickDown(t.eatT, dt);
    if (t.eatT === 0) t.eating = null;
  }
  if (t.burning > 0) {
    t.burning = tickDown(t.burning, dt);
    t.burnTick -= dt;
    if (t.burnTick <= 0) {
      t.burnTick = STATUS.burnTick;
      burnTraveller(s, t.burnPerTick);
    }
  }
  stepEffects(s, dt);
  stepHazards(s, dt);

  const missing = t.maxFlame - t.flame;
  t.nextEat =
    t.tonics > 0 && (t.berries === 0 || missing >= TRAVELLER.tonicWhenMissing)
      ? 'tonic'
      : t.berries > 0
        ? 'berry'
        : null;

  t.moving = false;
  if (s.status === 'fell' || s.status === 'left') return;

  // Eating comes first: a press made in the middle of a sidestep or a dash is never lost.
  if (input.eat && !t.eating && t.nextEat && t.flame < t.maxFlame) {
    const food = t.nextEat;
    const def = food === 'tonic' ? TRAVELLER.tonic : TRAVELLER.berry;
    if (food === 'tonic') {
      t.tonics -= 1;
      t.tonicT = TRAVELLER.tonic.buff;
    } else {
      t.berries -= 1;
    }
    t.eating = food;
    t.eatT = def.over;
    t.regen += def.flame;
    t.regenRate = t.regen / def.over;
    emit(s, { type: 'ate', food });
  }

  if (t.dashT > 0) {
    keepPress(s, input);
    stepDash(s, dt);
    return;
  }
  if (t.sidestepT > 0) {
    keepPress(s, input);
    const go = Math.min(dt, t.sidestepT);
    const speed = TRAVELLER.sidestep.distance / TRAVELLER.sidestep.duration;
    const x0 = t.x;
    const y0 = t.y;
    t.x += t.sidestepX * speed * go;
    t.y += t.sidestepY * speed * go;
    t.sidestepT -= go;
    if (t.sidestepT < 0.0001) t.sidestepT = 0;
    sweepBody(s, t, x0, y0);
    return;
  }
  // Where this step began: a shove, a step-in and the walk are swept from here together.
  const fromX = t.x;
  const fromY = t.y;
  const pushed = applyPush(t, dt);

  let mx = input.moveX;
  let my = input.moveY;
  const mlen = Math.hypot(mx, my);
  if (mlen > 1) {
    mx /= mlen;
    my /= mlen;
  }
  const wantsMove = mlen > 0.1;

  // Free again: a press kept from the sidestep or dash just ended counts as pressed now (once;
  // a fresh press comes first).
  let blessing = input.blessing;
  let sidestep = input.sidestep;
  if (t.keptT > 0) {
    if (blessing < 0) blessing = t.keptBlessing;
    sidestep = sidestep || t.keptSidestep;
    t.keptBlessing = -1;
    t.keptSidestep = false;
    t.keptT = 0;
  }
  if (blessing >= 0) castBlessing(s, input, blessing);
  if (t.dashT > 0) return;

  if (sidestep && t.sidestepCooldown <= 0) {
    const sd = TRAVELLER.sidestep;
    // A sidestep tears free of thorns: being held costs the sidestep, never a sure hit.
    t.rooted = 0;
    if (wantsMove) {
      t.sidestepX = mx / Math.min(1, mlen);
      t.sidestepY = my / Math.min(1, mlen);
    } else {
      t.sidestepX = t.fx;
      t.sidestepY = t.fy;
    }
    t.sidestepT = sd.duration;
    t.sidestepCooldown = sd.cooldown;
    t.sidestepCooldownMax = sd.cooldown;
    t.invulnerable = Math.max(t.invulnerable, sd.invulnerable);
    t.swing = -1;
    t.holdProgress = 0;
    emit(s, { type: 'sidestep' });
    return;
  }

  // The lantern strike. Held or pressed: holding chains the combo.
  if (input.strike && t.swing < 0 && !t.eating) beginSwing(s, input);
  if (t.swing >= 0) {
    stepIn(s, dt);
    t.swingT += dt;
    if (!t.swingLanded && t.swingT >= TRAVELLER.swings[t.swing]!.hitAt) {
      t.swingLanded = true;
      landSwing(s);
    }
    if (t.swingT >= t.swingDuration) {
      t.comboNext = t.swing === 2 ? 0 : t.swing + 1;
      t.comboWindow = t.comboNext === 0 ? 0 : TRAVELLER.comboWindow;
      t.swing = -1;
      t.stepX = 0;
      t.stepY = 0;
    }
  }
  // What the next strike would hit, for the marker the scene draws on it.
  if (t.swing < 0) {
    const next = s.status === 'active' ? pickTarget(s, input, TRAVELLER.autoAim.range) : null;
    t.target = next ? next.id : -1;
  }

  // Walking.
  if (wantsMove && t.rooted <= 0 && !pushed) {
    let speed: number = TRAVELLER.speed;
    if (t.swing >= 0) speed *= TRAVELLER.swingMoveFactor;
    if (t.soaked > 0 || t.slowed > 0) speed *= STATUS.travellerSlow;
    if (t.inBramble) speed *= STATUS.brambleSlow;
    t.x += mx * speed * dt;
    t.y += my * speed * dt;
    t.moving = true;
    if (t.swing < 0 && !input.aim) {
      t.fx = mx / mlen || t.fx;
      t.fy = my / mlen || t.fy;
      const fl = Math.hypot(t.fx, t.fy);
      t.fx /= fl;
      t.fy /= fl;
    }
  }
  if (input.aim && t.swing < 0) takeAim(s, input, 0);
  keepApart(s, dt);
  sweepBody(s, t, fromX, fromY);

  stepHold(s, input, dt);

  // The way is taken only once the field is quiet (no frost still falling).
  if (s.status === 'cleared' && s.telegraphs.length === 0) {
    const ex = s.stage.exit;
    const d = Math.hypot(t.x - ex.x, t.y - ex.y);
    if (!s.exitArmed) {
      // A fight that ends on the way out must not carry you off past what is left to gather:
      // the way takes you only once you have stepped clear of it, nothing is left, or you
      // have plainly chosen to stay put.
      let left = false;
      for (const n of s.nodes) if (!n.taken) left = true;
      s.exitWait += dt;
      if (!left || d > EXIT_CLEAR || s.exitWait >= EXIT_WAIT) s.exitArmed = true;
    } else if (d < EXIT_REACH) {
      s.status = 'left';
      emit(s, { type: 'exitReached' });
    }
  }
}

/** `holdNode` while the ring being filled is the one given back (not a node's index). */
export const RING_HOLD = -2;

/**
 * Hold to gather at a node (the one gesture of content/gather.ts, the hearth's too); hold to
 * give the cracked ring back (Cinder Steps). A swing, a sidestep or a blow empties the ring.
 */
function stepHold(s: CombatState, input: CombatInput, dt: number): void {
  const t = s.traveller;
  if (t.swing >= 0) {
    dropGatherHold(t);
    return;
  }
  if (s.status === 'ringReturn') {
    if (input.interact) {
      for (const h of s.hollows) {
        if (!h.companion || h.state !== 'still') continue;
        if (Math.hypot(h.x - t.x, h.y - t.y) - h.radius > TRAVELLER.returnRing.reach) continue;
        if (t.holdNode !== RING_HOLD) {
          t.holdNode = RING_HOLD;
          t.holdProgress = 0;
        }
        t.holdProgress += dt / TRAVELLER.returnRing.hold;
        if (t.holdProgress >= 1) {
          dropGatherHold(t);
          h.state = 'warmed';
          h.stateT = 0;
          emit(s, { type: 'ringReturned', id: h.id });
          if (s.wardenId >= 0) {
            emit(s, { type: 'say', id: 'warden.ashmother.returned', warden: 'ashmother' });
          }
          s.status = 'cleared';
          emit(s, { type: 'stageCleared' });
        }
        return;
      }
    }
    // Let go (or stepped out of reach): the ring drains as a gather ring does, never snaps.
    if (t.holdNode === RING_HOLD) {
      t.holdProgress -= dt / GATHER.drain;
      if (t.holdProgress <= 0) dropGatherHold(t);
      return;
    }
  }
  let near = -1;
  let nearD: number = GATHER.reach;
  for (let i = 0; i < s.nodes.length; i++) {
    const n = s.nodes[i]!;
    if (n.taken) continue;
    const d = Math.hypot(n.x - t.x, n.y - t.y);
    if (d <= nearD) {
      near = i;
      nearD = d;
    }
  }
  // A waystone in reach is lit with the same hold (the nearer of the two wins the ring).
  const stone = stoneInReach(s);
  if (stone >= 0) {
    const sd = s.stage.stones![stone]!;
    if (Math.hypot(sd.x - t.x, sd.y - t.y) <= nearD) {
      if (stepGatherHold(t, input.interact, STONE_HOLD + stone, dt)) {
        dropGatherHold(t);
        lightStone(s, stone);
      }
      return;
    }
  }
  // The ring fills while the key is held in reach; full, the goods pop and the next pick starts.
  if (!stepGatherHold(t, input.interact, near, dt)) return;
  const n = s.nodes[near]!;
  n.taken = true;
  t.loot[n.resource] = (t.loot[n.resource] ?? 0) + n.amount;
  emit(s, { type: 'gathered', node: near, resource: n.resource, amount: n.amount });
}

/**
 * Bodies do not stand inside each other: the traveller is eased out of any Hollow they
 * overlap (a Warden kneeling included), so both can always be seen. Flits hover overhead.
 */
function keepApart(s: CombatState, dt: number): void {
  const t = s.traveller;
  for (const h of s.hollows) {
    if (h.broken || h.kind === 'flit' || h.state === 'attack') continue;
    const dx = t.x - h.x;
    const dy = t.y - h.y;
    const min = (h.radius + t.radius) * APART;
    const d = Math.hypot(dx, dy);
    if (d >= min) continue;
    const go = Math.min(min - d, APART_SPEED * dt);
    if (d < 0.001) t.x += go;
    else {
      t.x += (dx / d) * go;
      t.y += (dy / d) * go;
    }
  }
}
