/** The last page: the yard, then the Ringwright. */
import { enc, type StageDef, stage, wardenEnc } from './kit';

export const RINGWORKS: readonly StageDef[] = [
  stage('ringworks', 0, {
    lead: 420,
    loot: null,
    maxAttackers: 5,
    encounters: [
      enc(900, 850, 'b s s f f f', 'p p s s', 'f f f s s'),
      enc(1700, 800, 'w p p s s', 'b b'),
      enc(2480, 850, 'b b', 'f f f p p', 'w s s s b'),
    ],
  }),
  stage('ringworks', 1, {
    ground: 'finale',
    width: 2200,
    height: 1500,
    rocks: 0,
    loot: null,
    maxAttackers: 3,
    encounters: [wardenEnc(1250, 750, 'ringwright')],
  }),
];
