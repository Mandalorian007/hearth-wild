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
import { DESTINATIONS, stageCheckpoint } from './rules/progress';
import { type DestinationId, KEEPER_OF_REGION, REGIONS, type RegionId } from './rules/types';
import { createStoryScene } from './scenes/story/story-scene';
import {
  createBefriendStub,
  createEndingStub,
  createExpeditionStub,
  createHearthStub,
  createHomecomingStub,
  createMapStub,
} from './scenes/stubs/stubs';
import { createTitleScene } from './scenes/title/title-scene';

/**
 * Every scene the flow can open, by name: `(ctx, params) => scene`. A wave-2 workstream plugs
 * its scene in by replacing the stub here with its own factory of the same signature.
 */
const STUBS: Scenes = {
  title: createTitleScene,
  story: createStoryScene,
  hearth: createHearthStub,
  map: createMapStub,
  expedition: createExpeditionStub,
  befriend: createBefriendStub,
  homecoming: createHomecomingStub,
  ending: createEndingStub,
};

/**
 * Real scenes replace stubs by existing: `scenes/<name>/index.ts` exporting
 * `createScene(ctx, params)` is used for scene `<name>`. No edit here is needed.
 */
const REAL = import.meta.glob(
  [
    './scenes/hearth/index.ts',
    './scenes/map/index.ts',
    './scenes/expedition/index.ts',
    './scenes/befriend/index.ts',
    './scenes/homecoming/index.ts',
    './scenes/ending/index.ts',
  ],
  { eager: true },
) as Record<string, { createScene?: unknown }>;

function withRealScenes(stubs: Scenes): Scenes {
  const out: Record<string, unknown> = { ...stubs };
  for (const [path, mod] of Object.entries(REAL)) {
    const name = path.split('/')[2];
    if (name && name in stubs && typeof mod.createScene === 'function') {
      out[name] = mod.createScene;
    }
  }
  return out as Scenes;
}

export const SCENES: Scenes = withRealScenes(STUBS);

type Loader = () => Promise<unknown>;
const first = (mods: Record<string, Loader>): Loader | undefined => Object.values(mods)[0];

// Other workstreams' modules, found by file glob so a module that is not merged yet is absent
// instead of a build error.
const ART = first(import.meta.glob('./art/index.ts'));
const AUDIO = first(import.meta.glob('./audio/index.ts'));
const AUDIO_SCENE = first(import.meta.glob('./scenes/_dev/audio-scene.ts'));
const GALLERY = first(
  import.meta.glob(['./scenes/_dev/gallery.ts', './scenes/_dev/gallery/index.ts']),
);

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
  // e2e reads this in every build: the layout regions that overflow (expected: none).
  (window as unknown as { __hwOverflows: () => unknown }).__hwOverflows = () =>
    engine.ui.layout.overflows();
  if (dev) (window as unknown as { __hw: GameCtx }).__hw = ctx;

  await attachOptional(ctx);
  startGame(ctx);
  if (dev) await devRoute(ctx, query);
  root.dataset.ready = 'true';
}

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');
main(root).catch((err: unknown) => {
  console.error(err);
  // The engine shows its own message for the cases it knows; anything else gets the crash card.
  if (root.querySelector('.engine-msg')) return;
  const card = installCrashScreen({ root, title: GAME_TITLE, reload: () => location.reload() });
  card.report(err, { fatal: true });
  card.dispose();
});
