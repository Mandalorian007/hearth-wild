/** 3. Water. Standing puddles; the Wick ("snuff the cold light"). */
import { enc, REGION_NODES, type StageDef, stage, wardenStage } from './kit';

export const LOW_FENS: readonly StageDef[] = [
  stage('lowFens', 0, {
    lead: 420,
    loot: REGION_NODES.lowFens,
    spots: [
      { x: 780, y: 520 },
      { x: 1720, y: 1180 },
      { x: 2500, y: 540 },
      { x: 3080, y: 1160 },
    ],
    maxAttackers: 3,
    puddles: [
      { x: 1300, y: 600, r: 150 },
      { x: 2050, y: 1050, r: 170 },
    ],
    encounters: [
      enc(900, 850, 'w s s', 's s'),
      enc(1700, 800, 'f f f p', 's p'),
      enc(2480, 850, 'w p s s', 's s f f f'),
    ],
    hints: [{ x: 900, y: 850, radius: 520, id: 'hint.wick' }],
  }),
  stage('lowFens', 1, {
    lead: 420,
    loot: REGION_NODES.lowFens,
    spots: [
      { x: 780, y: 1180 },
      { x: 1720, y: 520 },
      { x: 2500, y: 1160 },
      { x: 3080, y: 540 },
    ],
    maxAttackers: 3,
    puddles: [
      { x: 1250, y: 1000, r: 160 },
      { x: 2000, y: 600, r: 150 },
    ],
    encounters: [
      enc(880, 780, 'w p p', 's s'),
      enc(1650, 900, 's s s', 'p p f f f'),
      enc(2450, 820, 'w f f f', 's s p', 'w s s'),
    ],
  }),
  wardenStage('lowFens', 2, 'sluice', 'w s s p', {
    loot: REGION_NODES.lowFens,
    maxAttackers: 3,
    puddles: [
      { x: 1500, y: 450, r: 150 },
      { x: 1550, y: 1180, r: 150 },
      { x: 2200, y: 800, r: 130 },
    ],
  }),
];
