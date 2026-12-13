/** Public face of the blight combat rules (contract C3). */

export {
  type Bot,
  type BotOptions,
  botInput,
  createBot,
  type RunOptions,
  runExpedition,
  runStage,
  type StageResult,
} from './bot';
export type { BandShape, CircleShape, ConeShape, Shape } from './geom';
export { pointInShape } from './geom';
export { type CombatOptions, createCombat, MAX_STEP, NO_INPUT, stepCombat } from './sim';
export type * from './types';
