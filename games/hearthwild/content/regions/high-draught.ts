/** 1. Wind. Teaches telegraphs and the sidestep, then eating and Flits, then a Warden. */
import { enc, REGION_NODES, type StageDef, stage, wardenStage } from './kit';

export const HIGH_DRAUGHT: readonly StageDef[] = [
  stage('highDraught', 0, {
    lead: 420,
    loot: REGION_NODES.highDraught,
    spots: [
      { x: 700, y: 360 },
      { x: 1720, y: 1380 },
      { x: 2500, y: 340 },
      { x: 3120, y: 1400 },
    ],
    maxAttackers: 1,
    encounters: [enc(900, 850, 's'), enc(1700, 700, 's s', 's'), enc(2450, 900, 's s', 's s')],
    hints: [{ x: 900, y: 850, radius: 520, id: 'hint.sidestep' }],
  }),
  stage('highDraught', 1, {
    lead: 420,
    loot: REGION_NODES.highDraught,
    spots: [
      { x: 780, y: 1180 },
      { x: 1720, y: 520 },
      { x: 2500, y: 1160 },
      { x: 3080, y: 540 },
    ],
    maxAttackers: 2,
    encounters: [
      enc(880, 760, 'f f f', 'f f'),
      enc(1650, 950, 's s', 's f f'),
      enc(2400, 800, 'f f f s', 's s', 'S'),
    ],
    hints: [
      { x: 880, y: 760, radius: 520, id: 'hint.flits' },
      { x: 1650, y: 950, radius: 520, id: 'hint.eat' },
    ],
  }),
  wardenStage('highDraught', 2, 'gale', 'f f', {
    loot: REGION_NODES.highDraught,
    maxAttackers: 2,
    hints: [{ x: 1800, y: 800, radius: 640, id: 'hint.warden' }],
  }),
];
