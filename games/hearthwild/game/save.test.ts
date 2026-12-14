import { MemoryStorage, saveKey } from '@thunderclap-engine/engine/save';
import { describe, expect, it } from 'vitest';
import { createHearth } from '../rules/hearth';
import { BEAT, markBeat } from '../rules/progress';
import {
  createGameSave,
  defaultSave,
  hasProgress,
  newStoryData,
  repairSave,
  repairSettings,
  SAVE_GAME_ID,
  SAVE_SLOT,
  SAVE_VERSION,
} from './save';

const KEY = saveKey(SAVE_GAME_ID, SAVE_SLOT);

describe('save', () => {
  it('starts with defaults on empty storage', () => {
    const store = createGameSave({ storage: new MemoryStorage() });
    expect(store.get()).toEqual(defaultSave());
    expect(store.status.loadResult).toBe('fresh');
    expect(hasProgress(store.get())).toBe(false);
  });

  it('persists progress and settings across stores', () => {
    const storage = new MemoryStorage();
    const a = createGameSave({ storage });
    a.update((d) => {
      d.progress = markBeat(d.progress, BEAT.prologue);
      d.settings.textScale = 130;
      d.hearth = createHearth(7);
      d.run = { destination: 'greenwake', loot: { wood: 3 }, light: 5, carry: null };
    });
    a.flush();
    const b = createGameSave({ storage });
    expect(b.get().progress.beats).toEqual(['prologue']);
    expect(b.get().settings.textScale).toBe(130);
    expect(b.get().hearth).toEqual(createHearth(7));
    expect(b.get().run).toEqual({
      destination: 'greenwake',
      loot: { wood: 3 },
      light: 5,
      carry: null,
    });
    expect(hasProgress(b.get())).toBe(true);
  });

  it('loads a version 1 save: goods that waited to be carried are in the store (D-055)', () => {
    const old = JSON.parse(JSON.stringify(createHearth(7)));
    const mill = { ...old.buildings[0], uid: 90, kind: 'sawmill', built: true };
    delete mill.cold;
    mill.waiting = { ...old.stock, wood: 6 };
    old.buildings.push(mill);
    old.pack = { berries: 2, tonics: 1 };
    const write = (run: unknown): MemoryStorage => {
      const storage = new MemoryStorage();
      storage.setItem(
        KEY,
        JSON.stringify({ v: 1, t: 1, d: { ...defaultSave(), hearth: old, run } }),
      );
      return storage;
    };
    const fresh = createHearth(7);
    const home = createGameSave({ storage: write(null) }).get().hearth!;
    expect(home.stock.wood).toBe(fresh.stock.wood + 6);
    expect(home.stock.berries).toBe(fresh.stock.berries + 2);
    expect(home.stock.tonics).toBe(fresh.stock.tonics + 1);
    expect(home.pack).toEqual({ berries: 0, tonics: 0 });
    expect(home.buildings.every((b) => !('waiting' in b) && b.cold.length === 2)).toBe(true);
    // On the road the pack is with the traveller: only the waiting goods move.
    const run = { destination: 'greenwake', loot: {}, light: 0, carry: null };
    const away = createGameSave({ storage: write(run) }).get().hearth!;
    expect(away.stock.wood).toBe(fresh.stock.wood + 6);
    expect(away.pack).toEqual({ berries: 2, tonics: 1 });
    expect(SAVE_VERSION).toBe(3);
  });

  it('loads a version 2 save with three garden beds as one bed at level 3 (one-garden)', () => {
    const old = JSON.parse(JSON.stringify(createHearth(7)));
    const bed = (uid: number, x: number) => ({
      ...old.buildings[0],
      uid,
      kind: 'gardenBed',
      x,
      y: 2,
      level: 1,
      built: true,
      owner: null,
    });
    old.buildings.push(bed(90, 2), bed(91, 6), bed(92, 10));
    const load = (v: number): MemoryStorage => {
      const storage = new MemoryStorage();
      storage.setItem(KEY, JSON.stringify({ v, t: 1, d: { ...defaultSave(), hearth: old } }));
      return storage;
    };
    // Version 2 goes through the migration; a version 3 save that somehow holds three is
    // repaired the same way on load.
    for (const v of [2, SAVE_VERSION]) {
      const home = createGameSave({ storage: load(v) }).get().hearth!;
      const beds = home.buildings.filter((b) => b.kind === 'gardenBed');
      expect(beds).toMatchObject([{ uid: 90, x: 2, level: 3, built: true }]);
      expect(home.buildings.length).toBe(old.buildings.length - 2);
    }
  });

  it('repairs bad fields and keeps the good ones', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      KEY,
      JSON.stringify({
        v: SAVE_VERSION,
        t: 1,
        d: {
          progress: { tutorialDone: true, freed: ['nowhere'], stages: 7 },
          settings: { textScale: 9000, screenShake: 'loud' },
        },
      }),
    );
    const data = createGameSave({ storage }).get();
    expect(data.progress.tutorialDone).toBe(true);
    expect(data.progress.freed).toEqual([]);
    expect(data.progress.stages).toEqual({});
    expect(data.hearth).toBeNull();
    expect(data.run).toBeNull();
    expect(data.settings).toMatchObject({
      textScale: 150,
      reducedMotion: null,
      screenShake: true,
      effects: 'full',
    });
    expect(repairSettings({ effects: 'light' }).effects).toBe('light');
    expect(repairSettings({ effects: 'none' }).effects).toBe('full');
  });

  it('keeps only a real hearth state and a real run', () => {
    expect(repairSave({ hearth: { x: 1 } }).hearth).toBeNull();
    expect(repairSave({ hearth: createHearth(3) }).hearth).toEqual(createHearth(3));
    expect(repairSave({ run: { destination: 'the moon' } }).run).toBeNull();
    expect(
      repairSave({
        run: {
          destination: 'lowFens',
          loot: { wood: 2.9, gold: 4, stone: -1 },
          light: 'lots',
          carry: { flame: 40, berries: 2, tonics: -3 },
        },
      }).run,
    ).toEqual({
      destination: 'lowFens',
      loot: { wood: 2 },
      light: 0,
      carry: { flame: 40, berries: 2, tonics: 0 },
    });
  });

  it('recovers from garbage', () => {
    const storage = new MemoryStorage();
    storage.setItem(KEY, '{not json');
    const store = createGameSave({ storage });
    expect(store.get()).toEqual(defaultSave());
    expect(store.status.loadResult).toBe('recovered');
  });

  it('works without storage and says so', () => {
    const store = createGameSave({ storage: null });
    expect(store.persistent).toBe(false);
    expect(store.get()).toEqual(defaultSave());
  });

  it('a new story keeps settings', () => {
    const prev = repairSave({
      progress: { beats: ['prologue'] },
      hearth: { x: 1 },
      settings: { textScale: 115, reducedMotion: true, screenShake: false },
    });
    const next = newStoryData(prev);
    expect(next.progress.beats).toEqual([]);
    expect(next.hearth).toBeNull();
    expect(next.settings).toEqual(prev.settings);
  });
});
