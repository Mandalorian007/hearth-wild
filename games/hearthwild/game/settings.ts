/**
 * Settings: text scale, reduced motion, screen shake, and the touch choices (how to move,
 * left-handed, button opacity, buzz: `TouchSettings` in `./actions`, read by `ui/touch.ts`
 * through `get()` and `onChange`). Stored in the save's `settings`; volumes live in the engine
 * mixer's own slot (`mixerKey`). `apply` pushes the values into the page.
 */

import { defaultSettings, type SaveData, type Settings } from './save';

export interface SettingsStore {
  get(): SaveData;
  update(fn: (draft: SaveData) => SaveData | undefined): unknown;
  flush(): unknown;
}

export interface SettingsEffects {
  /** The system "reduce motion" preference right now. */
  systemReducedMotion(): boolean;
  /** Apply the effective values to the page (text scale as 1 = 100%). */
  apply(effective: { textScale: number; reducedMotion: boolean; screenShake: boolean }): void;
}

export type SettingsListener = (settings: Readonly<Settings>) => void;

export class SettingsController {
  private readonly listeners = new Set<SettingsListener>();

  constructor(
    private readonly store: SettingsStore,
    private readonly effects: SettingsEffects,
  ) {}

  get(): Readonly<Settings> {
    return this.store.get().settings;
  }

  /** Reduced motion in effect: the player's choice, else the system's. */
  get reducedMotion(): boolean {
    return this.get().reducedMotion ?? this.effects.systemReducedMotion();
  }

  get screenShake(): boolean {
    return this.get().screenShake && !this.reducedMotion;
  }

  /** Text scale, 1 = 100%. */
  get textScale(): number {
    return this.get().textScale / 100;
  }

  set(patch: Partial<Settings>): void {
    this.store.update((d) => {
      d.settings = { ...defaultSettings(), ...d.settings, ...patch };
    });
    this.store.flush();
    this.apply();
  }

  /** Push the current values into the page (boot, after a change, when the system pref moves). */
  apply(): void {
    this.effects.apply({
      textScale: this.textScale,
      reducedMotion: this.reducedMotion,
      screenShake: this.screenShake,
    });
    for (const fn of this.listeners) fn(this.get());
  }

  onChange(fn: SettingsListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
