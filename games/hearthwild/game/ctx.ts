/**
 * The game ctx (contract C6): the engine ctx plus the game's own services. Every scene factory
 * receives it. Built once in main.ts by `createGameCtx(engine, SCENES)`.
 */

import type { CreateGameOptions, EngineCtx } from '@thunderclap-engine/engine';
import type { Scene } from '@thunderclap-engine/engine/core';
import { isReducedMotion, watchReducedMotion } from '@thunderclap-engine/engine/platform';
import type { Frame } from '@thunderclap-engine/engine/render';
import { applyTextScale } from '@thunderclap-engine/engine/ui';
import type { Art } from '../art';
import type { GameAudio, Mood, SfxName, SfxOptions } from '../audio';
import { line } from '../content/lines';
import { installStormwatch, type StormwatchUi } from '../stormwatch';
import { createPanels, type Panels } from '../ui/panels';
import { ensureGameStyles } from '../ui/styles';
import { THEME } from '../ui/theme';
import { type Action, BINDINGS, BUTTON_KEYS } from './actions';
import { GameFlow, type SceneFactories } from './flow';
import { installPauseAudio } from './pause-audio';
import { createGameSave, type GameSave, SAVE_GAME_ID } from './save';
import { SettingsController } from './settings';

export const GAME_TITLE = 'Hearthwild';
export const DESIGN = { width: 1920, height: 1080 } as const;

export type HwEngine = EngineCtx<Action, GameSave, GameCtx>;
export type GameScene = Scene<GameCtx, Frame>;
export type Scenes = SceneFactories<GameScene, GameCtx>;

/**
 * The art seam (contract C5, art workstream): `createArt(ctx)`. Typed loosely until it merges;
 * scenes test `ctx.art` and fall back to their own DOM and CSS when it is null.
 */
export type ArtLike = Art & {
  /** Optional seams the title and story reader look for (plates workstream). */
  titleCover?: unknown;
  storyPlate?: unknown;
};

/** The audio seam (contract C8, story-audio workstream): `createGameAudio(ctx)`. */
export type GameAudioLike = GameAudio;

export interface GameCtx extends HwEngine {
  /** Owns every scene change and every progress write. */
  readonly flow: GameFlow<GameScene>;
  readonly settings: SettingsController;
  /** Pause, settings, how to play. */
  readonly panels: Panels;
  /** Stormwatch's settings section and toasts (D-058); null while it is switched off. */
  stormwatch: StormwatchUi | null;
  /** Set by boot when the art module is present; null until then (and without it). */
  art: ArtLike | null;
  /**
   * The game's sounds, when the audio module is present. Named `sound` because the engine ctx
   * already has `audio` (the mixer). Prefer `sfx()` and `music()` below: they are safe without it.
   */
  sound: GameAudioLike | null;
  /** Play a named sound; nothing happens while the audio module is absent. */
  sfx(name: SfxName, opts?: SfxOptions): void;
  /** Set the music mood; nothing happens while the audio module is absent. */
  music(mood: Mood | null): void;
}

/** `createGame` options shared by the game and its tests. */
export function engineOptions(
  root: HTMLElement,
  extra: { forceUnsupported?: boolean } = {},
): CreateGameOptions<Action, GameSave> {
  return {
    root,
    title: GAME_TITLE,
    design: DESIGN,
    save: (host) => createGameSave({ host }),
    mixerKey: SAVE_GAME_ID,
    styles: (doc) => ensureGameStyles(doc),
    theme: THEME,
    input: { bindings: BINDINGS, buttonKeys: BUTTON_KEYS },
    ...extra,
  };
}

export function createGameCtx(engine: HwEngine, scenes: Scenes): GameCtx {
  const { ui, input, save, stack, hooks } = engine;
  // Set once the ctx exists; the art stage follows the motion setting from then on.
  let ctxRef: GameCtx | null = null;

  const settings = new SettingsController(save, {
    systemReducedMotion: () => isReducedMotion(),
    apply: (e) => {
      ui.root.toggleAttribute('data-reduced-motion', e.reducedMotion);
      if (ctxRef?.art) ctxRef.art.stage.reducedMotion = e.reducedMotion;
      applyTextScale(ui.root, e.textScale, (t) => ui.setTheme(t));
    },
  });
  watchReducedMotion(() => settings.apply());

  // Prompt glyphs follow the last-used device: CSS shows the matching half of every keyGlyph.
  const syncDevice = () => {
    ui.root.dataset.device = input.lastDevice === 'gamepad' ? 'gamepad' : 'keys';
  };
  input.on('device', syncDevice);
  syncDevice();

  const ctx = Object.assign(engine, {
    settings,
    art: null,
    sound: null,
    stormwatch: null,
    sfx(name: SfxName, opts?: SfxOptions) {
      ctx.sound?.sfx(name, opts);
    },
    music(mood: Mood | null) {
      ctx.sound?.music(mood);
    },
  }) as GameCtx;

  const flow = new GameFlow<GameScene>(stack, save, (name, params) => scenes[name](ctx, params));
  const panels = createPanels(ctx);
  Object.assign(ctx, { flow, panels });
  ctx.stormwatch = installStormwatch(ctx);

  // The key that closed the pause panel (Esc) is still down on the next step, and would open it
  // again. Swallow that one press: nothing is read until the key has been let go. (A timer here
  // ate real presses: it ran on game time, which a busy machine stretches to seconds.)
  let swallowPause = false;
  panels.onPauseClosed(() => {
    swallowPause = true;
  });
  hooks.update = (dt) => {
    flow.tick(dt);
    if (swallowPause) swallowPause = input.held('pause');
    else if (
      !ui.stack.hasModal &&
      flow.state !== null &&
      flow.state !== 'title' &&
      input.pressed('pause')
    ) {
      panels.pause();
    }
  };
  hooks.hide = () => flow.commit();
  // The fight's sounds hold still under the pause menu (the engine's in-game audio pause).
  installPauseAudio(stack, engine.audio);

  settings.apply();
  ctxRef = ctx;
  return ctx;
}

/** Tell the player about save trouble, show the title, start the loop. */
export function startGame(ctx: GameCtx): void {
  if (!ctx.save.persistent) {
    ctx.ui.toasts.show(line('shell.toast.noStorage'), { tone: 'warn', duration: 9000 });
  } else if (ctx.save.status.loadResult === 'recovered') {
    ctx.ui.toasts.show(line('shell.toast.recovered'), { tone: 'warn', duration: 9000 });
  }
  // Keys go to the canvas until a scene focuses something of its own (the title does).
  ctx.surface.canvas.focus();
  ctx.flow.start();
  ctx.loop.start();
  void ctx.stormwatch?.boot();
}
