/** 6. Spark. The dark lamps and a moth to bring home; the rods that crack on a beat; Glass. */
import {
  enc,
  type PulseDef,
  REGION_NODES,
  type StageDef,
  type StoneDef,
  stage,
  WARDEN_GROUND,
  wardenStage,
} from './kit';

/** The beat of a rod pair (traversal §3.5): the same warning and the same band as Glass's bolt. */
export const BOLT_BEAT = { period: 4, warn: 0.7, on: 0.25 } as const;
/** How long and how wide (half) a bolt is, and how far past each end its rod's lamp stands. */
export const BOLT_BAND = { len: 620, half: 36, lamp: 56 } as const;

/** A bolt from the rod at (x0, y0) to the rod at (x1, y1). */
export function bolt(
  id: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  offset = 0,
): PulseDef {
  const len = Math.hypot(x1 - x0, y1 - y0);
  return {
    id,
    kind: 'bolt',
    shape: {
      kind: 'band',
      x: x0,
      y: y0,
      dx: (x1 - x0) / len,
      dy: (y1 - y0) / len,
      len,
      half: BOLT_BAND.half,
    },
    ...BOLT_BEAT,
    offset,
  };
}

/** The two lamps of a rod pair, one past each end: lighting either earths the pair. */
export function rodLamps(p: PulseDef): [StoneDef, StoneDef] {
  const sh = p.shape;
  if (sh.kind !== 'band') throw new Error(`${p.id}: a rod pair is a band`);
  const k = BOLT_BAND.lamp;
  return [
    { id: `${p.id}A`, x: sh.x - sh.dx * k, y: sh.y - sh.dy * k, skin: 'rod', pulse: p.id },
    {
      id: `${p.id}B`,
      x: sh.x + sh.dx * (sh.len + k),
      y: sh.y + sh.dy * (sh.len + k),
      skin: 'rod',
      pulse: p.id,
    },
  ];
}

// The rods of the second glade. The first pair stands alone on the way in; the last two make a
// V that opens toward the traveller and fire together (Glass's fork).
const RODS: readonly PulseDef[] = [
  bolt('first', 760, 540, 760, 1160, 0.4),
  bolt('second', 1270, 600, 1708, 1038, 2.4),
  bolt('third', 1840, 1130, 2278, 692, 1.4),
  bolt('forkHigh', 2750, 770, 2226, 440, 3.2),
  bolt('forkLow', 2750, 930, 2226, 1260, 3.2),
];

export const STORMFIELD: readonly StageDef[] = [
  // 1. The dark lamps: the whole field is storm-dark but a line of lamps. Each one lit is a
  // room of safe ground, and the moth at the first comes down the line as far as it is lit.
  stage('stormfield', 0, {
    name: 'dark lamps',
    width: 3200,
    height: 1800,
    start: { x: 220, y: 900 },
    exit: { x: 3020, y: 900 },
    rocks: 0,
    murk: [{ x: 0, y: 0, w: 3200, h: 1800 }],
    stones: [
      { id: 'first', x: 340, y: 800, skin: 'field', lit: true },
      { id: 'second', x: 730, y: 1000, skin: 'field' },
      { id: 'third', x: 1110, y: 780, skin: 'field' },
      { id: 'fourth', x: 1490, y: 1010, skin: 'field' },
      { id: 'fifth', x: 1870, y: 790, skin: 'field' },
      { id: 'sixth', x: 2250, y: 1020, skin: 'field' },
      { id: 'seventh', x: 2620, y: 810, skin: 'field' },
      { id: 'home', x: 2800, y: 1010, skin: 'field' },
    ],
    stray: { x: 386, y: 818, homeStone: 'home', light: 4 },
    route: [
      { x: 700, y: 900 },
      { x: 1110, y: 880 },
      { x: 1490, y: 910 },
      { x: 1870, y: 890 },
      { x: 2250, y: 920 },
      { x: 2620, y: 910 },
      { x: 2780, y: 1090 },
      { x: 3020, y: 900 },
    ],
    loot: REGION_NODES.stormfield,
    spots: [
      { x: 2500, y: 700 },
      { x: 2740, y: 700 },
      { x: 2700, y: 1150 },
      { x: 2900, y: 1180 },
    ],
    maxAttackers: 3,
    encounters: [
      { ...enc(1330, 900, 's s s', 'p p f f', 's s'), radius: 230 },
      { ...enc(2090, 900, 'w s s', 'f f f p', 'p s s'), radius: 230 },
      { ...enc(3000, 700, 'b s s', 'p p s', 'f f'), radius: 240 },
    ],
  }),
  // 2. The rods: an open plain. Between each pair of iron rods a bolt cracks on a beat; it
  // stops a Hollow where it stands and takes flame from whoever is in it. A lamp on a rod
  // earths its pair.
  stage('stormfield', 1, {
    name: 'the rods',
    width: 3200,
    height: 1700,
    start: { x: 220, y: 850 },
    exit: { x: 3060, y: 850 },
    rocks: 0,
    pulses: RODS,
    stones: RODS.flatMap(rodLamps),
    loot: REGION_NODES.stormfield,
    spots: [
      { x: 470, y: 660 },
      { x: 470, y: 1040 },
      { x: 3000, y: 520 },
      { x: 3000, y: 1180 },
    ],
    maxAttackers: 3,
    encounters: [
      { ...enc(1440, 850, 's s p', 'f f f', 'b s'), radius: 430 },
      { ...enc(2000, 880, 'f f f p p', 's s s', 'p p f'), radius: 330 },
      { ...enc(2470, 850, 'w s s', 'b p p', 's s'), radius: 250 },
    ],
  }),
  wardenStage('stormfield', 2, 'glass', 'w s s p p', {
    loot: REGION_NODES.stormfield,
    maxAttackers: 3,
    hints: [{ ...WARDEN_GROUND.warden, radius: 640, id: 'hint.chain' }],
  }),
];
