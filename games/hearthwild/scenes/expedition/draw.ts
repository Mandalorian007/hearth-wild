/**
 * Draws a stage of the blight from the sim's state. Everything here tells the truth about the
 * rules: a frost shape on the ground is exactly where the blow lands and fills as it winds up,
 * the lantern's light shrinks with the flame, gold marks what is yours to take.
 *
 * No allocation per frame: one scratch `SpriteOpts`, and a `Mark` per Hollow made when it rises.
 */
import { effects, PALETTE, type SpriteOpts, type Stage, UNIT } from '../../art';
import { EL } from '../../art/ink';
import { BLESSING_META, ECHO_SECONDS, TIDE_WALL, TRAVELLER } from '../../content/blessings';
import { GATHER } from '../../content/gather';
import { WARDEN_GROUND } from '../../content/regions/kit';
import { WARDEN_DEFS } from '../../content/wardens';
import {
  type BandShape,
  type CombatState,
  companionMood,
  type Hazard,
  type Hollow,
  isHarm,
  pointInShape,
  type Shape,
  type Telegraph,
  type WardenGuard,
  wardenGuard,
  wardenOpenLeft,
  wardenSnagged,
} from '../../rules/combat';
import type { ResourceId } from '../../rules/types';
import { GATHER_RING, holdRing } from '../hold-ring';
import { TraversalDraw } from './draw-traversal';
import { MendDraw } from './mend';

const U = UNIT;
const FROST = PALETTE.frost;
const GOLD = PALETTE.glow;
const INK = PALETTE.ink;
/** Wind is weather, not harm: a pale, neutral streak, never frost. */
const WIND = '#efe9da';
const WIND_STREAKS = 9;
const STRIKE_POSE = ['strike1', 'strike2', 'strike3'] as const;
/** The trees a glade's dead ones become when its light is back. */
const LIVING = ['tree.sage', 'tree.olive', 'tree.amber', 'tree.deep'] as const;
/** Sizes a living tree to stand where a dead one stood. */
const LIVING_SCALE = 0.62;
/**
 * How much the road spends on fill-heavy air and light, per frame. The numbers here are the
 * look the game ships with; a weak GPU can be given less with `setRoadQuality`.
 */
export const ROAD_QUALITY = {
  /** Cold lights spent on frost marks per frame (the light map holds 32 in all). */
  frostLights: 6,
  /** Pollen dabs over a freed glade. */
  pollen: 14,
  /** The blight's drifting air (21 big soft dabs) is drawn at all. */
  blightAir: true,
};
/** 2 = the full look (the default); 1 = half the lights and pollen; 0 = no drifting air. */
export function setRoadQuality(level: 0 | 1 | 2): void {
  ROAD_QUALITY.frostLights = level === 2 ? 6 : level === 1 ? 3 : 2;
  ROAD_QUALITY.pollen = level === 2 ? 14 : level === 1 ? 7 : 0;
  ROAD_QUALITY.blightAir = level > 0;
}
/** The aim mark: pale, neither gold (the Warden's name, the way on) nor frost. */
const AIM = PALETTE.cream;
/** The pale edge that lets a dark ring be seen on dark ground, and a stone shell. */
const SHUT_EDGE = '#8b8494';
const SHELL = '#a59c90';
/** The middle of a Warden's ground (`wardenStage`: the Warden's own encounter). */
const ARENA_X = WARDEN_GROUND.warden.x;
const ARENA_Y = WARDEN_GROUND.warden.y;
/** The last hall keeps its own middle (it is not a `wardenStage`). */
const FINALE_X = 1800;
/** The arena's own paints: none of them gold (yours) or frost (harm). */
const KITE = '#d9d2c4';
const BED = '#2f3a30';
const BUD = '#e9c9c0';
const GATE = '#4a4658';
const WATER_DIM = '#2e3a48';
const WATER_PALE = '#9fb4c2';
const BLOCK = '#6b6672';
const ASH = '#e6e0d4';
/** How much darker each round is, by Warden (round one, two, three). */
const SHADE = {
  gale: [0, 0.1, 0.1],
  briar: [0, 0.08, 0.05],
  sluice: [0, 0.06, 0.16],
  cairn: [0, 0.07, 0.04],
  ashmother: [0, 0.05, 0.1],
  glass: [0.06, 0.1, 0.18],
} as const;
/** How strongly a Warden's edge shows through the traveller standing in front of it. */
const RIM_ALPHA = 0.6;
/** How far in front of a Warden's feet the traveller still stands over its picture, world px. */
const RIM_NEAR = 170;
/** The one sprite-options object, every field always set. */
type Opts = SpriteOpts & { alpha: number; hop: number; sortY: number };
/**
 * The wind element's own green-grey sits too near frost to be something of yours: a wind you
 * called is drawn in a pale warm tint, so only harm is ever cold.
 */
const WARM_WIND = '#f3dfa2';
/** Bramble thicket: bark and dry cane, warm-dark, never frost. */
const BRAMBLE_BARK = '#3b2f26';
const BRAMBLE_CANE = '#7a5d44';
const BRAMBLE_STEP = 110;
/** Arrowheads down a Warden's dash lane. */
const RUSH_HEADS = 4;
/** The small countdown ring in the middle of a Warden's lane or fan (world px). */
const CLOCK_R = 40;
const fract = (v: number): number => v - Math.floor(v);
const BRAMBLE_CULL_X = 1100;
const BRAMBLE_CULL_Y = 680;
function yours(element: keyof typeof EL): string {
  return element === 'wind' ? WARM_WIND : EL[element];
}

/** What the renderer remembers about one Hollow between frames. */
interface Mark {
  /** Where it stood before the last sim step (render interpolates from here). */
  px: number;
  py: number;
  /** 1 when just hit, fading: a white flash. */
  flash: number;
  sprite: string;
  /** A phase offset so a pack does not walk in step. */
  phase: number;
  /** A struck Hollow rocks back from the blow for a moment (drawn only: the rules do not move). */
  kx: number;
  ky: number;
  /** Its painted shape (see `SHAPES`). */
  shape: Body;
}

/**
 * Where a painted Hollow carries its cold light and how tall it stands, in world px at scale 1,
 * facing right (read off the painters in `art/painters`: painter units × the Stage's 3 × the
 * sprite's own scale). The frost heart, the target mark and the small bar are placed from it.
 */
interface Body {
  /** The heart: ahead of the feet (+ is the way it faces) and above them. */
  hx: number;
  hy: number;
  /** Radius of the heart's ring; 0 = no ring drawn over it. */
  hr: number;
  /** Top of the head above the feet. */
  tall: number;
}
const body = (hx: number, hy: number, hr: number, tall: number): Body => ({ hx, hy, hr, tall });
const SHAPES: Record<string, Body> = {
  stalker: body(0, 150, 36, 235),
  flit: body(0, 75, 13, 115),
  spitter: body(73, 148, 0, 180),
  brute: body(3, 96, 36, 220),
  wick: body(0, 60, 0, 110),
  'hollow.twigjack': body(-14, 134, 0, 400),
  'hollow.tumblemoss': body(-10, 67, 0, 275),
  'hollow.pailican': body(0, 82, 0, 250),
  'hollow.grubble': body(-38, 82, 0, 240),
  'hollow.kilnback': body(24, 106, 0, 420),
  'hollow.glimmoth': body(0, 206, 0, 230),
  ringwright: body(122, 490, 54, 560),
};
/** A Warden holds its ring in one hand: out at rest, high on the windup, low on the blow. */
const WARDEN_SHAPE = body(74, 140, 31, 135);
const SHAPE_DEFAULT = body(0, 60, 0, 120);
/**
 * A Warden is drawn larger than the rules' body: it is the one figure the fight is about, and
 * its painted sprite is smaller than its companion's. Draw only (reach and contact unchanged).
 */
export const WARDEN_DRAW = 1.7;
/** How big a Hollow is drawn: its own scale, and a Warden's extra size. */
export function drawScale(h: Hollow): number {
  const scale = h.scale || 1;
  return h.boss && WARDEN_DEFS[h.boss.warden].element ? scale * WARDEN_DRAW : scale;
}
/** How tall a Warden (or the Ringwright) stands as drawn, feet to head, world px. */
export function drawnTall(h: Hollow): number {
  const el = h.boss ? WARDEN_DEFS[h.boss.warden].element : null;
  return (el ? WARDEN_SHAPE.tall : (SHAPES.ringwright?.tall ?? 150)) * drawScale(h);
}
function shapeOf(sprite: string): Body {
  return SHAPES[sprite] ?? (sprite.startsWith('warden.') ? WARDEN_SHAPE : SHAPE_DEFAULT);
}

/** What the scene tells the renderer each frame. */
export interface View {
  /** 0 in the blight, 1 once the light is back: the ambient cross-fade. */
  warm: number;
  /** The Warden's region has its colour back (the ground itself changes). */
  freed: boolean;
  /** 0..1 as the lantern goes out when the traveller falls. */
  gutter: number;
  /** 0..1 fade to the page colour when leaving. */
  fade: number;
  /** The exit is open (drawn gold) or still shut (drawn as a plain cairn). */
  exitOpen: boolean;
  /** Hold progress 0..1 on the Ringwright's ember (the choice beat), else 0. */
  choice: number;
  /** Hold progress 0..1 on giving the cracked ring back (eased by the scene), else 0. */
  ringHold: number;
  /** The Warden's ring has broken: the fight is over and what is left of it softens. */
  over: boolean;
  /** 0..1 while the cracked ring flies from the Warden to the traveller (0 = not flying). */
  ringFly: number;
  /** Where the ring left from. */
  ringX: number;
  ringY: number;
  /** 0..1: the Warden's ground mending from where the Warden fell (`./mend`); 0 before. */
  mend: number;
  mendX: number;
  mendY: number;
  /** The befriending is played here: no way on is drawn, and the hand may be held out. */
  glade: boolean;
  /** The traveller's hand is out (the befriending's offer). */
  offer: boolean;
}

/** A rock in the way has its own picture: never the pale loose stone that is gathered. */
const BOULDER = 'boulder';
/** The boulder is painted 46 units wide and an obstacle is `r / 62` of full size: this fills its circle. */
const BOULDER_SCALE = 0.92;

const NODE_SPRITE: Record<ResourceId, string> = {
  berries: 'berryBush',
  wood: 'deadwood',
  stone: 'looseStone',
  fibre: 'reeds',
  ore: 'ore',
  ingots: 'chest',
  tonics: 'chest',
};

/** Edge width (art units) and extra wash of a frost mark for a blow that costs a lot at once. */
const BOLD_EDGE = 6;
const BOLD_WASH = 0.1;
/** Ordinary Hollow blows: a thin edge. Everything else (a Warden's, the charger's) is bold. */
const THIN: ReadonlySet<string> = new Set(['lunge', 'peck', 'shard', 'slam', 'gust']);

/** Whether an attack's frost is drawn bold (a Warden's blow, or the charge that teaches them). */
export function boldFrost(attack: string): boolean {
  return !THIN.has(attack);
}

const POSE_OF: Record<Hollow['state'], string> = {
  rising: 'idle',
  approach: 'walk',
  circle: 'walk',
  windup: 'windup',
  attack: 'attack',
  recover: 'idle',
  stagger: 'hurt',
  hesitate: 'idle',
  channel: 'windup',
  still: 'idle',
  kneel: 'broken',
  warmed: 'happy',
};

/** How long a struck Hollow's white flash lasts, seconds (it fades over this). */
export const HIT_FLASH = 0.22;
/** A struck Hollow flinches (its hurt pose) while its flash is brighter than this. */
const FLINCH = 0.3;
/**
 * A Hollow that was just hit shows it: it flinches for a moment, as well as flashing and rocking
 * back. Never while it winds up, strikes or channels: that pose is the warning, and the warning
 * is not to be covered. A Hollow out of the fight does not flinch either.
 */
export function flinches(state: Hollow['state'], flash: number): boolean {
  if (flash <= FLINCH) return false;
  return (
    state === 'approach' ||
    state === 'circle' ||
    state === 'recover' ||
    state === 'hesitate' ||
    state === 'stagger'
  );
}

/** The sprite a Hollow is drawn with. */
export function spriteOf(h: Hollow): string {
  if (h.boss) {
    const el = WARDEN_DEFS[h.boss.warden].element;
    return el ? `warden.${el}` : 'ringwright';
  }
  if (h.companion && h.kin) return `hollow.${h.kin}`;
  return h.kind === 'warden' ? 'stalker' : h.kind;
}

export class StageDraw {
  private readonly marks = new Map<number, Mark>();
  // Every field a number from the start (never `undefined`), so the engine never boxes a float
  // into a fresh heap number when one is written: `put` gives `sortY` its value each time.
  private readonly so: Opts = {
    pose: 'idle',
    flip: false,
    scale: 1.5,
    alpha: 0.5,
    hop: 0.5,
    progress: 0.5,
    phase: 0.5,
    flash: 0.5,
    grey: 0.5,
    reveal: 0.5,
    sortY: 0.5,
  };
  private tpx = 0;
  private tpy = 0;
  /** Interpolated traveller position of the last frame drawn (camera and FX read it). */
  tx = 0;
  ty = 0;
  private readonly blight: string;
  private readonly gold: string;
  private readonly obstacleSprite: string[] = [];
  /** What each obstacle is once the colour is back: the dead trees are in leaf. */
  private readonly obstacleWarm: string[] = [];
  /** A kiln stands here: its own brick dome is the picture, so no boulder is put over it. */
  private readonly obstacleKiln: boolean[] = [];
  private frostLights = 0;
  /** Whose ground this is (a Warden's glade), or '' on the road. */
  private arenaOf: keyof typeof WARDEN_DEFS | '' = '';
  /** The round the arena is drawn for, eased so a change sweeps across instead of snapping. */
  private arenaPhase = 0;
  private shadeNow = 0;

  private readonly traversal: TraversalDraw;
  /** The ground mending after the Warden (the scene places it when the Warden falls). */
  readonly mend: MendDraw;

  constructor(private readonly s: CombatState) {
    this.traversal = new TraversalDraw(s);
    const dest = s.stage.destination;
    this.mend = new MendDraw(dest === 'ringworks' ? null : dest);
    this.blight = dest === 'ringworks' ? 'ringworks' : `${dest}:blight`;
    this.gold = dest === 'ringworks' ? 'ringworks' : `${dest}:gold`;
    const stones = s.stage.ground === 'finale' || dest === 'shalefall' || dest === 'cinderSteps';
    for (let i = 0; i < s.stage.obstacles.length; i++) {
      const sprite = stones || i % 3 === 2 ? BOULDER : 'deadTree';
      this.obstacleSprite.push(sprite);
      this.obstacleWarm.push(sprite === 'deadTree' ? LIVING[i % LIVING.length]! : sprite);
      const o = s.stage.obstacles[i]!;
      let kiln = false;
      for (const p of s.stage.pulses ?? []) {
        if (p.kind === 'kiln' && p.shape.kind === 'cone' && p.shape.x === o.x && p.shape.y === o.y)
          kiln = true;
      }
      this.obstacleKiln.push(kiln);
    }
    if (s.stage.ground !== 'glade') {
      for (const id of Object.keys(WARDEN_DEFS) as (keyof typeof WARDEN_DEFS)[]) {
        if (WARDEN_DEFS[id].region === dest) this.arenaOf = id;
      }
      if (s.stage.ground === 'finale') this.arenaOf = 'ringwright';
    }
    this.tpx = this.tx = s.traveller.x;
    this.tpy = this.ty = s.traveller.y;
    for (const h of s.hollows) this.mark(h);
  }

  private mark(h: Hollow): Mark {
    let m = this.marks.get(h.id);
    if (!m) {
      m = {
        px: h.x,
        py: h.y,
        flash: 0,
        sprite: spriteOf(h),
        phase: (h.id * 0.37) % 1,
        kx: 0,
        ky: 0,
        shape: shapeOf(spriteOf(h)),
      };
      this.marks.set(h.id, m);
    }
    return m;
  }

  /** Call before each sim step: where everything stands now is where it is drawn from. */
  remember(): void {
    const s = this.s;
    this.tpx = s.traveller.x;
    this.tpy = s.traveller.y;
    for (const h of s.hollows) {
      const m = this.mark(h);
      m.px = h.x;
      m.py = h.y;
    }
  }

  /** A Hollow was hit: flash it, and rock it back from the blow. */
  flash(id: number, fromX = 0, fromY = 0, x = 0, y = 0, knock = 0): void {
    const m = this.marks.get(id);
    if (!m) return;
    m.flash = 1;
    const d = Math.hypot(x - fromX, y - fromY);
    if (knock > 0 && d > 0.001) {
      m.kx = ((x - fromX) / d) * knock;
      m.ky = ((y - fromY) / d) * knock;
    }
  }

  /** A Hollow is gone: returns the sprite it wore (for the fading shape it leaves). */
  forget(id: number): string {
    const m = this.marks.get(id);
    this.marks.delete(id);
    return m?.sprite ?? '';
  }

  update(dt: number): void {
    this.fadeDt = dt;
    this.marks.forEach(this.fade);
  }

  private fadeDt = 0;
  private readonly fade = (m: Mark): void => {
    if (m.flash > 0) m.flash = Math.max(0, m.flash - this.fadeDt / HIT_FLASH);
    if (m.kx !== 0 || m.ky !== 0) {
      const k = Math.max(0, 1 - this.fadeDt * 11);
      m.kx = Math.abs(m.kx) < 0.3 ? 0 : m.kx * k;
      m.ky = Math.abs(m.ky) < 0.3 ? 0 : m.ky * k;
    }
  };

  draw(stage: Stage, alpha: number, v: View): void {
    const s = this.s;
    const t = s.traveller;
    const calm = stage.reducedMotion;
    const time = stage.time;
    this.tx = this.tpx + (t.x - this.tpx) * alpha;
    this.ty = this.tpy + (t.y - this.tpy) * alpha;
    const tx = this.tx;
    const ty = this.ty;

    stage.field(v.freed ? this.gold : this.blight, -70);
    if (this.arenaOf) {
      this.shade(stage, v);
      this.arena(stage, v, calm ? 0 : time);
    }
    this.traversal.draw(stage, v.freed);
    if (v.mend > 0) this.mend.draw(stage, v.mend, v.mendX, v.mendY);

    // ---- ground ----
    for (const hz of s.hazards) this.hazard(stage, hz, time);
    if (!v.glade) this.exit(stage, v);
    if (s.pathMarker && s.status === 'active') {
      // The way on is a gold beacon: a standing beam and a chevron, nothing like the low warm
      // glow of something to gather (that glow always means "hold to pick this up").
      const px = s.pathMarker.x;
      const py = s.pathMarker.y;
      const bob = calm ? 0 : Math.sin(time * 3) * 8;
      stage.light(px, py, 150, 'warm', 0.7, 0.5);
      stage.fx.ring(px, py, 46, 16, GOLD, 1.6 * U, 0.7);
      stage.fx.streak(px, py - 6, px, py - 150, 10, GOLD, 0.22);
      stage.fx.streak(px, py - 6, px, py - 150, 3, GOLD, 0.6);
      stage.fx.streak(px - 26, py - 196 + bob, px, py - 170 + bob, 7, GOLD, 0.95);
      stage.fx.streak(px + 26, py - 196 + bob, px, py - 170 + bob, 7, GOLD, 0.95);
    }
    this.frostLights = 0;
    this.guard = wardenGuard(s);
    this.tired = this.guard === 'open';
    this.openLeft = this.tired ? wardenOpenLeft(s) : 0;
    this.snagged = this.tired && wardenSnagged(s);
    for (const tg of s.telegraphs) {
      if (tg.t < 0) continue;
      const u = Math.min(1, tg.t / tg.duration);
      if (tg.attack === 'gust') this.wind(stage, tg, u, calm ? 0 : time);
      else {
        const bold = boldFrost(tg.attack);
        this.telegraph(stage, tg.shape, u, bold);
        if (bold && tg.attack !== 'charge') this.clock(stage, tg.shape, u);
        if (bold && tg.damage > 0) this.lure(stage, tg.shape);
        if ((tg.attack === 'wardenDash' || tg.attack === 'charge') && tg.shape.kind === 'band')
          this.rush(stage, tg.shape, u);
        if (tg.order) this.orderPips(stage, tg.shape, tg.order);
        if (tg.turn !== undefined) {
          // The lash will catch in the Warden's own bramble: that patch is yours to use.
          for (const hz of s.hazards) {
            if (hz.id !== tg.turn || hz.shape.kind !== 'circle') continue;
            const r = hz.shape.r + 8;
            stage.ground.ring(hz.shape.x, hz.shape.y, r, r, GOLD, 2.4 * U, 6 * U, 5 * U, 0, 0.9);
          }
        }
      }
    }
    // The fight's clock stops once the glade is the creature's: a blessing caught mid-air then
    // would hang there over the mended ground, so none is drawn.
    if (!v.glade) this.effectsGround(stage);

    // ---- things standing in the world ----
    const so = this.so;
    const obs = s.stage.obstacles;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i]!;
      if (this.obstacleKiln[i]) continue;
      stage.ground.dab(o.x, o.y, o.r, o.r * 0.8, INK, 0.28, 0.4);
      reset(so);
      so.scale = o.r / 62;
      so.flip = i % 2 === 1;
      let sprite = this.obstacleSprite[i]!;
      // A rock in the way is one dark boulder: only stone to gather sits on a gold mark with a glow.
      if (sprite === BOULDER) so.scale *= BOULDER_SCALE;
      if (v.freed && this.obstacleWarm[i] !== sprite) {
        sprite = this.obstacleWarm[i]!;
        so.scale *= LIVING_SCALE;
      }
      put(stage, sprite, o.x, o.y + o.r * 0.35, so);
    }
    for (let i = 0; i < s.nodes.length; i++) {
      const n = s.nodes[i]!;
      if (n.taken) continue;
      stage.ground.pathMarker(n.x, n.y, 13 * U);
      reset(so);
      put(stage, NODE_SPRITE[n.resource], n.x, n.y + 14, so);
      stage.light(n.x, n.y - 20, 120, 'warm', 0.45);
      // In reach: a gold ring says "this one, now", and fills while Use is held (the hearth's
      // ring, drawn by the same painter).
      const held = t.holdNode === i && t.holdProgress > 0;
      if (held || (s.status !== 'fell' && Math.hypot(n.x - t.x, n.y - t.y) <= GATHER.reach)) {
        holdRing(
          stage.ground,
          n.x,
          n.y + 8,
          GATHER_RING.rx,
          GATHER_RING.ry,
          held ? t.holdProgress : 0,
        );
      }
    }

    for (const h of s.hollows) this.hollow(stage, h, alpha, v, time, calm);
    for (const p of s.projectiles) {
      const u = Math.min(1, Math.max(0, p.t / p.duration));
      const x = p.fromX + (p.toX - p.fromX) * u;
      const y = p.fromY + (p.toY - p.fromY) * u;
      const lift = Math.sin(u * Math.PI) * (p.kind === 'boulder' ? 150 : 70);
      const r = p.kind === 'boulder' ? 9 * U : 5 * U;
      stage.ground.shadow(x, y, r * 1.2);
      stage.fx.dab(x, y - 30 - lift, r, r, FROST, 0.95, 0.2, 1);
      stage.fx.dab(x, y - 30 - lift, r * 2.2, r * 2.2, FROST, 0.25, 1);
      stage.light(x, y - 30 - lift, 110, 'cold', 0.5);
    }

    // ---- the traveller and the lantern ----
    reset(so);
    so.flip = t.fx < 0;
    if (s.status === 'fell') so.pose = 'kneel';
    else if (t.sidestepT > 0 || t.dashT > 0) {
      so.pose = 'sidestep';
      so.progress = t.dashT > 0 ? 0.5 : 1 - Math.min(1, t.sidestepT / TRAVELLER.sidestep.duration);
    } else if (t.swing >= 0) {
      so.pose = STRIKE_POSE[t.swing] ?? 'strike1';
      so.progress = Math.min(0.999, t.swingT / t.swingDuration);
    } else if (t.hurtT > 0) so.pose = 'hurt';
    else if (t.moving) so.pose = 'walk';
    else if (v.offer) so.pose = 'offer';
    else so.pose = 'idle';
    if (t.hurtT > 0) so.flash = Math.min(1, t.hurtT * 3);
    // Hurt: a flicker, never less than half there, so the traveller is not lost in a crowd.
    if (t.invulnerable > 0 && t.hurtT > 0 && !calm) so.alpha = 0.78 + 0.22 * Math.sin(time * 40);
    if (t.sidestepT > 0) so.alpha = 0.75;
    const k = t.slots;
    stage.ground.bands(tx, ty, bandOf(k[0]), bandOf(k[1]), bandOf(k[2]), bandOf(k[3]), 1);
    // The traveller is never lost behind a Hollow: drawn in front of any body it is up
    // against, with a gold ring at its feet that shows over everything.
    let front = ty;
    for (const h of s.hollows) {
      if (h.broken || h.y <= ty) continue;
      // As wide as the body is drawn, and as tall: a tall Hollow just below the traveller would
      // otherwise paint its head over them.
      const scale = drawScale(h);
      const tall = this.mark(h).shape.tall * scale;
      // A long body (a deer, a brute) is drawn about half as wide as it is tall.
      const reach = Math.max(h.radius + (h.boss ? 150 : 110) * scale, tall * 0.55);
      if (Math.abs(h.x - tx) < reach && h.y - ty < Math.max(reach, tall) && h.y + 1 > front)
        front = h.y + 1;
    }
    so.sortY = front;
    stage.sprite('hero', tx, ty, so);
    if (s.status !== 'fell') stage.fx.ring(tx, ty + 2, 30, 11, GOLD, 1.5 * U, 0.55);

    const frac = Math.max(0, Math.min(1, t.flame / t.maxFlame)) * (1 - v.gutter);
    let glow = 0.95;
    if (frac <= 0.25 && !calm) glow = 0.7 + 0.25 * Math.sin(time * 17) * Math.sin(time * 5.3);
    if (frac > 0) {
      // The lantern's circle is the flame: full flame, full reach.
      const reach = this.traversal.lantern(150 + 400 * frac);
      stage.light(tx + t.fx * 18, ty - 58, reach, 'warm', glow * (0.45 + 0.55 * frac));
    }
    if (t.shieldHits > 0) {
      const pulse = calm ? 0 : Math.sin(time * 4) * 2;
      for (let i = 0; i < t.shieldHits; i++) {
        const r = 58 + i * 9 + pulse;
        stage.fx.ring(tx, ty - 44, r, r, EL.stone, 2 * U, 0.85);
      }
    }
    if (t.eatT > 0 && t.eating) {
      // Eating is warm and plain to see: rings rise off the traveller and the lantern swells.
      const u = 1 - t.eatT / TRAVELLER[t.eating].over;
      const w = (u * 2.2) % 1;
      stage.fx.ring(tx, ty - 50, 30 + u * 40, 30 + u * 40, GOLD, 2 * U, 1 - u);
      stage.fx.ring(tx, ty - 30 - w * 70, 34 - w * 10, 12, GOLD, 2.4 * U, (1 - w) * 0.9);
      stage.fx.dab(tx, ty - 56, 46, 46, GOLD, 0.28 * (1 - u), 1, 1);
      stage.light(tx, ty - 50, 320, 'warm', 0.5 * (1 - u));
    }
    if (v.ringFly > 0) {
      // The cracked ring comes to the traveller's hand: taken, in the picture.
      const u = v.ringFly;
      const e = u * u * (3 - 2 * u);
      const rx = v.ringX + (tx - v.ringX) * e;
      const ry = v.ringY - 60 + (ty - 60 - (v.ringY - 60)) * e - Math.sin(u * Math.PI) * 120;
      stage.fx.ring(rx, ry, 20, 20, GOLD, 3 * U, 1);
      stage.fx.dab(rx, ry, 34, 34, GOLD, 0.35, 1, 1);
      stage.light(rx, ry, 180, 'warm', 0.6);
    }
    if (t.echo && t.echoT > 0) {
      effects.keeperEcho(
        stage,
        t.echo,
        tx - t.fx * 70,
        ty + 4,
        1 - t.echoT / ECHO_SECONDS,
        t.fx < 0,
      );
    }
    if (t.rooted > 0) stage.ground.ring(tx, ty, 40, 26, FROST, 2 * U, 3 * U, 3 * U, 0, 0.9);
    if (t.burning > 0) stage.fx.dab(tx, ty - 50, 34, 44, FROST, 0.3, 1);

    // Every hold is the one gold ring (the gather ring): it fills while the key is down and
    // drains when it is let go.
    if (v.choice > 0) holdRing(stage.ground, tx, ty, GATHER_RING.rx, GATHER_RING.ry, v.choice);
    if (s.status === 'ringReturn') {
      // The ring sits on the one it is for, as a gather ring sits on what is picked.
      for (const h of s.hollows) {
        if (!h.companion || h.state !== 'still') continue;
        const near =
          Math.hypot(h.x - t.x, h.y - t.y) - h.radius <= TRAVELLER.returnRing.reach ||
          v.ringHold > 0;
        if (near) holdRing(stage.ground, h.x, h.y, GATHER_RING.rx, GATHER_RING.ry, v.ringHold);
      }
    }

    if (!v.glade) this.effectsAir(stage);
    if (!v.freed && v.warm < 0.5) {
      if (ROAD_QUALITY.blightAir) {
        effects.blightAir(
          stage,
          calm ? 0 : time,
          stage.viewX,
          stage.viewY,
          stage.viewW,
          stage.viewH,
        );
      }
    } else if (ROAD_QUALITY.pollen > 0) {
      effects.pollen(
        stage,
        calm ? 0 : time,
        ROAD_QUALITY.pollen,
        stage.viewX,
        stage.viewY,
        stage.viewW,
        stage.viewH,
      );
    }
  }

  private hollow(
    stage: Stage,
    h: Hollow,
    alpha: number,
    v: View,
    time: number,
    calm: boolean,
  ): void {
    const m = this.mark(h);
    const x = m.px + (h.x - m.px) * alpha + m.kx;
    const y = m.py + (h.y - m.py) * alpha + m.ky;
    const so = this.so;
    reset(so);
    const scale = drawScale(h);
    so.scale = scale;
    so.flip = h.fx < 0;
    so.phase = m.phase;
    so.flash = m.flash;
    let sprite = m.sprite;
    let pose = POSE_OF[h.state];
    const quiet = h.state === 'still' || h.state === 'kneel' || h.state === 'warmed';
    if (h.state === 'rising') so.reveal = Math.min(1, h.stateT / Math.max(0.01, h.stateDuration));
    if (h.state === 'attack') {
      so.progress = Math.min(0.999, h.stateT / Math.max(0.05, h.stateDuration));
    }
    if (h.state === 'warmed' && h.kin) sprite = h.kin;
    else if (h.state === 'warmed') pose = 'idle';
    if (h.kind === 'wick') pose = m.flash > 0.2 ? 'hurt' : 'idle';
    else if (flinches(h.state, m.flash)) pose = 'hurt';
    if (h.state === 'still') {
      // Stilled: down, grey and small, with no light of its own. Plainly out of the fight for
      // good, and plainly not the goal.
      so.grey = 0.9;
      so.alpha = v.over ? 0.75 : 0.55;
      so.scale = scale * 0.8;
      if (stage.has(sprite, 'broken')) pose = 'broken';
      else if (stage.has(sprite, 'hurt')) pose = 'hurt';
    }
    let lift = 0;
    if (h.kind === 'flit' && !quiet) lift = 26 + (calm ? 0 : Math.sin(time * 5 + h.id) * 6);
    if (h.state === 'stagger' && !calm) lift += Math.abs(Math.sin(time * 30)) * 3;
    so.hop = lift;
    // Open: the Warden is down on one knee until the opening runs out.
    if (h.boss && this.tired && h.state !== 'rising' && stage.has(sprite, 'broken'))
      pose = 'broken';
    so.pose = stage.has(sprite, pose) ? pose : 'idle';
    put(stage, sprite, x, y, so);
    if (h.boss && !quiet) this.guardRing(stage, h, x, y, time, calm);
    if (h.boss && !quiet) {
      // The traveller is drawn over a Warden it stands in front of: the Warden's edge still
      // shows through, in frost, so its shape (and its wind-up) is never lost behind you.
      const wide = (h.radius + 110) * scale;
      const near = Math.max(RIM_NEAR, m.shape.tall * scale);
      if (Math.abs(this.tx - x) < wide && Math.abs(this.ty - y) < near) {
        const a = so.alpha;
        so.alpha = a * RIM_ALPHA;
        stage.fx.rim(sprite, x, y, so);
        so.alpha = a;
      }
    }

    const sh = m.shape;
    const tall = sh.tall * scale;
    // The Warden's ring hand moves with the blow; everything else carries its heart still.
    let hox = sh.hx;
    let hoy = sh.hy;
    if (sh === WARDEN_SHAPE) {
      if (so.pose === 'windup') {
        hox = 47;
        hoy = 203;
      } else if (so.pose === 'attack') {
        hox = 105;
        hoy = 94;
      }
    }
    const hx = x + (h.fx < 0 ? -hox : hox) * scale;
    const hy = y - hoy * scale - lift;
    if (h.state === 'warmed' || (quiet && (v.freed || v.over))) {
      stage.light(x, y - tall * 0.5, 200, 'warm', 0.6);
    } else if (!quiet) {
      // Every Hollow's heart is a cold light.
      const wind = h.state === 'windup' || h.state === 'channel' ? 0.25 : 0;
      const spent = h.boss && this.tired ? 0.3 : 0;
      stage.light(hx, hy, (h.boss ? 260 : 130) * scale, 'cold', 0.5 + wind - spent);
    }
    if (quiet) return;

    // Frost stays frost under the lantern: the heart is drawn over the light, so it is cold
    // wherever the Hollow stands.
    if (h.kind !== 'wick') {
      const hr = (sh.hr || 20) * scale;
      stage.fx.dab(hx, hy, hr * 1.7, hr * 1.7, FROST, h.companion ? 0.2 : 0.3, 1, 1);
      // The bold ring is the Warden's to wear. A Hollow's eye is a thin cold circle, and the
      // companion only has the glow.
      if (sh.hr > 0) stage.fx.ring(hx, hy, hr, hr, FROST, (h.boss ? 2.2 : 1) * U, h.boss ? 1 : 0.7);
      if (h.boss && (h.state === 'windup' || h.state === 'channel')) {
        // Winding up: frost gathers into the ring hand, closing as the blow comes.
        const p = Math.min(1, h.stateT / Math.max(0.05, h.stateDuration));
        const gr = hr + (1 - p) * 90 * scale;
        stage.fx.ring(hx, hy, gr, gr, FROST, (1.5 + p * 2.5) * U, 0.35 + 0.6 * p);
        stage.fx.dab(hx, hy, hr * (1.7 + p), hr * (1.7 + p), FROST, 0.25 + 0.3 * p, 1, 1);
      }
    }
    // What the next strike will hit: a small pale mark. Not gold: gold over an enemy reads as
    // 'safe', and the Warden's gold name is the one gold thing a Hollow wears.
    if (h.id === this.s.traveller.target && this.s.status === 'active') {
      const r = h.radius + 14;
      const top = y - tall - 34 - lift;
      const bob = calm ? 0 : Math.sin(time * 6) * 3;
      stage.ground.ring(x, y, r, r * 0.42, AIM, 2.4 * U, 0, 0, 0, 1);
      stage.fx.streak(x - 11, top - 12 + bob, x, top + bob, 5, AIM, 1);
      stage.fx.streak(x + 11, top - 12 + bob, x, top + bob, 5, AIM, 1);
    }

    // What it is wearing, drawn the way the rules treat it.
    if (h.shielded) {
      // Lit by a wick: swings do nothing until the wick is snuffed.
      const r = Math.max(h.radius + 16, tall * 0.42);
      stage.fx.ring(x, y - tall * 0.45, r, r * 1.1, FROST, 1.6 * U, 0.75);
    }
    if (h.boss && this.guard === 'closed') {
      // Closed: a dark band round the body itself, the same bars as the strip. A swing that
      // knocks on it makes it jump.
      const r = Math.min(120, Math.max(h.radius + 16, tall * 0.42)) + m.flash * 8;
      stage.fx.ring(x, y - tall * 0.45, r, r * 1.1, INK, 6 * U, 0.8);
      stage.fx.ring(x, y - tall * 0.45, r, r * 1.1, SHUT_EDGE, (1.8 + m.flash * 3) * U, 0.95);
    }
    if (h.carries) {
      // It carries the Warden's cold wick: a frost flame over its head, and a thread of frost
      // to the Warden it shuts.
      const wy = y - tall - 34 - lift;
      const flick = calm ? 0 : Math.sin(time * 11 + h.id) * 3;
      stage.fx.dab(x, wy, 20, 28 + flick, FROST, 0.35, 1, 1);
      stage.fx.dab(x, wy + 4, 9, 15 + flick, FROST, 1, 1, 1);
      stage.fx.ring(x, wy, 24, 24, FROST, 1.6 * U, 0.8);
      const w = this.warden();
      if (w) stage.fx.streak(x, wy, w.x, w.y - 120, 3, FROST, 0.3);
    }
    if (h.plated) stage.ground.ring(x, y, h.radius + 10, (h.radius + 10) * 0.6, INK, 2.4 * U);
    if (h.boss && h.boss.shell > 0) {
      for (let i = 0; i < h.boss.shell; i++) {
        const r = h.radius + 22 + i * 12;
        // Stone, not frost: a shell is in the way, it does not hurt.
        stage.fx.ring(x, y - tall * 0.45, r, r, INK, 4 * U, 0.9);
        stage.fx.ring(x, y - tall * 0.45, r, r, SHELL, 2 * U, 0.95);
      }
    }
    if (h.rooted > 0)
      stage.ground.ring(
        x,
        y,
        h.radius + 8,
        (h.radius + 8) * 0.6,
        EL.leaf,
        2.4 * U,
        3 * U,
        3 * U,
        0,
        0.9,
      );
    if (h.soaked > 0)
      stage.ground.dab(x, y, h.radius + 10, (h.radius + 10) * 0.55, EL.water, 0.4, 0.3);
    if (h.burning > 0) stage.fx.dab(x, y - tall * 0.5, 26 * scale, 36 * scale, EL.fire, 0.4, 1, 1);
    if (h.state === 'hesitate') {
      // The companion knows the lantern: a warm flicker where its heart is.
      stage.fx.dab(hx, hy, 20, 20, GOLD, 0.5 + 0.3 * Math.sin(time * 9), 1, 1);
    }

    // A small bar for anything that takes more than a swing or two; the Warden's is in the HUD.
    // Thick enough to read on a phone: an ink case and the frost left in it.
    if (!h.boss && h.kind !== 'wick' && h.hp < h.maxHp) {
      const w = 30 * scale + 26;
      const by = y - tall - 18 - lift;
      const f = Math.max(0, h.hp / h.maxHp);
      stage.fx.streak(x - w - 3, by, x + w + 3, by, 20, INK, 0.9);
      if (f > 0) stage.fx.streak(x - w, by, x - w + 2 * w * f, by, 12, FROST, 1);
    }
  }

  /**
   * A frost mark. The fill lies on the ground and takes the light like the ground does, so
   * inside the lantern's circle it would read warm: the edge is drawn over the light and a
   * cold light sits on it, and frost stays frost wherever it falls.
   */
  /**
   * A gust is wind, not a blow: it shoves and never hurts, so it is not frost. Pale streaks
   * run the way it will blow, thicker as it comes.
   */
  /** The Warden's guard is open this frame: drawn open (the same picture on every Warden). */
  private tired = false;
  private guard: WardenGuard = 'absent';
  private openLeft = 0;
  private snagged = false;

  /**
   * The Warden's guard, at its feet. Two pictures, the same on all seven. Closed: a tight dark
   * ring that does not move (no frost: a closed ring harms nobody). Open: a loose gold ring
   * turning slowly, and a gold arc round it that runs out with the opening.
   */
  private guardRing(stage: Stage, h: Hollow, x: number, y: number, time: number, calm: boolean) {
    if (this.tired) {
      const r = h.radius + 52;
      const w = this.snagged ? 4.4 : 3.2;
      stage.light(x, y, r * 2.2, 'warm', 0.55, 0.5);
      stage.ground.ring(x, y, r, r * 0.42, GOLD, w * U, 9 * U, 6 * U, calm ? 0 : time * 36, 0.95);
      const o = r + 20;
      stage.ground.ring(x, y, o, o * 0.42, INK, 7 * U, 0, 0, 0, 0.5);
      stage.ground.ring(
        x,
        y,
        o,
        o * 0.42,
        GOLD,
        4.5 * U,
        0,
        0,
        0,
        1,
        Math.max(0.02, this.openLeft),
      );
      return;
    }
    if (this.guard === 'absent' || this.guard === 'down') return;
    const r = h.radius + 24;
    stage.ground.ring(x, y, r + 8, (r + 8) * 0.42, SHUT_EDGE, 4 * U, 0, 0, 0, 0.95);
    stage.ground.ring(x, y, r, r * 0.42, INK, 7 * U, 0, 0, 0, 0.95);
  }

  /**
   * A Warden's blow counts down where the eye already is: a frost edge that runs out as the
   * blow comes, empty when it lands. Round the whole of a ring; a small clock in the middle
   * of a lane or a fan.
   */
  private clock(stage: Stage, shape: Shape, u: number): void {
    let x = shape.x;
    let y = shape.y;
    let r = CLOCK_R;
    if (shape.kind === 'circle') r = shape.r + 14;
    else if (shape.kind === 'cone') {
      x += Math.cos(shape.dir) * shape.r * 0.6;
      y += Math.sin(shape.dir) * shape.r * 0.6;
    } else {
      x += shape.dx * shape.len * 0.5;
      y += shape.dy * shape.len * 0.5;
      r = Math.min(CLOCK_R, shape.half * 0.8);
    }
    stage.ground.ring(x, y, r, r, INK, 9 * U, 0, 0, 0, 0.55);
    stage.ground.ring(x, y, r, r, FROST, 5 * U, 0, 0, 0, 1, Math.max(0.01, 1 - u));
  }

  /**
   * A Warden's own Hollow standing in the Warden's frost: the blow will throw it, and that
   * opens the guard. Gold dashes under it, the same mark as the bramble a lash will catch in.
   */
  private lure(stage: Stage, shape: Shape): void {
    if (companionMood(this.s) !== 'free') return;
    for (const h of this.s.hollows) {
      if (!h.companion || h.broken) continue;
      if (h.state === 'still' || h.state === 'rising' || h.state === 'stagger') continue;
      if (!pointInShape(shape, h.x, h.y)) continue;
      const r = h.radius + 20;
      stage.ground.ring(h.x, h.y, r, r * 0.6, INK, 7 * U, 0, 0, 0, 0.5);
      stage.ground.ring(h.x, h.y, r, r * 0.6, GOLD, 3.2 * U, 6 * U, 5 * U, 0, 0.95);
    }
  }

  /** The Warden on this ground, once it has risen. */
  private warden(): Hollow | null {
    const id = this.s.wardenId;
    if (id < 0) return null;
    for (const h of this.s.hollows) if (h.id === id) return h;
    return null;
  }

  /**
   * The Warden's ground, which changes with the round (docs/design/wardens.md, "Arena, light,
   * music"). Everything here is a mark on the floor or a small thing in the air: it is a
   * picture of the place and never stands in the way, so none of it is frost and none is gold
   * until the ring breaks.
   */
  private arena(stage: Stage, v: View, time: number): void {
    const w = this.warden();
    const b = w?.boss ?? null;
    const target = b ? (v.freed || v.over ? b.phases : b.phase) : 0;
    this.arenaPhase += (target - this.arenaPhase) * 0.04;
    const p = this.arenaPhase;
    const free = v.freed;
    const cx = this.arenaOf === 'ringwright' ? FINALE_X : ARENA_X;
    const cy = ARENA_Y;
    const g = stage.ground;
    switch (this.arenaOf) {
      case 'gale': {
        // Six kites on long strings, stiff in a wind that never changes. Round two: the wind
        // turns round, and two strings snap.
        const lean = free ? 0 : (1 - Math.min(1, p) * 2) * 150;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.5;
          const px = cx + Math.cos(a) * 780;
          const py = cy + Math.sin(a) * 430;
          g.dab(px, py, 12, 7, INK, 0.8);
          const snapped = (i === 1 || i === 4) && p > 0.5;
          if (snapped && !free) {
            // Down on the grass where it tumbled to.
            const lx = px - 190;
            g.dab(lx, py + 40, 34, 16, KITE, 0.7);
            g.ring(lx, py + 40, 34, 16, INK, 1.6 * U, 0, 0, 0, 0.8);
            continue;
          }
          const high = free ? 150 : 330;
          const sway = free ? Math.sin(time * 1.1 + i) * 14 : Math.sin(time * 7 + i * 2) * 5;
          const kx = px + lean + sway;
          const ky = py - high;
          stage.fx.streak(px, py, kx, ky, 3, INK, 0.55);
          stage.fx.streak(kx - 22, ky, kx, ky - 30, 9, free ? GOLD : KITE, 0.85);
          stage.fx.streak(kx + 22, ky, kx, ky - 30, 9, free ? GOLD : KITE, 0.85);
          stage.fx.streak(kx - 22, ky, kx, ky + 38, 9, free ? GOLD : KITE, 0.85);
          stage.fx.streak(kx + 22, ky, kx, ky + 38, 9, free ? GOLD : KITE, 0.85);
        }
        break;
      }
      case 'briar': {
        // Garden beds, every one full and still. Round two: they heave up into cane. Round
        // three: buds, still shut. Freed: every bud opens at once.
        const up = Math.max(0, Math.min(1, p));
        const bud = Math.max(0, Math.min(1, p - 1));
        for (let i = 0; i < 10; i++) {
          const top = i < 5;
          const bx = cx - 720 + (i % 5) * 360;
          const by = cy + (top ? -500 : 500);
          g.dab(bx, by, 130, 46, BED, 0.75, 0.25);
          g.ring(bx, by, 130, 46, INK, 2 * U, 0, 0, 0, 0.7);
          for (let k = 0; k < 4; k++) {
            const ox = (k - 1.5) * 58;
            const r = 20 + up * 26 + (k % 2) * 6;
            g.ring(
              bx + ox,
              by - 4,
              r,
              r * 0.55,
              BRAMBLE_BARK,
              (1.6 + up * 1.6) * U,
              0,
              0,
              0,
              0.9,
              0.5,
            );
            if (free) g.dab(bx + ox, by - 8 - r * 0.4, 11, 9, GOLD, 0.95);
            else if (bud > 0.05) g.dab(bx + ox, by - 8 - r * 0.4, 6 * bud, 6 * bud, BUD, 0.9);
          }
        }
        if (free) stage.light(cx, cy, 700, 'warm', 0.35, 0.6);
        else if (bud > 0.05) stage.light(cx, cy, 520, 'warm', 0.18 * bud, 0.6);
        break;
      }
      case 'sluice': {
        // A lock floor between two gates with the water standing behind them. Round two: the
        // side gate cracks and the floor films over. Round three: only the lantern and the wicks.
        const wet = Math.max(0, Math.min(1, p));
        for (let i = 0; i < 2; i++) {
          const gx = cx + (i === 0 ? -820 : 820);
          const open = free ? 46 : 0;
          // Mended, the gates are lifted, weathered wood with clear water under them: never a
          // dark hole in a safe glade.
          g.dab(gx, cy - open, 46, 190, free ? BRAMBLE_CANE : GATE, 0.9, 0.1);
          g.ring(gx, cy - open, 46, 190, INK, 2.4 * U, 0, 0, 0, free ? 0.6 : 0.85);
          g.dab(gx, cy - 8, 70, 240, free ? WATER_PALE : WATER_DIM, free ? 0.3 : 0.22, 0.8);
          if (i === 1 && wet > 0.05 && !free) {
            const run = (time * 260) % 300;
            stage.fx.streak(
              gx - 40,
              cy - 150 + run,
              gx - 40,
              cy - 110 + run,
              5,
              WATER_PALE,
              0.6 * wet,
            );
            stage.fx.streak(gx - 40, cy - 150, gx - 40, cy + 170, 3, WATER_PALE, 0.3 * wet);
          }
        }
        // The film on the floor goes with the fight: its rings would read as marks to dodge.
        if (wet > 0.05 && !free) {
          for (let i = 0; i < 5; i++) {
            const u = fract(time * 0.22 + i * 0.2);
            const rx = cx - 560 + i * 280;
            const ry = cy + (i % 2 === 0 ? -210 : 230);
            const r = 30 + u * 150;
            g.ring(rx, ry, r, r * 0.42, WATER_PALE, 1.2 * U, 0, 0, 0, (1 - u) * 0.45 * wet);
          }
        }
        break;
      }
      case 'cairn': {
        // A quarry floor cut square, blocks stacked at its edges. Round two: stacks come down as
        // rubble. Round three: a slow fall of pebbles down the back wall.
        const down = Math.max(0, Math.min(1, p));
        const fall = Math.max(0, Math.min(1, p - 1));
        for (let i = 0; i < 6; i++) {
          const bx = cx - 800 + (i % 3) * 800;
          const by = cy + (i < 3 ? -500 : 520);
          const fallen = i % 2 === 0 ? down : 0;
          for (let k = 0; k < 3; k++) {
            const ox = fallen * (k - 1) * 120;
            const oy = -k * 34 * (1 - fallen) + fallen * (k % 2) * 30;
            g.dab(bx + ox, by + oy, 78 - k * 6, 30, BLOCK, 0.9, 0.05);
            g.ring(bx + ox, by + oy, 78 - k * 6, 30, INK, 2 * U, 0, 0, 0, 0.8);
          }
        }
        if (fall > 0.05 && !free) {
          for (let i = 0; i < 9; i++) {
            const u = fract(time * (0.22 + (i % 3) * 0.05) + i * 0.37);
            const px = cx - 760 + i * 190;
            stage.fx.dab(px, cy - 620 + u * 260, 6, 6, BLOCK, (1 - u) * 0.8 * fall);
          }
        }
        break;
      }
      case 'ashmother': {
        // A round bakehouse floor, cold ovens in the wall. Round two: they light, one by one,
        // pale and cold-looking but harmless (ash-white, never frost, never orange). Round
        // three: ash falls like snow and one low oven shows a true orange glow. Freed: all orange.
        const lit = Math.max(0, Math.min(1, p)) * 5;
        const ash = Math.max(0, Math.min(1, p - 1));
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * (1.12 + i * 0.19);
          const ox = cx + Math.cos(a) * 860;
          const oy = cy + Math.sin(a) * 560;
          g.dab(ox, oy, 74, 52, INK, 0.9, 0.1);
          g.ring(ox, oy, 74, 52, GATE, 3 * U, 0, 0, 0, 0.9);
          const home = free || (i === 3 && ash > 0.3);
          if (home) {
            g.dab(ox, oy + 6, 46, 30, EL.fire, 0.85, 0.5);
            stage.light(ox, oy, free ? 260 : 150, 'warm', free ? 0.6 : 0.4 * ash, 0.6);
          } else if (i < lit) {
            const k = Math.min(1, lit - i) * (0.5 + 0.12 * Math.sin(time * 9 + i * 2));
            g.dab(ox, oy + 6, 44, 28, ASH, k, 0.6);
          }
        }
        if (ash > 0.05 && !free) {
          for (let i = 0; i < 12; i++) {
            const u = fract(time * (0.11 + (i % 4) * 0.02) + i * 0.29);
            const px = stage.viewX + fract(i * 0.618 + 0.1) * stage.viewW + Math.sin(time + i) * 20;
            stage.fx.dab(px, stage.viewY + u * stage.viewH, 5, 5, ASH, 0.5 * ash);
          }
        }
        break;
      }
      case 'glass': {
        // A field of tall dark lamp posts, none lit: their feet, and the unlit glass above.
        // Round two: Flits take posts as perches and those lamps show pale (ash-white: a lamp
        // hurts nobody, so not frost). Freed: every post lights warm, outward.
        const perch = Math.max(0, Math.min(1, p));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.2;
          const px = cx + Math.cos(a) * 820;
          const py = cy + Math.sin(a) * 470;
          g.dab(px, py, 22, 11, INK, 0.9);
          stage.fx.streak(px, py, px, py - 250, 7, INK, 0.9);
          stage.fx.dab(px, py - 262, 18, 22, INK, 0.95);
          if (free) {
            stage.fx.dab(px, py - 262, 13, 17, GOLD, 1, 0, 1);
            stage.light(px, py - 120, 300, 'warm', 0.5);
          } else if (i % 3 === 0 && perch > 0.05) {
            stage.fx.dab(px, py - 262, 12, 16, ASH, 0.75 * perch);
          }
        }
        break;
      }
      case 'ringwright': {
        // Six empty ring-stands in a circle. Each cracked ring flies to its stand and glows warm
        // there: the floor's edge turns gold a sixth at a time.
        const cracked = free ? 6 : (b?.ringsBroken.length ?? 0);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          const px = cx + Math.cos(a) * 760;
          const py = cy + Math.sin(a) * 440;
          g.dab(px, py, 44, 20, INK, 0.85);
          if (i < cracked) {
            g.ring(px, py, 34, 15, GOLD, 3 * U, 0, 0, 0, 1);
            stage.light(px, py, 260, 'warm', 0.55, 0.6);
          } else g.ring(px, py, 34, 15, SHUT_EDGE, 1.6 * U, 0, 0, 0, 0.7);
        }
        break;
      }
    }
  }

  /**
   * The light of the round, laid over the ground: a shade darker as the fight closes in
   * (the lantern and the gold rim read brighter against it). Nothing once the ring breaks.
   */
  private shade(stage: Stage, v: View): void {
    const w = this.arenaOf ? this.warden() : null;
    const b = w?.boss ?? null;
    let to = 0;
    if (b && !v.freed && !v.over && this.arenaOf !== 'ringwright') {
      to = SHADE[this.arenaOf as keyof typeof SHADE]?.[Math.min(2, b.phase)] ?? 0;
    }
    this.shadeNow += (to - this.shadeNow) * 0.04;
    if (this.shadeNow > 0.004) stage.fx.wash(INK, this.shadeNow);
  }

  /** Which lands first, second, third: that many frost pips at the head of the mark. */
  private orderPips(stage: Stage, sh: Shape, n: number): void {
    let x = sh.x;
    let y = sh.y;
    let px = 1;
    let py = 0;
    if (sh.kind === 'band') {
      x += sh.dx * 120;
      y += sh.dy * 120;
      px = -sh.dy;
      py = sh.dx;
    } else if (sh.kind === 'cone') {
      x += Math.cos(sh.dir) * sh.r * 0.45;
      y += Math.sin(sh.dir) * sh.r * 0.45;
    }
    for (let i = 0; i < n; i++) {
      const k = (i - (n - 1) / 2) * 34;
      stage.fx.dab(x + px * k, y + py * k, 15, 15, INK, 0.9);
      stage.fx.dab(x + px * k, y + py * k, 10, 10, FROST, 1, 0, 1);
    }
  }

  private wind(stage: Stage, tg: Telegraph, u: number, time: number): void {
    const sh = tg.shape;
    if (sh.kind !== 'band') return;
    const nx = -sh.dy;
    const ny = sh.dx;
    const a = 0.12 + 0.3 * u;
    for (let i = 0; i < WIND_STREAKS; i++) {
      const across = ((i + 0.5) / WIND_STREAKS - 0.5) * 2 * sh.half * 0.92;
      const run = 150 + ((i * 53) % 110);
      const along = (((time * (380 + i * 37) + i * 331) % (sh.len - run + 1)) + sh.len) % sh.len;
      const x0 = sh.x + sh.dx * along + nx * across;
      const y0 = sh.y + sh.dy * along + ny * across;
      stage.fx.streak(x0, y0, x0 + sh.dx * run, y0 + sh.dy * run, 5 + (i % 3) * 2, WIND, a);
    }
  }

  private telegraph(stage: Stage, shape: Shape, u: number, bold: boolean): void {
    // A blow that costs a lot at once (every Warden's, and the charger's) wears a thick edge
    // and a fuller wash, as bold as the dash lane: none of them is a hairline.
    const a = bold ? 0.8 + 0.2 * u : 0.55 + 0.4 * u;
    const w = (bold ? BOLD_EDGE : 2) * U;
    const wash = bold ? BOLD_WASH : 0;
    let lx = shape.x;
    let ly = shape.y;
    let lr = 0;
    if (shape.kind === 'circle') {
      stage.ground.telegraphCircle(shape.x, shape.y, shape.r, u, 1);
      stage.fx.ring(shape.x, shape.y, shape.r, shape.r, FROST, w, a);
      stage.fx.dab(shape.x, shape.y, shape.r, shape.r, FROST, 0.1 + wash + 0.08 * u);
      lr = shape.r;
    } else if (shape.kind === 'cone') {
      stage.ground.telegraphCone(shape.x, shape.y, shape.r, shape.dir, shape.half, u, 1);
      const a0 = shape.dir - shape.half;
      const a1 = shape.dir + shape.half;
      const x0 = shape.x + Math.cos(a0) * shape.r;
      const y0 = shape.y + Math.sin(a0) * shape.r;
      const x1 = shape.x + Math.cos(a1) * shape.r;
      const y1 = shape.y + Math.sin(a1) * shape.r;
      stage.fx.streak(shape.x, shape.y, x0, y0, w, FROST, a);
      stage.fx.streak(shape.x, shape.y, x1, y1, w, FROST, a);
      // The far edge, as short chords along the arc.
      const steps = Math.max(2, Math.ceil(shape.half * 5));
      let px = x0;
      let py = y0;
      for (let i = 1; i <= steps; i++) {
        const ai = a0 + ((a1 - a0) * i) / steps;
        const qx = shape.x + Math.cos(ai) * shape.r;
        const qy = shape.y + Math.sin(ai) * shape.r;
        stage.fx.streak(px, py, qx, qy, w, FROST, a);
        px = qx;
        py = qy;
      }
      lx = shape.x + Math.cos(shape.dir) * shape.r * 0.6;
      ly = shape.y + Math.sin(shape.dir) * shape.r * 0.6;
      lr = shape.r * 0.6;
      // A frost wash over the light, so the cone is cold even inside the lantern's circle.
      const mid = shape.r * 0.5;
      const mw = 2 * mid * Math.tan(Math.min(1.2, shape.half));
      stage.fx.streak(
        shape.x + Math.cos(shape.dir) * shape.r * 0.2,
        shape.y + Math.sin(shape.dir) * shape.r * 0.2,
        shape.x + Math.cos(shape.dir) * shape.r * 0.85,
        shape.y + Math.sin(shape.dir) * shape.r * 0.85,
        Math.min(mw, shape.r),
        FROST,
        0.1 + wash + 0.1 * u,
      );
    } else {
      const nx = -shape.dy * shape.half;
      const ny = shape.dx * shape.half;
      const ex = shape.x + shape.dx * shape.len;
      const ey = shape.y + shape.dy * shape.len;
      stage.fx.streak(shape.x + nx, shape.y + ny, ex + nx, ey + ny, w, FROST, a);
      stage.fx.streak(shape.x - nx, shape.y - ny, ex - nx, ey - ny, w, FROST, a);
      stage.fx.streak(shape.x + nx, shape.y + ny, shape.x - nx, shape.y - ny, w, FROST, a);
      stage.fx.streak(ex + nx, ey + ny, ex - nx, ey - ny, w, FROST, a);
      // The lane itself, over the light: frost stays frost inside the lantern's circle.
      stage.fx.streak(shape.x, shape.y, ex, ey, shape.half * 2, FROST, 0.1 + wash + 0.12 * u);
      lx = shape.x + shape.dx * shape.len * 0.5;
      ly = shape.y + shape.dy * shape.len * 0.5;
      lr = Math.max(shape.half, shape.len * 0.5);
    }
    if (this.frostLights < ROAD_QUALITY.frostLights) {
      this.frostLights++;
      stage.light(lx, ly, Math.min(420, lr * 1.5 + 60), 'cold', 0.55 + 0.35 * u, 0.6);
    }
    if (shape.kind === 'band') {
      // The stage draws a line `width` longer than its ends: pull them in so the mark is the
      // band, no more.
      const h = Math.min(shape.half, shape.len / 2);
      stage.ground.telegraphLine(
        shape.x + shape.dx * h,
        shape.y + shape.dy * h,
        shape.x + shape.dx * (shape.len - h),
        shape.y + shape.dy * (shape.len - h),
        shape.half * 2,
        u,
      );
    }
  }

  /**
   * A Warden's dash: frost arrowheads down its lane, filling from the Warden toward the end, so
   * the lane reads as "it rushes this way" even where the Warden's own body covers its start.
   */
  private rush(stage: Stage, sh: BandShape, u: number): void {
    const nx = -sh.dy;
    const ny = sh.dx;
    const arm = Math.min(sh.half, 56);
    for (let i = 1; i <= RUSH_HEADS; i++) {
      const k = i / (RUSH_HEADS + 1);
      const lit = u >= k * 0.9;
      const a = lit ? 1 : 0.6;
      const w = (lit ? 10 : 6) * U;
      const cx = sh.x + sh.dx * sh.len * k;
      const cy = sh.y + sh.dy * sh.len * k;
      const bx = cx - sh.dx * arm;
      const by = cy - sh.dy * arm;
      stage.fx.streak(bx + nx * arm, by + ny * arm, cx, cy, w, FROST, a);
      stage.fx.streak(bx - nx * arm, by - ny * arm, cx, cy, w, FROST, a);
    }
  }

  private hazard(stage: Stage, hz: Hazard, time: number): void {
    const sh = hz.shape;
    const arming = hz.armIn > 0;
    if (sh.kind === 'band') {
      const x1 = sh.x + sh.dx * sh.len;
      const y1 = sh.y + sh.dy * sh.len;
      if (hz.kind === 'gale') {
        const hex = hz.friendly ? WARM_WIND : FROST;
        stage.fx.streak(sh.x, sh.y, x1, y1, sh.half * 2, hex, hz.friendly ? 0.22 : 0.3);
      } else if (!isHarm(hz)) {
        this.brambleBand(stage, sh.x, sh.y - sh.half, x1, sh.y + sh.half);
      } else {
        stage.ground.telegraphLine(sh.x, sh.y, x1, y1, sh.half * 2, arming ? 0 : 1);
      }
      return;
    }
    if (sh.kind !== 'circle') return;
    const { x, y, r } = sh;
    switch (hz.kind) {
      case 'bramble': {
        // Stage terrain: dead thorn, plain ink. It slows; it is not frost.
        stage.ground.dab(x, y, r, r, '#3a3040', 0.55, 0.15);
        stage.ground.ring(x, y, r, r, INK, 2 * U, 5 * U, 4 * U, 0, 0.7);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.2566 + 0.4;
          const d = r * 0.5;
          stage.ground.dab(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.22, r * 0.12, INK, 0.5);
        }
        break;
      }
      case 'puddle':
        stage.ground.dab(x, y, r, r, '#2e3a48', 0.6, 0.1);
        stage.ground.ring(x, y, r * 0.96, r * 0.96, '#6f8a9a', 1.2 * U, 0, 0, 0, 0.6);
        break;
      case 'thorns':
      case 'burning': {
        // Laid by the blight: frost, like every other harm.
        const a = arming ? 0.25 : 0.5 + 0.1 * Math.sin(time * 6 + hz.id);
        stage.ground.dab(x, y, r, r, FROST, a * 0.6, 0.2);
        stage.ground.ring(x, y, r, r, FROST, 2 * U, arming ? 3 * U : 0, arming ? 3 * U : 0, 0, 0.9);
        break;
      }
      case 'gale': {
        const hex = hz.friendly ? WARM_WIND : FROST;
        stage.ground.ring(x, y, r, r, hex, 2 * U, 6 * U, 6 * U, time * 60, hz.friendly ? 0.6 : 0.9);
        break;
      }
    }
  }

  /**
   * A bramble strip: dead thorn, drawn as a thicket of dark tangles in ink and bark. It slows; it is
   * not harm, so no frost. A row of denser tangles marks each edge so you can see where it begins
   * and ends. Only the cells near the view are drawn (about 50 cells, 5 marks each, at most).
   */
  private brambleBand(stage: Stage, x0: number, y0: number, x1: number, y1: number): void {
    const step = BRAMBLE_STEP;
    const cx = this.tx;
    const cy = this.ty;
    for (let gx = x0 + step / 2, i = 0; gx < x1; gx += step, i++) {
      const edge = gx - x0 < step || x1 - gx < step;
      for (let gy = y0 + step / 2, j = 0; gy < y1; gy += step, j++) {
        if (Math.abs(gx - cx) > BRAMBLE_CULL_X || Math.abs(gy - cy) > BRAMBLE_CULL_Y) continue;
        // A fixed jitter per cell, so the thicket does not crawl.
        const h = fract(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453);
        const k = fract(h * 91.7);
        const x = gx + (h - 0.5) * step * 0.6;
        const y = gy + (k - 0.5) * step * 0.5;
        stage.ground.dab(x, y, step * 0.85, step * 0.5, BRAMBLE_BARK, 0.6, 0.6);
        // Canes: open arcs that cross, in ink with a bark core, and thorn knots along them.
        const r = (edge ? 46 : 38) + k * 10;
        const o = h * 0.6;
        stage.ground.ring(x, y, r, r * 0.5, INK, 3.4 * U, 0, 0, 0, 0.9, 0.42 + o * 0.3);
        stage.ground.ring(x, y, r, r * 0.5, BRAMBLE_CANE, 1.4 * U, 0, 0, 0, 0.9, 0.42 + o * 0.3);
        stage.ground.ring(x + 18, y + 10, r * 0.7, r * 0.4, INK, 3 * U, 0, 0, 0, 0.85, 0.35);
        stage.ground.dab(x - r * 0.6, y - r * 0.3, 4.5, 4.5, INK, 0.9);
      }
    }
  }

  private exit(stage: Stage, v: View): void {
    const ex = this.s.stage.exit;
    const so = this.so;
    reset(so);
    if (!v.exitOpen) so.grey = 0.7;
    put(stage, 'roadSign', ex.x, ex.y - 30, so);
    if (v.exitOpen) {
      stage.ground.pathMarker(ex.x, ex.y, 30 * U);
      stage.light(ex.x, ex.y - 40, 260, 'warm', 0.8);
    } else {
      stage.ground.ring(ex.x, ex.y, 80, 80, INK, 1.6 * U, 4 * U, 5 * U, 0, 0.5);
    }
  }

  /** Blessing marks that lie on the ground. */
  private effectsGround(stage: Stage): void {
    for (const e of this.s.effects) {
      const u = Math.min(1, e.t / e.duration);
      const sh = e.shape;
      const hex = yours(BLESSING_META[e.blessing].element);
      if (e.blessing === 'rootSnare' && sh.kind === 'circle') {
        stage.ground.dab(sh.x, sh.y, sh.r, sh.r, hex, 0.3 * (1 - u * 0.6), 0.2);
        stage.ground.ring(sh.x, sh.y, sh.r, sh.r, hex, 2.4 * U, 5 * U, 4 * U, 0, 1 - u * 0.5);
      } else if (e.blessing === 'kilnBreath' && sh.kind === 'cone') {
        for (let i = 0; i < 9; i++) {
          const a = sh.dir + ((i % 3) - 1) * sh.half * 0.6;
          const d = sh.r * (0.25 + 0.3 * Math.floor(i / 3)) * (0.6 + 0.4 * u);
          stage.fx.dab(
            sh.x + Math.cos(a) * d,
            sh.y + Math.sin(a) * d - 30,
            40 + i * 3,
            40 + i * 3,
            i % 2 ? hex : GOLD,
            (1 - u) * 0.7,
            1,
            1,
          );
        }
        stage.light(
          sh.x + Math.cos(sh.dir) * sh.r * 0.5,
          sh.y + Math.sin(sh.dir) * sh.r * 0.5,
          sh.r,
          'fire',
          1 - u,
        );
      }
    }
  }

  /** Blessing marks in the air. */
  private effectsAir(stage: Stage): void {
    for (const e of this.s.effects) {
      const u = Math.min(1, e.t / e.duration);
      const sh = e.shape;
      const hex = yours(BLESSING_META[e.blessing].element);
      if (e.blessing === 'galeStep' && sh.kind === 'band') {
        stage.fx.streak(
          sh.x,
          sh.y - 40,
          sh.x + sh.dx * sh.len,
          sh.y + sh.dy * sh.len - 40,
          sh.half * (1.4 - u),
          hex,
          (1 - u) * 0.6,
        );
      } else if (e.blessing === 'tideWall' && sh.kind === 'band') {
        const front = Math.min(sh.len, TIDE_WALL.speed * e.t);
        const cx = sh.x + sh.dx * front;
        const cy = sh.y + sh.dy * front;
        const a = 1 - u * 0.5;
        stage.fx.streak(
          cx + sh.dy * sh.half,
          cy - sh.dx * sh.half,
          cx - sh.dy * sh.half,
          cy + sh.dx * sh.half,
          46,
          hex,
          a,
        );
        stage.fx.streak(
          cx + sh.dy * sh.half - sh.dx * 26,
          cy - sh.dx * sh.half - sh.dy * 26,
          cx - sh.dy * sh.half - sh.dx * 26,
          cy + sh.dx * sh.half - sh.dy * 26,
          30,
          '#cfe6ea',
          a * 0.5,
        );
      } else if (e.blessing === 'chainSpark') {
        const p = e.points;
        for (let i = 2; i + 1 < p.length; i += 2) {
          stage.fx.streak(p[i - 2]!, p[i - 1]! - 40, p[i]!, p[i + 1]! - 40, 10, hex, 1 - u);
          stage.fx.streak(p[i - 2]!, p[i - 1]! - 40, p[i]!, p[i + 1]! - 40, 4, '#fff6d0', 1 - u);
          stage.fx.dab(p[i]!, p[i + 1]! - 40, 26, 26, hex, (1 - u) * 0.7, 1, 1);
        }
      }
    }
  }
}

function bandOf(slot: CombatState['traveller']['slots'][number] | undefined): number {
  if (!slot) return 0;
  return slot.dimmed ? 0.35 : slot.cooldown > 0 ? 0.6 : 1;
}

function reset(so: Opts): void {
  so.pose = 'idle';
  so.flip = false;
  so.scale = 1;
  so.alpha = 1;
  so.hop = 0;
  so.progress = 0;
  so.phase = 0;
  so.flash = 0;
  so.grey = 0;
  so.reveal = 1;
}

/** Draw a sprite sorted at its own feet (`sortY` is always a number: see `StageDraw.so`). */
function put(stage: Stage, id: string, x: number, y: number, so: Opts): void {
  so.sortY = y;
  stage.sprite(id, x, y, so);
}
