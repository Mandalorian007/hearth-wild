/** 5. Fire. Mixed packs; ground that burns where attacks land. */
import { enc, REGION_NODES, type StageDef, stage, wardenStage } from './kit';

export const CINDER_STEPS: readonly StageDef[] = [
  stage('cinderSteps', 0, {
    lead: 420,
    loot: REGION_NODES.cinderSteps,
    spots: [
      { x: 760, y: 1160 },
      { x: 1740, y: 500 },
      { x: 2520, y: 1200 },
      { x: 3100, y: 520 },
    ],
    maxAttackers: 4,
    encounters: [
      enc(900, 820, 's s p p', 'b'),
      enc(1700, 900, 'b f f f', 's s p'),
      enc(2480, 800, 'w b p', 's s s f f f'),
    ],
  }),
  stage('cinderSteps', 1, {
    lead: 420,
    loot: REGION_NODES.cinderSteps,
    spots: [
      { x: 780, y: 1180 },
      { x: 1720, y: 520 },
      { x: 2500, y: 1160 },
      { x: 3080, y: 540 },
    ],
    maxAttackers: 4,
    encounters: [
      enc(880, 880, 'f f f s s', 'p p s'),
      enc(1650, 760, 'w p p s', 'b s'),
      enc(2450, 880, 'b s s', 'f f f p', 'b p'),
    ],
  }),
  wardenStage('cinderSteps', 2, 'ashmother', 'b p', {
    loot: REGION_NODES.cinderSteps,
    maxAttackers: 3,
  }),
];
