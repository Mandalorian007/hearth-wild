/**
 * The social card's picture: the hearth at dusk, composed for a 1200×630 share image.
 *
 * It is a plate like the story's (`art/painters/plates.ts`): the same painters, the same ground
 * and the same Canvas2D light pass (`renderSpec`), so the card is a picture of the game drawn by
 * the game's own code. The layout is the pitch's cover (plate II) set out again for a wide, low
 * frame with a tall sky for the name: the traveller and their lantern, Kilnback at the forge,
 * the hearthstone lit between them, three small keepers about, and one Hollow at the dark edge.
 *
 * The light rule holds: every light here is gold but the Hollow's heart, which is frost.
 */
import { bands, c, dab, el, hp, path, put, R, setSeed } from '../art/ink';
import { AMB_DUSK, DUSK, ground, type PlateLight, type PlateSpec } from '../art/painters/backdrops';
import { hero, hollow, kiln, moss, moth, twig } from '../art/painters/characters';
import { forge, hearth, hut, tree } from '../art/painters/props';

/** The card in picture units: 360 high like every plate, and as wide as 1200:630 makes it. */
export const CARD_H = 360;
export const CARD_W = (CARD_H * 1200) / 630;
/** `renderSpec` centres a 640-unit composition in a wider picture; the card places its own. */
const DX = (CARD_W - 640) / 2;
/** How far the ground is pushed down to leave sky for the name. */
const SKY = 44;
const MOON = { x: 636, y: 42 } as const;
/** When the picture is stilled. */
export const CARD_T = 1;

const WARM = '255,214,150';
const LAMP = '255,220,160';
const FROST = '150,235,225';

/** A prop the painters draw at fixed plate coordinates, set down elsewhere at another size. */
interface Place {
  /** Where the prop's anchor lands on the card. */
  x: number;
  y: number;
  s: number;
  /** The anchor in the painter's own coordinates. */
  ox: number;
  oy: number;
}
const HEARTH: Place = { x: 338, y: 236, s: 1.3, ox: 331, oy: 156 };
const FORGE: Place = { x: 594, y: 268, s: 1.22, ox: 558, oy: 226 };
const HUT: Place = { x: 120, y: 172, s: 1.25, ox: 420, oy: 112 };

const HERO = { x: 214, y: 312, s: 1.75 } as const;
const KILN = { x: 428, y: 314, s: 1.5 } as const;
const MOTH = { x: 256, y: 236, hop: 40 } as const;
const HOLLOW = { x: 44, y: 250, s: 1.05 } as const;

function placed(p: Place, fn: () => void): void {
  c.save();
  c.translate(p.x, p.y);
  c.scale(p.s, p.s);
  c.translate(-p.ox, -p.oy);
  fn();
  c.restore();
}

/** Dirt paths, as `ground` lays them (it cannot lay them itself under a shifted origin). */
const PATHS: readonly (readonly number[])[] = [
  [300, 380, 310, 330, 330, 290, 338, 250],
  [330, 296, 400, 318, 480, 322, 560, 290],
  [326, 300, 262, 322, 196, 318],
];
const CLEARING = [588, 272, 84, 26] as const;

function paintGround(): void {
  // More sky above the plate's own, deepening to the dusk of the page.
  const g = c.createLinearGradient(0, 0, 0, SKY + 2);
  g.addColorStop(0, '#3b3458');
  g.addColorStop(1, DUSK.sky[0]);
  c.fillStyle = g;
  c.fillRect(0, 0, CARD_W, SKY + 2);
  setSeed(7);
  for (let i = 0; i < 14; i++) {
    dab(
      R() * CARD_W,
      6 + R() * (SKY - 4),
      0.9 + R() * 0.6,
      0.9 + R() * 0.6,
      '#f6e9c8',
      0.4 + R() * 0.4,
    );
  }
  c.save();
  c.translate(0, SKY);
  // The plate's moon would sit in the name: the card hangs its own in the corner.
  ground(CARD_W, CARD_H, { ...DUSK, moon: 0 });
  c.restore();
  dab(MOON.x, MOON.y, 11, 11, '#f6e6bd', 1);
  dab(MOON.x - 5, MOON.y - 3, 10, 10, '#453f69', 0.6);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [col, w, grow] of [
    [DUSK.pc[0], 40, 5],
    [DUSK.pc[1], 33, 0],
  ] as const) {
    for (let k = 0; k < PATHS.length; k++) {
      setSeed(20 + k);
      path(PATHS[k]!, 1, 0, 0);
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke();
    }
    setSeed(30);
    path(el(CLEARING[0], CLEARING[1], CLEARING[2] + grow, CLEARING[3] + grow * 0.8, 12), 1, 1, 3);
    c.fillStyle = col;
    c.fill();
  }
}

function draw(t: number, LS: PlateLight[]): void {
  // `renderSpec` has moved the origin right by DX for a 640-unit composition, and will move the
  // lights too: undo the one here and the other in `light`.
  c.translate(-DX, 0);
  const light = (x: number, y: number, r: number, rgb: string, a: number, squash = 1): void => {
    LS.push([x - DX, y, r, rgb, a, squash]);
  };
  const at = (p: Place, x: number, y: number): [number, number] => [
    p.x + (x - p.ox) * p.s,
    p.y + (y - p.oy) * p.s,
  ];
  const fl = 0.9 + 0.07 * Math.sin(t * 11) + 0.04 * Math.sin(t * 23.7);

  // The far row, under the sky.
  tree(36, 184, 1, '#56704a', '#738f58');
  placed(HUT, hut);
  tree(196, 176, 0.8, '#b0763f', '#cf9a55');
  tree(476, 178, 0.85, '#5f7a4e', '#7f9a60');
  tree(652, 190, 1.05, '#6a8052', '#8aa063');
  // The Hollow at the dark edge, half behind a tree.
  put(hollow, HOLLOW.x, HOLLOW.y, HOLLOW.s, 1, t);
  tree(88, 246, 1.15, '#56704a', '#738f58');

  placed(HEARTH, () => hearth(t));
  placed(FORGE, () => forge(t));
  put(moth, MOTH.x, MOTH.y, 1.25, 1, t, { hop: MOTH.hop });
  put(twig, 126, 326, 1.3, 1, t, { walk: 1, carry: 1, step: 0.2, hop: hp(t, 2, 0, 2) });
  bands(HERO.x, HERO.y, t, [1, 1, 1, 0]);
  put(hero, HERO.x, HERO.y, HERO.s, 1, t);
  put(kiln, KILN.x, KILN.y, KILN.s, -1, t);
  put(moss, 296, 338, 1.35, -1, t, { happy: 1, hop: hp(t, 0.75, 0, 4) });
  tree(-14, 392, 1.5, '#4f6945', '#6c8752');
  tree(700, 404, 1.55, '#4f6945', '#6c8752');

  // The forge and Kilnback's oven.
  const [fx, fy] = at(FORGE, 557, 202);
  light(fx, fy, 150 * FORGE.s, '255,200,130', 0.95 * fl);
  light(fx - 20, FORGE.y + 34, 170, '255,186,110', 0.6 * fl, 0.42);
  light(KILN.x - 4.3 * KILN.s, KILN.y - 24.3 * KILN.s, 44 * KILN.s, '255,176,96', 0.8 * fl);
  // The traveller's lantern and its pool.
  light(HERO.x + 27.5 * HERO.s, HERO.y - 40 * HERO.s, 76 * HERO.s, LAMP, 0.95);
  light(HERO.x + 4, HERO.y + 2, 93 * HERO.s, '255,210,145', 0.75, 0.44);
  // The hearthstone's rune and the ground it warms.
  const [hx, hy] = at(HEARTH, 331, 112);
  light(hx, hy, 62 * HEARTH.s, '255,224,165', 0.8);
  light(HEARTH.x, HEARTH.y, 110 * HEARTH.s, WARM, 0.7, 0.4);
  // The hut's window and the moth.
  const [wx, wy] = at(HUT, 428, 99);
  light(wx, wy, 24 * HUT.s, WARM, 0.8);
  light(MOTH.x - 2, MOTH.y - MOTH.hop - 8, 40, '255,226,140', 0.7);
  // The Hollow's cold heart: the one light here that is not home's.
  light(HOLLOW.x, HOLLOW.y - 50 * HOLLOW.s, 40 * HOLLOW.s, FROST, 0.6);
}

function fx(t: number): void {
  c.translate(-DX, 0);
  // Smoke from the hut.
  const [sx, sy] = [HUT.x + (420 - HUT.ox) * HUT.s, HUT.y + (66 - HUT.oy) * HUT.s];
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.22 + i / 4) % 1;
    dab(
      sx + Math.sin(ph * 5 + i) * 5 - ph * 16,
      sy - ph * 46,
      5 + ph * 10,
      4 + ph * 8,
      '#e2d6d2',
      (1 - ph) * 0.42,
    );
  }
  // Lantern motes around the traveller.
  for (let i = 0; i < 9; i++) {
    const ph = (t * 0.45 + i * 0.37) % 1;
    dab(
      HERO.x + Math.cos(i * 2.1) * (40 + i * 5),
      HERO.y - 4 + Math.sin(i * 2.1) * 14 - ph * 48,
      2.2,
      2.2,
      i % 2 ? '#ffe09a' : '#f6a25e',
      (1 - ph) * 0.9,
    );
  }
  // Embers off the forge.
  for (let i = 0; i < 6; i++) {
    const ph = (t * 0.6 + i * 0.23) % 1;
    dab(
      FORGE.x + Math.sin(i * 3 + ph * 4) * 10,
      FORGE.y - 50 - ph * 56,
      1.7,
      1.7,
      '#ffcf8a',
      (1 - ph) * 0.9,
    );
  }
  // Fireflies over the grass.
  for (let i = 0; i < 10; i++) {
    const x = 70 + i * 62 + Math.sin(t * 0.5 + i * 1.7) * 14;
    const y = 168 + ((i * 53) % 150) + Math.cos(t * 0.4 + i * 2) * 8;
    const a = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.1 + i));
    dab(x, y, 5, 5, '#ffd983', a * 0.18);
    dab(x, y, 1.6, 1.6, '#fff0bf', a);
  }
}

export const CARD: PlateSpec = {
  amb: AMB_DUSK,
  vig: 0.6,
  W: CARD_W,
  paint: paintGround,
  draw,
  fx,
};
