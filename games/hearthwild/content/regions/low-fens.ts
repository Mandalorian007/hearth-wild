/** 3. Water. Board walks over deep water, marsh lamps against the murk, the lock's wave; the Wick. */
import {
  box,
  enc,
  REGION_NODES,
  type StageDef,
  stage,
  swell,
  WARDEN_GROUND,
  wardenStage,
} from './kit';

export const LOW_FENS: readonly StageDef[] = [
  // 1. The lamp walk: islets joined by board walks. The first is clear and its lamp burns; past
  // it the murk closes in, and the next lamp is always in sight of the last.
  stage('lowFens', 0, {
    name: 'lamp walk',
    width: 3200,
    height: 1600,
    edge: 'water',
    start: { x: 220, y: 800 },
    exit: { x: 3040, y: 1380 },
    open: [
      box(0, 500, 600, 1100), // the first islet
      box(600, 780, 900, 1020),
      box(900, 700, 1700, 1500), // the second, low
      box(1460, 420, 1700, 700),
      box(1400, 80, 2200, 420), // the third, high
      box(1100, 140, 1400, 380),
      box(700, 60, 1100, 440), // the dark one, off the way
      box(2200, 130, 2500, 370),
      box(2500, 100, 3200, 1500), // the last
    ],
    boards: [
      box(600, 780, 900, 1020),
      box(1460, 420, 1700, 700),
      box(1100, 140, 1400, 380),
      box(2200, 130, 2500, 370),
    ],
    route: [
      { x: 620, y: 900 },
      { x: 960, y: 900 },
      { x: 1580, y: 720 },
      { x: 1580, y: 400 },
      { x: 2200, y: 250 },
      { x: 2540, y: 250 },
      { x: 2720, y: 700 },
      { x: 3040, y: 1380 },
    ],
    stones: [
      { id: 'home', x: 430, y: 690, skin: 'marsh', lit: true },
      { id: 'second', x: 1060, y: 790, skin: 'marsh' },
      { id: 'third', x: 1650, y: 330, skin: 'marsh' },
      { id: 'boards', x: 2440, y: 180, skin: 'marsh' },
      { id: 'last', x: 2600, y: 700, skin: 'marsh' },
    ],
    murk: [box(660, 0, 3200, 1600)],
    props: [
      { kind: 'mooring', x: 570, y: 740 },
      { kind: 'mooring', x: 930, y: 1060 },
      { kind: 'mooring', x: 1420, y: 660 },
      { kind: 'mooring', x: 1740, y: 460 },
      { kind: 'mooring', x: 2160, y: 100 },
      { kind: 'mooring', x: 2540, y: 410 },
    ],
    loot: REGION_NODES.lowFens,
    spots: [
      { x: 1620, y: 1420 },
      { x: 780, y: 160 },
      { x: 780, y: 350 },
      { x: 3100, y: 200 },
    ],
    maxAttackers: 3,
    puddles: [
      { x: 1100, y: 1330, r: 120 },
      { x: 2700, y: 1280, r: 130 },
    ],
    encounters: [
      { ...enc(1360, 1160, 'w s s', 's s', 'f f f p'), radius: 360 },
      { ...enc(2900, 1040, 'w p s s', 's s f f f', 's p'), radius: 330 },
    ],
    hints: [{ x: 1360, y: 1160, radius: 520, id: 'hint.wick' }],
  }),
  // 2. The lock: a drained channel between two banks. The wave comes down it on a beat: it
  // pushes and soaks and hurts nobody, and it puts a Wick out. The banks are dry and slower.
  stage('lowFens', 1, {
    name: 'the lock',
    width: 3600,
    height: 1300,
    edge: 'water',
    start: { x: 220, y: 650 },
    exit: { x: 3420, y: 650 },
    open: [box(0, 250, 3600, 1050)],
    route: [
      { x: 1200, y: 650 },
      { x: 2400, y: 650 },
      { x: 3420, y: 650 },
    ],
    pulses: [
      swell('lock1', 500, 650, 760, 160, 0),
      swell('lock2', 1260, 650, 760, 160, 1.2),
      swell('lock3', 2020, 650, 760, 160, 2.4),
      swell('lock4', 2780, 650, 620, 160, 3.6),
    ],
    stones: [
      { id: 'mistNear', x: 2470, y: 470, skin: 'marsh' },
      { id: 'mistFar', x: 3240, y: 840, skin: 'marsh' },
    ],
    murk: [box(2520, 0, 3600, 1300)],
    props: [
      { kind: 'log', x: 600, y: 650 },
      { kind: 'mooring', x: 460, y: 440 },
      { kind: 'mooring', x: 460, y: 860 },
      { kind: 'mooring', x: 2000, y: 440 },
      { kind: 'mooring', x: 2000, y: 860 },
    ],
    loot: REGION_NODES.lowFens,
    spots: [
      { x: 700, y: 330 },
      { x: 1500, y: 980 },
      { x: 2300, y: 330 },
      { x: 3300, y: 340 },
    ],
    maxAttackers: 3,
    encounters: [
      enc(1320, 650, 'w p p', 's s'),
      enc(1980, 420, 's s s', 'p p f f f'),
      { ...enc(3050, 650, 'w f f f', 's s p', 'w s s'), radius: 400 },
    ],
  }),
  wardenStage('lowFens', 2, 'sluice', 'w s s p', {
    loot: REGION_NODES.lowFens,
    maxAttackers: 3,
    puddles: [
      { x: WARDEN_GROUND.warden.x - 300, y: 450, r: 150 },
      { x: WARDEN_GROUND.warden.x - 250, y: 1180, r: 150 },
      { x: WARDEN_GROUND.warden.x + 400, y: 800, r: 130 },
    ],
  }),
];
