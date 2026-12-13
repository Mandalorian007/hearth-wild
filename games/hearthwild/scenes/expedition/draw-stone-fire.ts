/**
 * Slice B draws here (docs/design/traversal.md §3.5, §3.6): the falling stone, the vent, the
 * turning kiln, the slide, and the quarry's and the bakers' own scenery.
 *
 * What takes flame is frost and is drawn at its true size: the ring a stone fills, the fire
 * over a vent, the kiln's breath and how far it reaches, the slide's wall and the line it will
 * reach in a second. (The frost ring of a stone, the hiss band of a vent and the two bands of
 * fire and of the slide's wall come from the scene's own telegraph and hazard painters, since
 * the rules put them in `telegraphs` and `hazards`; this file adds the thing itself.) What is
 * yours is gold: the doorway of an alcove. Everything else is stone, ash and wood.
 *
 * No allocation per frame: every mark is placed by arithmetic on the pulse's own shape.
 */
import { PALETTE, type Stage } from '../../art';
import type { PulseDef } from '../../content/regions';
import type { CombatState, PulseState } from '../../rules/combat';
import { FRONT } from '../../rules/combat/front';
import type { PulseDraw } from './draw-traversal';

const GOLD = PALETTE.glow;
const INK = PALETTE.ink;
const CREAM = PALETTE.cream;
const FROST = PALETTE.frost;
const ROCK = '#8d857c';
const ROCK_DARK = '#5b5560';
const ASH = '#7c7478';
const ASH_PALE = '#a9a2a0';
const BRICK = '#6e4c40';
const IRON = '#2b2730';
const WOOD = '#7a5d44';
const WOOD_DARK = '#4f3d30';

const fract = (v: number): number => v - Math.floor(v);
/** A fixed number in 0..1 for the i-th mark of a thing at (x, y): scenery never crawls. */
const hash = (x: number, y: number, i: number): number =>
  fract(Math.sin(x * 12.9898 + y * 78.233 + i * 37.719) * 43758.5453);

/**
 * A fall spot. At rest: a scar as wide as the ring, with old rubble in it, so the place is
 * known before anything falls. As the frost ring fills, a shadow grows, pebbles hop and the
 * stone comes down; then it lies there, and crumbles away.
 */
function drawStone(stage: Stage, def: PulseDef, st: PulseState, time: number, calm: boolean): void {
  const sh = def.shape;
  if (sh.kind !== 'circle') return;
  const { x, y, r } = sh;
  const g = stage.ground;
  // Quiet for good (the glade is freed): the rubble lies there, and no ring marks a fall to come.
  if (!st.stopped) {
    g.dab(x, y, r * 0.96, r * 0.96, INK, 0.16, 0.35);
    g.ring(x, y, r, r, INK, 3, 9, 13, 0, 0.4);
  }
  for (let i = 0; i < 7; i++) {
    const a = hash(x, y, i) * 6.283;
    const d = r * (0.25 + 0.6 * hash(x, y, i + 9));
    const s = 5 + 6 * hash(x, y, i + 20);
    g.dab(x + Math.cos(a) * d, y + Math.sin(a) * d, s, s * 0.7, i % 2 ? ROCK : ROCK_DARK, 0.85);
  }
  if (st.phase === 'warn') {
    const u = st.u;
    g.dab(x, y, r * (0.25 + 0.6 * u), r * (0.2 + 0.5 * u), INK, 0.2 + 0.3 * u, 0.4);
    if (!calm) {
      for (let i = 0; i < 5; i++) {
        const a = hash(x, y, i + 40) * 6.283;
        const d = r * (0.3 + 0.6 * hash(x, y, i + 50));
        const hop = Math.abs(Math.sin(time * 16 + i * 1.7)) * 12 * u;
        stage.fx.dab(x + Math.cos(a) * d, y + Math.sin(a) * d - hop, 4, 3.5, CREAM, 0.8);
      }
    }
    // The stone itself, coming down the page onto its ring.
    const high = (1 - u) * (1 - u) * 560;
    stage.fx.dab(x, y - 30 - high, 50, 44, INK, 0.9);
    stage.fx.dab(x, y - 32 - high, 44, 38, ROCK, 1);
    stage.fx.dab(x - 12, y - 44 - high, 16, 10, CREAM, 0.35);
    return;
  }
  if (st.phase !== 'on') return;
  // Landed: the stone lies in its ring, dust goes up, and it crumbles over its time.
  const u = st.u;
  const left = u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.3);
  g.dab(x + 4, y + 10, 58 * left, 30 * left, INK, 0.35, 0.4);
  g.dab(x, y - 14, 50 * left, 42 * left, INK, 0.9);
  g.dab(x, y - 16, 44 * left, 36 * left, ROCK, 1);
  g.dab(x - 12, y - 28, 16 * left, 9 * left, CREAM, 0.3);
  g.rect(x + 6, y - 14, 4, 40 * left, INK, 0.6, 1, 2, 0.5);
  if (u < 0.25) {
    const k = u / 0.25;
    stage.fx.ring(x, y, r * (0.5 + 0.5 * k), r * (0.5 + 0.5 * k), CREAM, 10 * (1 - k) + 2, 1 - k);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + hash(x, y, i);
      stage.fx.dab(
        x + Math.cos(a) * r * (0.4 + 0.7 * k),
        y + Math.sin(a) * r * (0.4 + 0.7 * k) - 20 * k,
        30 + 20 * k,
        20 + 14 * k,
        CREAM,
        0.3 * (1 - k),
        1,
      );
    }
  }
}

/**
 * A vent across a stair: an iron grate as wide and as long as its fire. It smokes as it
 * gathers, then frost fire stands over the whole grate, then it rests.
 */
function drawVent(stage: Stage, def: PulseDef, st: PulseState, time: number, calm: boolean): void {
  const sh = def.shape;
  if (sh.kind !== 'band') return;
  const rot = Math.atan2(sh.dy, sh.dx);
  const cx = sh.x + (sh.dx * sh.len) / 2;
  const cy = sh.y + (sh.dy * sh.len) / 2;
  const wide = sh.half * 2;
  const g = stage.ground;
  g.rect(cx, cy, sh.len + 12, wide + 12, INK, 0.75, 2, 8, rot);
  g.rect(cx, cy, sh.len, wide, IRON, 1, 2, 5, rot);
  const bars = Math.max(3, Math.round(sh.len / 40));
  for (let i = 0; i < bars; i++) {
    const d = ((i + 0.5) / bars) * sh.len;
    g.rect(sh.x + sh.dx * d, sh.y + sh.dy * d, 9, wide - 22, INK, 0.9, 1, 4, rot);
  }
  const on = st.phase === 'on';
  const rise = on ? 1 : st.phase === 'warn' ? st.u : 0;
  if (rise <= 0) return;
  // Fire that takes flame is frost, like every other harm.
  g.rect(cx, cy, sh.len - 8, wide - 8, FROST, on ? 0.3 : 0.12 * rise, 14, 10, rot);
  stage.light(cx, cy, sh.len * 0.9 + wide * 0.4, 'cold', on ? 0.6 : 0.25 * rise);
  const n = on ? 14 : 7;
  for (let i = 0; i < n; i++) {
    const d = hash(sh.x, sh.y, i) * sh.len;
    const lat = (hash(sh.x, sh.y, i + 30) - 0.5) * (wide - 40);
    const x = sh.x + sh.dx * d - sh.dy * lat;
    const y = sh.y + sh.dy * d + sh.dx * lat;
    const u = fract(hash(sh.x, sh.y, i + 60) + (calm ? 0.4 : time * (on ? 1.8 : 0.8)));
    if (on) {
      // A tongue of it, rising and thinning.
      const a = Math.sin(u * Math.PI) * 0.75;
      stage.fx.dab(x, y - 14 - u * 60, 15 * (1 - u * 0.6), 26 * (1 - u * 0.4), FROST, a, 0.5, 1);
    } else {
      stage.fx.dab(x, y - 10 - u * 44, 9, 9, FROST, Math.sin(u * Math.PI) * 0.35 * rise, 1);
    }
  }
}

/**
 * A kiln. A faint dashed ring shows how far its breath reaches all the way round; the breath
 * is a frost wedge of its true width and length, with marks on the side it is turning to.
 */
function drawKiln(stage: Stage, def: PulseDef, st: PulseState, time: number, calm: boolean): void {
  const sh = def.shape;
  if (sh.kind !== 'cone') return;
  const { x, y, r, half } = sh;
  const g = stage.ground;
  // The kiln: a brick dome with an iron mouth (a boulder stands on it where the yard has one).
  g.dab(x, y + 14, 74, 40, INK, 0.3, 0.4);
  g.dab(x, y - 6, 62, 54, INK, 0.9);
  g.dab(x, y - 8, 56, 48, BRICK, 1);
  g.dab(x - 14, y - 24, 22, 12, CREAM, 0.15);
  if (st.stopped) {
    // Banked: an iron door is down over its mouth, a line of ember behind it, and no frost
    // anywhere. Its reach is not drawn, because it has none now.
    g.rect(x, y + 4, 40, 26, INK, 0.95, 2, 5);
    g.rect(x, y + 4, 32, 18, IRON, 1, 2, 4);
    g.rect(x, y + 4, 22, 3, GOLD, calm ? 0.8 : 0.7 + 0.15 * Math.sin(time * 2.2 + x), 1, 2);
    stage.light(x, y - 4, 150, 'warm', 0.4);
    return;
  }
  g.ring(x, y, r, r, FROST, 2, 5, 18, 0, 0.22);
  if (st.phase !== 'on') return;
  const a = st.a;
  const turn = def.turn ?? Math.PI / 4;
  const lit = calm ? 0.9 : 0.85 + 0.15 * Math.sin(time * 9);
  const RAYS = 6;
  const w = ((2 * r * Math.sin(half)) / RAYS) * 1.25;
  for (let i = 0; i < RAYS; i++) {
    const ang = a + ((i + 0.5) / RAYS - 0.5) * 2 * half;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    g.rect(x + c * r * 0.52, y + s * r * 0.52, r * 0.96, w, FROST, 0.17 * lit, 12, 10, ang);
    // Tongues running out along it.
    const u = fract(i * 0.37 + (calm ? 0.5 : time * 1.3));
    stage.fx.dab(
      x + c * (40 + u * (r - 60)),
      y + s * (40 + u * (r - 60)),
      18 + 16 * u,
      18 + 16 * u,
      FROST,
      Math.sin(u * Math.PI) * 0.45,
      0.8,
      1,
    );
  }
  // Its two sides and its far end, so its width and reach are plain.
  for (let e = -1; e <= 1; e += 2) {
    const ang = a + e * half;
    g.rect(x + Math.cos(ang) * r * 0.5, y + Math.sin(ang) * r * 0.5, r, 5, FROST, 0.85, 2, 2, ang);
  }
  for (let i = 0; i <= 8; i++) {
    const ang = a + (i / 8 - 0.5) * 2 * half;
    g.dab(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 9, 9, FROST, 0.85);
  }
  // Which way it turns: three marks ahead of its leading side, fading.
  const way = turn >= 0 ? 1 : -1;
  for (let i = 1; i <= 3; i++) {
    const ang = a + way * (half + i * 0.11);
    for (let j = 1; j <= 3; j++) {
      const d = r * (0.25 + j * 0.25);
      g.dab(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 7, 7, FROST, 0.6 - i * 0.15);
    }
  }
  stage.fx.dab(x + Math.cos(a) * 54, y + Math.sin(a) * 48 - 6, 20, 18, FROST, 0.9, 0.4, 1);
  stage.light(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.7, 'cold', 0.55);
}

export const STONE_FIRE_DRAW: { stone?: PulseDraw; vent?: PulseDraw; kiln?: PulseDraw } = {
  stone: drawStone,
  vent: drawVent,
  kiln: drawKiln,
};

/** One slab of the slide's wall. */
function slab(stage: Stage, x: number, y: number, w: number, h: number, rot: number): void {
  const g = stage.ground;
  g.rect(x, y, w + 8, h + 8, INK, 0.95, 1, 10, rot);
  g.rect(x, y, w, h, ROCK, 1, 1, 8, rot);
  g.rect(x - w * 0.12, y - h * 0.2, w * 0.5, h * 0.16, CREAM, 0.22, 3, 4, rot);
}

/**
 * The slide. Before it lets go: cracks across the top of the gully. Warned: the cracks shed
 * dust and the frost line is drawn a second's run below. Rolling: a wall of slabs as deep as
 * the rule's own, a frost edge on its downhill side, and the frost line it will reach in a
 * second. Settled: grey rubble, no frost, and nothing more to fear.
 */
function drawFront(stage: Stage, s: CombatState, time: number, calm: boolean): void {
  const f = s.front;
  const def = s.stage.front;
  if (!f || !def) return;
  const g = stage.ground;
  const h = f.y1 - f.y0;
  const mid = (f.y0 + f.y1) / 2;
  const vx0 = stage.viewX - 200;
  const vx1 = stage.viewX + stage.viewW + 200;
  const rows = Math.max(3, Math.round(h / 74));

  // Where it has been: scattered stone on the ground behind it, which is plain ground again.
  for (let px = def.fromX + 60; px < f.x - FRONT.depth; px += 120) {
    if (px < vx0 || px > vx1) continue;
    for (let i = 0; i < 3; i++) {
      const y = f.y0 + 30 + hash(px, 3, i) * (h - 60);
      const d = 6 + 9 * hash(px, 5, i);
      g.dab(px + hash(px, 7, i) * 80, y, d, d * 0.7, i % 2 ? ROCK : ROCK_DARK, 0.8);
    }
  }
  if (f.x + 400 < vx0 || f.x - FRONT.depth - 200 > vx1) return;

  if (f.wait < 0) {
    // Not yet: the slope hangs. Cracks run across the gully where it will let go.
    for (let i = 0; i < rows; i++) {
      const y = f.y0 + ((i + 0.5) / rows) * h;
      const lean = (hash(def.fromX, 11, i) - 0.5) * 0.9;
      g.rect(f.x + (i % 2 ? 14 : -10), y, 6, h / rows + 16, INK, 0.55, 1, 2, lean);
    }
    return;
  }
  if (f.settled) {
    // Rubble where it stopped: stone and dust, warm in the page's light, and no frost.
    for (let i = 0; i < rows * 2; i++) {
      const y = f.y0 + ((i + 0.5) / (rows * 2)) * h;
      const x = f.x - 20 - hash(f.x, 13, i) * (FRONT.depth - 10);
      const d = 26 + 22 * hash(f.x, 17, i);
      g.dab(x + 3, y + 8, d, d * 0.5, INK, 0.3, 0.4);
      g.dab(x, y, d, d * 0.72, INK, 0.9);
      g.dab(x, y - 2, d - 4, d * 0.72 - 4, i % 3 ? ROCK : ROCK_DARK, 1);
      g.dab(x - d * 0.25, y - d * 0.3, d * 0.3, d * 0.14, CREAM, 0.3);
    }
    return;
  }

  const moving = f.moving && f.hold <= 0;
  const reach = def.speed * FRONT.ahead;
  // The line it reaches in a second, and the ground between: thin frost, the wall's own width.
  g.rect(f.x + reach / 2, mid, reach, h - 8, FROST, 0.07, 30, 8);
  const dashes = Math.max(4, Math.round(h / 44));
  for (let i = 0; i < dashes; i++) {
    const y = f.y0 + ((i + 0.5) / dashes) * h;
    g.rect(f.x + reach, y, 6, (h / dashes) * 0.6, FROST, 0.85, 1, 3);
  }
  // The wall: slabs shouldering each other, two deep.
  const shake = calm || !moving ? 0 : 1;
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < rows; i++) {
      const y = f.y0 + ((i + 0.5) / rows) * h + (c ? 18 : -10);
      const roll = shake * Math.sin(time * (7 + (i % 3)) + i * 1.9 + c * 2.1);
      const x = f.x - 34 - c * 58 + roll * 5;
      const size = h / rows + 20;
      slab(stage, x, y, 62 + 16 * hash(i, c, 1), size, (hash(i, c, 2) - 0.5) * 0.7 + roll * 0.12);
    }
  }
  // Its downhill edge, frost: this is the line that takes flame.
  g.rect(f.x, mid, 9, h, FROST, 0.95, 2, 4);
  stage.light(f.x - 30, mid, h * 0.7, 'cold', 0.5);
  for (let i = 0; i < 6; i++) {
    const u = fract(i * 0.29 + (calm ? 0.3 : time * (moving ? 1.5 : 0.5)));
    const y = f.y0 + hash(i, 23, 0) * h;
    stage.fx.dab(f.x + 10 + u * 50, y - u * 46, 26 + 30 * u, 18 + 20 * u, CREAM, 0.3 * (1 - u), 1);
  }
}

/** Slice B's things that are not pulses: called once a frame, after the road's own drawing. */
export function drawStoneFire(stage: Stage, s: CombatState, time: number, calm: boolean): void {
  if (s.front) drawFront(stage, s, time, calm);
}

/** Slice B's scenery (`PropKind` cairn, cart, lintel, peel, ashHeap). */
export function stoneFireProp(stage: Stage, kind: string, x: number, y: number): void {
  const g = stage.ground;
  switch (kind) {
    case 'cairn':
      // Stacked stones, the quarriers' way-mark.
      g.dab(x + 3, y + 6, 34, 12, INK, 0.3, 0.4);
      for (let i = 0; i < 4; i++) {
        const w = 30 - i * 6;
        g.dab(x + (i % 2 ? 3 : -2), y - i * 17, w + 3, 13, INK, 0.9);
        g.dab(x + (i % 2 ? 3 : -2), y - i * 17 - 1, w, 10, i % 2 ? ROCK_DARK : ROCK, 1);
      }
      return;
    case 'cart':
      // A quarry cart left where it stood, a few blocks still in it.
      g.dab(x, y + 22, 62, 12, INK, 0.3, 0.4);
      g.rect(x, y, 112, 50, INK, 0.9, 1, 8);
      g.rect(x, y, 104, 42, WOOD_DARK, 1, 1, 6);
      g.rect(x, y - 14, 98, 5, WOOD, 0.8, 1, 2);
      g.dab(x - 22, y - 6, 18, 13, ROCK, 1);
      g.dab(x + 14, y - 3, 22, 14, ROCK_DARK, 1);
      g.dab(x - 36, y + 26, 13, 13, INK, 0.95);
      g.dab(x + 36, y + 26, 13, 13, INK, 0.95);
      g.dab(x - 36, y + 26, 6, 6, WOOD, 1);
      g.dab(x + 36, y + 26, 6, 6, WOOD, 1);
      return;
    case 'lintel':
      // The mouth of an alcove: two posts and a gold sill. Past it the slide does not come.
      g.rect(x, y, 300, 12, INK, 0.5, 2, 6);
      g.rect(x, y, 292, 6, GOLD, 0.9, 2, 3);
      for (let e = -1; e <= 1; e += 2) {
        g.dab(x + e * 152, y + 4, 20, 10, INK, 0.3, 0.4);
        g.rect(x + e * 152, y - 22, 26, 62, INK, 0.9, 1, 6);
        g.rect(x + e * 152, y - 22, 20, 56, ROCK, 1, 1, 5);
        stage.fx.dab(x + e * 152, y - 56, 9, 9, GOLD, 0.95, 0.3, 1);
      }
      stage.light(x, y, 240, 'warm', 0.4);
      return;
    case 'peel':
      // A baker's peel, leaning where it was set down.
      g.dab(x + 4, y + 8, 60, 9, INK, 0.25, 0.4);
      g.rect(x - 30, y, 120, 8, INK, 0.9, 1, 4, -0.2);
      g.rect(x - 30, y, 116, 5, WOOD, 1, 1, 2, -0.2);
      g.rect(x + 46, y - 16, 56, 44, INK, 0.9, 1, 10, -0.2);
      g.rect(x + 46, y - 16, 50, 38, WOOD, 1, 1, 8, -0.2);
      return;
    default:
      // A heap of cold ash.
      g.dab(x + 4, y + 10, 62, 18, INK, 0.3, 0.4);
      g.dab(x, y, 58, 30, INK, 0.85);
      g.dab(x, y - 2, 54, 26, ASH, 1);
      g.dab(x - 12, y - 10, 30, 13, ASH_PALE, 0.8, 0.3);
      g.dab(x + 22, y + 4, 16, 8, ROCK_DARK, 0.6);
  }
}
