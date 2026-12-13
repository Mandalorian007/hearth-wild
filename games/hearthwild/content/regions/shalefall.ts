/**
 * 4. Stone. The Brute; plated Hollows; a shell to crack. The road is a quarry face: stones
 * come down on a beat where the frost ring says, and once the whole slope comes down behind.
 */
import {
  box,
  enc,
  type PulseDef,
  REGION_NODES,
  type StageDef,
  stage,
  WARDEN_GROUND,
  wardenStage,
} from './kit';

/** The beat of a falling stone (traversal §3.5): every 6 s, 1 s of warning, rubble for 3 s. */
export const STONE_BEAT = { period: 6, warn: 1, on: 3 } as const;
/** How wide the ring is where a stone lands. */
export const STONE_RADIUS = 115;

/** A fall spot at (x, y): the same place every time. */
export function fall(id: string, x: number, y: number, offset = 0): PulseDef {
  return {
    id,
    kind: 'stone',
    shape: { kind: 'circle', x, y, r: STONE_RADIUS },
    ...STONE_BEAT,
    offset,
  };
}

/** Three fall spots in a row along a leg, a second apart, the first at (x, y). */
function row(id: string, x: number, y: number, step: number, offset: number): PulseDef[] {
  return [0, 1, 2].map((i) => fall(`${id}${i + 1}`, x + step * i, y, offset + i));
}

export const SHALEFALL: readonly StageDef[] = [
  // 1. The switchback: three legs up the quarry face, joined at their ends. On the first leg
  // one stone falls beside the way, to be watched; then three in a row across it. The packs on
  // the upper legs stand under fall spots of their own: a stone cracks a plate.
  stage('shalefall', 0, {
    name: 'switchback',
    edge: 'scree',
    width: 2600,
    height: 2000,
    start: { x: 220, y: 1740 },
    exit: { x: 2420, y: 260 },
    open: [
      box(0, 1480, 2600, 2000), // the first leg
      box(2080, 1260, 2600, 1480), // the first turn
      box(0, 740, 2600, 1260), // the second leg
      box(0, 520, 520, 740), // the second turn
      box(0, 0, 2600, 520), // the third leg
    ],
    route: [
      { x: 2340, y: 1740 },
      { x: 2340, y: 1000 },
      { x: 260, y: 1000 },
      { x: 260, y: 260 },
      { x: 2420, y: 260 },
    ],
    pulses: [
      fall('first', 700, 1600, 0.4),
      ...row('legA', 1240, 1740, 280, 1.5),
      ...row('legB', 1760, 920, -280, 0),
      ...row('legC', 1330, 340, 280, 3),
    ],
    props: [
      { kind: 'cairn', x: 420, y: 1540 },
      { kind: 'cart', x: 2420, y: 1900 },
      { kind: 'cairn', x: 2480, y: 800 },
      { kind: 'cairn', x: 140, y: 1190 },
      { kind: 'cart', x: 560, y: 90 },
      { kind: 'cairn', x: 2300, y: 70 },
    ],
    loot: REGION_NODES.shalefall,
    spots: [
      { x: 1040, y: 1910 },
      { x: 2440, y: 1370 },
      { x: 160, y: 630 },
      { x: 960, y: 100 },
    ],
    maxAttackers: 3,
    encounters: [
      enc(1500, 1000, 'b', 's s', 'b s'),
      { ...enc(760, 1000, 'b f f f', 's p'), radius: 300 },
      enc(1640, 260, 's s p', 'b', 'b f f f'),
    ],
    hints: [{ x: 1500, y: 1000, radius: 520, id: 'hint.brute' }],
  }),
  // 2. The slide: a gully downhill. After a quiet stretch the slope lets go behind, and comes
  // down the gully at a walk and a half. Four alcoves stand outside its path, with the goods
  // in them; three small packs stand in it. The glade is reached, not cleared.
  stage('shalefall', 1, {
    name: 'slide',
    edge: 'scree',
    width: 4400,
    height: 1100,
    goal: 'reach',
    start: { x: 220, y: 550 },
    exit: { x: 4280, y: 550 },
    open: [
      box(0, 290, 3900, 810), // the gully
      box(940, 0, 1260, 290), // four alcoves, out to the edge of the ground
      box(1750, 810, 2070, 1100),
      box(2500, 0, 2820, 290),
      box(3200, 810, 3520, 1100),
      box(3900, 0, 4400, 1100), // the bottom
    ],
    route: [
      { x: 720, y: 550 },
      { x: 1100, y: 240 },
      { x: 1500, y: 550 },
      { x: 2400, y: 550 },
      { x: 3300, y: 550 },
      { x: 4280, y: 550 },
    ],
    front: {
      triggerX: 720,
      fromX: 230,
      toX: 3800,
      delay: 2.5,
      speed: 240,
      damage: 12,
      carry: 300,
      maxCatches: 3,
    },
    props: [
      { kind: 'cairn', x: 420, y: 740 },
      { kind: 'lintel', x: 1100, y: 290 },
      { kind: 'lintel', x: 1910, y: 810 },
      { kind: 'lintel', x: 2660, y: 290 },
      { kind: 'lintel', x: 3360, y: 810 },
      { kind: 'cart', x: 4200, y: 250 },
      { kind: 'cairn', x: 4020, y: 860 },
    ],
    loot: REGION_NODES.shalefall,
    spots: [
      { x: 480, y: 380 },
      { x: 1100, y: 130 },
      { x: 4080, y: 300 },
      { x: 4080, y: 760 },
    ],
    maxAttackers: 3,
    encounters: [
      { ...enc(1560, 550, 'b', 's s'), radius: 400 },
      { ...enc(2440, 550, 's s', 'b'), radius: 400 },
      { ...enc(3480, 550, 'b s', 's'), radius: 400 },
      // The stand at the bottom, on the settled ground: the slide is over, the road is not.
      enc(4150, 550, 'b s', 's p'),
    ],
  }),
  wardenStage('shalefall', 2, 'cairn', 'w b', {
    loot: REGION_NODES.shalefall,
    maxAttackers: 3,
    hints: [{ ...WARDEN_GROUND.warden, radius: 640, id: 'hint.shell' }],
  }),
];
