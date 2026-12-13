/**
 * Watches the save and tells Stormwatch each new milestone (./milestones.ts). Built only while
 * Stormwatch is on. The record of what has been told sits beside the events outbox in the
 * host's storage, so a reload neither repeats a milestone nor loses one.
 */
import type { StorageLike } from '@thunderclap-engine/engine/save';
import type { HearthState } from '../rules/hearth';
import type { ProgressState } from '../rules/progress';
import type { EventSink } from './client';
import { type Emit, newTold, repairTold, type Told, tellNew } from './milestones';

/** What has been told (JSON `Told`). Written only while Stormwatch is on. */
export const TOLD_KEY = 'thunderclap:hearthwild:sw-told';

export interface TrackedSave {
  get(): { progress: ProgressState; hearth: HearthState | null };
  subscribe(fn: () => void): () => void;
}

export interface Tracker {
  /** Compare now (also runs after every save change). */
  check(): void;
  dispose(): void;
}

export function createTracker(opts: {
  sink: EventSink;
  save: TrackedSave;
  storage: StorageLike | null;
}): Tracker {
  const { sink, save, storage } = opts;
  let told: Told;
  try {
    const raw = storage?.getItem(TOLD_KEY);
    told = raw ? repairTold(JSON.parse(raw)) : newTold();
  } catch {
    told = newTold();
  }
  const emit: Emit = (type, payload) => sink.emit(type, payload);
  const check = () => {
    const data = save.get();
    if (!tellNew(told, data.progress, data.hearth, emit)) return;
    try {
      storage?.setItem(TOLD_KEY, JSON.stringify(told));
    } catch {
      // Storage full or blocked: a milestone may be told twice. The hub counts each once.
    }
  };
  check();
  const off = save.subscribe(check);
  return { check, dispose: off };
}
