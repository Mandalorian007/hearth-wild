/**
 * The fighting kit at home. The hearth runs the road's own fight (`rules/combat`, by import, so
 * no number can drift) on a quiet field of its own: a practice figure that stands back up, and
 * tonight's Hollow when there is one. Home stays safe, and that is kept here:
 *
 * - no Hollow at home moves or attacks (the practice figure and the night Hollow only stand);
 * - nothing costs flame, and the flame is never full, so a bite can always be tried;
 * - a bite at home is a real one, from the store (D-055): the scene takes it with
 *   `eatFromStore` when the fight says `ate`, and refits the kit with what the road sign would
 *   pack now (`refitPractice`), which is the count held here between steps;
 * - the practice figure returns no light (tonight's Hollow does: the scene adds it).
 *
 * Pure and deterministic like the rest of `rules/`. Positions in this API are the hearth's world
 * px (centred on the hearthstone); the fight's own field starts at zero, `PRACTICE_OFFSET` apart.
 */
import { TRAVELLER } from '../../content/blessings';
import { HOLLOW_DEFS } from '../../content/enemies';
import type { StageDef } from '../../content/regions';
import {
  type CombatEvent,
  type CombatInput,
  type CombatState,
  createCombat,
  type Hollow,
  stepCombat,
} from '../combat';
import type { ExpeditionKit } from '../types';

/** Fight px = hearth world px + this, on both axes. */
export const PRACTICE_OFFSET = 6000;
/** The practice figure lies this long before it stands back up (s). */
export const STAND_SECONDS = 1.6;
/** A pushed figure walks back to its post at this pace (px/s). */
const RETURN_SPEED = 240;
const FIELD = PRACTICE_OFFSET * 2;
const FIGURE = 0;
const NIGHT = 1;
const NEVER = 1e9;

export interface Practice {
  /** The road's fight. Its positions are fight px: take `PRACTICE_OFFSET` off to draw. */
  sim: CombatState;
  /** The practice figure: asked for, its post (world px), its Hollow id (-1 while down). */
  figureOn: boolean;
  figureX: number;
  figureY: number;
  figureId: number;
  /** Seconds until a broken figure stands again (0 while it stands). */
  standT: number;
  /** Tonight's Hollow: asked for, its post (world px), its Hollow id (-1 before it rises). */
  nightOn: boolean;
  nightX: number;
  nightY: number;
  nightId: number;
  /** True for the one step in which tonight's Hollow broke. */
  nightBroken: boolean;
  /** What the road sign would pack now: the fight's own count is set back to it each step. */
  berries: number;
  tonics: number;
}

function field(): StageDef {
  return {
    id: 'hearth-practice',
    // Greenwake's Hollows are the plain ones (factor 1); its thorns are switched off below.
    destination: 'greenwake',
    index: 99,
    ground: 'glade',
    width: FIELD,
    height: FIELD,
    start: { x: PRACTICE_OFFSET, y: PRACTICE_OFFSET },
    exit: { x: FIELD - 1, y: FIELD - 1 },
    obstacles: [],
    brambles: [],
    puddles: [],
    encounters: [
      // The figure is a Brute in straw: it takes a whole combo and more, and is not knocked far.
      { x: 0, y: 0, radius: NEVER, waves: [[{ kind: 'brute', dx: 0, dy: 0 }]] },
      { x: 0, y: 0, radius: NEVER, waves: [[{ kind: 'stalker', dx: 0, dy: 0 }]] },
      // Never begun: with it waiting, the field is never "cleared" and no way on opens.
      { x: 0, y: 0, radius: -1, waves: [[]] },
    ],
    nodes: [],
    hints: [],
    // No Hollow at home may wind up an attack.
    maxAttackers: 0,
    restless: NEVER,
  };
}

export function createPractice(kit: ExpeditionKit, seed: number): Practice {
  const sim = createCombat(field(), kit, seed);
  sim.twist = null;
  sim.encounters[FIGURE]!.state = 'cleared';
  sim.encounters[NIGHT]!.state = 'cleared';
  return {
    sim,
    figureOn: false,
    figureX: 0,
    figureY: 0,
    figureId: -1,
    standT: 0,
    nightOn: false,
    nightX: 0,
    nightY: 0,
    nightId: -1,
    nightBroken: false,
    berries: kit.berries,
    tonics: kit.tonics,
  };
}

function hollowById(sim: CombatState, id: number): Hollow | null {
  if (id < 0) return null;
  const hs = sim.hollows;
  for (let i = 0; i < hs.length; i++) if (hs[i]!.id === id) return hs[i]!;
  return null;
}

/** The practice figure while it stands (or rises), else null. */
export function figureOf(p: Practice): Hollow | null {
  return hollowById(p.sim, p.figureId);
}

/** Tonight's Hollow while it stands (or rises), else null. */
export function nightOf(p: Practice): Hollow | null {
  return hollowById(p.sim, p.nightId);
}

/** A strike turns to the figure from a little further than its prompt shows (px). */
const REACH_MARGIN = 8;

/**
 * True where a strike would turn to the practice figure and land (the road's own auto-aim
 * reach, to the figure's edge, less a small margin): the prompt that says "strike it" shows
 * only here, so it never asks for a swing that would meet air. Measured to the figure's post
 * while it is down, so the prompt does not blink as it falls and stands.
 */
export function figureInReach(p: Practice): boolean {
  if (!p.figureOn) return false;
  const t = p.sim.traveller;
  const f = figureOf(p);
  const x = f ? f.x : p.figureX + PRACTICE_OFFSET;
  const y = f ? f.y : p.figureY + PRACTICE_OFFSET;
  const edge = Math.hypot(x - t.x, y - t.y) - HOLLOW_DEFS.brute.radius;
  return edge <= TRAVELLER.autoAim.range - REACH_MARGIN;
}

function post(p: Practice, index: number, x: number, y: number): void {
  const def = p.sim.stage.encounters[index] as { x: number; y: number };
  def.x = x + PRACTICE_OFFSET;
  def.y = y + PRACTICE_OFFSET;
  const e = p.sim.encounters[index]!;
  e.state = 'waiting';
  e.wave = 0;
}

function remove(p: Practice, index: number): void {
  const hs = p.sim.hollows;
  for (let i = hs.length - 1; i >= 0; i--) if (hs[i]!.encounter === index) hs.splice(i, 1);
  p.sim.encounters[index]!.state = 'cleared';
}

/** Stand the practice figure at (x, y), or take it away. It rises on the next step. */
export function setFigure(p: Practice, on: boolean, x = 0, y = 0): void {
  if (on === p.figureOn && (!on || (x === p.figureX && y === p.figureY))) return;
  remove(p, FIGURE);
  p.figureOn = on;
  p.figureId = -1;
  p.standT = 0;
  if (!on) return;
  p.figureX = x;
  p.figureY = y;
  post(p, FIGURE, x, y);
}

/** Tonight's Hollow rises at (x, y) on the next step. */
export function callNight(p: Practice, x: number, y: number): void {
  remove(p, NIGHT);
  p.nightOn = true;
  p.nightId = -1;
  p.nightX = x;
  p.nightY = y;
  post(p, NIGHT, x, y);
}

/** Tonight's Hollow goes (morning came, or the night was slept through). Nothing is returned. */
export function dismissNight(p: Practice): void {
  remove(p, NIGHT);
  p.nightOn = false;
  p.nightId = -1;
}

/**
 * Take up a changed kit (gear made, a blessing chosen, the pack filled). A blessing kept in
 * the same slot keeps its cooldown: changing the kit is not a way round the wait.
 */
export function refitPractice(p: Practice, kit: ExpeditionKit): void {
  const t = p.sim.traveller;
  p.sim.staffLevel = kit.staffLevel;
  t.maxFlame = kit.maxFlame;
  p.berries = kit.berries;
  p.tonics = kit.tonics;
  const slots = t.slots;
  slots.length = kit.loadout.length;
  for (let i = 0; i < kit.loadout.length; i++) {
    const c = kit.loadout[i];
    const was = slots[i];
    if (!c) slots[i] = null;
    else if (was && was.blessing === c.blessing) {
      was.tier = c.tier;
      was.dimmed = c.dimmed;
    } else {
      slots[i] = {
        blessing: c.blessing,
        tier: c.tier,
        dimmed: c.dimmed,
        cooldown: 0,
        cooldownMax: 0,
      };
    }
  }
}

function settle(h: Hollow, x: number, y: number, dt: number): void {
  // It stands and does nothing else: the road's own way of making a Hollow that never attacks.
  h.pause = NEVER;
  h.speed = 0;
  if (h.rooted > 0 || Math.abs(h.pushX) + Math.abs(h.pushY) > 0.5) return;
  const dx = x + PRACTICE_OFFSET - h.x;
  const dy = y + PRACTICE_OFFSET - h.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.01) return;
  const step = Math.min(d, RETURN_SPEED * dt);
  h.x += (dx / d) * step;
  h.y += (dy / d) * step;
}

/**
 * Advance the fight at home by `dt` seconds. Returns the road's events for the step (the same
 * array each time: read it before stepping again).
 */
export function stepPractice(p: Practice, input: CombatInput, dt: number): CombatEvent[] {
  const s = p.sim;
  const t = s.traveller;
  p.nightBroken = false;
  // Home is safe and free: the flame is never spent and never quite full (so a bite can be
  // tried), the pack is whole again, and nothing comes hunting.
  t.flame = Math.max(1, t.maxFlame - 1);
  t.regen = 0;
  t.berries = p.berries;
  t.tonics = p.tonics;
  s.restless = NEVER;
  s.status = 'active';
  if (p.figureOn && p.figureId < 0 && p.standT > 0) {
    p.standT -= dt;
    if (p.standT <= 0) {
      p.standT = 0;
      post(p, FIGURE, p.figureX, p.figureY);
    }
  }
  const events = stepCombat(s, input, dt);
  for (let i = 0; i < events.length; i++) {
    const e = events[i]!;
    if (e.type === 'spawn') {
      const h = hollowById(s, e.id);
      if (h?.encounter === FIGURE) p.figureId = h.id;
      else if (h?.encounter === NIGHT) p.nightId = h.id;
    } else if (e.type === 'broken') {
      if (e.id === p.figureId) {
        p.figureId = -1;
        p.standT = STAND_SECONDS;
      } else if (e.id === p.nightId) {
        p.nightId = -1;
        p.nightOn = false;
        p.nightBroken = true;
      }
    }
  }
  const hs = s.hollows;
  for (let i = 0; i < hs.length; i++) {
    const h = hs[i]!;
    if (h.encounter === FIGURE) settle(h, p.figureX, p.figureY, dt);
    else settle(h, p.nightX, p.nightY, dt);
  }
  // What a broken Hollow gives back out there is not counted here: the scene says what home gets.
  t.light = 0;
  t.flame = Math.max(1, t.maxFlame - 1);
  return events;
}
