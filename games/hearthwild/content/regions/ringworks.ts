/** The last page: the six rooms of the yard, one for each country crossed; then the Ringwright. */
import { box, enc, lane, type StageDef, stage, wardenEnc } from './kit';
import { bolt, rodLamps } from './stormfield';

/**
 * The six rooms, west to east, 580 wide on a 700 pitch with a doorway (240 tall) through each
 * 120 px wall (thick: a Gale Step covers 64 px a step and must not come out the far side). Each recalls one country by its ground: the Draught's headwind, Greenwake's
 * stones in order, the Fens' dark, Shalefall's falling stone, the Cinder Steps' kiln, and
 * Stormfield's rods. The drawing reads these to ring each doorway in its country's colour.
 */
export const SIX_ROOMS = {
  pitch: 700,
  wide: 580,
  doorTop: 730,
  doorBottom: 970,
  /** Which country each room recalls, in order. */
  recalls: ['highDraught', 'greenwake', 'lowFens', 'shalefall', 'cinderSteps', 'stormfield'],
} as const;

const LAST_RODS = bolt('yardRods', 3820, 540, 3820, 1160, 1.2);

function door(i: number) {
  const x = SIX_ROOMS.pitch * i + SIX_ROOMS.wide;
  return box(x, SIX_ROOMS.doorTop, x + SIX_ROOMS.pitch - SIX_ROOMS.wide, SIX_ROOMS.doorBottom);
}

/**
 * A shut door is the whole wall it stands in, not only the doorway: a body pushed along it has
 * no seam between two walls to slip into. Open, the doorway is all that is left to walk through.
 */
function shut(i: number) {
  const x = SIX_ROOMS.pitch * i + SIX_ROOMS.wide;
  return box(x, 300, x + SIX_ROOMS.pitch - SIX_ROOMS.wide, 1400);
}

export const RINGWORKS: readonly StageDef[] = [
  stage('ringworks', 0, {
    name: 'six rooms',
    width: 4200,
    height: 1700,
    edge: 'works',
    start: { x: 120, y: 850 },
    exit: { x: 4040, y: 850 },
    open: [
      box(0, 700, 580, 1000), // 1. the windy passage
      door(0),
      box(700, 450, 1280, 1250), // 2. the three ring stones
      door(1),
      box(1400, 450, 1980, 1250), // 3. the dark room
      door(2),
      box(2100, 450, 2680, 1250), // 4. the falling stone
      door(3),
      box(2800, 450, 3380, 1250), // 5. the kiln
      door(4),
      box(3500, 300, 4200, 1400), // 6. the rods
    ],
    route: [
      { x: 1020, y: 850 },
      { x: 1720, y: 850 },
      { x: 2420, y: 850 },
      { x: 3120, y: 850 },
      { x: 3660, y: 850 },
      { x: 3660, y: 400 },
      { x: 4040, y: 400 },
      { x: 4040, y: 850 },
    ],
    pulses: [
      lane('headwind', 600, 850, -1, 0, 380, 150, 0.5),
      {
        id: 'fallA',
        kind: 'stone',
        shape: { kind: 'circle', x: 2250, y: 640, r: 115 },
        period: 6,
        offset: 0,
        warn: 1,
        on: 0.3,
      },
      {
        id: 'fallB',
        kind: 'stone',
        shape: { kind: 'circle', x: 2420, y: 1080, r: 115 },
        period: 6,
        offset: 2,
        warn: 1,
        on: 0.3,
      },
      {
        id: 'fallC',
        kind: 'stone',
        shape: { kind: 'circle', x: 2600, y: 640, r: 115 },
        period: 6,
        offset: 4,
        warn: 1,
        on: 0.3,
      },
      {
        id: 'yardKiln',
        kind: 'kiln',
        shape: { kind: 'cone', x: 3120, y: 560, dir: Math.PI / 2, half: Math.PI / 6, r: 440 },
        period: 6,
        offset: 0,
        warn: 1,
        on: 3,
        turn: Math.PI / 4,
      },
      LAST_RODS,
    ],
    stones: [
      { id: 'one', x: 1180, y: 540, skin: 'ring', order: 1 },
      { id: 'two', x: 800, y: 1160, skin: 'ring', order: 2 },
      { id: 'three', x: 800, y: 540, skin: 'ring', order: 3 },
      { id: 'darkNear', x: 1560, y: 600, skin: 'marsh' },
      { id: 'darkFar', x: 1880, y: 1150, skin: 'marsh' },
      { id: 'plate', x: 3270, y: 1130, skin: 'kilnPlate', pulse: 'yardKiln' },
      ...rodLamps(LAST_RODS),
    ],
    gates: [
      { id: 'ringDoor', wall: shut(1), stones: ['one', 'two', 'three'], inOrder: true },
      { id: 'darkDoor', wall: shut(2), stones: ['darkNear', 'darkFar'] },
      { id: 'kilnDoor', wall: shut(4), stones: ['plate'] },
    ],
    murk: [box(1400, 450, 1980, 1250)],
    loot: null,
    maxAttackers: 4,
    encounters: [
      { ...enc(1020, 850, 's s p', 'b p'), radius: 250 },
      { ...enc(1720, 850, 'w f f f', 's s'), radius: 240 },
      { ...enc(2420, 850, 'b s s', 'p p s', 'b'), radius: 250 },
      { ...enc(3120, 900, 'b f f f', 's s p'), radius: 240 },
      { ...enc(3840, 850, 'w b b s s', 'f f f p p', 'b b s'), radius: 280 },
    ],
  }),
  stage('ringworks', 1, {
    ground: 'finale',
    width: 2200,
    height: 1500,
    rocks: 0,
    loot: null,
    maxAttackers: 3,
    encounters: [wardenEnc(1250, 750, 'ringwright')],
  }),
];
