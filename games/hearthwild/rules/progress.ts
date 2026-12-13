/**
 * Story progress (contract C4): what the player has done, and where the story sends them next.
 * Pure data and pure functions: every function returns a new state and leaves its input alone.
 * No engine or DOM imports (rules/ runs in Node).
 */

import { STAGES } from '../content/regions';
import {
  type DestinationId,
  KEEPER_OF_REGION,
  type KeeperId,
  REGIONS,
  type RegionId,
} from './types';

/**
 * Stages in `dest`, from the combat content (the Ringworks has two, each region three). A
 * checkpoint sits at the start of each.
 */
export function stageCount(dest: DestinationId): number {
  return STAGES[dest].length;
}

/** Every destination in story order: the six regions, then the Ringworks. */
export const DESTINATIONS: readonly DestinationId[] = [...REGIONS, 'ringworks'];

/** The two endings: mend the ring (warm) or keep the light (cold). */
export type EndingChoice = 'mend' | 'keep';

export interface ProgressStats {
  /** Time played, milliseconds. */
  timeMs: number;
  /** Times the player fell on an expedition and woke at the hearth. */
  falls: number;
}

export interface ProgressState {
  /** The hearth tutorial has been played through. */
  tutorialDone: boolean;
  /** Story beats already shown (ids are free-form; `BEAT` lists the shell's own). */
  beats: string[];
  /** Regions whose keeper is home, in the order they were freed. */
  freed: RegionId[];
  /** Stages cleared per destination, 0..`stageCount`. Missing = 0. Cleared stages stay cleared. */
  stages: Partial<Record<DestinationId, number>>;
  /** Keepers befriended, in order. */
  befriended: KeeperId[];
  /** The ending chosen, or null while the story is open. */
  ending: EndingChoice | null;
  stats: ProgressStats;
}

/** Beat ids the shell itself sets. Other workstreams add their own strings. */
export const BEAT = {
  prologue: 'prologue',
} as const;

export function newProgress(): ProgressState {
  return {
    tutorialDone: false,
    beats: [],
    freed: [],
    stages: {},
    befriended: [],
    ending: null,
    stats: { timeMs: 0, falls: 0 },
  };
}

const isRegion = (v: unknown): v is RegionId => (REGIONS as readonly unknown[]).includes(v);
const isDestination = (v: unknown): v is DestinationId =>
  (DESTINATIONS as readonly unknown[]).includes(v);
const KEEPER_IDS: readonly KeeperId[] = REGIONS.map((r) => KEEPER_OF_REGION[r]);
const isKeeper = (v: unknown): v is KeeperId => (KEEPER_IDS as readonly unknown[]).includes(v);

const clampStage = (dest: DestinationId, n: number): number =>
  Math.max(0, Math.min(stageCount(dest), Math.floor(n)));

const uniq = <T>(list: readonly T[]): T[] => [...new Set(list)];

/** True once the player has anything worth continuing. */
export function hasStarted(p: ProgressState): boolean {
  return p.beats.length > 0 || p.tutorialDone || p.freed.length > 0 || p.stats.timeMs > 0;
}

export function hasBeat(p: ProgressState, beat: string): boolean {
  return p.beats.includes(beat);
}

export function markBeat(p: ProgressState, beat: string): ProgressState {
  return hasBeat(p, beat) ? p : { ...p, beats: [...p.beats, beat] };
}

export function completeTutorial(p: ProgressState): ProgressState {
  return p.tutorialDone ? p : { ...p, tutorialDone: true };
}

/** Stages already cleared in `dest`, 0..`stageCount(dest)`. */
export function stagesCleared(p: ProgressState, dest: DestinationId): number {
  return clampStage(dest, p.stages[dest] ?? 0);
}

/** The stage (from 1) an expedition to `dest` starts at: the first one not cleared yet. */
export function stageCheckpoint(p: ProgressState, dest: DestinationId): number {
  return Math.min(stageCount(dest), stagesCleared(p, dest) + 1);
}

export function isCleared(p: ProgressState, dest: DestinationId): boolean {
  return stagesCleared(p, dest) >= stageCount(dest);
}

export function isFreed(p: ProgressState, region: RegionId): boolean {
  return p.freed.includes(region);
}

export function allRegionsFreed(p: ProgressState): boolean {
  return REGIONS.every((r) => p.freed.includes(r));
}

/**
 * Whether the map lets the player set out for `dest`. Regions open in order (each needs the one
 * before it freed); the Ringworks opens once all six are freed. Freed regions stay open.
 */
export function isUnlocked(p: ProgressState, dest: DestinationId): boolean {
  if (!p.tutorialDone) return false;
  if (dest === 'ringworks') return allRegionsFreed(p);
  const i = REGIONS.indexOf(dest);
  return i === 0 || isFreed(p, REGIONS[i - 1] as RegionId) || isFreed(p, dest);
}

/** Where the story points next: the first region not freed, then the Ringworks, then nowhere. */
export function nextDestination(p: ProgressState): DestinationId | null {
  for (const r of REGIONS) if (!isFreed(p, r)) return r;
  return p.ending === null ? 'ringworks' : null;
}

export interface StageCompletion {
  progress: ProgressState;
  /** The stage just cleared, from 1. */
  stage: number;
  /** That was the last stage of the destination. */
  destinationCleared: boolean;
}

/** Clear the current stage of `dest` (the one `stageCheckpoint` names). */
export function completeStage(p: ProgressState, dest: DestinationId): StageCompletion {
  const before = stagesCleared(p, dest);
  const after = clampStage(dest, before + 1);
  const progress = after === before ? p : { ...p, stages: { ...p.stages, [dest]: after } };
  return { progress, stage: after, destinationCleared: after >= stageCount(dest) };
}

/** The keeper of `region` has been befriended and comes home: the region is free. */
export function freeRegion(p: ProgressState, region: RegionId): ProgressState {
  const keeper = KEEPER_OF_REGION[region];
  return {
    ...p,
    stages: { ...p.stages, [region]: stageCount(region) },
    freed: isFreed(p, region) ? p.freed : [...p.freed, region],
    befriended: p.befriended.includes(keeper) ? p.befriended : [...p.befriended, keeper],
  };
}

export function recordFall(p: ProgressState): ProgressState {
  return { ...p, stats: { ...p.stats, falls: p.stats.falls + 1 } };
}

export function addPlayTime(p: ProgressState, ms: number): ProgressState {
  if (!(ms > 0)) return p;
  return { ...p, stats: { ...p.stats, timeMs: p.stats.timeMs + ms } };
}

export function chooseEnding(p: ProgressState, choice: EndingChoice): ProgressState {
  return { ...p, ending: choice };
}

/** "Turn back the page": reopen the choice. The Ringworks stays cleared. */
export function turnBackPage(p: ProgressState): ProgressState {
  return p.ending === null ? p : { ...p, ending: null };
}

/** Where Continue lands. */
export type ResumePoint = 'prologue' | 'hearth';

export function resumePoint(p: ProgressState): ResumePoint {
  return hasBeat(p, BEAT.prologue) ? 'hearth' : 'prologue';
}

/**
 * Make any value a valid ProgressState: unknown ids dropped, numbers clamped, missing fields
 * defaulted. Used on load, so a hand-edited or older save cannot break the game.
 */
export function repairProgress(raw: unknown): ProgressState {
  const base = newProgress();
  if (typeof raw !== 'object' || raw === null) return base;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

  const freed = uniq(list(r.freed).filter(isRegion));
  const stages: Partial<Record<DestinationId, number>> = {};
  if (typeof r.stages === 'object' && r.stages !== null) {
    for (const [k, v] of Object.entries(r.stages)) {
      if (isDestination(k) && typeof v === 'number' && Number.isFinite(v)) {
        const n = clampStage(k, v);
        if (n > 0) stages[k] = n;
      }
    }
  }
  for (const region of freed) stages[region] = stageCount(region);
  const befriended = uniq([
    ...list(r.befriended).filter(isKeeper),
    ...freed.map((region) => KEEPER_OF_REGION[region]),
  ]);
  const stats = (typeof r.stats === 'object' && r.stats !== null ? r.stats : {}) as Record<
    string,
    unknown
  >;
  const count = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

  return {
    tutorialDone: r.tutorialDone === true,
    beats: uniq(list(r.beats).filter((b): b is string => typeof b === 'string')),
    freed,
    stages,
    befriended,
    ending: r.ending === 'mend' || r.ending === 'keep' ? r.ending : null,
    stats: { timeMs: count(stats.timeMs), falls: count(stats.falls) },
  };
}
