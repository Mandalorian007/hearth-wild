/**
 * A headless player for balance proofs: a competent novice, not a perfect machine. It sees
 * only what a player sees (telegraphs, cooldowns, the objective), notices telegraphs after a
 * reaction delay, misses some of them outright, and uses its kit by simple rules of thumb.
 * `runStage` plays a whole stage with it and reports the result.
 */
import {
  BLESSING_META,
  CHAIN_SPARK,
  KILN_BREATH,
  ROOT_SNARE,
  STATUS,
  TIDE_WALL,
  TRAVELLER,
} from '../../content/blessings';
import { GATHER } from '../../content/gather';
import { STAGES, type StageDef } from '../../content/regions';
import { WARDEN_DEFS } from '../../content/wardens';
import { chance, createRng } from '../rng';
import type { BlessingId, DestinationId, ExpeditionKit, ResourceId, Rng } from '../types';
import { companionMode, wardenOpen } from './core';
import { stoneInTurn } from './gates';
import { type Exit, exitFrom, pointInShape } from './geom';
import { hasNav, walkDistance, wayToward } from './nav';
import { PULSE_KINDS, pulseLandsIn } from './pulses';
import { type CombatOptions, createCombat, stepCombat } from './sim';
import { TRAVERSAL } from './traversal';
import type { CombatInput, CombatState, CombatStatus, Hollow } from './types';
import { inWall } from './walls';

export interface BotOptions {
  /** Stands still and does nothing: must lose every stage. */
  passive?: boolean;
  /** Seconds before a telegraph registers. */
  reaction?: number;
  /** Chance a telegraph is not noticed at all. */
  miss?: number;
  /** Gather nodes once the stage is cleared. */
  gather?: boolean;
  /**
   * False: does not read the ground (thorn patches, burning ground) and walks straight
   * through it. The cold reviewer's reflex script played like this.
   */
  heedGround?: boolean;
  /**
   * True: holds Strike whatever the Warden's guard is doing and never waits for an opening
   * (the player the duel is there to slow down).
   */
  mash?: boolean;
}

/**
 * Named players for balance proofs.
 * - `standard`: the competent novice (the defaults): slow to react, misses a quarter.
 * - `careful`: sees every telegraph and reads the ground. A clean fight should cost it
 *   nothing: what it loses is the game's fault.
 * - `reflex`: as careful, but never looks at the ground (the cold reviewer's script).
 * - `careless`: never dodges a telegraph and holds Strike on a closed guard. Wins the first
 *   Warden slowly and hurt; falls to every later one (D-049).
 */
export const BOT_PROFILES = {
  standard: {},
  careful: { reaction: 0.25, miss: 0 },
  reflex: { reaction: 0.25, miss: 0, heedGround: false },
  careless: { miss: 1, mash: true },
} as const satisfies Record<string, BotOptions>;

export interface Bot {
  rng: Rng;
  passive: boolean;
  reaction: number;
  miss: number;
  gather: boolean;
  heedGround: boolean;
  mash: boolean;
  /** Telegraph id → the time it registers, or -1 if it never will. */
  seen: Record<number, number>;
  input: CombatInput;
}

export function createBot(seed: number, opts: BotOptions = {}): Bot {
  return {
    rng: createRng((seed * 7919 + 13) >>> 0),
    passive: opts.passive ?? false,
    reaction: opts.reaction ?? 0.32,
    miss: opts.miss ?? 0.25,
    gather: opts.gather ?? true,
    heedGround: opts.heedGround ?? true,
    mash: opts.mash ?? false,
    seen: {},
    input: {
      moveX: 0,
      moveY: 0,
      aim: null,
      strike: false,
      sidestep: false,
      blessing: -1,
      eat: false,
      interact: false,
    },
  };
}

const PAD = 34;
/** Above this share of flame the bot leaves a Warden's Hollow up, to be caught by its Warden. */
const LURE_FLAME = 0.4;
/** How far beyond the Hollow (or bramble) the bot stands, on the side away from the Warden. */
const LURE_BEHIND = 70;
const LURE_REACH = 300;
const exit: Exit = { x: 0, y: 0, dist: 0 };

function slotOf(s: CombatState, blessing: BlessingId): number {
  const slots = s.traveller.slots;
  for (let i = 0; i < slots.length; i++) {
    const sl = slots[i];
    if (sl && sl.blessing === blessing && sl.cooldown <= 0) return i;
  }
  return -1;
}

function live(h: Hollow): boolean {
  return !h.broken && h.state !== 'still' && h.state !== 'kneel' && h.state !== 'warmed';
}

function noticed(bot: Bot, s: CombatState, id: number): boolean {
  const at = bot.seen[id];
  return at !== undefined && at >= 0 && s.time >= at;
}

/** Is this spot inside something the bot knows will hurt? */
function unsafe(bot: Bot, s: CombatState, x: number, y: number): boolean {
  for (const tg of s.telegraphs) {
    if (tg.t >= 0 && noticed(bot, s, tg.id) && pointInShape(tg.shape, x, y, PAD)) return true;
  }
  if (!bot.heedGround) return false;
  for (const hz of s.hazards) {
    if (hz.friendly || (hz.kind !== 'burning' && hz.kind !== 'thorns')) continue;
    if (pointInShape(hz.shape, x, y, 12)) return true;
  }
  return false;
}

/** A Warden the bot can do something to by striking: open, or shelled (a combo cracks it). */
function strikable(h: Hollow): boolean {
  return h.boss !== null && !h.shielded && (wardenOpen(h) || h.boss.shell > 0);
}

function pickTarget(bot: Bot, s: CombatState): Hollow | null {
  const t = s.traveller;
  let best: Hollow | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  const held = companionMode(s) !== 'free';
  for (const h of s.hollows) {
    if (!live(h)) continue;
    // A companion that is held back or will not strike is not in the fight.
    if (h.companion && held) continue;
    const d = Math.hypot(h.x - t.x, h.y - t.y) - h.radius;
    // Snuff the cold light first; then the Warden while its guard is open. While it is
    // closed, whatever it has called is fair game, and stilling its companion opens it.
    let score = d;
    if (h.kind === 'wick') score -= 5000;
    else if (h.boss) {
      if (h.shielded) score += 9000;
      else if (bot.mash) score += 600;
      else score += strikable(h) ? -2000 : 600;
    } else if (h.companion) {
      // Its Warden's own blows throw it down and open the guard wide: it is left standing
      // to be caught, and stilled by hand only when the flame runs low.
      score += bot.mash || t.flame > t.maxFlame * LURE_FLAME ? 900 : 300;
    } else if (h.shielded) score += 3000;
    if (score < bestScore) {
      best = h;
      bestScore = score;
    }
  }
  return best;
}

/** The input for this step. The returned object is reused. */
export function botInput(bot: Bot, s: CombatState): CombatInput {
  const input = decide(bot, s);
  // The bot asks on every step it wants something, where a thumb presses once. In the middle
  // of a sidestep or a dash it waits: a press kept by the rule (`PRESS_KEEP`) would turn a
  // wish already out of date into a move as the sidestep ends.
  const t = s.traveller;
  if (t.sidestepT > 0 || t.dashT > 0) {
    input.blessing = -1;
    input.sidestep = false;
  }
  return input;
}

function decide(bot: Bot, s: CombatState): CombatInput {
  const input = bot.input;
  input.moveX = 0;
  input.moveY = 0;
  input.aim = null;
  input.strike = false;
  input.sidestep = false;
  input.blessing = -1;
  input.eat = false;
  input.interact = false;
  if (bot.passive) return input;
  const t = s.traveller;
  if (s.status === 'fell' || s.status === 'left' || s.status === 'choice') return input;

  // Notice telegraphs (late, and not always).
  for (const tg of s.telegraphs) {
    if (tg.t < 0 || bot.seen[tg.id] !== undefined) continue;
    bot.seen[tg.id] = chance(bot.rng, bot.miss) ? -1 : s.time + bot.reaction;
  }

  // Eat when the flame is low.
  if (t.flame < t.maxFlame * 0.5 && t.nextEat && !t.eating && t.regen <= 0) input.eat = true;

  let speed: number = TRAVELLER.speed;
  if (t.soaked > 0 || t.slowed > 0) speed *= STATUS.travellerSlow;
  if (t.inBramble) speed *= STATUS.brambleSlow;

  // 1. Get out of what is about to land.
  let urgent = Number.POSITIVE_INFINITY;
  let ex = 0;
  let ey = 0;
  let ed = 0;
  for (const tg of s.telegraphs) {
    if (tg.t < 0 || !noticed(bot, s, tg.id)) continue;
    if (!pointInShape(tg.shape, t.x, t.y, PAD)) continue;
    const left = tg.duration - tg.t;
    if (left >= urgent) continue;
    exitFrom(tg.shape, t.x, t.y, exit);
    urgent = left;
    ex = exit.x;
    ey = exit.y;
    ed = exit.dist + PAD;
  }
  if (urgent < Number.POSITIVE_INFINITY) {
    const gale = slotOf(s, 'galeStep');
    // The nearest way out runs into something else the bot has seen: look for a clear spot.
    if (duelling(s) && unsafe(bot, s, t.x + ex * ed, t.y + ey * ed) && clearSpot(bot, s)) {
      ex = exit.x;
      ey = exit.y;
      ed = exit.dist;
    }
    input.moveX = ex;
    input.moveY = ey;
    const need = t.rooted > 0 ? Number.POSITIVE_INFINITY : ed / speed;
    if (need > urgent - 0.04) {
      if (t.rooted > 0 && gale >= 0 && urgent < 0.3) {
        input.blessing = gale;
      } else if (urgent <= 0.13 && t.sidestepCooldown <= 0) {
        input.sidestep = true;
      } else if (urgent <= 0.16 && gale >= 0 && (t.sidestepCooldown > 0.16 || !duelling(s))) {
        // In a duel the long dash waits until the sidestep is spent: it carries the bot far
        // from the Warden, and the opening is over before it has walked back.
        input.blessing = gale;
      }
    }
    return input;
  }
  // Standing in fire: step out.
  for (const hz of s.hazards) {
    if (hz.friendly || hz.kind !== 'burning' || !pointInShape(hz.shape, t.x, t.y, 12)) continue;
    exitFrom(hz.shape, t.x, t.y, exit);
    if (offGround(s, t.x + exit.x * (exit.dist + 24), t.y + exit.y * (exit.dist + 24))) turnOut(s);
    input.moveX = exit.x;
    input.moveY = exit.y;
    return input;
  }

  // The lock's wave (and any harmless ground that lands on a beat): step through it dry.
  const pulses = s.stage.pulses;
  if (pulses && !bot.mash && t.sidestepCooldown <= 0 && t.rooted <= 0) {
    for (let i = 0; i < pulses.length; i++) {
      const p = pulses[i]!;
      if (p.kind !== 'wave' || PULSE_KINDS[p.kind].harm || s.pulses[i]!.phase !== 'warn') continue;
      if (pulseLandsIn(p, s.time) > 0.1 || !pointInShape(p.shape, t.x, t.y)) continue;
      input.sidestep = true;
      return input;
    }
  }

  const target = pickTarget(bot, s);
  if (!target) {
    wander(bot, s, input);
    return input;
  }

  // 2. Fight.
  const dx = target.x - t.x;
  const dy = target.y - t.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  const gap = d - target.radius;
  aim.x = ux;
  aim.y = uy;
  input.aim = aim;
  if (gap > 95) {
    input.moveX = ux;
    input.moveY = uy;
    // Behind a wall: go round, the way the arrow would show.
    if (hasNav(s) && wayToward(s, t.x, t.y, target.x, target.y, WAY)) {
      const wd = Math.hypot(WAY.x - t.x, WAY.y - t.y);
      if (wd > 1) {
        input.moveX = (WAY.x - t.x) / wd;
        input.moveY = (WAY.y - t.y) / wd;
      }
    }
  }
  // The duel: a closed guard is not struck. The bot stays close and waits for its opening.
  // The lure: while the guard is closed, stand where its next blow runs through its own.
  const luring = !bot.mash && lure(bot, s, input);
  const waiting =
    !bot.mash && (target.boss !== null ? !strikable(target) : luring && target.companion);
  if (gap <= TRAVELLER.strikeReach - 12 && !waiting) input.strike = true;

  let near = 0;
  let inWave = 0;
  let inCone = 0;
  let inSpark = 0;
  for (const h of s.hollows) {
    if (!live(h)) continue;
    const hd = Math.hypot(h.x - t.x, h.y - t.y) - h.radius;
    if (hd <= ROOT_SNARE.radius - 30 && h.kind !== 'wick') near += 1;
    if (hd <= CHAIN_SPARK.range - 40 && !h.shielded) inSpark += 1;
    const along = (h.x - t.x) * ux + (h.y - t.y) * uy;
    const side = Math.abs(-(h.x - t.x) * uy + (h.y - t.y) * ux);
    if (along > 0 && along < TIDE_WALL.travel - 60 && side < TIDE_WALL.half && !h.shielded)
      inWave += 1;
    if (hd <= KILN_BREATH.reach - 40 && !h.shielded) {
      const cos = along / (Math.hypot(h.x - t.x, h.y - t.y) || 1);
      if (cos > Math.cos(KILN_BREATH.half * 0.8)) inCone += 1;
    }
  }
  const boss = target.boss;
  const shelled = boss !== null && boss.shell > 0;
  let cast = -1;
  const stone = slotOf(s, 'stoneSkin');
  const kiln = slotOf(s, 'kilnBreath');
  const tide = slotOf(s, 'tideWall');
  const root = slotOf(s, 'rootSnare');
  const spark = slotOf(s, 'chainSpark');
  const gale = slotOf(s, 'galeStep');
  if (stone >= 0 && t.shieldHits === 0 && gap < 520) cast = stone;
  else if (waiting) cast = -1;
  else if (kiln >= 0 && inCone > 0 && gap < KILN_BREATH.reach - 40 && !target.shielded) cast = kiln;
  else if (tide >= 0 && gap < 380 && (shelled || inWave >= 2 || (inWave >= 1 && target.hp > 40)))
    cast = tide;
  else if (spark >= 0 && inSpark > 0) cast = spark;
  else if (root >= 0 && (near >= 2 || (near >= 1 && (boss !== null || target.kind === 'brute'))))
    cast = root;
  else if (gale >= 0 && gap > 170 && gap < 380 && !target.shielded && !shelled) {
    // Dash through, if it does not end somewhere worse.
    const lx = t.x + ux * 420;
    const ly = t.y + uy * 420;
    if (
      !unsafe(bot, s, lx, ly) &&
      lx > 60 &&
      ly > 60 &&
      lx < s.stage.width - 60 &&
      ly < s.stage.height - 60
    ) {
      cast = gale;
      input.moveX = ux;
      input.moveY = uy;
    }
  }
  const ringCast = waiting ? -1 : ringAnswer(s, target);
  input.blessing = ringCast >= 0 ? ringCast : cast;

  // Do not walk into something known.
  if (input.moveX !== 0 || input.moveY !== 0) avoid(bot, s, input, speed);
  return input;
}

const aim = { x: 0, y: 0 };
/** Scratch: the next point of a way round walls. */
const WAY = { x: 0, y: 0 };

/**
 * A Warden's own Hollow, or its own bramble, is worth more standing than struck: the bot
 * stands on the far side of it from the Warden, so the next blow aimed at the bot runs
 * through it (the Hollow is thrown down, the lash snags) and the guard opens wide. Sets the
 * walk and returns true while there is such a spot; the Hollow is then left unstruck.
 */
function lure(bot: Bot, s: CombatState, input: CombatInput): boolean {
  const t = s.traveller;
  let w: Hollow | null = null;
  for (const h of s.hollows) if (h.boss && live(h)) w = h;
  if (!w?.boss || (strikable(w) && !w.shielded)) return false;
  // Once its move has begun the spot is chosen: the fight goes on as usual.
  if (w.boss.move) return false;
  let lx = 0;
  let ly = 0;
  let pad = 0;
  if (companionMode(s) === 'free' && t.flame > t.maxFlame * LURE_FLAME) {
    for (const c of s.hollows) {
      if (!c.companion || !live(c) || c.state === 'stagger' || c.state === 'rising') continue;
      // Too far from its Warden: the opening would be spent walking back.
      if (!c.carries && Math.hypot(c.x - w.x, c.y - w.y) > LURE_REACH) continue;
      lx = c.x;
      ly = c.y;
      pad = c.radius + LURE_BEHIND;
    }
  }
  if (pad === 0 && WARDEN_DEFS[w.boss.warden].phases[w.boss.phase]!.moves.includes('lash')) {
    let best = Number.POSITIVE_INFINITY;
    for (const hz of s.hazards) {
      if (hz.kind !== 'bramble' || hz.shape.kind !== 'circle') continue;
      const d = Math.hypot(hz.shape.x - t.x, hz.shape.y - t.y);
      if (d >= best) continue;
      best = d;
      lx = hz.shape.x;
      ly = hz.shape.y;
      pad = hz.shape.r + LURE_BEHIND;
    }
  }
  if (pad === 0) return false;
  const dx = lx - w.x;
  const dy = ly - w.y;
  const d = Math.hypot(dx, dy) || 1;
  const gx = Math.max(60, Math.min(s.stage.width - 60, lx + (dx / d) * pad));
  const gy = Math.max(60, Math.min(s.stage.height - 60, ly + (dy / d) * pad));
  if (unsafe(bot, s, gx, gy)) return false;
  // Never a spot in the fire, nor one reached through it (whoever is playing).
  for (const hz of s.hazards) {
    if (hz.friendly || hz.kind !== 'burning') continue;
    for (let k = 0; k <= 4; k++) {
      const u = k / 4;
      if (pointInShape(hz.shape, t.x + (gx - t.x) * u, t.y + (gy - t.y) * u, 30)) return false;
    }
  }
  const mx = gx - t.x;
  const my = gy - t.y;
  const m = Math.hypot(mx, my);
  input.moveX = m > 24 ? mx / m : 0;
  input.moveY = m > 24 ? my / m : 0;
  return true;
}

/** The Ringwright: the slot holding a blessing of the open ring's own element, or -1. */
function ringAnswer(s: CombatState, target: Hollow): number {
  const b = target.boss;
  if (!b || !wardenOpen(target) || b.phase >= b.phases - 1) return -1;
  const ring = WARDEN_DEFS[b.warden].phases[b.phase]!.ring;
  if (!ring) return -1;
  const slots = s.traveller.slots;
  for (let i = 0; i < slots.length; i++) {
    const sl = slots[i];
    if (sl && sl.cooldown <= 0 && BLESSING_META[sl.blessing].element === ring) return i;
  }
  return -1;
}

function duelling(s: CombatState): boolean {
  for (const h of s.hollows) if (h.boss && live(h)) return true;
  return false;
}
const RING = 12;

/** Is this point off the ground: outside the stage, in a wall, or in a rock? */
function offGround(s: CombatState, x: number, y: number): boolean {
  const st = s.stage;
  if (x < 0 || y < 0 || x > st.width || y > st.height || inWall(s, x, y)) return true;
  for (const o of st.obstacles) if (Math.hypot(x - o.x, y - o.y) < o.r) return true;
  return false;
}

/**
 * Pinned in fire against a wall, a rock or the edge of the stage, where the nearest way out
 * leads off the ground: turn `exit` to the nearest heading that does not.
 */
function turnOut(s: CombatState): void {
  const t = s.traveller;
  const base = Math.atan2(exit.y, exit.x);
  for (let k = 1; k < RING; k++) {
    const a = base + (k % 2 === 1 ? 1 : -1) * Math.ceil(k / 2) * ((Math.PI * 2) / RING);
    if (offGround(s, t.x + Math.cos(a) * 110, t.y + Math.sin(a) * 110)) continue;
    exit.x = Math.cos(a);
    exit.y = Math.sin(a);
    return;
  }
}

/**
 * The nearest spot clear of everything the bot knows about. Leaves the direction and the
 * distance in `exit`; false when there is none within a few strides.
 */
function clearSpot(bot: Bot, s: CombatState): boolean {
  const t = s.traveller;
  const st = s.stage;
  for (let d = 50; d <= 290; d += 40) {
    for (let i = 0; i < RING; i++) {
      const a = (Math.PI * 2 * i) / RING;
      const x = t.x + Math.cos(a) * d;
      const y = t.y + Math.sin(a) * d;
      if (x < 40 || y < 40 || x > st.width - 40 || y > st.height - 40) continue;
      if (unsafe(bot, s, x, y)) continue;
      exit.x = Math.cos(a);
      exit.y = Math.sin(a);
      exit.dist = d;
      return true;
    }
  }
  return false;
}

/** Stop (or slip sideways) rather than step into a telegraph or a burning patch. */
function avoid(bot: Bot, s: CombatState, input: CombatInput, speed: number): void {
  const t = s.traveller;
  const look = speed * 0.18;
  const mx = input.moveX;
  const my = input.moveY;
  if (!unsafe(bot, s, t.x + mx * look, t.y + my * look)) return;
  if (!unsafe(bot, s, t.x - my * look, t.y + mx * look)) {
    input.moveX = -my;
    input.moveY = mx;
  } else if (!unsafe(bot, s, t.x + my * look, t.y - mx * look)) {
    input.moveX = my;
    input.moveY = -mx;
  } else {
    input.moveX = 0;
    input.moveY = 0;
  }
}

/** How wide the bot walks round the way out while there is still something to gather. */
const EXIT_BERTH = 100;

/**
 * How far out of its way (px, there and back) the bot goes for a gather spot before the fight
 * is done: on an open field, and on a stage with walls (where a side way is a real detour).
 */
const DETOUR = 520;
const SIDE_WAY = 2400;
/** How far it goes to light a lamp that no gate needs (it keeps the cold off the way). */
const LAMP_DETOUR = 400;
const LAMP_NEAR = 520;

/**
 * The nearest untaken node (or, as `-1 - i`, unlit stone `i`) that is hardly a detour on the
 * way to (gx, gy); `NONE` when there is none.
 */
const NONE = Number.MIN_SAFE_INTEGER;
function spotOnTheWay(s: CombatState, gx: number, gy: number): number {
  const t = s.traveller;
  const direct = walkDistance(s, t.x, t.y, gx, gy);
  const budget = hasNav(s) ? SIDE_WAY : DETOUR;
  let best = NONE;
  let bestD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < s.nodes.length; i++) {
    const n = s.nodes[i]!;
    if (n.taken) continue;
    const d = walkDistance(s, t.x, t.y, n.x, n.y);
    if (d >= bestD || d + walkDistance(s, n.x, n.y, gx, gy) - direct > budget) continue;
    best = i;
    bestD = d;
  }
  const stones = s.stage.stones;
  if (!stones) return best;
  // A lamp close by comes before goods further off; otherwise the goods first.
  if (best !== NONE) bestD = Math.min(bestD, LAMP_NEAR);
  for (let i = 0; i < stones.length; i++) {
    if (s.stones[i]!.lit || !stoneInTurn(s, i)) continue;
    const n = stones[i]!;
    const d = walkDistance(s, t.x, t.y, n.x, n.y);
    if (d >= bestD || d + walkDistance(s, n.x, n.y, gx, gy) - direct > LAMP_DETOUR) continue;
    best = -1 - i;
    bestD = d;
  }
  return best;
}

/** Nothing to fight: follow the path, gather, give the ring back, leave. */
function wander(bot: Bot, s: CombatState, input: CombatInput): void {
  const t = s.traveller;
  let gx = t.x;
  let gy = t.y;
  let stopAt = 20;
  if (s.status === 'ringReturn') {
    for (const h of s.hollows) {
      if (!h.companion) continue;
      gx = h.x;
      gy = h.y;
      stopAt = h.radius + TRAVELLER.returnRing.reach - 30;
    }
    if (Math.hypot(gx - t.x, gy - t.y) <= stopAt) {
      input.interact = true;
      return;
    }
  } else if (s.status === 'cleared') {
    let node = -1;
    let nodeD = Number.POSITIVE_INFINITY;
    if (bot.gather) {
      for (let i = 0; i < s.nodes.length; i++) {
        const n = s.nodes[i]!;
        if (n.taken) continue;
        const nd = walkDistance(s, t.x, t.y, n.x, n.y);
        if (nd < nodeD) {
          node = i;
          nodeD = nd;
        }
      }
    }
    const lampFirst =
      s.objective.id === 'lightWay' &&
      s.pathMarker !== null &&
      walkDistance(s, t.x, t.y, s.pathMarker.x, s.pathMarker.y) < nodeD;
    if (node >= 0 && !lampFirst) {
      gx = s.nodes[node]!.x;
      gy = s.nodes[node]!.y;
      stopAt = Math.min(65, GATHER.reach - 25);
      if (Math.hypot(gx - t.x, gy - t.y) <= stopAt) {
        input.interact = true;
        return;
      }
    } else if (s.objective.id === 'lightWay' && s.pathMarker) {
      // A hedge is across the way out: its lamp first.
      gx = s.pathMarker.x;
      gy = s.pathMarker.y;
      stopAt = Math.min(65, TRAVERSAL.stone.reach - 25);
      if (Math.hypot(gx - t.x, gy - t.y) <= stopAt) {
        input.interact = true;
        return;
      }
    } else {
      gx = s.stage.exit.x;
      gy = s.stage.exit.y;
    }
  } else if (s.pathMarker) {
    gx = s.pathMarker.x;
    gy = s.pathMarker.y;
    // Goods lie along the way: a spot that is hardly a detour is taken in passing.
    // (On a glade: a Warden's ground is walked as it always was.)
    const lamp = s.objective.id === 'lightWay';
    // The detour is counted against the whole way (to the way out, where the stage has a route).
    const exit = s.stage.exit;
    const through =
      s.stage.route && walkDistance(s, t.x, t.y, exit.x, exit.y) < Number.POSITIVE_INFINITY;
    const node =
      bot.gather && s.stage.ground === 'glade'
        ? spotOnTheWay(s, through ? exit.x : gx, through ? exit.y : gy)
        : NONE;
    if (node !== NONE) {
      const at = node >= 0 ? s.nodes[node]! : s.stage.stones![-1 - node]!;
      gx = at.x;
      gy = at.y;
    }
    if (lamp || node !== NONE) {
      // A lamp is lit, and goods are picked, with the one hold.
      stopAt = Math.min(65, TRAVERSAL.stone.reach - 25);
      if (Math.hypot(gx - t.x, gy - t.y) <= stopAt) {
        input.interact = true;
        return;
      }
    }
  } else {
    return;
  }
  if (Math.hypot(gx - t.x, gy - t.y) <= stopAt) return;
  // Round the walls, the way the arrow shows.
  const far = hasNav(s) && wayToward(s, t.x, t.y, gx, gy, WAY) && (WAY.x !== gx || WAY.y !== gy);
  let dx = (far ? WAY.x : gx) - t.x;
  let dy = (far ? WAY.y : gy) - t.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  dx /= d;
  dy /= d;
  // Lean round rocks that are in the way; and, with goods still to gather, round the way
  // out too (walking through it would end the stage and leave them behind).
  const rocks = s.stage.obstacles;
  const roundExit = s.status === 'cleared' && (gx !== s.stage.exit.x || gy !== s.stage.exit.y);
  for (let i = roundExit ? -1 : 0; i < rocks.length; i++) {
    const o = i < 0 ? s.stage.exit : rocks[i]!;
    const r = i < 0 ? EXIT_BERTH : rocks[i]!.r;
    const ox = o.x - t.x;
    const oy = o.y - t.y;
    const along = ox * dx + oy * dy;
    if (along < 0 || along > r + 150) continue;
    const side = -ox * dy + oy * dx;
    if (Math.abs(side) > r + t.radius + 14) continue;
    const turn = side >= 0 ? -1 : 1;
    dx += -dy * turn * 0.9;
    dy += dx * turn * 0.9;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    break;
  }
  input.moveX = dx;
  input.moveY = dy;
  // Gale Step clears brambles.
  if (t.inBramble) {
    const gale = slotOf(s, 'galeStep');
    if (gale >= 0) input.blessing = gale;
  }
  avoid(bot, s, input, TRAVELLER.speed);
  // Already standing in a thorn patch with nowhere clear to step: walk out through it
  // instead of waiting by the way out until the way takes it (and the goods stay behind).
  if (input.moveX === 0 && input.moveY === 0 && s.status === 'cleared') {
    input.moveX = dx;
    input.moveY = dy;
  }
}

export interface StageResult {
  stage: string;
  won: boolean;
  status: CombatStatus;
  /** Seconds simulated. */
  time: number;
  flame: number;
  maxFlame: number;
  damageTaken: number;
  light: number;
  loot: Partial<Record<ResourceId, number>>;
  berries: number;
  tonics: number;
  /** For determinism checks: the whole final state as text. */
  final: string;
}

export interface RunOptions extends BotOptions, CombatOptions {
  /** Give up after this many simulated seconds. */
  limit?: number;
  dt?: number;
}

/** Play one stage to its end with the bot. */
export function runStage(
  stage: StageDef,
  kit: ExpeditionKit,
  seed: number,
  opts: RunOptions = {},
): StageResult {
  const s = createCombat(stage, kit, seed, opts);
  const bot = createBot(seed, opts);
  const dt = opts.dt ?? 1 / 30;
  const limit = opts.limit ?? 420;
  while (s.time < limit && s.status !== 'left' && s.status !== 'fell' && s.status !== 'choice') {
    stepCombat(s, botInput(bot, s), dt);
  }
  const t = s.traveller;
  return {
    stage: stage.id,
    won: s.status === 'left' || s.status === 'choice',
    status: s.status,
    time: s.time,
    flame: t.flame,
    maxFlame: t.maxFlame,
    damageTaken: t.damageTaken,
    light: t.light,
    loot: t.loot,
    berries: t.berries,
    tonics: t.tonics,
    final: JSON.stringify(s),
  };
}

/** Play a destination's stages in a row, carrying the flame and the pack from one to the next. */
export function runExpedition(
  destination: DestinationId,
  kit: ExpeditionKit,
  seed: number,
  opts: RunOptions = {},
): StageResult[] {
  const out: StageResult[] = [];
  let flame = kit.maxFlame;
  let berries = kit.berries;
  let tonics = kit.tonics;
  for (const stage of STAGES[destination]) {
    const r = runStage(stage, kit, seed + out.length * 101, { ...opts, flame, berries, tonics });
    out.push(r);
    if (!r.won) break;
    flame = r.flame;
    berries = r.berries;
    tonics = r.tonics;
  }
  return out;
}
