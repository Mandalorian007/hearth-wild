/**
 * What each sound weighs. Two sounds that mean the same size of thing should seem as loud as
 * each other, and how loud a sound seems is not how high it peaks: a tick and a bell with the
 * same peak are far apart to an ear. So every sound is put in a class here, each class has a
 * loudness it aims for, and `levels.test.ts` holds every sound to its class.
 *
 * Loudness is the loudest eighth of a second of the sound as built (see `analyse.ts`), on the
 * LUFS scale. Only the tests and the report (`levels-print.ts`) read this; the game does not.
 */
import type { SfxName } from './bank';

export type Weight = 'event' | 'cue' | 'impact' | 'action' | 'soft' | 'tick';

export interface WeightClass {
  /** The loudness the class aims for. */
  target: number;
  /** How far a sound may sit from it, either way, in dB. */
  within: number;
  means: string;
}

export const WEIGHTS: Record<Weight, WeightClass> = {
  event: { target: -14, within: 1.25, means: 'a thing that happens once and matters' },
  cue: { target: -15.5, within: 1.25, means: 'the hearth or the lantern telling you something' },
  impact: {
    target: -16,
    within: 1.25,
    means: 'a blow given or taken, a blessing, a warning of one',
  },
  action: { target: -18.5, within: 1.25, means: 'something you do over and over' },
  soft: { target: -21.25, within: 1.5, means: 'a small sign, or a button' },
  tick: { target: -30, within: 4, means: 'the smallest tap of the interface' },
};

/** Classes from the heaviest to the lightest. */
export const WEIGHT_ORDER: readonly Weight[] = ['event', 'cue', 'impact', 'action', 'soft', 'tick'];

export const WEIGHT_OF: Record<SfxName, Weight> = {
  // once and it matters
  stageClear: 'event',
  wardenFreed: 'event',
  rankUp: 'event',
  befriended: 'event',
  buildDone: 'event',
  gotMedium: 'event',
  gotLarge: 'event',
  broken: 'event',
  fall: 'event',
  // the hearth and the lantern speaking
  supper: 'cue',
  lampsOn: 'cue',
  lightReturned: 'cue',
  tonic: 'cue',
  berryTimed: 'cue',
  gotSmall: 'cue',
  // blows, blessings, warnings
  strike3: 'impact',
  hurt: 'impact',
  hit: 'impact',
  telegraph: 'impact',
  telegraphLand: 'impact',
  galeStep: 'impact',
  rootSnare: 'impact',
  tideWall: 'impact',
  stoneSkin: 'impact',
  kilnBreath: 'impact',
  chainSpark: 'impact',
  // over and over
  strike1: 'action',
  strike2: 'action',
  sidestep: 'action',
  eat: 'action',
  flameLow: 'action',
  buildKnock: 'action',
  gatherDone: 'action',
  haulDrop: 'action',
  startle: 'action',
  roadGrit: 'action',
  roadHiss: 'action',
  roadClank: 'action',
  // small signs and buttons
  gather: 'soft',
  curious: 'soft',
  trustUp: 'soft',
  trustDown: 'soft',
  confirm: 'soft',
  deny: 'soft',
  pageTurn: 'soft',
  // taps
  chip: 'tick',
  move: 'tick',
};

/**
 * The mixer as the engine starts it (its sliders are squared into gains): what a sound built
 * at full scale comes out at. The tests use these to judge sounds as they are played.
 */
export const BUS_GAIN = {
  master: 0.8 ** 2,
  music: 0.7 ** 2,
  sfx: 0.9 ** 2,
  ui: 0.8 ** 2,
} as const;

/** The engine's limiter starts here (-1 dB); the mix should never need it. */
export const LIMIT = 10 ** (-1 / 20);
