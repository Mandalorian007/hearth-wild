/**
 * The whole game with no screen: the combat bot plays every expedition with the kit the
 * hearth really made, and what it really brings home is what the hearth is fed. Test-side
 * only (the campaign test and the tables in docs/workstreams/economy.md); the game never
 * imports this.
 */
import { STAGES } from '../content/regions';
import { type BotOptions, runStage, type StageResult } from './combat/bot';
import { type Haul, type Homecoming, playStory, type Story, type StoryStyle } from './hearth/story';
import type { HearthState } from './hearth/types';
import { kitFromHearth } from './kit';
import {
  completeStage,
  completeTutorial,
  freeRegion,
  newProgress,
  type ProgressState,
  recordFall,
  stagesCleared,
} from './progress';
import { type DestinationId, type ExpeditionKit, RESOURCES, type Stock } from './types';

/** One time the traveller took the road: from leaving the hearth to walking back in. */
export interface Trip {
  to: DestinationId;
  /** 1 for the first try; higher after a fall. */
  attempt: number;
  /** The kit carried, exactly as the hearth handed it over. */
  kit: ExpeditionKit;
  /** One result per stage played (a retry starts at the first stage not yet cleared). */
  stages: StageResult[];
  won: boolean;
  light: number;
  loot: Partial<Stock>;
  /** Flame lost to hits over the trip, before eating and before Light returned. */
  damageTaken: number;
  berriesEaten: number;
  tonicsEaten: number;
  /** Seconds of fighting. */
  seconds: number;
}

export interface Campaign {
  style: StoryStyle;
  seed: number;
  story: Story;
  trips: Trip[];
  progress: ProgressState;
  /** The hearth at each homecoming, by destination (as the traveller walks in). */
  homecomings: Homecoming[];
}

export interface CampaignOptions {
  /** How the bot plays (default: the standard bot of the combat suite). */
  bot?: BotOptions;
}

/** Play one trip: the stages not yet cleared, on one lantern and one pack. */
function playTrip(
  to: DestinationId,
  kit: ExpeditionKit,
  progress: ProgressState,
  seed: number,
  attempt: number,
  bot: BotOptions,
): { trip: Trip; progress: ProgressState } {
  const stages: StageResult[] = [];
  const loot: Partial<Stock> = {};
  let p = progress;
  let flame = kit.maxFlame;
  let berries = kit.berries;
  let tonics = kit.tonics;
  let light = 0;
  let won = true;
  const all = STAGES[to];
  for (let i = Math.min(stagesCleared(p, to), all.length - 1); i < all.length; i++) {
    const r = runStage(all[i]!, kit, seed + i * 101 + attempt * 7919, {
      ...bot,
      flame,
      berries,
      tonics,
    });
    stages.push(r);
    // Falling keeps everything but the food eaten (game-design §3).
    light += r.light;
    for (const res of RESOURCES) {
      const n = r.loot[res] ?? 0;
      if (n > 0) loot[res] = (loot[res] ?? 0) + n;
    }
    berries = r.berries;
    tonics = r.tonics;
    if (!r.won) {
      won = false;
      break;
    }
    flame = r.flame;
    p = completeStage(p, to).progress;
  }
  if (!won) p = recordFall(p);
  const trip: Trip = {
    to,
    attempt,
    kit,
    stages,
    won,
    light,
    loot,
    damageTaken: stages.reduce((a, r) => a + r.damageTaken, 0),
    berriesEaten: kit.berries - berries,
    tonicsEaten: kit.tonics - tonics,
    seconds: stages.reduce((a, r) => a + r.time, 0),
  };
  return { trip, progress: p };
}

/**
 * Play the story end to end. Each expedition is fought by the bot with
 * `kitFromHearth(hearth, progress)`; its Light, loot and leftover food go home; two days
 * pass (one after a fall, and the traveller sets out again); the scripted traveller of
 * `hearth/story.ts` does the chores; the next kit is whatever that made.
 */
export function playCampaign(
  style: StoryStyle,
  seed: number,
  options: CampaignOptions = {},
): Campaign {
  let progress = completeTutorial(newProgress());
  const trips: Trip[] = [];
  const attempts: Partial<Record<DestinationId, number>> = {};
  const expedition = (to: DestinationId, state: HearthState): Haul => {
    const attempt = (attempts[to] ?? 0) + 1;
    attempts[to] = attempt;
    const kit = kitFromHearth(state, progress);
    const played = playTrip(
      to,
      kit,
      progress,
      seed * 1000 + trips.length,
      attempt,
      options.bot ?? {},
    );
    progress = played.progress;
    const trip = played.trip;
    trips.push(trip);
    if (trip.won && to !== 'ringworks') progress = freeRegion(progress, to);
    return {
      light: trip.light,
      loot: trip.loot,
      berries: kit.berries - trip.berriesEaten,
      tonics: kit.tonics - trip.tonicsEaten,
      fell: !trip.won,
    };
  };
  const story = playStory(style, seed, { expedition });
  return { style, seed, story, trips, progress, homecomings: story.homecomings };
}

const kitCache = new Map<number, Record<DestinationId, ExpeditionKit>>();

/**
 * The kit an attentive traveller carries the first time they take each road: what the
 * combat suite proves every stage against. Derived by playing the ideal campaign on `seed`,
 * never written down by hand.
 */
export function campaignKits(seed = 1): Record<DestinationId, ExpeditionKit> {
  const cached = kitCache.get(seed);
  if (cached) return cached;
  const kits: Partial<Record<DestinationId, ExpeditionKit>> = {};
  for (const trip of playCampaign('ideal', seed).trips) kits[trip.to] ??= trip.kit;
  for (const to of Object.keys(STAGES) as DestinationId[]) {
    if (!kits[to]) throw new Error(`campaign ${seed} never reached ${to}`);
  }
  const all = kits as Record<DestinationId, ExpeditionKit>;
  kitCache.set(seed, all);
  return all;
}
