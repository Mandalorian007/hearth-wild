// The sprite registry: every character, enemy, building and prop the Stage can draw, with its
// poses. Pure data and painters (no DOM), so the id coverage is unit-tested in Node.
import { BUILDINGS, type BuildingId, ELEMENTS, KEEPERS, type KeeperId } from '../rules/types';
import {
  BOIL_PERIOD,
  c,
  dab,
  type ElementKey,
  heart,
  INK,
  type Painter,
  type PaintOpts,
  put,
  spark4,
} from './ink';
import { grub, hero, hollow, kiln, moss, moth, pail, twig, wright } from './painters/characters';
import { workbench } from './painters/gear';
import { brute, companion, flit, spitter, wick } from './painters/hollows';
import { elementRing, PLAN, PROP_PAINTERS, planGhost, TREES, treePainter } from './painters/props';
import { warden } from './painters/wardens';
import { MAX_LOOK, setTravellerLook, travellerLook } from './painters/worn';

/** The five common Hollows. `rules/types.ts` has no enemy ids, so the art names them. */
export const ENEMIES = ['stalker', 'flit', 'spitter', 'brute', 'wick'] as const;
export type EnemyId = (typeof ENEMIES)[number];

export interface PoseDef {
  /** Frames baked. */
  n: number;
  /** Playback rate. */
  fps: number;
  /** Plays once and holds the last frame (drive it with `progress`), or loops. */
  once?: boolean;
  /** Paint options of frame `i`; `t` is the artifact's time for that frame. */
  at(i: number, n: number): PaintOpts;
}
export interface SpriteDef {
  id: string;
  paint: Painter;
  /** Painted scale, as the artifact places the figure. */
  scale: number;
  /** Bake resolution in pixels per unit (3 = one texel per pixel at 1080p). */
  res: number;
  poses: Record<string, PoseDef>;
  /** Contact shadow radius in units (0 = none; props paint their own). */
  shadow: number;
  /**
   * Painted the first time it is drawn (or on `stage.prepare`), not at boot: the big figures met
   * once in a story. See `Bank` in `atlas.ts`.
   */
  lazy?: boolean;
  /**
   * Its frost (ring, eyes) is its own light: the Stage draws it again over the light map, so it
   * reads as lit frost in the dark. A broken pose paints no frost, so nothing is lit.
   */
  frostLit?: boolean;
  /**
   * A sprite whose drawing changes while the game runs (the traveller, by what they wear). It
   * calls `paint` once for every look it can take, so its frames are given room for all of them,
   * and puts the look in force back. Its frames live on a page of their own that can be painted
   * again (`Atlas.repaint`).
   */
  fit?(paint: () => void): void;
}

const still = (o: PaintOpts = {}, n = 3): PoseDef => ({
  n,
  fps: 1 / BOIL_PERIOD,
  at: (i) => ({ blink: 0, ...o, t: 1 + i * BOIL_PERIOD }),
});
const idle = (o: PaintOpts = {}): PoseDef => still(o, 6);
const cycle = (n: number, fps: number, o: PaintOpts): PoseDef => ({
  n,
  fps,
  at: (i) => ({ blink: 0, ...o, step: i / n, t: 1 + i / fps }),
});
const once = (n: number, fps: number, o: PaintOpts): PoseDef => ({
  n,
  fps,
  once: true,
  at: (i) => ({ blink: 0, ...o, u: n > 1 ? i / (n - 1) : 1, t: 1 + i / fps }),
});

const KEEPER_PAINT: Record<KeeperId, readonly [Painter, number]> = {
  twigjack: [twig, 1.25],
  tumblemoss: [moss, 1.1],
  pailican: [pail, 1.1],
  grubble: [grub, 1.15],
  kilnback: [kiln, 1.15],
  glimmoth: [moth, 1.1],
};
function keeperPoses(): Record<string, PoseDef> {
  return {
    idle: idle(),
    blink: still({ blink: 1 }, 1),
    walk: cycle(6, 9, { walk: 1 }),
    carry: cycle(6, 9, { walk: 1, carry: 1 }),
    work: cycle(6, 8, { work: 1, swing: 1, full: 1 }),
    happy: still({ happy: 1 }),
    eat: cycle(4, 6, { eat: 1 }),
    sleep: still({ sleep: 1 }),
    startled: still({ startled: 1 }, 2),
  };
}
function enemyPoses(): Record<string, PoseDef> {
  return {
    idle: idle(),
    walk: cycle(6, 9, { walk: 1 }),
    windup: still({ pose: 'windup' }),
    attack: once(3, 12, { pose: 'attack' }),
    hurt: still({ hurt: 1, pose: 'hurt' }, 2),
    broken: still({ broken: 1 }),
  };
}

/**
 * Bake resolution of most sprites, in pixels per unit. The picture is 640 units wide, so 2.5 is
 * one texel per pixel in a 1600-wide window and 1.2 pixels per texel at 1920; ink lines are two
 * units wide, and the paper grain goes over everything.
 */
const RES = 2.5;
/** The largest figures, whose lines are drawn thicker, bake coarser. */
const RES_BIG = 2;
/**
 * The sleeping "z" is set in the book's display face (`FONT_DISPLAY` in `ui/theme.ts`, bundled);
 * `bakeAtlas` waits for it to load.
 */
export const ZEE_FACE = 'italic 15px "IM Fell English"';
const ZEE_FONT = `"IM Fell English","Iowan Old Style","Palatino Linotype",Georgia,serif`;
const defs: SpriteDef[] = [];
function def(
  id: string,
  paint: Painter,
  poses: Record<string, PoseDef>,
  scale = 1,
  shadow = 0,
  res = RES,
  lazy = false,
  frostLit = false,
): void {
  defs.push({ id, paint, scale, res, poses, shadow, lazy, frostLit });
}

def(
  'hero',
  hero,
  {
    idle: idle(),
    blink: still({ blink: 1 }, 1),
    walk: cycle(8, 11, { walk: 1 }),
    strike1: once(5, 18, { pose: 'strike1' }),
    strike2: once(5, 18, { pose: 'strike2' }),
    strike3: once(6, 16, { pose: 'strike3' }),
    sidestep: once(3, 14, { pose: 'sidestep' }),
    hurt: still({ pose: 'hurt' }, 2),
    kneel: still({ pose: 'kneel' }),
    offer: still({ noLantern: 1, berry: 1, sy: 0.88 }),
  },
  1.12,
);
// The traveller wears what was made at the bench: room for every look, repainted on a change.
defs[defs.length - 1]!.fit = (paint) => {
  const now = travellerLook();
  const staff = now.staff;
  const cloak = now.cloak;
  const pack = now.pack;
  const top = Math.max(MAX_LOOK.staff, MAX_LOOK.cloak, MAX_LOOK.pack);
  for (let level = 0; level <= top; level++) {
    setTravellerLook(level, level, level);
    paint();
  }
  setTravellerLook(staff, cloak, pack);
};
for (const k of KEEPERS) {
  def(
    k,
    KEEPER_PAINT[k][0],
    keeperPoses(),
    KEEPER_PAINT[k][1],
    0,
    k === 'kilnback' ? RES_BIG : RES,
  );
}
def('stalker', hollow, enemyPoses());
def('flit', flit, enemyPoses());
def('spitter', spitter, enemyPoses());
def('brute', brute, enemyPoses(), 1, 0, RES_BIG);
def('wick', wick, { idle: idle(), hurt: still({ hurt: 1 }, 2), broken: still({ broken: 1 }) });
// Met once each: painted when they come on stage, at the size they are drawn.
for (const k of KEEPERS) def(`hollow.${k}`, companion(k), enemyPoses(), 1, 0, RES_BIG, true, true);
for (const e of ELEMENTS) {
  def(`warden.${e}`, warden(e as ElementKey), enemyPoses(), 1.3, 0, RES_BIG, true);
}
def('ringwright', wright, enemyPoses(), 1.5, 0, RES_BIG, true);

/**
 * The garden bed's pose at each level, resting and being worked: `BED_POSE.idle[level]`. The
 * one bed is built up instead of built again, and it looks like what it bears.
 */
export const BED_POSE = {
  idle: ['idle', 'idle', 'idle2', 'idle3'],
  work: ['work', 'work', 'work2', 'work3'],
} as const;

/** Building id → the prop painter that draws it. */
const BUILDING_PAINT: Record<BuildingId, string> = {
  nest: 'nest',
  storeShelf: 'storeShelf',
  gardenBed: 'gardenBed',
  sawmill: 'sawmill',
  still: 'still',
  quarry: 'quarry',
  forge: 'forge',
  dynamo: 'dynamo',
  mendingBench: 'mendingBench',
  trough: 'trough',
};
/** Buildings whose `work` pose moves (fire, wheel, arcs). */
const ANIMATED = new Set(['forge', 'sawmill', 'dynamo', 'still']);
for (const b of BUILDINGS) {
  const paint = PROP_PAINTERS[BUILDING_PAINT[b]]!;
  if (!PLAN[b]) throw new Error(`sprites: building ${b} has no plan silhouette`);
  // The garden bed is drawn by its level (`BED_POSE`): `kind` is the level, 2 and 3.
  const levels: Record<string, PoseDef> =
    b === 'gardenBed'
      ? {
          idle2: still({ kind: 2 }, 2),
          work2: still({ kind: 2, work: 1 }, 2),
          idle3: still({ kind: 3 }, 2),
          work3: still({ kind: 3, work: 1 }, 2),
        }
      : {};
  def(b, (t, o) => (o.pose === 'plan' ? planGhost(b, o.u || 0) : paint(t, o)), {
    ...levels,
    // Big and mostly still: two frames of boil, four of fire or wheel.
    idle: ANIMATED.has(b) && b !== 'sawmill' && b !== 'dynamo' ? cycle(4, 6, {}) : still({}, 2),
    work: ANIMATED.has(b) ? cycle(4, 6, { work: 1 }) : still({ work: 1 }, 2),
    plan: {
      n: 3,
      fps: 4.5,
      at: (i) => ({ pose: 'plan', u: i / 3, t: 1 }),
    },
  });
}
for (const k of Object.keys(TREES)) def(`tree.${k}`, treePainter(k), { idle: still({}, 2) });
for (const k of [
  'deadTree',
  'hut',
  'chest',
  'deadwood',
  'looseStone',
  'boulder',
  'ore',
  'reeds',
  'roadSign',
  'lantern',
]) {
  def(k, PROP_PAINTERS[k]!, { idle: still() });
}
def('hearth', PROP_PAINTERS.hearth!, {
  idle: cycle(6, 1 / BOIL_PERIOD, {}),
  cold: still({ pose: 'cold' }),
});
// `cold` uses the unlit hearth painter.
{
  const d = defs[defs.length - 1]!;
  const lit = d.paint;
  const cold = PROP_PAINTERS.hearthCold!;
  d.paint = (t, o) => (o.pose === 'cold' ? cold(t, o) : lit(t, o));
}
def('lamp', PROP_PAINTERS.lamp!, { idle: still(), unlit: still({ kind: 1 }) });
def('berryBush', PROP_PAINTERS.berryBush!, { idle: still(), picked: still({ kind: 1 }) });
// The store's workbench (craft-r7): `staff`, `cloak`, `pack` lay the piece being made on it.
def('workbench', workbench, {
  idle: still(),
  staff: still({ kind: 1 }),
  cloak: still({ kind: 2 }),
  pack: still({ kind: 3 }),
});
for (const e of ELEMENTS) def(`ring.${e}`, () => elementRing(e as ElementKey), { idle: still() });

// Small marks for the unlit effects layer.
def('fx.heart', () => heart(0, -4, 4, 1), { idle: still() });
def('fx.spark', () => spark4(0, -5, 4), { idle: still() });
def('fx.spark.cold', () => spark4(0, -5, 4, '#bfeee6'), { idle: still() });
def(
  'fx.zee',
  () => {
    c.fillStyle = '#f6ead0';
    c.font = `italic 15px ${ZEE_FONT}`;
    c.fillText('z', -3, -2);
  },
  { idle: still({}, 1) },
);
def(
  'fx.berry',
  () => {
    dab(0, -3, 2.9, 2.9, INK);
    dab(0, -3, 2.2, 2.2, '#d9623a');
    dab(-0.7, -3.8, 0.7, 0.7, '#f6c9b0');
  },
  { idle: still({}, 1) },
);

/** Every sprite the atlas bakes, in bake order. */
export const SPRITES: readonly SpriteDef[] = defs;
const BY_ID = new Map(defs.map((d) => [d.id, d]));
export function spriteDef(id: string): SpriteDef | undefined {
  return BY_ID.get(id);
}
export function spriteIds(): string[] {
  return defs.map((d) => d.id);
}

/** Paint one frame of a sprite at the origin (feet at 0,0), in units, into the current ctx. */
export function paintFrame(d: SpriteDef, pose: PoseDef, i: number): void {
  const o = pose.at(i, pose.n);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  put(d.paint, 0, 0, d.scale, 1, o.t ?? 1, o);
}
