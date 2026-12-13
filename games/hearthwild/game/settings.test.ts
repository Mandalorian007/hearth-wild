import { MemoryStorage, saveKey } from '@thunderclap-engine/engine/save';
import { describe, expect, it } from 'vitest';
import { defaultTouchSettings, repairTouchSettings } from './actions';
import { createGameSave, repairSave, SAVE_GAME_ID, SAVE_SLOT, SAVE_VERSION } from './save';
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

  it('starts touch on the free stick, right-handed, buzzing, at 90%', () => {
    const { settings } = setup();
    expect(settings.get()).toMatchObject({
      touchMove: 'float',
      touchLeft: false,
      touchOpacity: 90,
      touchHaptics: true,
    });
    expect(defaultTouchSettings().touchMove).toBe('float');
  });

  it('remembers the touch choices in the save', () => {
    const { settings, storage } = setup();
    let heard = '';
    settings.onChange((s) => {
      heard = s.touchMove;
    });
    settings.set({ touchMove: 'tap', touchLeft: true });
    settings.set({ touchOpacity: 70, touchHaptics: false });
    expect(heard).toBe('tap');
    const again = createGameSave({ storage }).get().settings;
    expect(again).toMatchObject({
      touchMove: 'tap',
      touchLeft: true,
      touchOpacity: 70,
      touchHaptics: false,
    });
    // The older choices are untouched.
    expect(again.textScale).toBe(100);
  });

  it('repairs touch choices it does not know', () => {
    expect(repairTouchSettings(null)).toEqual(defaultTouchSettings());
    expect(
      repairTouchSettings({
        touchMove: 'fly',
        touchLeft: 'yes',
        touchOpacity: 64,
        touchHaptics: 0,
      }),
    ).toEqual({ touchMove: 'float', touchLeft: false, touchOpacity: 70, touchHaptics: true });
    expect(repairTouchSettings({ touchMove: 'fixed', touchOpacity: 5000 }).touchOpacity).toBe(100);
    expect(repairTouchSettings({ touchMove: 'fixed' }).touchMove).toBe('fixed');
  });

  it('gives a save from before touch settings the defaults, and keeps its other settings', () => {
    const storage = new MemoryStorage();
    const old = repairSave({
      settings: { textScale: 130, reducedMotion: true, screenShake: false },
    });
    expect(old.settings).toMatchObject({ textScale: 130, touchMove: 'float', touchOpacity: 90 });
    storage.setItem(
      saveKey(SAVE_GAME_ID, SAVE_SLOT),
      JSON.stringify({
        v: SAVE_VERSION,
        t: 1,
        d: { settings: { textScale: 130, touchMove: 'fixed' } },
      }),
    );
    const loaded = createGameSave({ storage }).get().settings;
    expect(loaded.textScale).toBe(130);
    expect(loaded.touchMove).toBe('fixed');
    expect(loaded.touchLeft).toBe(false);
  });
});
