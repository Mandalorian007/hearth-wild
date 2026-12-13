/**
 * Boot. Creates the engine, the game ctx and the SCENES table, wires the optional art and audio
 * modules when they exist, handles dev routes, then shows the title.
 *
 * Dev routes (inert in production builds):
 *   ?scene=<name>     jump to a scene: title, story, hearth, map, expedition, befriend,
 *                     homecoming, ending (extras: &chapter= &dest= &stage= &region=),
 *                     ui (the kit page), gallery (art), audio (story-audio)
 *   ?nogpu            show the unsupported-WebGPU screen
 *   window.__hw       the game ctx
 *
 * The build's version is the global `__APP_VERSION__` ("0.1.0+abc1234": package.json version and
 * the short commit), defined in vite.config.ts and typed in globals.d.ts.
 */

import './ui/fonts';
import { createGame, installCrashScreen } from '@thunderclap-engine/engine';
import {
  createGameCtx,
  engineOptions,
  GAME_TITLE,
  type GameCtx,
  type GameScene,
  type Scenes,
  startGame,
} from './game/ctx';
import { SCENE_NAMES, type SceneName } from './game/flow';
import { DESTINATIONS, stageCheckpoint, stageCount } from './rules/progress';
import { type DestinationId, KEEPER_OF_REGION, REGIONS, type RegionId } from './rules/types';
import { createScene as createEndingScene } from './scenes/ending';
import { createScene as createExpeditionScene } from './scenes/expedition';
import { setRoadQuality } from './scenes/expedition/draw';
import { createScene as createHearthScene } from './scenes/hearth';
import { createScene as createHomecomingScene } from './scenes/homecoming';
import { createScene as createMapScene } from './scenes/map';
import { createStoryScene } from './scenes/story/story-scene';
import { createTitleScene } from './scenes/title/title-scene';
import { installToastPlacement } from './ui/toast-place';
import { installTouch } from './ui/touch';

/** Every scene the flow can open, by name: `(ctx, params) => scene`. */
export const SCENES: Scenes = {
  title: createTitleScene,
  story: createStoryScene,
  hearth: createHearthScene,
  map: createMapScene,
  expedition: createExpeditionScene,
  // The befriending is played where the Warden fell (D-064): a keeper left waiting opens the
  // region's last ground already mended, with the ring about to draw.
  befriend: (ctx, p) =>
    createExpeditionScene(ctx, {
      destination: p.region,
      stage: stageCount(p.region),
      mended: true,
    }),
  homecoming: createHomecomingScene,
  ending: createEndingScene,
};

type Loader = () => Promise<unknown>;
const first = (mods: Record<string, Loader>): Loader | undefined => Object.values(mods)[0];

// Other workstreams' modules, found by file glob so a module that is not merged yet is absent
// instead of a build error.
// Art is baked before the title and the scenes import it statically, so it is part of the main
// script: asking for it lazily here would only make the bundler warn that it cannot split it.
const ART_MODULE = Object.values(import.meta.glob('./art/index.ts', { eager: true }))[0];
const ART: Loader | undefined = ART_MODULE ? () => Promise.resolve(ART_MODULE) : undefined;
const AUDIO = first(import.meta.glob('./audio/index.ts'));
// Dev scenes are looked for in DEV only: a production build then has no chunk for them at all
// (scripts/check-dist.mjs fails the build if one comes back).
const AUDIO_SCENE = import.meta.env.DEV
  ? first(import.meta.glob('./scenes/_dev/audio-scene.ts'))
  : undefined;
const MOMENT_SCENE = import.meta.env.DEV
  ? first(import.meta.glob('./scenes/_dev/moment-scene.ts'))
  : undefined;
const GALLERY = import.meta.env.DEV
  ? first(import.meta.glob(['./scenes/_dev/gallery.ts', './scenes/_dev/gallery/index.ts']))
  : undefined;

const fn = (mod: unknown, name: string): ((...args: unknown[]) => unknown) | null => {
  const f = (mod as Record<string, unknown> | null)?.[name];
  return typeof f === 'function' ? (f as (...args: unknown[]) => unknown) : null;
};

/** Attach art and audio when their modules exist. A module that throws is reported, not fatal. */
async function attachOptional(ctx: GameCtx): Promise<void> {
  try {
    const createArt = ART && fn(await ART(), 'createArt');
    if (createArt) {
      ctx.art = (await createArt(ctx)) as GameCtx['art'];
      if (ctx.art) ctx.art.stage.reducedMotion = ctx.settings.reducedMotion;
      const post = (await ART?.()) as { PICTURE_BOOK_POST?: Parameters<typeof ctx.post.set>[0] };
      if (post.PICTURE_BOOK_POST) ctx.post.set(post.PICTURE_BOOK_POST);
    }
  } catch (err) {
    console.error('[hearthwild] art failed to start', err);
  }
  try {
    const createGameAudio = AUDIO && fn(await AUDIO(), 'createGameAudio');
    if (createGameAudio) ctx.sound = (await createGameAudio(ctx)) as GameCtx['sound'];
  } catch (err) {
    console.error('[hearthwild] audio failed to start', err);
  }
}

const isSceneName = (v: string): v is SceneName => (SCENE_NAMES as readonly string[]).includes(v);

/** A scene from another workstream's dev module (`createXScene(ctx)`), or null. */
async function devModuleScene(
  ctx: GameCtx,
  load: Loader | undefined,
  names: string[],
): Promise<GameScene | null> {
  if (!load) return null;
  const mod = await load();
  for (const name of names) {
    const make = fn(mod, name);
    if (make) return (await make(ctx)) as GameScene;
  }
  return null;
}

/** `?scene=<name>`: returns true when the route was handled. DEV only. */
async function devRoute(ctx: GameCtx, query: URLSearchParams): Promise<boolean> {
  const name = query.get('scene');
  if (!name) return false;
  const { flow, save } = ctx;
  const open = (scene: GameScene | null): boolean => {
    if (!scene) return false;
    ctx.stack.clear();
    ctx.stack.push(scene);
    return true;
  };
  if (name === 'ui') {
    const { createUiKitScene } = await import('./scenes/dev/ui-kit-scene');
    return open(createUiKitScene());
  }
  if (name === 'gallery') {
    return open(
      await devModuleScene(ctx, GALLERY, ['createGalleryScene', 'createGallery', 'default']),
    );
  }
  if (name === 'audio') return open(await devModuleScene(ctx, AUDIO_SCENE, ['createAudioScene']));
  if (name === 'moment') {
    return open(await devModuleScene(ctx, MOMENT_SCENE, ['createMomentScene']));
  }
  if (!isSceneName(name)) return false;

  const dest = (query.get('dest') ?? 'highDraught') as DestinationId;
  const destination = DESTINATIONS.includes(dest) ? dest : 'highDraught';
  const reg = (query.get('region') ?? 'highDraught') as RegionId;
  const region = REGIONS.includes(reg) ? reg : 'highDraught';
  const progress = save.get().progress;
  switch (name) {
    case 'title':
    case 'map':
    case 'ending':
      flow.jump(name, {});
      break;
    case 'story':
      flow.jump('story', { chapter: query.get('chapter') ?? 'prologue' });
      break;
    case 'hearth':
      flow.jump('hearth', { tutorial: !progress.tutorialDone, woke: query.has('woke') });
      break;
    case 'expedition':
      flow.jump('expedition', {
        destination,
        stage: Number(query.get('stage')) || stageCheckpoint(progress, destination),
      });
      break;
    case 'befriend':
    case 'homecoming':
      flow.jump(name, { region, keeper: KEEPER_OF_REGION[region] });
      break;
  }
  return true;
}

async function main(root: HTMLElement): Promise<void> {
  const query = new URLSearchParams(location.search);
  const dev = import.meta.env.DEV;
  const engine = await createGame({
    ...engineOptions(root, { forceUnsupported: dev && query.has('nogpu') }),
    // An uncaught error shows the engine's card (save flushed first) instead of a frozen page.
    crash: true,
  });
  // No WebGPU: the engine has already shown its "unsupported" screen.
  if (!engine) return;

  const ctx = createGameCtx(engine, SCENES);
  // Settings → Effects: `light` spends less on the road's drifting air and glow.
  const roadQuality = (s: { effects: string }) => {
    setRoadQuality(s.effects === 'light' ? 0 : 2);
    ctx.ui.root.dataset.effects = s.effects;
  };
  roadQuality(ctx.settings.get());
  ctx.settings.onChange(roadQuality);
  // e2e reads this in every build: the layout regions that overflow (expected: none).
  (window as unknown as { __hwOverflows: () => unknown }).__hwOverflows = () =>
    engine.ui.layout.overflows();
  if (dev) (window as unknown as { __hw: GameCtx }).__hw = ctx;

  // Touch play: a stick, the hands and pause as DOM, pressed through the engine's input.
  installTouch(ctx);
  // Toasts step down out of the goal chip's way.
  installToastPlacement(ctx);

  await attachOptional(ctx);
  startGame(ctx);
  if (dev) await devRoute(ctx, query);
  root.dataset.ready = 'true';
}

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');
// Which build this is, for a bug report and for the tests ("0.1.0+abc1234").
root.dataset.version = __APP_VERSION__;
main(root).catch((err: unknown) => {
  console.error(err);
  // The engine shows its own message for the cases it knows; anything else gets the crash card.
  if (root.querySelector('.engine-msg')) return;
  const card = installCrashScreen({ root, title: GAME_TITLE, reload: () => location.reload() });
  card.report(err, { fatal: true });
  card.dispose();
});
