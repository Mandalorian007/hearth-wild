/** 4. Stone. The Brute; plated Hollows; a shell to crack. */
import { enc, REGION_NODES, type StageDef, stage, wardenStage } from './kit';

export const SHALEFALL: readonly StageDef[] = [
  stage('shalefall', 0, {
    lead: 420,
    loot: REGION_NODES.shalefall,
    spots: [
      { x: 780, y: 520 },
      { x: 1720, y: 1180 },
      { x: 2500, y: 540 },
      { x: 3080, y: 1160 },
    ],
    maxAttackers: 3,
    encounters: [
      enc(900, 850, 'b', 's s'),
      enc(1700, 750, 'b f f f', 's p'),
      enc(2450, 900, 's s p', 'b', 'b f f f'),
    ],
    hints: [{ x: 900, y: 850, radius: 520, id: 'hint.brute' }],
  }),
  stage('shalefall', 1, {
    lead: 420,
    loot: REGION_NODES.shalefall,
    spots: [
      { x: 780, y: 1180 },
      { x: 1720, y: 520 },
      { x: 2500, y: 1160 },
      { x: 3080, y: 540 },
    ],
    maxAttackers: 3,
    encounters: [
      enc(880, 800, 'b p', 's s p'),
      enc(1650, 920, 'w s s f f f', 'b'),
      enc(2450, 800, 'b s s', 'b p p'),
    ],
  }),
  wardenStage('shalefall', 2, 'cairn', 'w b', {
    loot: REGION_NODES.shalefall,
    maxAttackers: 3,
    hints: [{ x: 1800, y: 800, radius: 640, id: 'hint.shell' }],
  }),
];
