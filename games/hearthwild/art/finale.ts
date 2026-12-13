/**
 * The last picture (ending-r8): this player's own hearth at first light, painted from the save.
 * Not a stock plate: the keepers that stand in it are the ones brought home, the buildings are
 * the ones raised (their kinds, their number, the side of the hearthstone they stand on), and
 * a far hearthstone burns on the hills for every region freed, with its Warden come down the
 * road carrying a lantern of their own. Warm light only: nothing in this picture is frost.
 *
 * Painted once with the plate renderer (`renderSpec`), so it costs nothing per frame; the
 * flourish over it (light rolling out, embers) is CSS in the ending scene.
 */
import { FINALE_BUILDING_ROOM, type FinaleCast } from '../content/ending';
import type { KeeperId, RegionId } from '../rules/types';
import {
  blob,
  c,
  dab,
  type ElementKey,
  el,
  hp,
  INK,
  line,
  type Painter,
  type PaintOpts,
  put,
  ring,
} from './ink';
import {
  type Amb3,
  GOLD,
  ground,
  type PlateLight,
  type PlateSpec,
  renderSpec,
} from './painters/backdrops';
import { grub, hero, kiln, moss, moth, pail, twig } from './painters/characters';
import { hearth, lanternProp, PROP_PAINTERS, tree } from './painters/props';

const WARM = '255,214,150';
const LAMP = '255,220,160';
const GOLD_HEX = '#ffd983';
/** First light: warmer and brighter than dusk, dark enough that every fire still shows. */
const AMB_FIRST_LIGHT: Amb3 = ['#f3e2d0', '#d8bfae', '#a8929c'];

/** Where the hearthstone stands (the artifact paints it at fixed plate coordinates). */
const HX = 331;
const HY = 154;

/** The six far hearthstones, in road order: x, y, size. */
const FAR: readonly (readonly [number, number, number])[] = [
  [52, 136, 0.22],
  [140, 122, 0.2],
  [226, 130, 0.21],
  [436, 128, 0.21],
  [524, 120, 0.2],
  [610, 136, 0.22],
];
const ROADS: readonly (readonly number[])[] = [
  [322, 372, 326, 312, 330, 262, 334, 206, HX, 160],
  [332, 204, 280, 178, 226, 138, 140, 128, 52, 140],
  [332, 204, 384, 176, 436, 136, 524, 126, 610, 140],
];

/** Building places on one side: distance from the hearthstone, ground line, size. */
export const FINALE_SLOTS: readonly (readonly [number, number, number])[] = [
  // The middle row fills first, then the front, then the back.
  [152, 256, 0.72],
  [210, 258, 0.72],
  [266, 254, 0.72],
  [316, 260, 0.72],
  [158, 320, 0.84],
  [228, 324, 0.84],
  [296, 318, 0.84],
  [160, 204, 0.6],
  [212, 206, 0.6],
  [264, 202, 0.6],
  [314, 206, 0.6],
];

interface KeeperSpot {
  paint: Painter;
  x: number;
  y: number;
  s: number;
  dir: 1 | -1;
  o: PaintOpts;
}
const KEEPER_SPOTS: Record<KeeperId, KeeperSpot> = {
  twigjack: { paint: twig, x: 284, y: 326, s: 1, dir: 1, o: { happy: 1 } },
  tumblemoss: { paint: moss, x: 246, y: 304, s: 0.95, dir: 1, o: { happy: 1 } },
  pailican: { paint: pail, x: 384, y: 242, s: 0.9, dir: -1, o: { happy: 1 } },
  grubble: { paint: grub, x: 380, y: 326, s: 0.9, dir: -1, o: { happy: 1 } },
  kilnback: { paint: kiln, x: 420, y: 298, s: 1.02, dir: -1, o: {} },
  glimmoth: { paint: moth, x: 232, y: 262, s: 0.9, dir: 1, o: { hop: 30 } },
};

/** Each region's Warden, by the element of their cloak. */
const WARDEN_OF: Record<RegionId, ElementKey> = {
  highDraught: 'wind',
  greenwake: 'leaf',
  lowFens: 'water',
  shalefall: 'stone',
  cinderSteps: 'fire',
  stormfield: 'spark',
};
const CLOAK: Record<ElementKey, readonly [string, string, string]> = {
  wind: ['#5d7a78', '#45605f', '#a9c7b8'],
  leaf: ['#4f6040', '#3a4a30', '#7d9a4e'],
  water: ['#3e6272', '#2d4a58', '#7fb6c8'],
  stone: ['#6a6470', '#504b58', '#b0aab8'],
  fire: ['#6a4040', '#4e2e30', '#d9623a'],
  spark: ['#5a5278', '#433c5c', '#e8c14a'],
};
/** Where the freed Wardens stand: an arc either side of the hearthstone. */
const WARDEN_SPOTS: readonly (readonly [number, number, 1 | -1])[] = [
  [292, 180, 1],
  [372, 180, -1],
  [264, 188, 1],
  [400, 188, -1],
  [236, 198, 1],
  [428, 198, -1],
];

/**
 * A Warden with the ring gone: the same cloak, a warm face, and a small gold lantern where the
 * cold ring was. Origin at the feet, facing right.
 */
function freedWarden(k: ElementKey): Painter {
  const [cloak, shade, trim] = CLOAK[k];
  return (t) => {
    const b = Math.sin(t * 1.7) * 0.8;
    dab(0, 1, 14, 4.2, INK, 0.36);
    blob(el(-5, 0, 4.6, 3, 6), '#2a2433', 1.3, 0.3);
    blob(el(5, 0, 4.6, 3, 6), '#2a2433', 1.3, 0.3);
    blob(
      [-12, -1, -15, -14, -10, -29 + b, 0, -32 + b, 10, -29 + b, 15, -14, 12, -1, 0, 1.5],
      cloak,
      1.7,
      0.5,
    );
    dab(7, -13, 4.2, 11, shade, 0.6, 0.15);
    line([-12, -3, 0, -0.5, 12, -3], trim, 1.6, 1, 0.3);
    // The arm, and the lantern hanging from the hand.
    line([9, -25 + b, 15, -24 + b, 18, -20 + b], INK, 4.4, 1, 0.2);
    line([9, -25 + b, 15, -24 + b, 18, -20 + b], cloak, 2.4, 1, 0.2);
    blob(el(18, -19 + b, 3, 2.8, 6), '#f0d2b0', 1.1, 0.3);
    c.save();
    c.translate(18, 0 + b);
    lanternProp();
    c.restore();
    blob([-8, -27 + b, 0, -23.5 + b, 8, -27 + b, 6, -30.5 + b, -6, -30.5 + b], trim, 1.3, 0.4);
    blob(el(0, -36 + b, 8, 7.5, 9), '#f0d2b0', 1.5, 0.35);
    blob(
      [-8.4, -37 + b, -6, -44 + b, 0, -46 + b, 6, -44 + b, 8.4, -37 + b, 0, -41 + b],
      shade,
      1.3,
      0.3,
    );
    // Eyes closed in a smile.
    line([-4.6, -35 + b, -3, -36.4 + b, -1.4, -35 + b], INK, 1, 1, 0.1);
    line([1.6, -35 + b, 3.2, -36.4 + b, 4.8, -35 + b], INK, 1, 1, 0.1);
    line([-2, -31.8 + b, 0, -30.8 + b, 2, -31.8 + b], INK, 0.9, 1, 0.1);
    dab(-5, -33 + b, 1.8, 1.1, '#e89a7a', 0.5);
    dab(5.2, -33 + b, 1.8, 1.1, '#e89a7a', 0.5);
  };
}

function placed(x: number, y: number, s: number, ox: number, oy: number, fn: () => void): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.translate(-ox, -oy);
  fn();
  c.restore();
}

interface Piece {
  y: number;
  draw(t: number, LS: PlateLight[]): void;
}

/** Everything that stands on the ground, nearest last. */
function pieces(cast: FinaleCast): Piece[] {
  const out: Piece[] = [];
  const left: string[] = [];
  const right: string[] = [];
  for (const b of cast.buildings) {
    if (left.length + right.length >= FINALE_BUILDING_ROOM) break;
    const mine = b.side < 0 ? left : right;
    const other = b.side < 0 ? right : left;
    (mine.length < FINALE_SLOTS.length ? mine : other).push(b.kind);
  }
  const stand = (kinds: readonly string[], side: 1 | -1): void => {
    for (let i = 0; i < kinds.length && i < FINALE_SLOTS.length; i++) {
      const paint = PROP_PAINTERS[kinds[i]!];
      if (!paint) continue;
      const [dx, y, s] = FINALE_SLOTS[i]!;
      const x = HX + dx * side;
      out.push({
        y,
        draw(t, LS) {
          put(paint, x, y, s, 1, t + i, { work: 1 });
          LS.push([x, y - 20 * s, 44 * s + 12, WARM, 0.62, 1], [x, y, 70 * s, WARM, 0.3, 0.42]);
        },
      });
    }
  };
  stand(left, -1);
  stand(right, 1);

  for (let i = 0; i < cast.freed.length && i < WARDEN_SPOTS.length; i++) {
    const [x, y, dir] = WARDEN_SPOTS[i]!;
    const paint = freedWarden(WARDEN_OF[cast.freed[i]!]);
    out.push({
      y,
      draw(t, LS) {
        put(paint, x, y, 0.72, dir, t + i * 0.7, {});
        LS.push([x + 13 * dir, y - 6, 30, LAMP, 0.85, 1]);
      },
    });
  }

  for (const id of cast.keepers) {
    const k = KEEPER_SPOTS[id];
    if (!k) continue;
    out.push({
      y: k.y,
      draw(t, LS) {
        const hop = k.o.hop ?? hp(t, 1.1, k.x, 6);
        put(k.paint, k.x, k.y, k.s, k.dir, t, { ...k.o, hop });
        if (id === 'glimmoth') LS.push([k.x, k.y - hop - 8, 34, '255,226,140', 0.7, 1]);
      },
    });
  }

  // The traveller, home, lantern lit.
  out.push({
    y: 300,
    draw(t, LS) {
      dab(HX, 301, 46, 16, GOLD_HEX, 0.16);
      c.save();
      c.translate(HX, 301);
      ring(40, 14, '#ffe09a', 2.2, [2, 7], t * -9);
      c.restore();
      put(hero, HX, 300, 1.12, 1, t, {});
      LS.push(
        [HX + 27.5 * 1.12, 300 - 40 * 1.12, 74, LAMP, 0.9, 1],
        [HX + 4, 302, 104, '255,210,145', 0.6, 0.44],
      );
    },
  });
  return out.sort((a, b) => a.y - b.y);
}

/** The plate spec for a cast (`renderSpec` paints it). */
export function finaleSpec(cast: FinaleCast): PlateSpec {
  const lit = Math.min(cast.freed.length, FAR.length);
  const stand = pieces(cast);
  return {
    amb: AMB_FIRST_LIGHT,
    vig: 0.42,
    paint: (W, H) => ground(W, H, { ...GOLD, sun: 0 }, ROADS),
    draw(t, LS) {
      tree(96, 150, 0.6, '#5f7a4e', '#7f9a60');
      tree(186, 118, 0.42, '#56704a', '#738f58');
      tree(482, 116, 0.44, '#5f7a4e', '#7f9a60');
      tree(572, 152, 0.62, '#56704a', '#738f58');
      // A far hearthstone for each region: lit, with a warm ring above it, once it is freed.
      for (let i = 0; i < FAR.length; i++) {
        const [x, y, s] = FAR[i]!;
        placed(x, y, s, HX, HY, () => hearth(t + i, i >= lit));
        if (i >= lit) continue;
        c.save();
        c.translate(x, y - 96 * s);
        ring(5.2, 5.2, GOLD_HEX, 1.6, [], 0);
        c.restore();
        LS.push(
          [x, y - 50 * s, 150 * s + 16, '255,224,165', 0.95, 1],
          [x, y + 4 * s, 240 * s, '255,206,140', 0.5, 0.42],
        );
      }
      tree(-6, 196, 0.95, '#6a8052', '#8aa063');
      tree(650, 198, 0.95, '#6a8052', '#8aa063');
      // The hearthstone, at full light.
      dab(HX, HY + 6, 74, 20, GOLD_HEX, 0.3);
      hearth(t);
      LS.push(
        [HX, 112, 118, '255,224,165', 1, 1],
        [HX, 168, 210, WARM, 0.7, 0.42],
        [HX, 104, 44, '255,240,200', 0.7, 1],
      );
      for (const p of stand) p.draw(t, LS);
      tree(-22, 356, 1.25, '#4f6945', '#6c8752');
      tree(664, 358, 1.3, '#4f6945', '#6c8752');
    },
    fx(t) {
      // Sparks standing over the hearthstone, and fireflies over the grass.
      for (let i = 0; i < 9; i++) {
        const u = (t * 0.3 + i / 9) % 1;
        dab(HX + Math.sin(u * 6 + i * 1.9) * 16, 78 - u * 62, 1.5, 1.5, '#ffe09a', (1 - u) * 0.9);
      }
      for (let i = 0; i < 10; i++) {
        const fx = 30 + i * 64 + Math.sin(t * 0.5 + i * 1.7) * 14;
        const fy = 150 + ((i * 53) % 170);
        dab(fx, fy, 4.5, 4.5, GOLD_HEX, 0.16);
        dab(fx, fy, 1.4, 1.4, '#fff0bf', 0.9);
      }
    },
  };
}

/**
 * Paint the last picture for `cast`. `width` is in pixels; the picture is 16:9. Painting takes
 * a moment (it is a full plate): call it once, when the ending opens.
 */
export function renderFinale(cast: FinaleCast, width = 1600, t = 1.3): HTMLCanvasElement {
  return renderSpec(finaleSpec(cast), width, t);
}

/** Where the hearthstone's light is in the picture, as fractions of its width and height. */
export const FINALE_LIGHT = { x: HX / 640, y: 118 / 360 } as const;
