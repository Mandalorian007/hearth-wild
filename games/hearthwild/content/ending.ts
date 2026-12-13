/**
 * The finale (ending-r8): what the pages after the last choice are made of. Data and pure
 * helpers only; the scene (`scenes/ending`) lays them out, the words are in `lines/ending.ts`.
 *
 * - `DISCORD_INVITE_URL`: the one place the invite lives. A blank or non-https value hides the
 *   button (`safeLink`). The game never requests it: it is a link the player may press.
 * - `storyNumbers`: this player's story in numbers, read from what the save truly records.
 * - `ENDING_WORDS`: the book pages each answer shows before the finale.
 * - `finaleCast`: who and what stands in the last picture, read from the save.
 */
import {
  type BuildingId,
  GEAR,
  KEEPERS,
  type KeeperId,
  REGIONS,
  RESOURCES,
  type RegionId,
} from '../rules/types';

/** The two answers on the last page (the same words as `EndingAnswer` in the rules). */
export type EndingAnswer = 'mend' | 'keep';

/** The parts of the saved hearth the finale reads (a `HearthState` fits). */
export interface FinaleHearth {
  day: number;
  rank: number;
  light: number;
  keepers: readonly { id: KeeperId }[];
  buildings: readonly { uid: number; kind: BuildingId; x: number; y: number; built: boolean }[];
  gear?: Partial<Record<string, number>>;
  tally?: { made?: Partial<Record<string, number>> };
}

/** The parts of the saved progress the finale reads (a `ProgressState` fits). */
export interface FinaleProgress {
  freed: readonly RegionId[];
  stats?: { timeMs?: number; falls?: number };
}

/** Where "Join the ThunderClap Discord" leads. Blank or not https: the button is not shown. */
export const DISCORD_INVITE_URL = 'https://discord.gg/thunderclap';

/**
 * `raw` if it is a plain absolute https link (no spaces, no credentials), else null. The one
 * guard between a constant and an anchor: null means "show no button".
 */
export function safeLink(raw: string | null | undefined): string | null {
  const text = (raw ?? '').trim();
  if (!text || /\s/.test(text) || !/^https:\/\//i.test(text)) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
  return text;
}

/** The host a link leads to (`discord.gg`), said on the button before it is pressed. */
export function linkHost(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** The Discord link to show, or null when there is none to show. */
export const discordHref = (): string | null => safeLink(DISCORD_INVITE_URL);

/** The phases of the ending scene, in the order a reader meets them. */
export const ENDING_PHASES = ['choice', 'words', 'home', 'numbers', 'thanks'] as const;
export type EndingPhase = (typeof ENDING_PHASES)[number];

/** One book page of the ending: a plate, a title and two lines (ids in `lines/story.ts`). */
export interface EndingWords {
  plate: string;
  title: string;
  body: readonly string[];
}

/**
 * The pages each answer reads before the finale. The warm ending's third page ("And home
 * again") is the finale's own picture, so it is not here. The cold ending is one quiet page.
 */
export const ENDING_WORDS: Record<EndingAnswer, readonly EndingWords[]> = {
  mend: [
    {
      plate: 'endingWake',
      title: 'story.ending.warm.1.title',
      body: ['story.ending.warm.1.a', 'story.ending.warm.1.b'],
    },
    {
      plate: 'endingValley',
      title: 'story.ending.warm.2.title',
      body: ['story.ending.warm.2.a', 'story.ending.warm.2.b'],
    },
  ],
  keep: [
    {
      plate: 'endingCold',
      title: 'story.ending.cold.title',
      body: ['story.ending.cold.a', 'story.ending.cold.b'],
    },
  ],
};

/** The phases an answer walks through after it is chosen. Only the warm ending has the picture. */
export const ENDING_PATH: Record<EndingAnswer, readonly EndingPhase[]> = {
  mend: ['words', 'home', 'numbers', 'thanks'],
  keep: ['words', 'numbers', 'thanks'],
};

export const STORY_NUMBERS = [
  'days',
  'keepers',
  'buildings',
  'level',
  'gear',
  'light',
  'goods',
  'falls',
  'time',
] as const;
export type StoryNumberId = (typeof STORY_NUMBERS)[number];

export interface StoryNumber {
  id: StoryNumberId;
  value: number;
  /** "3 of 6": the most there is, where there is a most. */
  of?: number;
}

const whole = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;

/**
 * This player's story in numbers. Every number is one the save already keeps; nothing here is
 * counted anew. `topRank` is the highest hearth level there is (`TOP_RANK` in the rules).
 * `time` is whole minutes played.
 */
export function storyNumbers(
  progress: FinaleProgress,
  hearth: FinaleHearth,
  topRank: number,
): StoryNumber[] {
  let gear = 0;
  for (const id of GEAR) gear += whole(hearth.gear?.[id]);
  let goods = 0;
  for (const id of RESOURCES) goods += whole(hearth.tally?.made?.[id]);
  let buildings = 0;
  for (const b of hearth.buildings) if (b.built) buildings++;
  return [
    { id: 'days', value: Math.max(1, whole(hearth.day)) },
    { id: 'keepers', value: Math.min(hearth.keepers.length, KEEPERS.length), of: KEEPERS.length },
    { id: 'buildings', value: buildings },
    { id: 'level', value: whole(hearth.rank), of: topRank },
    { id: 'gear', value: gear },
    { id: 'light', value: whole(hearth.light) },
    { id: 'goods', value: goods },
    { id: 'falls', value: whole(progress.stats?.falls) },
    { id: 'time', value: whole(whole(progress.stats?.timeMs) / 60000) },
  ];
}

/** Whole minutes as hours and minutes, for "2 h 05 min". */
export function hoursMinutes(minutes: number): { hours: number; minutes: number } {
  const m = whole(minutes);
  return { hours: Math.floor(m / 60), minutes: m % 60 };
}

/** A building in the last picture: its kind and which side of the hearthstone it stands on. */
export interface FinaleBuilding {
  kind: BuildingId;
  side: -1 | 1;
}

/** Who and what stands in the last picture. */
export interface FinaleCast {
  /** Keepers at this hearth, in the order they came home. */
  keepers: KeeperId[];
  /** Raised buildings, in reading order (back to front, left to right) on each side. */
  buildings: FinaleBuilding[];
  /** Regions whose Warden is freed, in the order they were freed. */
  freed: RegionId[];
}

/** The most buildings the last picture has room for. More than this stand out of frame. */
export const FINALE_BUILDING_ROOM = 22;

/** Read the last picture's cast from the save. Unknown ids (a newer save) are left out. */
export function finaleCast(progress: FinaleProgress, hearth: FinaleHearth): FinaleCast {
  const keepers: KeeperId[] = [];
  for (const k of hearth.keepers) {
    if (KEEPERS.includes(k.id) && !keepers.includes(k.id)) keepers.push(k.id);
  }
  const built = [...hearth.buildings]
    .filter((b) => b.built)
    .sort((a, b) => a.y - b.y || a.x - b.x || a.uid - b.uid);
  const buildings: FinaleBuilding[] = built.map((b) => ({ kind: b.kind, side: b.x < 0 ? -1 : 1 }));
  const freed: RegionId[] = [];
  for (const r of progress.freed) if (REGIONS.includes(r) && !freed.includes(r)) freed.push(r);
  return { keepers, buildings, freed };
}
