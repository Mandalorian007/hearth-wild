/**
 * The save (contract C6): one slot, version 3, in localStorage through the engine save store.
 * `{ progress, hearth, run, settings }`. `hearth` is the hearth rules' `HearthState` (null until
 * the hearth is first saved); `run` is the expedition in progress (contract C9), kept so that
 * closing the book on the road loses nothing gathered. Both fields are optional in old saves:
 * `repairSave` fills them in. Version 2 (D-055) is the hearth with no carrying: version 1's
 * migration moves goods waiting at buildings, and food in the pack at home, into the store.
 * Version 3 (one-garden) is the hearth with one garden bed that is built up: version 2's
 * migration makes a hearth's two or three beds one bed of the level that bears as much.
 */

import {
  createSaveStore,
  type Migrations,
  type SaveStore,
  type SaveStoreOptions,
} from '@thunderclap-engine/engine/save';
import { carryToStore, type HearthState, oneGardenBed } from '../rules/hearth';
import { hasStarted, newProgress, type ProgressState, repairProgress } from '../rules/progress';
import { defaultTouchSettings, repairTouchSettings, type TouchSettings } from './actions';
import { isHearthState } from './kit';
import { type RunBank, repairRun } from './run';

export const SAVE_GAME_ID = 'hearthwild';
export const SAVE_SLOT = 'main';
export const SAVE_VERSION = 3;

export const TEXT_SCALES = [100, 115, 130, 150] as const;

export const EFFECTS_LEVELS = ['full', 'light'] as const;
export type EffectsLevel = (typeof EFFECTS_LEVELS)[number];

export interface Settings extends TouchSettings {
  /** Text size, percent (one of TEXT_SCALES). */
  textScale: number;
  /** null follows the system setting; true/false is the player's own choice. */
  reducedMotion: boolean | null;
  screenShake: boolean;
  /** How much the road spends on drifting air and glow: `light` is for a slow machine. */
  effects: EffectsLevel;
}

export interface SaveData {
  progress: ProgressState;
  /** The hearth sim's state, or null before the hearth is first saved (null = a new hearth). */
  hearth: HearthState | null;
  /** The expedition in progress: what has been gathered and what is carried. Null at home. */
  run: RunBank | null;
  settings: Settings;
}

export const defaultSettings = (): Settings => ({
  textScale: 100,
  reducedMotion: null,
  screenShake: true,
  effects: 'full',
  ...defaultTouchSettings(),
});

export const defaultSave = (): SaveData => ({
  progress: newProgress(),
  hearth: null,
  run: null,
  settings: defaultSettings(),
});

/** Loose on purpose: `repairSave` does the real validation, field by field. */
const isSaveShaped = (value: unknown): value is SaveData =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Version N's migration turns a version-N save into version N+1. */
export const MIGRATIONS: Migrations = {
  // 1 → 2 (D-055): nothing waits to be carried. With a run under way the pack is on the road.
  1: (data) => {
    if (typeof data !== 'object' || data === null) return data;
    const d = data as Record<string, unknown>;
    return { ...d, hearth: carryToStore(d.hearth, repairRun(d.run) === null) };
  },
  // 2 → 3 (one-garden): one garden bed, built up, where two or three stood.
  2: (data) => {
    if (typeof data !== 'object' || data === null) return data;
    const d = data as Record<string, unknown>;
    return { ...d, hearth: oneGardenBed(d.hearth) };
  },
};

export function repairSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  const scale = typeof r.textScale === 'number' ? r.textScale : d.textScale;
  const nearest = TEXT_SCALES.reduce((a, b) => (Math.abs(b - scale) < Math.abs(a - scale) ? b : a));
  return {
    textScale: nearest,
    reducedMotion: typeof r.reducedMotion === 'boolean' ? r.reducedMotion : null,
    screenShake: typeof r.screenShake === 'boolean' ? r.screenShake : d.screenShake,
    effects: EFFECTS_LEVELS.find((e) => e === r.effects) ?? d.effects,
    ...repairTouchSettings(r),
  };
}

/** Make any loaded value a valid SaveData (bad fields fall back to defaults, the rest is kept). */
export function repairSave(raw: unknown): SaveData {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const run = repairRun(r.run);
  // Any hearth, however it was saved, is one where nothing waits to be carried (D-055) and
  // one garden bed stands (one-garden).
  const hearth = oneGardenBed(carryToStore(r.hearth, run === null));
  return {
    progress: repairProgress(r.progress),
    hearth: isHearthState(hearth) ? hearth : null,
    run,
    settings: repairSettings(r.settings),
  };
}

export type GameSave = SaveStore<SaveData>;

export type GameSaveOptions = Pick<
  SaveStoreOptions<SaveData>,
  'host' | 'storage' | 'debounceMs' | 'autoFlush' | 'now'
>;

export function createGameSave(opts: GameSaveOptions = {}): GameSave {
  const store = createSaveStore<SaveData>({
    game: SAVE_GAME_ID,
    slot: SAVE_SLOT,
    version: SAVE_VERSION,
    migrations: MIGRATIONS,
    defaults: defaultSave,
    schema: isSaveShaped,
    ...opts,
  });
  const loaded = store.get();
  const repaired = repairSave(loaded);
  if (JSON.stringify(repaired) !== JSON.stringify(loaded)) store.set(repaired);
  return store;
}

/** True when Continue has something to continue. */
export const hasProgress = (data: SaveData): boolean => hasStarted(data.progress);

/** A fresh story that keeps the player's settings. */
export const newStoryData = (prev: SaveData): SaveData => ({
  ...defaultSave(),
  settings: { ...prev.settings },
});
