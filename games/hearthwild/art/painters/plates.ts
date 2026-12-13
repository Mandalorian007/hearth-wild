// The story plates: one painted picture for every plate id the story pages name
// (`content/lines/story.ts` PLATE_IDS). The pitch's own compositions are ported as the artifact
// draws them (I the Ringwright, II the hearth at dusk, IV the hearth at work, X the road); the
// rest are composed in the same hand from the same painters and the same light code.
//
// The light rule holds in every one: gold is home, frost is harm, and nothing else is frost.
// A story page shows its plate in a wide box (about 2.8 : 1), so each spec says how wide it
// paints (`W`) and where the box should look (`focus`, the CSS object-position y).
import {
  bands,
  blob,
  c,
  dab,
  EL,
  ELR,
  type ElementKey,
  el,
  flame,
  heart,
  hp,
  INK,
  line,
  type Painter,
  poly,
  put,
  R,
  ring,
  setSeed,
  spark4,
  TAU,
} from '../ink';
import {
  AMB_BLIGHT,
  AMB_DUSK,
  AMB_MAP,
  AMB_NIGHT,
  type Amb3,
  BLIGHT,
  DUSK,
  type GroundPalette,
  ground,
  HEARTH_CLEARING,
  HEARTH_PATHS,
  MAP_POINTS,
  PLATES,
  type PlateLight,
  type PlateSpec,
  parchmentMap,
  tintPalette,
} from './backdrops';
import { grub, hero, hollow, kiln, moss, moth, pail, twig, wright } from './characters';
import { companion } from './hollows';
import {
  deadTree,
  dynamo,
  forge,
  garden,
  hearth,
  hut,
  lamp,
  lanternProp,
  mendingBench,
  quarry,
  reeds,
  tree,
} from './props';
import { warden } from './wardens';

/** A story plate: a plate spec, the time it is stilled at, and where the wide box looks. */
export interface StoryPlateSpec extends PlateSpec {
  /** The moment painted (the artifact's own still times where it has one). */
  t: number;
  /** 0 = show the top of the picture, 1 = the bottom (CSS `object-position` y). */
  focus: number;
}

const WARM = '255,214,150';
const LAMP = '255,220,160';
/** Warm light for blighted ground: deeper gold, so it still reads gold over blue. */
const EMBER = '255,196,104';
const FROST = '150,235,225';
const FROST_HEX = '#bfeee6';
const GOLD_HEX = '#ffd983';
const rgbs = (k: readonly [number, number, number]) => `${k[0]},${k[1]},${k[2]}`;

/** Shift point lists (x at even indexes) so a wide picture's paths stay under its figures. */
function shifted(pp: readonly (readonly number[])[], dx: number): number[][] {
  return pp.map((p) => p.map((v, i) => (i % 2 ? v : v + dx)));
}
function shiftedClearings(cl: readonly (readonly number[])[], dx: number): number[][] {
  return cl.map((p) => [p[0]! + dx, p[1]!, p[2]!, p[3]!]);
}
/** Draw something the artifact paints at fixed plate coordinates at another place and size. */
function placed(x: number, y: number, s: number, ox: number, oy: number, fn: () => void): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.translate(-ox, -oy);
  fn();
  c.restore();
}
/** The traveller's lantern light (the artifact's two lights, scaled with the figure). */
function lanternLight(
  LS: PlateLight[],
  x: number,
  y: number,
  s: number,
  dir = 1,
  k = 1,
  col = LAMP,
): void {
  const u = s / 1.12;
  LS.push(
    [x + 27.5 * s * dir, y - 40 * s, 74 * u, col, 0.9 * k, 1],
    [x + 4 * dir, y + 2, 104 * u, col === LAMP ? '255,210,145' : col, 0.6 * k, 0.44],
  );
}
/**
 * A pool of gold paint on the ground. Blight ground is blue, so a warm light multiplied onto it
 * turns grey; painting the ground gold first keeps home's light gold in a cold place.
 */
function warmGround(x: number, y: number, r: number, a = 0.5, squash = 0.42): void {
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(255,190,96,${a})`);
  g.addColorStop(0.55, `rgba(255,186,96,${a * 0.5})`);
  g.addColorStop(1, 'rgba(255,186,96,0)');
  c.fillStyle = g;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
}
/** A Stalker's cold heart. */
function frostHeart(LS: PlateLight[], x: number, y: number, s: number, a = 0.6): void {
  LS.push([x, y - 50 * s, 40 * s, FROST, a, 1]);
}
function smoke(x: number, y: number, t: number, col = '#e2d6d2'): void {
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.22 + i / 4) % 1;
    dab(
      x + Math.sin(ph * 5 + i) * 5 - ph * 16,
      y - ph * 58,
      5 + ph * 10,
      4 + ph * 8,
      col,
      (1 - ph) * 0.42,
    );
  }
}
function fireflies(t: number, n: number, x0 = 60, step = 67): void {
  for (let i = 0; i < n; i++) {
    const fx = x0 + i * step + Math.sin(t * 0.5 + i * 1.7) * 14;
    const fy = 120 + ((i * 53) % 170) + Math.cos(t * 0.4 + i * 2) * 8;
    const fa = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.1 + i));
    dab(fx, fy, 4.5, 4.5, GOLD_HEX, fa * 0.18);
    dab(fx, fy, 1.4, 1.4, '#fff0bf', fa);
  }
}
/** Lantern motes rising around the traveller. */
function motes(x: number, y: number, t: number, n = 7): void {
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.45 + i * 0.37) % 1;
    dab(
      x + Math.cos(i * 2.1) * (26 + i * 3),
      y - 2 + Math.sin(i * 2.1) * 9 - ph * 30,
      1.5,
      1.5,
      i % 2 ? '#ffe09a' : '#f6a25e',
      (1 - ph) * 0.9,
    );
  }
}
/** The cold air of a blighted place: pale drifting specks. */
function blightAir(t: number, x0: number, x1: number, n = 16): void {
  const w = x1 - x0;
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.08 + i * 0.37) % 1;
    dab(
      x0 + ((i * 97) % w) + Math.sin(t * 0.3 + i) * 10,
      360 - ph * 324,
      1.4,
      1.4,
      '#cfd6ee',
      (1 - ph) * 0.6,
    );
  }
}
/** A ring floating at (x, y). */
function ringAt(x: number, y: number, r: number, col: string, lw = 3.2, a = 1): void {
  c.save();
  c.translate(x, y);
  c.globalAlpha *= a;
  ring(r, r, col, lw, [], 0);
  c.restore();
}
/** A ring lying on the ground (an ellipse), cracked. */
function ringDown(x: number, y: number, r: number, col: string): void {
  c.save();
  c.translate(x, y);
  ring(r, r * 0.38, col, 2.2, [], 0);
  c.restore();
  line(
    [x - r * 0.4, y - r * 0.5, x - r * 0.1, y - r * 0.1, x - r * 0.3, y + r * 0.3],
    INK,
    1.2,
    0,
    0.2,
  );
}

/* ---------- the pitch's own plates, widened for the story page ---------- */

const HEARTH_W = 760;
const HEARTH_DX = (HEARTH_W - 640) / 2;
const WORK_PATH = [20, 330, 160, 326, 300, 334, 460, 328, 620, 334] as const;
/** The lower path of plates IV and V, run out to both edges of a wide picture. */
const WORK_PATH_WIDE = [-80, 334, ...WORK_PATH, 720, 330] as const;

/** I. The Ringwright among Hollows: the artifact's plate, a little wider. */
const ringwrightPlate: StoryPlateSpec = {
  ...PLATES.ringwright,
  W: 720,
  t: 1,
  focus: 0.62,
  draw(t, LS) {
    deadTree(-22, 214, 1.2);
    deadTree(668, 226, 1.25);
    PLATES.ringwright.draw(t, LS);
  },
  fx: (t) => blightAir(t, -40, 680),
};

/** A single Hollow: a dark husk in a cold wood, frost where its heart was. */
const hollowPlate: StoryPlateSpec = {
  amb: AMB_BLIGHT,
  vig: 0.72,
  t: 1.4,
  focus: 0.72,
  paint: (W, H) => ground(W, H, BLIGHT),
  draw(t, LS) {
    deadTree(96, 150, 1.05);
    deadTree(214, 122, 0.7);
    deadTree(468, 118, 0.62);
    deadTree(566, 156, 1.1);
    c.save();
    c.globalAlpha = 0.7;
    line([118, 300, 150, 306, 176, 298], FROST_HEX, 1.3, 0, 0.5);
    line([396, 318, 446, 308, 482, 322], FROST_HEX, 1.4, 0, 0.5);
    line([262, 312, 292, 304, 304, 318], FROST_HEX, 1.2, 0, 0.5);
    c.restore();
    deadTree(40, 300, 1.5);
    put(hollow, 330, 304, 1.55, 1, t, { ph: 0.6 });
    deadTree(612, 318, 1.6);
    LS.push(
      [330, 304 - 50 * 1.55, 96, FROST, 0.85, 1],
      [330, 300, 130, FROST, 0.3, 0.4],
      [330 + 16, 304 - 128, 26, FROST, 0.35, 1],
    );
  },
  fx: (t) => blightAir(t, 0, 640),
};

/** II. Dusk at the hearthstone: the artifact's cover plate with room at the sides. */
const hearthDuskPlate: StoryPlateSpec = {
  ...PLATES.cover,
  W: HEARTH_W,
  t: 1,
  focus: 0.74,
  paint: (W, H) =>
    ground(
      W,
      H,
      DUSK,
      shifted(HEARTH_PATHS, HEARTH_DX),
      shiftedClearings(HEARTH_CLEARING, HEARTH_DX),
    ),
  draw(t, LS) {
    tree(-34, 150, 1, '#56704a', '#738f58');
    tree(688, 196, 1.1, '#5f7a4e', '#7f9a60');
    PLATES.cover.draw(t, LS);
    tree(-30, 356, 1.3, '#4f6945', '#6c8752');
  },
};

/** IV. The hearth at work, as the artifact stages it. */
const hearthAtWorkPlate: StoryPlateSpec = {
  amb: AMB_DUSK,
  vig: 0.55,
  W: HEARTH_W,
  t: 1.2,
  focus: 0.78,
  paint: (W, H) =>
    ground(
      W,
      H,
      DUSK,
      shifted([...HEARTH_PATHS, WORK_PATH_WIDE], HEARTH_DX),
      shiftedClearings(HEARTH_CLEARING, HEARTH_DX),
    ),
  draw(t, LS) {
    const fl = 0.9 + 0.07 * Math.sin(t * 11);
    const sw = -1.1 + Math.abs(Math.sin(t * TAU)) * 1.4;
    const mh = 38 + Math.sin(t * 3) * 3;
    hut();
    tree(-34, 132, 0.95, '#6a8052', '#8aa063');
    tree(170, 100, 0.8, '#5f7a4e', '#7f9a60');
    tree(505, 100, 0.85, '#5f7a4e', '#7f9a60');
    tree(606, 132, 1.05, '#6a8052', '#8aa063');
    tree(684, 170, 1.05, '#5f7a4e', '#7f9a60');
    tree(30, 150, 1, '#56704a', '#738f58');
    quarry(86, 186);
    put(grub, 142, 194, 0.95, -1, t, { swing: sw });
    hearth(t);
    dynamo(238, 196, t);
    put(moth, 270, 196, 0.95, 1, t, { hop: mh });
    garden(128, 262);
    put(pail, 208, 252, 1, -1, t, { work: 1, full: 1 });
    put(moss, 168, 300, 1, -1, t, { happy: 1, hop: hp(t, 0.75, 0, 4) });
    lamp(384, 236);
    forge(t);
    put(hero, 300, 262, 1, 1, t, {});
    put(kiln, 430, 262, 1.15, -1, t, {});
    lamp(262, 318);
    put(twig, 196, 334, 1, 1, t, { walk: 1, carry: 1, step: 0.2, hop: hp(t, 2, 0, 2) });
    tree(668, 356, 1.3, '#4f6945', '#6c8752');
    tree(-38, 352, 1.25, '#4f6945', '#6c8752');
    LS.push(
      [557, 202, 150, '255,200,130', 0.95 * fl, 1],
      [540, 262, 150, '255,186,110', 0.6 * fl, 0.42],
      [425, 234, 50, '255,176,96', 0.75 * fl, 1],
      [327, 222, 64, LAMP, 0.8, 1],
      [331, 112, 62, '255,224,165', 0.7, 1],
      [428, 99, 24, WARM, 0.8, 1],
      [384, 202, 60, WARM, 0.8, 1],
      [262, 284, 64, WARM, 0.8, 1],
      [238, 133, 46, '255,236,170', 0.7, 1],
      [268, 196 - mh - 8, 34, '255,226,140', 0.7, 1],
    );
  },
  fx(t) {
    smoke(402, 158, t);
    for (let i = 0; i < 6; i++) {
      const s = (t * 1.5 + i / 6) % 1;
      dab(
        176 + (134 - 176) * s,
        226 + (256 - 226) * s - Math.sin(s * Math.PI) * 16,
        2.2,
        2.2,
        '#bfe3ee',
        0.95,
      );
    }
    const s = (t * 2 - 0.5) % 1;
    if (s < 0.6 && s > 0) {
      dab(112 - s * 22, 170 - Math.sin(s * 5) * 16, 2.4, 2.4, '#b0aab8');
      dab(118 - s * 10, 166 - Math.sin(s * 5) * 22, 1.8, 1.8, '#d9d2c2');
    }
    fireflies(t, 10, -10, 72);
  },
};

/** X. The road to the Ringwright: the parchment map, the rings, the lantern on the road. */
const ROAD_W = 920;
const ROAD_DX = (ROAD_W - 640) / 2;
const MAP_ELEMENTS: readonly ElementKey[] = ['wind', 'leaf', 'water', 'stone', 'fire', 'spark'];
function mapPos(u: number): [number, number] {
  const n = MAP_POINTS.length - 1;
  const f = Math.min(0.9999, Math.max(0, u)) * n;
  const i = Math.floor(f);
  const k = f - i;
  const a = MAP_POINTS[i]!;
  const b = MAP_POINTS[i + 1]!;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
/** The margins of the wide map: more parchment, the shore run out, and a compass rose. */
function mapMargins(): void {
  setSeed(17);
  for (let k = 0; k < 2; k++) {
    const x0 = k ? 640 : -ROAD_DX;
    for (let i = 0; i < 12; i++) {
      dab(
        x0 + R() * ROAD_DX,
        R() * 360,
        10 + R() * 34,
        6 + R() * 16,
        i % 2 ? '#d8c394' : '#efe2c0',
        0.35,
        R(),
      );
    }
    for (let i = 0; i < 2; i++) {
      const x = x0 + 20 + R() * (ROAD_DX - 40);
      const y = 60 + R() * 220;
      line([x - 50, y + R() * 14, x - 16, y - 8, x + 20, y + 6, x + 52, y - 4], '#b7a070', 1, 1, 2);
    }
  }
  // The shore, continued past both edges of the artifact's map.
  const xl = -ROAD_DX - 26;
  const xr = 640 + ROAD_DX + 26;
  blob([xl, 384, xl, 340, -80, 348, -14, 333, -14, 384], '#b9d0cc', 0, 1);
  line([xl, 340, -80, 348, -18, 332], INK, 1.3, 1, 1);
  blob([654, 384, 654, 349, 700, 342, xr, 352, xr, 384], '#b9d0cc', 0, 1);
  line([656, 350, 700, 342, xr, 352], INK, 1.3, 1, 1);
  line([-96, 356, -70, 352, -44, 358], '#7fa5a0', 1, 1, 1);
  line([690, 360, 716, 356, 742, 361], '#7fa5a0', 1, 1, 1);
  // A compass rose in the upper left margin.
  const x = -ROAD_DX / 2 - 6;
  const y = 110;
  c.save();
  c.globalAlpha = 0.85;
  ringAt(x, y, 21, '#b7a070', 1.4, 0.9);
  poly([x, y - 32, x + 5, y, x, y + 32, x - 5, y], '#cdb98f', 1.2, 0.3);
  poly([x - 26, y, x, y - 4.5, x + 26, y, x, y + 4.5], '#a8483c', 1.2, 0.3);
  dab(x, y, 2.4, 2.4, INK);
  c.fillStyle = INK;
  c.font = 'italic 15px "IM Fell English", Georgia, serif';
  c.textAlign = 'center';
  c.fillText('N', x, y - 37);
  c.textAlign = 'start';
  c.restore();
  // Hills and a few trees sketched in the right margin, so the map does not end at a blank.
  for (let i = 0; i < 3; i++) {
    const hx = 676 + i * 30;
    const hy = 236 - i * 46;
    line([hx - 16, hy + 8, hx - 4, hy - 8, hx + 10, hy + 8], '#9a8f80', 1.4, 0, 0.6);
    line([hx + 4, hy + 8, hx + 14, hy - 3, hx + 24, hy + 8], '#9a8f80', 1.2, 0, 0.6);
  }
}
const roadPlate: StoryPlateSpec = {
  amb: AMB_MAP,
  vig: 0.38,
  W: ROAD_W,
  t: 9,
  focus: 0.12,
  paint(W, H) {
    c.fillStyle = '#e6d5ae';
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(ROAD_DX, 0);
    parchmentMap(640, H);
    mapMargins();
    c.restore();
  },
  draw(t, LS) {
    const MP = MAP_POINTS;
    const u = (t % 16) / 16;
    const v = Math.min(1, u * 1.1);
    const m = mapPos(v);
    const b = Math.sin(t * 3) * 1.5;
    for (let i = 1; i < 7; i++) {
      const got = v * 7 > i + 0.05;
      const x = MP[i]![0] + (i % 2 ? 26 : -30);
      const y = MP[i]![1] - 30;
      const e = MAP_ELEMENTS[i - 1]!;
      ringAt(x, y + Math.sin(t * 1.4 + i) * 1.5, 9, got ? EL[e] : '#9aa3b4', 3.2, got ? 1 : 0.55);
      if (got) LS.push([x, y, 26, rgbs(ELR[e]), 0.5, 1]);
    }
    const x = MP[7]![0];
    const y = MP[7]![1];
    ringAt(x, y - 40, 8, v >= 1 ? GOLD_HEX : FROST_HEX, 2.6);
    LS.push([x, y - 40, 34, v >= 1 ? WARM : FROST, 0.6 + 0.2 * Math.sin(t * 2.4), 1]);
    dab(m[0], m[1] + 7, 9, 3, INK, 0.3);
    line([m[0], m[1] + 6, m[0], m[1] - 10 + b], INK, 2.6, 0, 0.2);
    poly(
      [
        m[0] - 5,
        m[1] - 22 + b,
        m[0] + 5,
        m[1] - 22 + b,
        m[0] + 5.5,
        m[1] - 10 + b,
        m[0] - 5.5,
        m[1] - 10 + b,
      ],
      GOLD_HEX,
      1.4,
      0.3,
    );
    poly(
      [
        m[0] - 6.5,
        m[1] - 25 + b,
        m[0] + 6.5,
        m[1] - 25 + b,
        m[0] + 5,
        m[1] - 22 + b,
        m[0] - 5,
        m[1] - 22 + b,
      ],
      '#4a3836',
      1.1,
      0.3,
    );
    LS.push(
      [m[0], m[1] - 14, 60, WARM, 0.75, 1],
      [MP[0]![0] + 6, MP[0]![1] - 6, 44, WARM, 0.55, 1],
    );
  },
};

/* ---------- the six regions, blighted, their Wardens small and frost-lit ---------- */

const EDGE = '#737a98';
const MIST = '#b9b6d6';

interface RegionLook {
  element: ElementKey;
  keeper: string;
  /** How far the blighted ground leans to the region's own colour, and the page's dim light. */
  tint: number;
  amb: Amb3;
  /** Where the wide box looks (0 = the top of the picture). */
  focus: number;
  /** Where the traveller stands: [x, y, size, facing]. */
  hero: readonly [number, number, number, number];
  /** Where the Warden stands: [x, y, size, facing]. */
  w: readonly [number, number, number, number];
  /** Their own Hollow: [x, y, size, facing]. */
  own: readonly [number, number, number, number];
  /** Two of their Hollows further off, [x, y, size]. */
  far: readonly (readonly [number, number, number])[];
  /** The lie of the land, painted once over the ground: the shape that makes this place. */
  land?(): void;
  /** Landmarks behind the figures. */
  back(t: number, LS: PlateLight[]): void;
  /** Marks in front of them. */
  front?(t: number, LS: PlateLight[]): void;
  fx?(t: number): void;
}
/** A leaning dead tree (the wind's, or a cliff's). */
function bentTree(x: number, y: number, s: number, lean: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  deadTree(0, 0, s);
  c.restore();
}
/** A pole with a torn pennant streaming to the right. */
function pennant(x: number, y: number, h: number, t: number): void {
  dab(x + 2, y + 1, 7, 2.2, INK, 0.3);
  line([x, y, x + 3, y - h], INK, 3.2, 0, 0.3);
  line([x, y, x + 3, y - h], '#5d5870', 1.5, 0, 0.3);
  const w = Math.sin(t * 3 + x) * 2;
  blob(
    [
      x + 3,
      y - h,
      x + 20,
      y - h + 3 + w,
      x + 38,
      y - h - 1 - w,
      x + 31,
      y - h + 7,
      x + 40,
      y - h + 11 + w,
      x + 22,
      y - h + 12,
      x + 4,
      y - h + 11,
    ],
    '#6f7896',
    1.3,
    0.6,
  );
}
/** A bramble: an arch of thorned cane. */
function bramble(x: number, y: number, w: number, h: number): void {
  const p = [x, y, x + w * 0.2, y - h, x + w * 0.62, y - h * 0.92, x + w, y];
  line(p, INK, 4.2, 1, 0.4);
  line(p, '#4a4a3e', 2.2, 1, 0.4);
  for (let i = 1; i < 7; i++) {
    const u = i / 7;
    const bx = x + w * u;
    const by = y - Math.sin(u * Math.PI) * h * 0.98;
    const d = i % 2 ? -1 : 1;
    line([bx, by, bx + 3 * d, by - 5], INK, 1.3, 0, 0.2);
  }
}
/** A still pool. */
function pool(x: number, y: number, rx: number, ry: number): void {
  blob(el(x, y, rx, ry, 11), '#46566e', 1.5, 1);
  line([x - rx * 0.5, y - 1, x - rx * 0.2, y - 3, x + rx * 0.1, y - 1], '#7388a0', 1.1, 1, 0.4);
  line(
    [x + rx * 0.1, y + ry * 0.4, x + rx * 0.4, y + ry * 0.2, x + rx * 0.66, y + ry * 0.4],
    '#7388a0',
    1.1,
    1,
    0.4,
  );
}
function reedsAt(x: number, y: number, s: number): void {
  placed(x, y, s, 0, 0, reeds);
}
/** A shut sluice gate across a channel. */
function sluiceGate(x: number, y: number): void {
  dab(x, y + 3, 46, 7, INK, 0.3);
  poly([x - 40, y, x - 38, y - 50, x - 30, y - 50, x - 28, y], '#5d5870', 1.6, 0.5);
  poly([x + 28, y, x + 30, y - 50, x + 38, y - 50, x + 40, y], '#5d5870', 1.6, 0.5);
  poly([x - 46, y - 50, x - 44, y - 58, x + 44, y - 58, x + 46, y - 50], '#6a6578', 1.6, 0.5);
  poly([x - 28, y - 2, x - 28, y - 36, x + 28, y - 36, x + 28, y - 2], '#4a4458', 1.6, 0.5);
  for (let i = 0; i < 3; i++)
    line([x - 14 + i * 14, y - 35, x - 14 + i * 14, y - 3], INK, 1, 0, 0.3);
  line([x, y - 58, x, y - 36], INK, 2.4, 0, 0.2);
  ringAt(x, y - 64, 6, '#8a93a8', 2.2);
}
/** A slab of cliff. */
function slab(x: number, y: number, w: number, h: number, col: string): void {
  poly(
    [
      x - w * 0.5,
      y,
      x - w * 0.42,
      y - h * 0.7,
      x - w * 0.1,
      y - h,
      x + w * 0.3,
      y - h * 0.86,
      x + w * 0.5,
      y,
    ],
    col,
    1.7,
    0.8,
  );
  line(
    [x - w * 0.42, y - h * 0.7, x - w * 0.05, y - h * 0.5, x + w * 0.3, y - h * 0.86],
    INK,
    1.1,
    0,
    0.5,
  );
  line([x - w * 0.05, y - h * 0.5, x - w * 0.1, y], INK, 1.1, 0, 0.5);
}
/** A kiln gone cold: a dome with a dark mouth and a fire that gives no warmth. */
function coldKiln(x: number, y: number, s: number, t: number, LS: PlateLight[]): void {
  dab(x + 2, y + 2, 26 * s, 6 * s, INK, 0.3);
  blob(
    [
      x - 22 * s,
      y,
      x - 21 * s,
      y - 20 * s,
      x - 10 * s,
      y - 36 * s,
      x + 10 * s,
      y - 36 * s,
      x + 21 * s,
      y - 20 * s,
      x + 22 * s,
      y,
    ],
    '#5a5068',
    1.7,
    0.6,
  );
  poly(
    [x - 5 * s, y - 36 * s, x - 4 * s, y - 47 * s, x + 4 * s, y - 47 * s, x + 5 * s, y - 36 * s],
    '#4a4458',
    1.4,
    0.4,
  );
  blob(
    [x - 10 * s, y, x - 10 * s, y - 13 * s, x, y - 20 * s, x + 10 * s, y - 13 * s, x + 10 * s, y],
    '#231c28',
    1.5,
    0.4,
  );
  const f = 1 + 0.2 * Math.sin(t * 9 + x);
  flame(x, y - 1, 5 * s, 15 * s * f, FROST_HEX, 0);
  LS.push([x, y - 10 * s, 34 * s, FROST, 0.5, 1]);
}
/** A step of the Cinder Steps: a terrace edge. */
function terrace(x0: number, x1: number, y: number): void {
  poly([x0, y, x0 + 8, y - 12, x1 - 6, y - 12, x1, y], '#5c566c', 1.5, 0.8);
  line([x0 + 8, y - 12, x1 - 6, y - 12], '#7c7690', 1.2, 0, 0.6);
}
/** A pole that carries Warden Glass's wire. */
function pylon(x: number, y: number, h: number): void {
  dab(x + 2, y + 1, 8, 2.4, INK, 0.3);
  line([x, y, x, y - h], INK, 3.6, 0, 0.3);
  line([x, y, x, y - h], '#5d5870', 1.7, 0, 0.3);
  line([x - 9, y - h + 6, x + 9, y - h + 4], INK, 2.6, 0, 0.2);
  blob(el(x, y - h - 3, 3.6, 3.6, 6), '#d9d2c2', 1.2, 0.3);
}
/** A sagging wire of cold light between two points. */
function wire(x0: number, y0: number, x1: number, y1: number, sag: number): void {
  const p = [x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1];
  c.save();
  c.globalAlpha *= 0.85;
  line(p, INK, 2.6, 1, 0.3);
  line(p, FROST_HEX, 1.2, 1, 0.3);
  c.restore();
}
function cloud(x: number, y: number, s: number): void {
  blob(
    [
      x - 60 * s,
      y,
      x - 52 * s,
      y - 16 * s,
      x - 24 * s,
      y - 24 * s,
      x + 6 * s,
      y - 30 * s,
      x + 40 * s,
      y - 20 * s,
      x + 62 * s,
      y - 4 * s,
      x + 30 * s,
      y + 6 * s,
      x - 20 * s,
      y + 8 * s,
    ],
    '#2c2a44',
    1.4,
    1.6,
    '#4d5270',
  );
}

/**
 * Six places, six pictures. Each has its own lie of the land, its own colour under the blight
 * and its own place for the traveller to come in:
 *   the High Draught  a bare ridge, the Warden up on its crest, everything streaming one way
 *   the Greenwake     a gate of thorns with the Warden under it, the traveller on the right
 *   the Low Fens      still water right across the page, a shut dam, the Warden out on a jetty
 *   Shalefall         a pass between two cliffs, the Warden far in behind stone
 *   the Cinder Steps  a stair of terraces climbing left, a cold kiln on every step
 *   Stormfield        a flat field under a great sky, poles and wire running to the Warden
 */
const REGION: Record<string, RegionLook> = {
  highDraught: {
    element: 'wind',
    keeper: 'twigjack',
    tint: 0.34,
    amb: ['#b6c0d8', '#808cb0', '#586286'],
    focus: 0.3,
    hero: [112, 252, 1.12, 1],
    w: [508, 150, 1.3, -1],
    own: [586, 146, 0.62, -1],
    far: [
      [372, 214, 0.5],
      [262, 262, 0.56],
    ],
    land() {
      // Far crags, then the ridge itself: one long bare back climbing to the right.
      poly([300, 96, 340, 44, 372, 58, 410, 20, 452, 60, 476, 50, 520, 96], '#454a66', 1.4, 0.8);
      poly([-10, 100, 30, 60, 62, 72, 100, 40, 150, 100], '#454a66', 1.4, 0.8);
      poly(
        [150, 372, 236, 300, 330, 246, 420, 190, 480, 162, 560, 146, 660, 138, 660, 372],
        '#666c88',
        1.8,
        1,
      );
      line([236, 300, 330, 246, 420, 190, 480, 162, 560, 146, 660, 138], '#8e96b0', 1.6, 0, 0.6);
      for (let i = 0; i < 7; i++) {
        const x = 300 + i * 52;
        const y = 300 - i * 14;
        line([x, y, x + 34, y - 9], '#50556f', 1.4, 0, 0.5);
      }
    },
    back(t) {
      bentTree(60, 170, 1, 0.34);
      bentTree(204, 150, 0.7, 0.3);
      pennant(336, 242, 56, t);
      pennant(432, 184, 50, t);
      pennant(622, 140, 60, t);
      pennant(206, 222, 44, t);
    },
    front() {
      bentTree(24, 306, 1.3, 0.3);
    },
    fx(t) {
      for (let i = 0; i < 11; i++) {
        const x = ((t * 60 + i * 173) % 900) - 130;
        const y = 70 + ((i * 61) % 200);
        c.save();
        c.globalAlpha = 0.36;
        line([x, y, x + 46, y - 6, x + 92, y - 4, x + 128, y - 11], MIST, 1.6, 1, 0.6);
        c.restore();
      }
    },
  },
  greenwake: {
    element: 'leaf',
    keeper: 'tumblemoss',
    tint: 0.36,
    amb: ['#a6b8ae', '#6e8880', '#4a5e5c'],
    focus: 0.46,
    hero: [528, 258, 1.12, -1],
    w: [300, 232, 1.5, 1],
    own: [222, 244, 0.72, 1],
    far: [
      [96, 196, 0.5],
      [420, 178, 0.46],
    ],
    land() {
      // A wall of thorn right across the back, and the bed of flowers it has grown over.
      for (let i = 0; i < 12; i++) {
        const x = -30 + i * 60;
        blob(
          [
            x,
            150,
            x + 10,
            112 - (i % 3) * 10,
            x + 44,
            104 - (i % 2) * 14,
            x + 76,
            118,
            x + 84,
            150,
          ],
          '#35403c',
          1.4,
          0.9,
        );
      }
    },
    back(_t, LS) {
      deadTree(40, 142, 1.1);
      deadTree(180, 128, 0.8);
      deadTree(452, 126, 0.8);
      deadTree(610, 146, 1.1);
      // The gate of thorns: three great canes, one over the other, with the Warden beneath.
      bramble(128, 262, 350, 176);
      bramble(156, 256, 300, 140);
      bramble(96, 250, 180, 96);
      bramble(330, 252, 190, 104);
      // The flowerbed under the thorns. Something small is asleep in it: one warm speck.
      garden(404, 214);
      bramble(360, 226, 96, 40);
      dab(410, 208, 2.2, 2.2, GOLD_HEX, 0.9);
      LS.push([410, 208, 30, WARM, 0.5, 1]);
    },
    front() {
      bramble(-20, 304, 150, 70);
      bramble(580, 316, 110, 50);
      bramble(250, 318, 130, 40);
    },
  },
  lowFens: {
    element: 'water',
    keeper: 'pailican',
    tint: 0.34,
    amb: ['#9aaccc', '#647ea6', '#46587e'],
    focus: 0.5,
    hero: [124, 262, 1.12, 1],
    w: [452, 196, 1.4, -1],
    own: [540, 196, 0.72, -1],
    far: [
      [214, 132, 0.44],
      [590, 272, 0.6],
    ],
    land() {
      // Still water from one edge of the page to the other, held behind a dam.
      blob(
        [-20, 140, 200, 134, 440, 138, 660, 134, 660, 226, 520, 236, 300, 228, 120, 238, -20, 230],
        '#405a74',
        1.6,
        1,
      );
      for (let i = 0; i < 9; i++) {
        const x = 30 + i * 70 + (i % 2) * 18;
        const y = 156 + ((i * 29) % 62);
        line([x, y, x + 22, y - 2, x + 46, y], '#7890aa', 1.1, 1, 0.4);
      }
      // The dam wall.
      poly([-20, 140, -20, 112, 660, 108, 660, 138], '#585468', 1.6, 0.6);
      line([-20, 112, 660, 108], '#7c7890', 1.2, 0, 0.6);
      // The jetty the Warden stands on.
      poly([372, 196, 380, 186, 660, 186, 660, 204, 378, 206], '#6a6474', 1.6, 0.6);
      for (let i = 0; i < 5; i++) line([400 + i * 56, 206, 400 + i * 56, 218], INK, 2.4, 0, 0.3);
    },
    back() {
      sluiceGate(110, 140);
      sluiceGate(330, 138);
      sluiceGate(550, 136);
      reedsAt(40, 236, 1.1);
      reedsAt(250, 232, 1);
      reedsAt(344, 226, 0.9);
    },
    front() {
      reedsAt(30, 316, 1.3);
      reedsAt(238, 300, 1.2);
      reedsAt(468, 290, 1.2);
      deadTree(626, 318, 1.3);
    },
  },
  shalefall: {
    element: 'stone',
    keeper: 'grubble',
    tint: 0.4,
    amb: ['#b4aabc', '#807690', '#5a5070'],
    focus: 0.42,
    hero: [264, 262, 1.12, 1],
    w: [398, 168, 1.1, -1],
    own: [352, 214, 0.8, -1],
    far: [
      [150, 142, 0.46],
      [520, 164, 0.5],
    ],
    land() {
      // Two cliffs and the pass between them. The picture is mostly stone.
      poly(
        [
          -10, 372, -10, 20, 96, 14, 150, 40, 214, 52, 248, 120, 232, 176, 250, 232, 196, 300, 180,
          372,
        ],
        '#5e5a70',
        1.8,
        1,
      );
      poly(
        [
          660, 372, 660, 16, 560, 12, 520, 46, 470, 60, 440, 124, 462, 180, 446, 238, 500, 300, 512,
          372,
        ],
        '#565268',
        1.8,
        1,
      );
      // Ledges and cracks.
      line([-10, 150, 90, 146, 190, 150, 240, 142], '#8a869c', 1.4, 0, 0.6);
      line([452, 172, 520, 170, 600, 174, 660, 170], '#8a869c', 1.4, 0, 0.6);
      line([150, 40, 136, 100, 150, 146], INK, 1.1, 0, 0.5);
      line([90, 146, 78, 220, 96, 300], INK, 1.1, 0, 0.5);
      line([520, 46, 536, 110, 520, 170], INK, 1.1, 0, 0.5);
      line([600, 174, 590, 250, 606, 330], INK, 1.1, 0, 0.5);
      // The far end of the pass, pale and closed.
      poly(
        [248, 120, 300, 84, 350, 96, 400, 78, 440, 124, 440, 136, 248, 136],
        '#77748a',
        1.4,
        0.8,
      );
    },
    back() {
      placed(96, 262, 0.9, 0, 0, () => quarry(0, 0));
      // The shell of stone the Warden stands behind.
      slab(398, 190, 104, 40, '#807c92');
      slab(330, 186, 60, 26, '#75728a');
      for (let i = 0; i < 8; i++) {
        blob(
          el(262 + i * 24 + (i % 3) * 5, 226 + ((i * 37) % 50), 7 + (i % 3) * 2, 4.5, 6),
          '#807c92',
          1.3,
          0.4,
        );
      }
    },
    front() {
      slab(60, 336, 150, 60, '#49465a');
      slab(590, 340, 160, 70, '#49465a');
    },
  },
  cinderSteps: {
    element: 'fire',
    keeper: 'kilnback',
    tint: 0.24,
    amb: ['#bca4b4', '#8a6c8a', '#604a68'],
    focus: 0.36,
    hero: [548, 256, 1.12, -1],
    w: [112, 140, 1.2, 1],
    own: [300, 180, 0.7, 1],
    far: [
      [420, 226, 0.5],
      [224, 126, 0.42],
    ],
    land() {
      // A stair of four terraces climbing to the left, each riser a wall of baked brick.
      const steps = [
        [520, 296],
        [400, 246],
        [280, 196],
        [170, 148],
      ] as const;
      for (const [x1, y] of steps) {
        poly([-20, y, -20, y - 30, x1 - 10, y - 30, x1 + 6, y], '#473c4c', 1.6, 0.8);
        line([-20, y - 30, x1 - 10, y - 30], '#8a7890', 1.4, 0, 0.6);
        for (let x = 10; x < x1 - 20; x += 46) line([x, y - 26, x, y - 4], INK, 1, 0, 0.6);
      }
      for (let i = 0; i < 12; i++) dab(60 + i * 50, 150 + ((i * 43) % 150), 9, 2.6, '#3b3646', 0.5);
    },
    back(t, LS) {
      deadTree(600, 132, 0.9);
      deadTree(470, 110, 0.7);
      // A kiln on every step, and the great one the Warden tends at the top.
      coldKiln(40, 132, 1.2, t, LS);
      coldKiln(196, 164, 0.8, t, LS);
      coldKiln(92, 214, 0.9, t, LS);
      coldKiln(338, 214, 0.8, t, LS);
      coldKiln(210, 264, 1, t, LS);
    },
    front(t, LS) {
      coldKiln(410, 300, 1.2, t, LS);
    },
    fx(t) {
      smoke(40, 78, t, '#8f8aa6');
      smoke(196, 126, t + 1.3, '#8f8aa6');
      smoke(92, 172, t + 2.1, '#8f8aa6');
      smoke(210, 218, t + 0.6, '#8f8aa6');
    },
  },
  stormfield: {
    element: 'spark',
    keeper: 'glimmoth',
    tint: 0.06,
    amb: ['#8e8ec6', '#5c5c9a', '#3c3c72'],
    focus: 0.1,
    hero: [84, 216, 1, 1],
    w: [532, 226, 1.7, -1],
    own: [606, 150, 0.7, -1],
    far: [
      [236, 196, 0.5],
      [372, 214, 0.6],
    ],
    land() {
      // A great sky: the cloud bank fills the top of the page, and the field under it is flat.
      c.save();
      c.fillStyle = '#211f3c';
      c.fillRect(0, 0, 640, 96);
      c.restore();
      poly([-10, 100, -10, 90, 660, 86, 660, 100], '#34304e', 0, 1);
      cloud(60, 74, 1.6);
      cloud(250, 60, 2.1);
      cloud(470, 70, 1.9);
      cloud(620, 52, 1.5);
      cloud(150, 34, 1.4);
      cloud(380, 26, 1.6);
      for (let i = 0; i < 8; i++)
        line([20 + i * 84, 110 + (i % 3) * 3, 70 + i * 84, 110], '#4a4a66', 1.2, 0, 0.4);
    },
    back() {
      line([268, 62, 250, 92, 268, 90, 244, 128], INK, 3.6, 0, 0.3);
      line([268, 62, 250, 92, 268, 90, 244, 128], FROST_HEX, 1.7, 0, 0.3);
      // Poles marching in from far away, each taller than the last, the wire running to the ring.
      pylon(40, 126, 26);
      pylon(128, 140, 38);
      pylon(236, 162, 54);
      pylon(372, 192, 76);
      wire(40, 100, 128, 102, 4);
      wire(128, 102, 236, 108, 7);
      wire(236, 108, 372, 116, 10);
      wire(372, 116, 499, 165, 16);
      wire(499, 165, 606, 118, 10);
    },
    front() {
      pylon(628, 300, 150);
    },
    fx(t) {
      for (let i = 0; i < 5; i++) {
        const s = Math.sin(t * 9 + i * 1.9);
        if (s > 0.2) spark4(90 + i * 104, 100 + ((i * 37) % 24), 2 + s * 3, FROST_HEX);
      }
    },
  },
};

function regionPlate(id: string): StoryPlateSpec {
  const L = REGION[id]!;
  const pal: GroundPalette = tintPalette(BLIGHT, EL[L.element], L.tint);
  const w = warden(L.element);
  const own = companion(L.keeper);
  const [hx, hy, hs, hd] = L.hero;
  return {
    amb: L.amb,
    vig: 0.7,
    t: 1.3,
    focus: L.focus,
    paint(W, H) {
      ground(W, H, pal);
      L.land?.();
    },
    draw(t, LS) {
      L.back(t, LS);
      // Two of the Warden's Hollows in the distance, the Warden and their own Hollow nearer.
      for (let i = 0; i < L.far.length; i++) {
        const [x, y, k] = L.far[i]!;
        put(hollow, x, y, k, i ? -1 : 1, t, { ph: 2 + i * 2 });
        frostHeart(LS, x, y, k, 0.5);
      }
      const [wx, wy, ws, wd] = L.w;
      const [ox, oy, os, od] = L.own;
      put(own, ox, oy, os, od, t, { ph: 1 });
      put(w, wx, wy, ws, wd, t, {});
      LS.push(
        [wx + wd * 19 * ws, wy - 36 * ws, 40 * ws, FROST, 0.8, 1],
        [wx, wy, 62 * ws, FROST, 0.34, 0.42],
        [ox, oy - 42 * os, 60 * os, FROST, 0.55, 1],
      );
      // The traveller comes in small, with the only warm light here.
      warmGround(hx, hy, 104 * (hs / 1.12));
      bands(hx, hy, t, [1, 1, 1, 0]);
      put(hero, hx, hy, hs, hd, t, {});
      lanternLight(LS, hx, hy, hs, hd, 1, EMBER);
      L.front?.(t, LS);
    },
    fx(t) {
      L.fx?.(t);
      motes(hx, hy, t, 6);
      blightAir(t, 0, 640, 12);
    },
  };
}

/* ---------- where the story turns ---------- */

/** A Warden kneeling beside their own stilled Hollow. */
function wardenAndHollowPlate(region: string): StoryPlateSpec {
  const L = REGION[region]!;
  const pal = tintPalette(BLIGHT, EL[L.element], 0.1);
  const w = warden(L.element);
  const own = companion(L.keeper);
  return {
    amb: AMB_BLIGHT,
    vig: 0.72,
    t: 2.1,
    focus: 0.7,
    paint: (W, H) => ground(W, H, pal),
    draw(t, LS) {
      deadTree(84, 150, 1);
      deadTree(236, 120, 0.7);
      deadTree(520, 124, 0.66);
      deadTree(604, 166, 1.1);
      if (region === 'lowFens') {
        pool(470, 176, 80, 15);
        reedsAt(396, 180, 1);
        reedsAt(566, 186, 1.1);
      } else if (region === 'shalefall') {
        slab(500, 176, 150, 86, '#5b586e');
        slab(130, 190, 110, 56, '#676478');
      }
      // The Hollow lies still, its cold light out. The Warden has let the ring fall.
      warmGround(170, 302, 150, 0.55);
      warmGround(350, 298, 130, 0.4);
      put(own, 410, 296, 1.05, -1, t, { broken: 1 });
      put(w, 300, 296, 2.1, 1, t, { broken: 1 });
      // The traveller stands back and holds the lantern over them: the only light left.
      put(hero, 150, 300, 1.3, 1, t, {});
      lanternLight(LS, 150, 300, 1.3, 1, 1, EMBER);
      LS.push([338, 262, 120, EMBER, 0.55, 0.7], [352, 296, 150, EMBER, 0.35, 0.4]);
      deadTree(618, 330, 1.5);
      deadTree(22, 326, 1.35);
    },
    fx(t) {
      motes(150, 300, t, 6);
      // The ember that was in the ring, loose again and warm.
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.2 + i / 3) % 1;
        const x = 344 + Math.sin(u * 7 + i) * 8;
        const y = 286 - u * 70;
        dab(x, y, 6, 6, GOLD_HEX, 0.22 * (1 - u));
        dab(x, y, 2.2, 2.2, '#fff0bf', 1 - u * 0.7);
      }
      blightAir(t, 0, 640, 10);
    },
  };
}

/** A Hollow warming as the cracked ring is held out to it. */
const ringReturnedPlate: StoryPlateSpec = {
  amb: AMB_BLIGHT,
  vig: 0.7,
  t: 1.6,
  focus: 0.7,
  paint: (W, H) => ground(W, H, tintPalette(BLIGHT, EL.fire, 0.1)),
  draw(t, LS) {
    deadTree(60, 152, 0.95);
    terrace(250, 520, 130);
    terrace(440, 660, 112);
    coldKiln(362, 118, 0.8, t, LS);
    coldKiln(548, 100, 0.7, t, LS);
    deadTree(210, 126, 0.66);
    // Ashmother, a step behind her old friend, watching.
    put(warden('fire'), 540, 268, 1.7, -1, t, { broken: 1 });
    // The lantern set down so both hands are free.
    warmGround(180, 304, 130, 0.5);
    warmGround(400, 306, 190, 0.6);
    placed(150, 302, 1.5, 0, 0, lanternProp);
    put(hero, 226, 300, 1.5, 1, t, { noLantern: 1, offer: 1 });
    put(companion('kilnback'), 408, 304, 0.98, -1, t, { warm: 1, ph: 1 });
    // The ring in your hand, held out: cracked, and already gold.
    ringAt(270, 268, 10, GOLD_HEX, 3.4);
    line([264, 259, 270, 266, 267, 272], INK, 1.3, 0, 0.2);
    LS.push(
      [270, 268, 76, EMBER, 0.95, 1],
      [150, 290, 60, EMBER, 0.85, 1],
      [190, 302, 120, EMBER, 0.55, 0.44],
      [404, 262, 120, EMBER, 0.95, 1],
      [404, 302, 170, EMBER, 0.6, 0.42],
    );
    deadTree(622, 334, 1.5);
  },
  fx(t) {
    for (let i = 0; i < 7; i++) {
      const u = (t * 0.35 + i * 0.29) % 1;
      const x = 280 + u * 110 + Math.sin(u * 9 + i) * 5;
      const y = 266 - Math.sin(u * Math.PI) * 22 - i * 2;
      dab(x, y, 5, 5, GOLD_HEX, 0.2 * (1 - u));
      dab(x, y, 1.8, 1.8, '#fff0bf', 1 - u * 0.6);
    }
    smoke(362, 80, t, '#8f8aa6');
    blightAir(t, 0, 640, 9);
  },
};

/** The mending bench by the forge at night, lamps lit, Glimmoth above. */
const NIGHT_HEARTH: GroundPalette = {
  ...DUSK,
  sky: ['#262546', '#4a4470', '#8d6f92'],
  hill: '#5a5078',
  wood: '#465446',
};
const mendingBenchPlate: StoryPlateSpec = {
  amb: AMB_NIGHT,
  vig: 0.6,
  t: 1.1,
  focus: 0.74,
  paint: (W, H) => ground(W, H, NIGHT_HEARTH, HEARTH_PATHS, HEARTH_CLEARING),
  draw(t, LS) {
    const fl = 0.9 + 0.07 * Math.sin(t * 11);
    const mh = 84 + Math.sin(t * 3) * 3;
    hut();
    tree(150, 104, 0.95, '#5f7a4e', '#7f9a60');
    tree(252, 94, 0.75, '#b0763f', '#cf9a55');
    tree(505, 100, 0.85, '#5f7a4e', '#7f9a60');
    tree(606, 132, 1.05, '#6a8052', '#8aa063');
    hearth(t);
    tree(60, 190, 1.12, '#56704a', '#738f58');
    forge(t);
    lamp(236, 250);
    lamp(470, 316);
    lamp(96, 300);
    put(hero, 226, 300, 1.3, 1, t, {});
    placed(376, 304, 1.9, 0, 0, mendingBench);
    put(moth, 372, 300, 1.3, 1, t, { hop: mh });
    put(kiln, 500, 268, 1.15, -1, t, {});
    tree(628, 356, 1.35, '#4f6945', '#6c8752');
    lanternLight(LS, 226, 300, 1.3);
    LS.push(
      [557, 202, 150, '255,200,130', 0.95 * fl, 1],
      [540, 262, 150, '255,186,110', 0.6 * fl, 0.42],
      [495, 240, 50, '255,176,96', 0.75 * fl, 1],
      [331, 112, 62, '255,224,165', 0.7, 1],
      [428, 99, 24, WARM, 0.8, 1],
      [236, 216, 62, WARM, 0.85, 1],
      [470, 282, 66, WARM, 0.85, 1],
      [96, 266, 70, WARM, 0.85, 1],
      [372, 300 - mh - 26, 64, '255,226,140', 0.9, 1],
      [376, 262, 90, '255,226,150', 0.6, 1],
      [376, 304, 150, '255,210,145', 0.45, 0.42],
    );
  },
  fx(t) {
    smoke(402, 158, t);
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.6 + i * 0.23) % 1;
      dab(558 + Math.sin(i * 3 + ph * 4) * 8, 186 - ph * 46, 1.3, 1.3, '#ffcf8a', (1 - ph) * 0.9);
    }
    // Glimmoth's light falling on the bench.
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.5 + i / 6) % 1;
      dab(352 + i * 9, 222 + u * 44, 1.4, 1.4, '#fff0bf', (1 - u) * 0.9);
    }
    fireflies(t, 9);
  },
};

/* ---------- the Ringworks and the endings ---------- */

const RINGWORKS: GroundPalette = tintPalette(BLIGHT, '#2a1f4a', 0.35);
const RING_ORDER: readonly ElementKey[] = ['wind', 'leaf', 'water', 'stone', 'fire', 'spark'];

/** The Ringwright's forge: a dark crown of a building with a mouth that gives no heat. */
function coldForge(x: number, y: number, s: number, t: number, lit: boolean): void {
  const f = (k: number) => 1 + 0.2 * Math.sin(t * 9 + k) + 0.1 * Math.sin(t * 17 + k * 2);
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  dab(0, 3, 74, 12, INK, 0.36);
  poly(
    [
      -62, 0, -56, -64, -40, -44, -30, -112, -14, -70, 0, -150, 14, -70, 30, -112, 40, -44, 56, -64,
      62, 0,
    ],
    '#262030',
    1.8,
    0.7,
    EDGE,
  );
  line([-44, -6, -40, -40], '#4d5270', 1.2, 0, 0.4);
  line([42, -6, 40, -40], '#4d5270', 1.2, 0, 0.4);
  line([-22, -64, -16, -30], '#4d5270', 1.2, 0, 0.4);
  line([20, -64, 16, -30], '#4d5270', 1.2, 0, 0.4);
  blob(
    [-24, 2, -24, -30, -12, -48, 0, -53, 12, -48, 24, -30, 24, 2, 0, 4],
    '#120e18',
    1.8,
    0.5,
    EDGE,
  );
  if (lit) {
    dab(0, -6, 17, 5, FROST_HEX, 0.9);
    flame(-10, -4, 5, 18 * f(1), '#9adfd6', 1);
    flame(10, -4, 5, 16 * f(2), '#9adfd6', 1);
    flame(0, -3, 8, 30 * f(3), FROST_HEX, 1);
    flame(0, -3, 4, 16 * f(4), '#eafffb', 0);
  }
  c.restore();
}

/** The Ringworks: a cold forge at the end of the road, six rings turned warm behind. */
const ringworksPlate: StoryPlateSpec = {
  amb: AMB_BLIGHT,
  vig: 0.74,
  t: 1.2,
  focus: 0.5,
  paint: (W, H) =>
    ground(
      W,
      H,
      RINGWORKS,
      [[-20, 290, 110, 280, 240, 268, 360, 250, 452, 240]],
      [[468, 240, 70, 20]],
    ),
  draw(t, LS) {
    deadTree(596, 152, 1.05);
    deadTree(352, 122, 0.6);
    // Six posts along the road behind you, each ring warm now.
    for (let i = 0; i < 6; i++) {
      const x = 30 + i * 37;
      const y = 236 - i * 12 + (i % 2) * 22;
      const s = 0.74 + i * 0.05;
      warmGround(x, y, 44 * s, 0.5);
      dab(x + 2, y + 1, 7 * s, 2.4 * s, INK, 0.3);
      line([x, y, x, y - 34 * s], INK, 3.2 * s, 0, 0.2);
      line([x, y, x, y - 34 * s], '#5d5870', 1.5 * s, 0, 0.2);
      ringAt(x, y - 44 * s + Math.sin(t * 1.4 + i) * 1.2, 9 * s, EL[RING_ORDER[i]!], 3.2 * s);
      LS.push([x, y - 44 * s, 40 * s, EMBER, 0.8, 1], [x, y, 50 * s, EMBER, 0.5, 0.42]);
    }
    coldForge(468, 238, 0.9, t, true);
    ringAt(468, 86, 12, FROST_HEX, 3.4);
    put(hollow, 566, 252, 0.8, -1, t, { ph: 2 });
    frostHeart(LS, 566, 252, 0.8);
    put(hollow, 376, 218, 0.6, 1, t, { ph: 4 });
    frostHeart(LS, 376, 218, 0.6, 0.5);
    warmGround(290, 262, 110, 0.55);
    bands(290, 262, t, [1, 1, 1, 1]);
    put(hero, 290, 262, 1.12, 1, t, {});
    lanternLight(LS, 290, 262, 1.12, 1, 1, EMBER);
    deadTree(622, 310, 1.5);
    deadTree(18, 314, 1.3);
    LS.push(
      [468, 228, 100, FROST, 0.9, 1],
      [468, 242, 140, FROST, 0.45, 0.4],
      [468, 86, 44, FROST, 0.7, 1],
    );
  },
  fx(t) {
    motes(290, 262, t, 7);
    blightAir(t, 0, 640, 14);
  },
};

/** The six rings, broken, lying where they fell. */
function fallenRings(): void {
  const at = [
    [404, 316],
    [436, 304],
    [474, 318],
    [540, 312],
    [574, 318],
    [604, 300],
  ] as const;
  for (let i = 0; i < 6; i++) ringDown(at[i]![0], at[i]![1], 8, '#9aa3b4');
}

/** The last page: the ember held out, the old Hollow waiting, the Ringwright on his knees. */
const lastPagePlate: StoryPlateSpec = {
  amb: AMB_BLIGHT,
  vig: 0.74,
  t: 1.5,
  focus: 0.72,
  paint: (W, H) => ground(W, H, RINGWORKS),
  draw(t, LS) {
    deadTree(70, 150, 1);
    deadTree(590, 160, 1.1);
    coldForge(330, 170, 0.62, t, false);
    fallenRings();
    warmGround(180, 304, 150, 0.6);
    put(wright, 506, 302, 1.2, -1, t, { broken: 1, sy: 0.74 });
    placed(118, 304, 1.5, 0, 0, lanternProp);
    put(hero, 196, 302, 1.5, 1, t, { noLantern: 1, offer: 1 });
    put(hollow, 352, 306, 1.34, -1, t, { ph: 1 });
    // The ember in your hand.
    dab(232, 276, 9, 9, GOLD_HEX, 0.3);
    dab(232, 276, 4, 4, '#fff0bf', 1);
    spark4(232, 276, 7, '#ffe9b0');
    LS.push(
      [232, 276, 90, EMBER, 1, 1],
      [118, 292, 56, EMBER, 0.8, 1],
      [176, 304, 130, EMBER, 0.55, 0.44],
      [352, 306 - 50 * 1.34, 70, FROST, 0.75, 1],
      [352, 304, 100, FROST, 0.26, 0.4],
    );
    deadTree(626, 336, 1.5);
  },
  fx(t) {
    for (let i = 0; i < 5; i++) {
      const u = (t * 0.4 + i * 0.31) % 1;
      dab(232 + Math.cos(i * 2.3) * (8 + u * 16), 274 - u * 26, 1.4, 1.4, '#ffe09a', (1 - u) * 0.9);
    }
    blightAir(t, 0, 640, 10);
  },
};

/** The warm ending: the Hollow awake and warm, the Ringwright beside it. */
const DAWN: GroundPalette = {
  ...tintPalette(BLIGHT, '#e9ab82', 0.3),
  sky: ['#4a4470', '#8d6f92', '#e9ab82'],
};
const AMB_DAWN: Amb3 = ['#cfc3d8', '#a898b8', '#8a7a9e'];
const endingWakePlate: StoryPlateSpec = {
  amb: AMB_DAWN,
  vig: 0.55,
  t: 1.5,
  focus: 0.72,
  paint: (W, H) => ground(W, H, DAWN),
  draw(t, LS) {
    deadTree(70, 150, 1);
    deadTree(590, 160, 1.1);
    coldForge(330, 170, 0.62, t, false);
    fallenRings();
    warmGround(170, 304, 150, 0.5);
    warmGround(390, 306, 260, 0.75);
    bands(170, 302, t, [1, 1, 1, 1]);
    put(hero, 170, 302, 1.5, 1, t, {});
    put(wright, 486, 300, 1.2, 1, t, { broken: 1, sy: 0.74 });
    put(hollow, 372, 306, 1.34, -1, t, { warm: 1, ph: 1 });
    lanternLight(LS, 170, 302, 1.5, 1, 1, EMBER);
    LS.push(
      [372, 306 - 50 * 1.34, 150, EMBER, 1, 1],
      [390, 304, 230, EMBER, 0.7, 0.42],
      [372, 306 - 86 * 1.34, 50, '255,226,170', 0.6, 1],
      [486, 250, 70, EMBER, 0.6, 1],
    );
    deadTree(626, 336, 1.5);
  },
  fx(t) {
    motes(170, 302, t, 6);
    for (let i = 0; i < 12; i++) {
      const u = (t * 0.3 + i * 0.27) % 1;
      const a = i * 2.4;
      const x = 372 + Math.cos(a) * (20 + u * 70);
      const y = 240 + Math.sin(a) * (10 + u * 26) - u * 40;
      dab(x, y, 5, 5, GOLD_HEX, 0.2 * (1 - u));
      dab(x, y, 1.7, 1.7, '#fff0bf', 1 - u * 0.7);
    }
    heart(334, 196, 5, 0.9);
  },
};

/** The warm ending: the valley at night, hearthstones lighting one by one. */
const VALLEY: GroundPalette = {
  ...DUSK,
  sky: ['#1f1d38', '#3a3560', '#6a5a86'],
  hill: '#4a4268',
  wood: '#3d4a44',
  g: ['#7f8c66', '#66754f'],
};
/** [x, y, size, lit 0..1] of each small hearthstone, far to near. */
const VALLEY_HEARTHS: readonly (readonly [number, number, number, number])[] = [
  [96, 132, 0.24, 0],
  [226, 122, 0.22, 0.35],
  [372, 128, 0.24, 0.6],
  [520, 124, 0.23, 0],
  [600, 160, 0.3, 0.8],
  [150, 186, 0.36, 0.9],
  [318, 196, 0.4, 1],
  [470, 214, 0.46, 1],
  [214, 268, 0.6, 1],
];
const endingValleyPlate: StoryPlateSpec = {
  amb: AMB_NIGHT,
  vig: 0.6,
  t: 2,
  focus: 0.5,
  paint: (W, H) =>
    ground(W, H, VALLEY, [
      [214, 380, 232, 300, 300, 232, 330, 196, 380, 150, 372, 124],
      [300, 232, 420, 232, 470, 214, 560, 180, 600, 160],
      [330, 196, 240, 190, 150, 186, 110, 150, 96, 132],
    ]),
  draw(t, LS) {
    tree(40, 150, 0.6, '#4f6945', '#6c8752');
    tree(290, 120, 0.42, '#56704a', '#738f58');
    tree(448, 126, 0.46, '#4f6945', '#6c8752');
    tree(566, 228, 0.8, '#56704a', '#738f58');
    tree(60, 250, 0.9, '#4f6945', '#6c8752');
    for (let i = 0; i < VALLEY_HEARTHS.length; i++) {
      const [x, y, s, lit] = VALLEY_HEARTHS[i]!;
      placed(x + 62 * s, y - 6 * s, s * 0.9, 420, 112, hut);
      placed(x, y, s, 331, 154, () => hearth(t + i, lit === 0));
      if (lit > 0) {
        const fl = 0.9 + 0.1 * Math.sin(t * 5 + i * 2);
        LS.push(
          [x, y - 44 * s, 150 * s + 14, '255,224,165', 0.9 * lit * fl, 1],
          [x + 10 * s, y + 6 * s, 220 * s, '255,206,140', 0.55 * lit, 0.42],
        );
        // A Hollow come in from the dark, sitting by the fire, warm again.
        if (s > 0.3) {
          put(hollow, x - 60 * s, y + 16 * s, 0.9 * s, 1, t, { warm: 1, ph: i, sy: 0.86 });
          LS.push([x - 60 * s, y + 16 * s - 44 * s, 40 * s + 8, WARM, 0.6, 1]);
        }
      }
    }
    // The nearest hearth has its mending bench out.
    placed(292, 286, 0.8, 0, 0, mendingBench);
    tree(600, 340, 1.25, '#4f6945', '#6c8752');
    tree(10, 350, 1.2, '#4f6945', '#6c8752');
  },
  fx(t) {
    for (let i = 0; i < VALLEY_HEARTHS.length; i++) {
      const [x, y, s, lit] = VALLEY_HEARTHS[i]!;
      if (lit <= 0) continue;
      for (let k = 0; k < 3; k++) {
        const u = (t * 0.3 + k / 3 + i * 0.17) % 1;
        dab(
          x + Math.sin(u * 6 + i) * 6 * s,
          y - (86 + u * 70) * s,
          1.3,
          1.3,
          '#ffe09a',
          (1 - u) * 0.9,
        );
      }
    }
    fireflies(t, 9);
  },
};

/** Home again: your hearth, six keepers, the traveller coming up the road. */
const homeAgainPlate: StoryPlateSpec = {
  amb: AMB_DUSK,
  vig: 0.5,
  W: HEARTH_W,
  t: 1.3,
  focus: 0.95,
  paint: (W, H) =>
    ground(
      W,
      H,
      { ...DUSK, flowers: 1, n: 110 },
      shifted([...HEARTH_PATHS, WORK_PATH_WIDE], HEARTH_DX),
      shiftedClearings(HEARTH_CLEARING, HEARTH_DX),
    ),
  draw(t, LS) {
    const fl = 0.9 + 0.07 * Math.sin(t * 11);
    const mh = 38 + Math.sin(t * 3) * 3;
    hut();
    tree(-34, 132, 0.95, '#6a8052', '#8aa063');
    tree(150, 104, 0.95, '#5f7a4e', '#7f9a60');
    tree(252, 94, 0.75, '#b0763f', '#cf9a55');
    tree(505, 100, 0.85, '#5f7a4e', '#7f9a60');
    tree(606, 132, 1.05, '#6a8052', '#8aa063');
    tree(684, 170, 1.05, '#5f7a4e', '#7f9a60');
    hearth(t);
    tree(30, 176, 1.05, '#56704a', '#738f58');
    quarry(104, 214);
    dynamo(238, 196, t);
    garden(128, 268);
    forge(t);
    lamp(384, 236);
    lamp(60, 300);
    lamp(452, 326);
    put(grub, 168, 220, 0.95, 1, t, { happy: 1, hop: hp(t, 1.3, 0.3, 5) });
    put(moth, 280, 204, 0.95, 1, t, { hop: mh });
    put(pail, 214, 262, 1, 1, t, { happy: 1 });
    put(kiln, 430, 262, 1.15, -1, t, {});
    put(moss, 236, 308, 1, 1, t, { happy: 1, hop: hp(t, 0.75, 0, 7) });
    put(twig, 372, 302, 1.1, -1, t, { happy: 1, hop: hp(t, 1.4, 1, 8) });
    // The traveller, coming up the road to all of them.
    bands(302, 330, t, [1, 1, 1, 1]);
    put(hero, 302, 330, 1.12, 1, t, { walk: 1, step: 0.2 });
    tree(668, 356, 1.3, '#4f6945', '#6c8752');
    tree(-38, 352, 1.25, '#4f6945', '#6c8752');
    lanternLight(LS, 302, 330, 1.12);
    LS.push(
      [557, 202, 150, '255,200,130', 0.95 * fl, 1],
      [540, 262, 150, '255,186,110', 0.6 * fl, 0.42],
      [425, 234, 50, '255,176,96', 0.75 * fl, 1],
      [331, 112, 78, '255,224,165', 0.85, 1],
      [331, 156, 90, WARM, 0.45, 0.4],
      [428, 99, 24, WARM, 0.8, 1],
      [384, 202, 60, WARM, 0.8, 1],
      [60, 266, 64, WARM, 0.8, 1],
      [452, 292, 64, WARM, 0.8, 1],
      [238, 133, 46, '255,236,170', 0.7, 1],
      [278, 204 - mh - 8, 34, '255,226,140', 0.7, 1],
      [250, 280, 200, '255,206,140', 0.25, 0.5],
    );
  },
  fx(t) {
    smoke(402, 158, t);
    motes(302, 330, t, 7);
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.6 + i * 0.23) % 1;
      dab(558 + Math.sin(i * 3 + ph * 4) * 8, 186 - ph * 46, 1.3, 1.3, '#ffcf8a', (1 - ph) * 0.9);
    }
    heart(236, 262, 4.5, 0.9);
    heart(376, 238, 4.5, 0.9);
    heart(170, 176, 4, 0.8);
    fireflies(t, 10, -10, 72);
  },
};

/** The cold ending: the traveller alone, the lantern frost, seven rings. */
const endingColdPlate: StoryPlateSpec = {
  amb: ['#8486b4', '#55578a', '#383a62'],
  vig: 0.82,
  t: 1,
  focus: 0.66,
  paint: (W, H) => ground(W, H, RINGWORKS),
  draw(t, LS) {
    deadTree(78, 152, 1);
    deadTree(232, 120, 0.7);
    deadTree(446, 118, 0.62);
    deadTree(580, 158, 1.1);
    // Seven rings held over you on cold chains, the way he wore his six.
    const X = 320;
    const Y = 298;
    const S = 1.6;
    const tipX = X + 27.5 * S;
    const tipY = Y - 46 * S;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1.1 + i * 0.1334);
      const x = X + Math.cos(a) * 176;
      const y = 232 + Math.sin(a) * 118 + Math.sin(t * 1.3 + i) * 3;
      c.save();
      c.setLineDash([3, 5]);
      line([tipX, tipY, x, y], '#4d5270', 1.2, 0, 0.2);
      c.setLineDash([]);
      c.restore();
      const seventh = i === 3;
      ringAt(x, y, seventh ? 18 : 14, seventh ? FROST_HEX : '#8fb8c4', seventh ? 4.2 : 3.4, 0.9);
      LS.push([x, y, seventh ? 52 : 34, FROST, seventh ? 0.75 : 0.42, 1]);
    }
    put(hero, X, Y, S, 1, t, { cold: 1 });
    LS.push([tipX, Y - 40 * S, 96, FROST, 0.95, 1], [X + 4, Y + 2, 150, FROST, 0.5, 0.44]);
    deadTree(40, 322, 1.5);
    deadTree(606, 326, 1.6);
  },
  fx: (t) => blightAir(t, 0, 640, 18),
};

/** Every story plate, by the id the story pages use. */
export const STORY_PLATES: Readonly<Record<string, StoryPlateSpec>> = {
  ringwright: ringwrightPlate,
  hollow: hollowPlate,
  hearthDusk: hearthDuskPlate,
  hearthAtWork: hearthAtWorkPlate,
  road: roadPlate,
  'region.highDraught': regionPlate('highDraught'),
  'region.greenwake': regionPlate('greenwake'),
  'region.lowFens': regionPlate('lowFens'),
  'region.shalefall': regionPlate('shalefall'),
  'region.cinderSteps': regionPlate('cinderSteps'),
  'region.stormfield': regionPlate('stormfield'),
  wardenAndHollow: wardenAndHollowPlate('lowFens'),
  // The same picture for each Warden it can be about, should a page want its own.
  'wardenAndHollow.lowFens': wardenAndHollowPlate('lowFens'),
  'wardenAndHollow.shalefall': wardenAndHollowPlate('shalefall'),
  ringReturned: ringReturnedPlate,
  mendingBench: mendingBenchPlate,
  ringworks: ringworksPlate,
  lastPage: lastPagePlate,
  endingWake: endingWakePlate,
  endingValley: endingValleyPlate,
  homeAgain: homeAgainPlate,
  endingCold: endingColdPlate,
};

/** Every id `storyPlate` can paint. */
export function storyPlateIds(): string[] {
  return Object.keys(STORY_PLATES);
}
/** A painter kept for the type checker: the plates use these through `put`. */
export type { Painter };
