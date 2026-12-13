import { MemoryStorage } from '@thunderclap-engine/engine/save';
import { describe, expect, it } from 'vitest';
import { createGameSave } from './save';
import { SettingsController } from './settings';

function setup(system = false) {
  const storage = new MemoryStorage();
  const save = createGameSave({ storage });
  const applied: unknown[] = [];
  const env = { system };
  const settings = new SettingsController(save, {
    systemReducedMotion: () => env.system,
    apply: (e) => applied.push(e),
  });
  return { storage, save, settings, applied, env };
}

describe('settings', () => {
  it('follows the system for reduced motion until the player chooses', () => {
    const { settings, env } = setup(true);
    expect(settings.reducedMotion).toBe(true);
    expect(settings.screenShake).toBe(false);
    settings.set({ reducedMotion: false });
    expect(settings.reducedMotion).toBe(false);
    expect(settings.screenShake).toBe(true);
    env.system = false;
    settings.set({ reducedMotion: true });
    expect(settings.reducedMotion).toBe(true);
  });

  it('applies and persists changes', () => {
    const { settings, applied, storage } = setup();
    settings.set({ textScale: 130, screenShake: false });
    expect(applied.at(-1)).toEqual({ textScale: 1.3, reducedMotion: false, screenShake: false });
    expect(createGameSave({ storage }).get().settings.textScale).toBe(130);
  });

  it('notifies listeners', () => {
    const { settings } = setup();
    let seen = 0;
    const off = settings.onChange((s) => {
      seen = s.textScale;
    });
    settings.set({ textScale: 115 });
    expect(seen).toBe(115);
    off();
    settings.set({ textScale: 150 });
    expect(seen).toBe(115);
  });
});
