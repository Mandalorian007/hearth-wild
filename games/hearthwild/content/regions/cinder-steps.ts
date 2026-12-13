/**
 * 5. Fire. Mixed packs; ground that burns where attacks land. The road is the bakers' terraces:
 * vents across the stairs that roar on a beat, and kilns whose breath goes round and round
 * until someone banks them.
 */
import {
  box,
  enc,
  type PulseDef,
  REGION_NODES,
  type StageDef,
  type StoneDef,
  sideEnc,
  stage,
  wardenStage,
} from './kit';

/** The beat of a vent (traversal §3.5): every 5 s, 0.9 s of hiss, 2 s of fire. */
export const VENT_BEAT = { period: 5, warn: 0.9, on: 2 } as const;
/** How much of a stair a vent burns, along the stair. */
export const VENT_LENGTH = 240;

/** A vent across a stair: from (x, y) along (dx, dy), `half` wide each side. */
export function vent(
  id: string,
  x: number,
  y: number,
  dx: number,
  dy: number,
  half: number,
  offset = 0,
): PulseDef {
  return {
    id,
    kind: 'vent',
    shape: { kind: 'band', x, y, dx, dy, len: VENT_LENGTH, half },
    ...VENT_BEAT,
    offset,
  };
}

/** A kiln's breath: a sixth of a circle, 440 px long, once round in 8 s. It never rests. */
export const KILN = { half: Math.PI / 6, reach: 440, turn: Math.PI / 4, round: 8 } as const;
/** How far below a kiln its plate lies. */
export const PLATE_BELOW = 130;

/** A kiln at (x, y) whose breath starts toward `dir` (radians; it turns clockwise). */
export function kiln(id: string, x: number, y: number, dir: number): PulseDef {
  return {
    id,
    kind: 'kiln',
    shape: { kind: 'cone', x, y, dir, half: KILN.half, r: KILN.reach },
    period: KILN.round,
    offset: 0,
    warn: 0,
    on: KILN.round,
    turn: KILN.turn,
  };
}

/** The plate at a kiln's foot: hold Use there, out of its breath, and the kiln is banked. */
function plate(id: string, pulse: string, x: number, y: number): StoneDef {
  return { id, x, y: y + PLATE_BELOW, skin: 'kilnPlate', pulse };
}

/** A yard 1040 across, a kiln in its middle. Heaps of ash round its corners off. */
function yard(at: { x: number; y: number }) {
  return box(at.x - 520, at.y - 520, at.x + 520, at.y + 520);
}

/** The kiln itself, and the four heaps in the corners of its yard. */
function yardRocks(at: { x: number; y: number }) {
  const d = 470;
  return [
    { x: at.x, y: at.y, r: 62 },
    { x: at.x - d, y: at.y - d, r: 150 },
    { x: at.x + d, y: at.y - d, r: 150 },
    { x: at.x - d, y: at.y + d, r: 150 },
    { x: at.x + d, y: at.y + d, r: 150 },
  ];
}

/** A heap of ash in the corner of a terrace (nobody is ever pressed into a corner). */
function heap(x: number, y: number) {
  return { x, y, r: 52 };
}

const Y1 = { x: 560, y: 600 };
const Y2 = { x: 1700, y: 900 };
const Y3 = { x: 2840, y: 600 };

export const CINDER_STEPS: readonly StageDef[] = [
  // 1. The stair: four terraces stepping up, joined by stairs with a vent across each. The
  // first vent is met alone. From the second terrace the short stair has two vents close
  // together; the long cool way round has a pack in it instead.
  stage('cinderSteps', 0, {
    name: 'stair',
    edge: 'terrace',
    width: 3000,
    height: 1800,
    start: { x: 180, y: 1550 },
    exit: { x: 2080, y: 280 },
    open: [
      box(0, 1300, 480, 1800), // the first terrace
      box(480, 1400, 840, 1700), // the first stair
      box(840, 1050, 1560, 1800), // the second terrace
      box(1560, 1250, 2220, 1550), // the hot stair
      box(2220, 1050, 3000, 1800), // the third terrace
      box(2700, 560, 3000, 1050), // the last stair
      box(1960, 0, 3000, 560), // the top terrace
      box(1000, 900, 1300, 1050), // the cool way: up,
      box(900, 300, 1800, 900), // a cool yard,
      box(1800, 660, 2540, 900), // along,
      box(2340, 900, 2540, 1050), // and down
    ],
    rockAt: [
      heap(480, 1300),
      heap(840, 1050),
      heap(1560, 1050),
      heap(2220, 1050),
      heap(1960, 560),
      heap(900, 300),
      heap(1800, 300),
      heap(900, 900),
      heap(2540, 660),
    ],
    route: [
      { x: 660, y: 1550 },
      { x: 1100, y: 1450 },
      { x: 1640, y: 1400 },
      { x: 2300, y: 1400 },
      { x: 2850, y: 1120 },
      { x: 2850, y: 480 },
      { x: 2080, y: 280 },
    ],
    forks: [
      {
        x: 1440,
        y: 1160,
        ways: [
          { spots: 0, packs: 0, dx: 1, dy: 0.3 },
          { spots: 0, packs: 1, dx: -0.6, dy: -1 },
        ],
      },
    ],
    pulses: [
      vent('first', 540, 1550, 1, 0, 150, 0.3),
      vent('hotA', 1590, 1400, 1, 0, 150, 1.5),
      vent('hotB', 1950, 1400, 1, 0, 150, 4),
      vent('last', 2850, 960, 0, -1, 150, 2.5),
    ],
    props: [
      { kind: 'ashHeap', x: 90, y: 1380 },
      { kind: 'peel', x: 400, y: 1700 },
      { kind: 'ashHeap', x: 1480, y: 1680 },
      { kind: 'peel', x: 960, y: 380 },
      { kind: 'ashHeap', x: 1720, y: 820 },
      { kind: 'peel', x: 2940, y: 1120 },
      { kind: 'ashHeap', x: 2900, y: 480 },
    ],
    loot: REGION_NODES.cinderSteps,
    spots: [
      { x: 330, y: 1380 },
      { x: 1350, y: 460 },
      { x: 2900, y: 1660 },
      { x: 2900, y: 150 },
    ],
    maxAttackers: 4,
    encounters: [
      { ...enc(1200, 1400, 's s p p', 'b'), radius: 420 },
      enc(2620, 1400, 'b s p', 's f f'),
      enc(2460, 280, 'w b', 's s p'),
      sideEnc(1350, 600, 's s'),
    ],
  }),
  // 2. The turning kiln: three yards in a row, a kiln in the middle of each. The first yard has
  // no Hollows: the breath comes round, the plate at the kiln's foot is gold, and banking it
  // opens the lane. The second and third have a pack each, and the breath burns them too.
  stage('cinderSteps', 1, {
    name: 'turning kiln',
    edge: 'terrace',
    width: 3400,
    height: 1500,
    start: { x: 100, y: 600 },
    exit: { x: 3290, y: 600 },
    open: [
      yard(Y1),
      box(1080, 600, 1180, 900), // a short lane
      yard(Y2),
      box(2220, 600, 2320, 900), // and another
      yard(Y3),
    ],
    route: [
      { x: 300, y: 900 },
      { x: 1000, y: 750 },
      { x: 1260, y: 750 },
      { x: 1700, y: 1230 },
      { x: 2140, y: 750 },
      { x: 2400, y: 750 },
      { x: 2840, y: 930 },
      { x: 3290, y: 600 },
    ],
    rockAt: [...yardRocks(Y1), ...yardRocks(Y2), ...yardRocks(Y3)],
    pulses: [
      kiln('kiln1', Y1.x, Y1.y, 0),
      kiln('kiln2', Y2.x, Y2.y, Math.PI * 0.5),
      kiln('kiln3', Y3.x, Y3.y, Math.PI * 1.5),
    ],
    stones: [
      plate('plate1', 'kiln1', Y1.x, Y1.y),
      plate('plate2', 'kiln2', Y2.x, Y2.y),
      plate('plate3', 'kiln3', Y3.x, Y3.y),
    ],
    gates: [
      { id: 'lane1', wall: { x: 1070, y: 600, w: 120, h: 300 }, stones: ['plate1'] },
      { id: 'lane2', wall: { x: 2210, y: 600, w: 120, h: 300 }, stones: ['plate2'] },
    ],
    props: [
      { kind: 'peel', x: 330, y: 170 },
      { kind: 'ashHeap', x: 880, y: 1010 },
      { kind: 'ashHeap', x: 1420, y: 470 },
      { kind: 'peel', x: 2010, y: 1330 },
      { kind: 'ashHeap', x: 2560, y: 190 },
      { kind: 'peel', x: 3160, y: 1010 },
    ],
    loot: REGION_NODES.cinderSteps,
    spots: [
      { x: 300, y: 1020 },
      { x: 1700, y: 470 },
      { x: 1400, y: 1250 },
      { x: 2600, y: 1010 },
    ],
    maxAttackers: 4,
    encounters: [
      { ...enc(1700, 600, 'f f s s s', 's p s', 'p f f'), radius: 420 },
      { ...enc(2900, 860, 'b s s', 's p f f', 's p'), radius: 400 },
    ],
  }),
  wardenStage('cinderSteps', 2, 'ashmother', 'b p', {
    loot: REGION_NODES.cinderSteps,
    maxAttackers: 3,
  }),
];
