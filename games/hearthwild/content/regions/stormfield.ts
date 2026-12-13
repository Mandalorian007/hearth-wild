/** 6. Spark. Mixed packs; broken Hollows discharge. */
import { enc, REGION_NODES, type StageDef, stage, wardenStage } from './kit';

export const STORMFIELD: readonly StageDef[] = [
  stage('stormfield', 0, {
    lead: 420,
    loot: REGION_NODES.stormfield,
    spots: [
      { x: 780, y: 520 },
      { x: 1720, y: 1180 },
      { x: 2500, y: 540 },
      { x: 3080, y: 1160 },
    ],
    maxAttackers: 4,
    encounters: [
      enc(900, 850, 'f f f s s', 'p p s'),
      enc(1700, 780, 'b p p', 's s s'),
      enc(2480, 880, 'w s s s', 'f f f p', 'b s s'),
    ],
  }),
  stage('stormfield', 1, {
    lead: 420,
    loot: REGION_NODES.stormfield,
    spots: [
      { x: 780, y: 1180 },
      { x: 1720, y: 520 },
      { x: 2500, y: 1160 },
      { x: 3080, y: 540 },
    ],
    maxAttackers: 4,
    encounters: [
      enc(880, 800, 'b b', 's s p p'),
      enc(1650, 900, 'w p p f f f', 'b s s'),
      enc(2450, 800, 's s s p', 'b f f f', 'w b p p'),
    ],
  }),
  wardenStage('stormfield', 2, 'glass', 'w s s p p', {
    loot: REGION_NODES.stormfield,
    maxAttackers: 3,
    hints: [{ x: 1800, y: 800, radius: 640, id: 'hint.chain' }],
  }),
];
