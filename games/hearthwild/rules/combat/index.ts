/** Public face of the blight combat rules (contract C3). */

export {
  BOT_PROFILES,
  type Bot,
  type BotOptions,
  botInput,
  createBot,
  type RunOptions,
  runExpedition,
  runStage,
  type StageResult,
} from './bot';
export {
  companionMood,
  hollowBesideWarden,
  hollowsLeft,
  isHarm,
  type WardenGuard,
  wardenAct,
  wardenActs,
  wardenGuard,
  wardenOpenLeft,
  wardenPhase,
  wardenPhases,
  wardenRingOpen,
  wardenRoundLeft,
  wardenSnagged,
  wardenTired,
} from './facts';
export { gladeSeat, openMended, settleGlade, standOff, walkGlade, wardenGround } from './glade';
export type { BandShape, CircleShape, ConeShape, Shape } from './geom';
export { pointInShape } from './geom';
export { type CombatOptions, createCombat, MAX_STEP, NO_INPUT, stepCombat } from './sim';
export type * from './types';
