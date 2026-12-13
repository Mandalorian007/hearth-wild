/** 2. Leaf. Hedges and seed lamps; a bramble strip only Gale Step crosses quickly; Spitters. */
import { box, enc, REGION_NODES, type StageDef, sideEnc, stage, wardenStage } from './kit';

export const GREENWAKE: readonly StageDef[] = [
  // 1. The overgrown lane: three beds between hedges. A seed lamp opens the first hedge, alone
  // and safe; the second bed forks (through the thorns, or round by a pack and the goods); the
  // last hedge has its lamp in the pack's own room.
  stage('greenwake', 0, {
    name: 'overgrown lane',
    edge: 'hedge',
    start: { x: 220, y: 400 },
    exit: { x: 2900, y: 1500 },
    open: [
      box(0, 250, 700, 550), // the lane in
      box(700, 150, 1500, 1000), // the first bed
      box(1500, 700, 1700, 1000), // a gap in the hedge
      box(1700, 700, 2800, 1000), // straight on, through the thorns
      box(1700, 580, 1960, 700), // or round:
      box(1700, 0, 2500, 580), // the second bed
      box(2240, 580, 2500, 700),
      box(2500, 1000, 2800, 1120), // down
      box(1800, 1120, 2800, 1700), // the last bed
      box(2800, 1350, 3000, 1650), // the way out
    ],
    route: [
      { x: 780, y: 400 },
      { x: 1600, y: 850 },
      { x: 2100, y: 850 },
      { x: 2650, y: 940 },
      { x: 2650, y: 1220 },
      { x: 2900, y: 1500 },
    ],
    forks: [
      {
        x: 1640,
        y: 730,
        ways: [
          { spots: 0, packs: 0, dx: 1, dy: 0.1 },
          { spots: 2, packs: 1, dx: 0.5, dy: -1 },
        ],
      },
    ],
    stones: [
      { id: 'lane', x: 470, y: 300, skin: 'seed' },
      { id: 'last', x: 1900, y: 1580, skin: 'seed' },
    ],
    gates: [
      { id: 'laneHedge', wall: { x: 620, y: 250, w: 80, h: 300 }, stones: ['lane'] },
      { id: 'lastHedge', wall: { x: 2800, y: 1350, w: 80, h: 300 }, stones: ['last'] },
    ],
    props: [
      { kind: 'beanPoles', x: 760, y: 210 },
      { kind: 'coldFrame', x: 1420, y: 930 },
      { kind: 'beanPoles', x: 2440, y: 60 },
      { kind: 'coldFrame', x: 1860, y: 1180 },
      { kind: 'thorn', x: 1940, y: 760 },
      { kind: 'thorn', x: 2260, y: 960 },
    ],
    loot: REGION_NODES.greenwake,
    spots: [
      { x: 800, y: 920 },
      { x: 1420, y: 230 },
      { x: 1780, y: 80 },
      { x: 2420, y: 80 },
    ],
    maxAttackers: 3,
    brambles: [{ x: 1960, y: 700, w: 280, h: 300 }],
    encounters: [
      { ...enc(1150, 560, 'f f f', 's s'), radius: 340 },
      sideEnc(2100, 280, 'p', 's s'),
      enc(2300, 1420, 's s p', 'f f f', 'p s'),
    ],
    hints: [{ x: 1960, y: 850, radius: 380, id: 'hint.bramble' }],
  }),
  // 2. The walled garden: you start in the middle. Three beds, a lamp at the back of each; the
  // hedge to the west opens when all three burn. No one way: every bed is on the way.
  stage('greenwake', 1, {
    name: 'walled garden',
    width: 2400,
    height: 2400,
    edge: 'hedge',
    start: { x: 1200, y: 1200 },
    exit: { x: 300, y: 1200 },
    open: [
      box(800, 800, 1600, 1600), // the middle
      box(1060, 680, 1340, 800),
      box(800, 80, 1600, 680), // north
      box(1600, 1060, 1720, 1340),
      box(1720, 800, 2320, 1600), // east: the thorn maze
      box(1060, 1600, 1340, 1720),
      box(800, 1720, 1600, 2320), // south
      box(150, 1060, 800, 1340), // west: the way out
    ],
    route: [{ x: 300, y: 1200 }],
    stones: [
      { id: 'north', x: 1200, y: 150, skin: 'seed' },
      { id: 'east', x: 2240, y: 1200, skin: 'seed' },
      { id: 'south', x: 1200, y: 2250, skin: 'seed' },
    ],
    gates: [
      {
        id: 'westHedge',
        wall: { x: 600, y: 1060, w: 80, h: 280 },
        stones: ['north', 'east', 'south'],
      },
    ],
    props: [
      { kind: 'beanPoles', x: 860, y: 860 },
      { kind: 'beanPoles', x: 1540, y: 860 },
      { kind: 'coldFrame', x: 860, y: 1540 },
      { kind: 'coldFrame', x: 1540, y: 1540 },
      { kind: 'thorn', x: 1780, y: 1560 },
      { kind: 'thorn', x: 2280, y: 840 },
    ],
    loot: REGION_NODES.greenwake,
    spots: [
      { x: 2260, y: 860 },
      { x: 2260, y: 1540 },
      { x: 880, y: 160 },
      { x: 1520, y: 2240 },
    ],
    maxAttackers: 3,
    brambles: [
      { x: 1840, y: 800, w: 110, h: 500 },
      { x: 2040, y: 1100, w: 110, h: 500 },
      { x: 900, y: 1900, w: 170, h: 170 },
      { x: 1330, y: 1900, w: 170, h: 170 },
    ],
    encounters: [
      { ...enc(1200, 300, 's s p', 's p', 'f f f'), radius: 300 },
      { ...enc(1200, 2100, 'p p s s', 's s f f f', 'f f f s'), radius: 300 },
    ],
    hints: [{ x: 1200, y: 300, radius: 420, id: 'hint.spitter' }],
  }),
  wardenStage('greenwake', 2, 'briar', 'p s s', {
    loot: REGION_NODES.greenwake,
    maxAttackers: 3,
  }),
];
