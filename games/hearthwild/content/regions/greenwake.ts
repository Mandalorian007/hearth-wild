/** 2. Leaf. A bramble strip only Gale Step crosses quickly; Flit swarms; Spitters. */
import { enc, REGION_NODES, type StageDef, stage, wardenStage } from './kit';

export const GREENWAKE: readonly StageDef[] = [
  stage('greenwake', 0, {
    lead: 540,
    loot: REGION_NODES.greenwake,
    spots: [
      { x: 780, y: 520 },
      { x: 1720, y: 1180 },
      { x: 2500, y: 540 },
      { x: 3080, y: 1160 },
    ],
    maxAttackers: 3,
    brambles: [{ x: 1180, y: 0, w: 380, h: 1700 }],
    encounters: [
      enc(760, 850, 'f f f', 's s'),
      enc(1960, 800, 'p', 's s'),
      enc(2560, 900, 's s p', 'f f f', 'p s'),
    ],
    hints: [{ x: 1100, y: 850, radius: 900, id: 'hint.bramble' }],
  }),
  stage('greenwake', 1, {
    lead: 440,
    loot: REGION_NODES.greenwake,
    spots: [
      { x: 780, y: 1180 },
      { x: 1720, y: 520 },
      { x: 2500, y: 1160 },
      { x: 3080, y: 540 },
    ],
    maxAttackers: 3,
    brambles: [{ x: 1900, y: 500, w: 300, h: 700 }],
    encounters: [
      enc(850, 900, 's s p', 's p'),
      enc(1600, 700, 'f f f', 'f f f s'),
      enc(2500, 850, 'p p s s', 's s f f f'),
    ],
    hints: [{ x: 850, y: 900, radius: 520, id: 'hint.spitter' }],
  }),
  wardenStage('greenwake', 2, 'briar', 'p s s', {
    loot: REGION_NODES.greenwake,
    maxAttackers: 3,
  }),
];
