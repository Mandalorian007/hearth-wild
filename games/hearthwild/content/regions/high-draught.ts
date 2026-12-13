/** 1. Wind. Teaches telegraphs and the sidestep, then eating and Flits, then a Warden. */
import {
  box,
  enc,
  lane,
  REGION_NODES,
  type StageDef,
  sideEnc,
  stage,
  WARDEN_GROUND,
  wardenStage,
} from './kit';

export const HIGH_DRAUGHT: readonly StageDef[] = [
  // 1. The kite path: a pale path in an S between two drops, with the wind at your back on the
  // first straight. One way, no choices: the road's first page teaches walking it.
  stage('highDraught', 0, {
    name: 'kite path',
    edge: 'drop',
    start: { x: 220, y: 1430 },
    exit: { x: 2860, y: 220 },
    open: [
      box(0, 1220, 2100, 1640), // the first straight
      box(2100, 700, 2900, 1640), // the first room, on the bend
      box(900, 700, 2100, 1100), // back along the middle
      box(500, 100, 900, 1100), // the second bend
      box(160, 600, 500, 980), // a pocket off it
      box(900, 100, 2200, 520), // the top straight
      box(2200, 60, 3000, 580), // the last room
    ],
    route: [
      { x: 1100, y: 1430 },
      { x: 2000, y: 1430 },
      { x: 2500, y: 1200 },
      { x: 2100, y: 900 },
      { x: 960, y: 940 },
      { x: 700, y: 400 },
      { x: 1500, y: 310 },
      { x: 2200, y: 310 },
      { x: 2860, y: 220 },
    ],
    pulses: [lane('firstStraight', 420, 1430, 1, 0, 520, 150, 0.6)],
    props: [
      { kind: 'kitePost', x: 380, y: 1250 },
      { kind: 'kitePost', x: 980, y: 1250 },
      { kind: 'kitePost', x: 1700, y: 1250 },
      { kind: 'kitePost', x: 2860, y: 1600 },
      { kind: 'kitePost', x: 2060, y: 730 },
      { kind: 'kitePost', x: 1300, y: 730 },
      { kind: 'kitePost', x: 540, y: 1060 },
      { kind: 'kitePost', x: 540, y: 140 },
      { kind: 'kitePost', x: 1300, y: 130 },
      { kind: 'kitePost', x: 2160, y: 130 },
      { kind: 'kitePost', x: 2960, y: 100 },
    ],
    loot: REGION_NODES.highDraught,
    // Two glows side by side past the wind, before anything wakes: hold, and walk on holding.
    spots: [
      { x: 1080, y: 1570 },
      { x: 1060, y: 1300 },
      { x: 240, y: 700 },
      { x: 240, y: 880 },
    ],
    maxAttackers: 1,
    encounters: [
      enc(1560, 1430, 's'),
      { ...enc(2520, 1080, 's s', 's'), radius: 400 },
      { ...enc(2640, 330, 's s', 's s'), radius: 400 },
    ],
    hints: [{ x: 1560, y: 1430, radius: 520, id: 'hint.sidestep' }],
  }),
  // 2. Ledges: a fork with a signpost. Up: a narrow ledge, nobody on it, the wind against you.
  // Down: longer and sheltered, a pack and the goods. They meet in a room where two winds cross.
  stage('highDraught', 1, {
    name: 'ledges',
    width: 3400,
    height: 1500,
    edge: 'drop',
    start: { x: 220, y: 750 },
    exit: { x: 3220, y: 620 },
    open: [
      box(0, 520, 800, 980), // the fork
      box(600, 180, 900, 520), // up to the ledge
      box(600, 180, 2200, 440), // the ledge
      box(500, 980, 800, 1420), // down
      box(500, 1120, 2600, 1420), // the low way
      box(1100, 820, 1900, 1420), // its room
      box(2300, 1100, 2600, 1420), // and up again
      box(2200, 150, 3400, 1100), // where they meet
    ],
    route: [
      { x: 700, y: 700 },
      { x: 760, y: 310 },
      { x: 1370, y: 310 },
      { x: 1830, y: 310 },
      { x: 2300, y: 330 },
      { x: 2700, y: 560 },
      { x: 3220, y: 620 },
    ],
    forks: [
      {
        x: 560,
        y: 750,
        ways: [
          { spots: 0, packs: 0, dx: 0.35, dy: -1 },
          { spots: 2, packs: 1, dx: 0.2, dy: 1 },
        ],
      },
    ],
    pulses: [
      lane('ledge1', 1320, 310, -1, 0, 360, 130, 1.2),
      lane('ledge2', 1780, 310, -1, 0, 360, 130, 4),
      lane('ledge3', 2200, 310, -1, 0, 320, 130, 2.5),
      lane('roomAcross', 2380, 620, 1, 0, 520, 60, 0.4),
      lane('roomDown', 2800, 300, 0, 1, 520, 60, 2.6),
    ],
    props: [
      { kind: 'kitePost', x: 640, y: 560 },
      { kind: 'kitePost', x: 930, y: 210 },
      { kind: 'kitePost', x: 1370, y: 210 },
      { kind: 'kitePost', x: 1830, y: 210 },
      { kind: 'kitePost', x: 2240, y: 190 },
      { kind: 'kitePost', x: 3340, y: 200 },
    ],
    loot: REGION_NODES.highDraught,
    spots: [
      { x: 1180, y: 900 },
      { x: 1820, y: 900 },
      { x: 2300, y: 1020 },
      { x: 3300, y: 1020 },
    ],
    maxAttackers: 2,
    encounters: [
      sideEnc(1500, 1160, 'f f f', 'f f'),
      enc(2700, 480, 's s', 's f f'),
      enc(3000, 780, 'f f f s', 's s', 'S'),
    ],
    hints: [
      { x: 3000, y: 780, radius: 520, id: 'hint.flits' },
      { x: 2700, y: 480, radius: 520, id: 'hint.eat' },
    ],
  }),
  wardenStage('highDraught', 2, 'gale', 'f f', {
    loot: REGION_NODES.highDraught,
    maxAttackers: 2,
    hints: [{ ...WARDEN_GROUND.warden, radius: 640, id: 'hint.warden' }],
  }),
];
