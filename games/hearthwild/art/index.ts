// The art module (contract C5): `createArt(ctx)` bakes the atlas and returns the Stage, the
// icons for DOM panels and the plate renderer. Everything is drawn by code; nothing is loaded.
import type { Renderer, Texture } from '@thunderclap-engine/engine/render';
import {
  BLESSINGS,
  BUILDINGS,
  ELEMENT_OF_REGION,
  KEEPERS,
  REGIONS,
  RESOURCES,
  type RegionId,
} from '../rules/types';
import { type Atlas, bakeAtlas, FRAME_STRIDE } from './atlas';
import { createTitleCover, type TitleCover } from './cover';
import { boilSeed, type Ctx2D, EL, rgb01, setCtx, setSeed, srgbToLinear } from './ink';
import {
  BAND_H,
  BLIGHT,
  DUSK,
  GOLD,
  type GroundPalette,
  grainPixels,
  ground,
  groundTile,
  HEARTH_CLEARING,
  HEARTH_PATHS,
  type PlateId,
  parchmentMap,
  renderPlate,
  renderSpec,
  setPaintScale,
  skyBandWrap,
  TILE_H,
  TILE_W,
  tintPalette,
} from './painters/backdrops';
import { BLESSING_ICON, moteIcon, RESOURCE_ICON } from './painters/icons';
import { STORY_PLATES, storyPlateIds } from './painters/plates';
import { setTravellerLook } from './painters/worn';
import { ENEMIES, paintFrame, spriteDef } from './sprites';
import { type BackdropSource, Stage } from './stage';

export type { TitleCover } from './cover';
export * as effects from './effects';
export { PALETTE } from './ink';
export { hearthLights, type PlateLight } from './painters/backdrops';
export { type StoryPlateSpec, storyPlateIds } from './painters/plates';
export { BED_POSE, ENEMIES, type EnemyId, spriteIds } from './sprites';
export {
  AMBIENT,
  type Ambient,
  type AmbientId,
  type LightKind,
  resetSpriteOpts,
  type SpriteOpts,
  type SpriteScratch,
  Stage,
  spriteOpts,
  UNIT,
} from './stage';

/**
 * The post-processing the art is painted for: no tonemap or grade (the paint is the final
 * colour), no engine mist, rays or vignette (the Stage draws its own), a gentle bloom fed only
 * by what the Stage marks emissive. Apply with `ctx.post.set(PICTURE_BOOK_POST)`.
 */
export const PICTURE_BOOK_POST = {
  bloom: { enabled: true, intensity: 0.35, threshold: 4, knee: 0.5, emissiveWeight: 1 },
  mist: { enabled: false },
  godRays: { enabled: false },
  vignette: { enabled: false },
  grade: { enabled: true, tonemap: 'none', exposure: 1, saturation: 1, contrast: 1 },
} as const;
export { MAP_POINTS, type PlateId } from './painters/backdrops';

/** Ground palettes a `stage.field` can use. */
export function paletteIds(): string[] {
  const ids = ['dusk', 'gold', 'blight', 'ringworks'];
  for (const r of REGIONS) ids.push(`${r}:gold`, `${r}:blight`);
  return ids;
}
/** Whole pictures a `stage.plate` can use. */
export const PLATE_IDS = ['hearth', 'dusk', 'gold', 'blight', 'map', 'mapBare'] as const;

function palette(id: string): GroundPalette {
  if (id === 'dusk') return DUSK;
  if (id === 'gold') return GOLD;
  if (id === 'blight') return BLIGHT;
  if (id === 'ringworks') return tintPalette(BLIGHT, '#2a1f4a', 0.35);
  const [region, mood] = id.split(':');
  const e = ELEMENT_OF_REGION[region as RegionId];
  if (!e || (mood !== 'gold' && mood !== 'blight')) throw new Error(`art: unknown palette ${id}`);
  return mood === 'gold' ? tintPalette(GOLD, EL[e], 0.16) : tintPalette(BLIGHT, EL[e], 0.1);
}

function canvas(w: number, h: number, read = false): [HTMLCanvasElement, Ctx2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d', read ? { willReadFrequently: true } : undefined) as Ctx2D;
  return [cv, g];
}

/**
 * Paints backdrops on first use and keeps their textures. A scene asks for its ground every
 * frame, so each kind has its own map keyed by the plain id: a hit builds no key and no closure.
 */
class Backdrops implements BackdropSource {
  private readonly plates = new Map<string, Texture>();
  private readonly tiles = new Map<string, Texture>();
  private readonly bands = new Map<string, Texture>();
  private readonly skies = new Map<string, readonly [number, number, number]>();
  constructor(private readonly renderer: Renderer) {}
  private make(key: string, w: number, h: number, res: number, paint: () => void): Texture {
    const [cv, g] = canvas(w * res, h * res, true);
    setCtx(g);
    setPaintScale(res);
    g.scale(res, res);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    paint();
    setPaintScale(1);
    return this.renderer.textureFromSource(cv, `hw-${key}`);
  }
  plate(id: string): Texture {
    let t = this.plates.get(id);
    if (!t) {
      t = this.make(`plate:${id}`, TILE_W, TILE_H, 3, () => {
        if (id === 'hearth') ground(TILE_W, TILE_H, DUSK, HEARTH_PATHS, HEARTH_CLEARING);
        else if (id === 'map') parchmentMap(TILE_W, TILE_H);
        else if (id === 'mapBare') parchmentMap(TILE_W, TILE_H, false);
        else ground(TILE_W, TILE_H, palette(id));
      });
      this.plates.set(id, t);
    }
    return t;
  }
  tile(id: string): Texture {
    let t = this.tiles.get(id);
    if (!t) {
      t = this.make(`tile:${id}`, TILE_W, TILE_H, 2, () => groundTile(palette(id)));
      this.tiles.set(id, t);
    }
    return t;
  }
  band(id: string): Texture {
    let t = this.bands.get(id);
    if (!t) {
      t = this.make(`band:${id}`, 2 * TILE_W, BAND_H, 3, () => skyBandWrap(palette(id)));
      this.bands.set(id, t);
    }
    return t;
  }
  sky(id: string): readonly [number, number, number] {
    let s = this.skies.get(id);
    if (!s) {
      const c = rgb01(palette(id).sky[0]);
      s = [srgbToLinear(c[0]), srgbToLinear(c[1]), srgbToLinear(c[2])];
      this.skies.set(id, s);
    }
    return s;
  }
}

/** Pixels per picture unit a story plate is painted at (a 640-unit plate is 1280 px wide). */
const STORY_PLATE_RES = 2;
/** How many painted story plates stay cached. */
const STORY_PLATE_KEEP = 4;

export interface Art {
  stage: Stage;
  /**
   * An icon as a canvas, for DOM panels (cached per id and size). Ids: `keeper:<KeeperId>`,
   * `enemy:<EnemyId>`, `building:<BuildingId>`, `resource:<ResourceId>`,
   * `blessing:<BlessingId>`, `sprite:<sprite id>[/<pose>]`, `lantern`, `mote`.
   */
  icon(id: string, size?: number): HTMLCanvasElement;
  /** The same icon as a PNG data URL (for `<img>` and CSS backgrounds). */
  iconUrl(id: string, size?: number): string;
  /** Every icon id (the dev gallery and the coverage test list them). */
  iconIds(): string[];
  /**
   * A whole lit story picture rendered in Canvas2D exactly as the pitch composes it (`cover` is
   * the hearth at dusk; also `ringwright`, `meadow`, `map`). For the title and story pages.
   */
  plate(id: PlateId, width?: number, t?: number): HTMLCanvasElement;
  /**
   * The picture for a story page, by the id the story uses (`content/lines/story.ts` PLATE_IDS:
   * `ringwright`, `hearthDusk`, `region.lowFens`, `endingCold`, ...). A canvas, already styled to
   * fill and crop to the story page's wide plate box; painted on first ask and kept while it is
   * one of the last few shown. `null` for an id nobody has painted.
   */
  storyPlate(id: string): HTMLCanvasElement | null;
  /**
   * The title's cover: the hearth at dusk drawn live on the canvas behind the title and menu
   * (flicker, motes, boiling ink; still under "Less motion"). The title scene calls `update`
   * and `render` each frame and `dispose` on exit.
   */
  titleCover(): TitleCover;
  /** Every id `storyPlate` paints. */
  storyPlateIds(): string[];
  /**
   * What the traveller wears from now on, everywhere they are drawn: the levels of the staff,
   * cloak and pack. Repaints the traveller's sprite when it changed (a few milliseconds, never
   * per frame). True when it changed.
   */
  wear(staff: number, cloak: number, pack: number): boolean;
  /** Atlas facts for the dev gallery. */
  info: { pages: number; frames: number; bakeMs: number; pageSizes: string[] };
  /** @internal The atlas pages (the gallery shows them). */
  atlas: Atlas;
}

/** Every icon id the game can ask for. */
export function allIconIds(): string[] {
  return [
    ...KEEPERS.map((k) => `keeper:${k}`),
    ...ENEMIES.map((k) => `enemy:${k}`),
    ...BUILDINGS.map((k) => `building:${k}`),
    ...RESOURCES.map((k) => `resource:${k}`),
    ...BLESSINGS.map((k) => `blessing:${k}`),
    'lantern',
    'mote',
  ];
}

/** What an icon id draws: a boxed painter, or a sprite and pose. Pure, for the coverage test. */
export function iconSource(
  id: string,
): { paint: () => void } | { sprite: string; pose: string } | null {
  const i = id.indexOf(':');
  const kind = i < 0 ? id : id.slice(0, i);
  const name = i < 0 ? '' : id.slice(i + 1);
  if (kind === 'resource') {
    const p = RESOURCE_ICON[name as keyof typeof RESOURCE_ICON];
    return p ? { paint: p } : null;
  }
  if (kind === 'blessing') {
    const p = BLESSING_ICON[name as keyof typeof BLESSING_ICON];
    return p ? { paint: p } : null;
  }
  if (kind === 'mote') return { paint: moteIcon };
  if (kind === 'lantern') return { sprite: 'lantern', pose: 'idle' };
  if (kind === 'keeper' || kind === 'enemy' || kind === 'building') {
    return spriteDef(name) ? { sprite: name, pose: 'idle' } : null;
  }
  if (kind === 'sprite') {
    const [s, pose] = name.split('/');
    const d = s ? spriteDef(s) : undefined;
    return s && d?.poses[pose || 'idle'] ? { sprite: s, pose: pose || 'idle' } : null;
  }
  return null;
}

/**
 * Bake the art. Takes about a second: every sprite frame is painted into atlas pages, uploaded
 * once, and the Stage built over them. `onProgress` gets 0..1 for a loading bar.
 */
export async function createArt(
  ctx: { renderer: Renderer },
  onProgress?: (u: number) => void,
): Promise<Art> {
  const atlas = await bakeAtlas(onProgress);
  const pages = atlas.pages.map((p, i) => ctx.renderer.textureFromSource(p, `hw-atlas-${i}`));
  const pageSizes = atlas.pages.map((p) => `${p.width}×${p.height}`);
  // The textures hold the pixels now. The page canvases are only looked at by the dev gallery,
  // so a release build gives their memory back.
  if (!import.meta.env.DEV) {
    for (let i = 0; i < atlas.pages.length; i++) {
      // The live page is painted again when the traveller's gear changes: it stays.
      if (i === atlas.live) continue;
      const p = atlas.pages[i]!;
      p.width = 0;
      p.height = 0;
    }
  }
  const grain = ctx.renderer.textureFromPixels({
    width: 320,
    height: 180,
    data: new Uint8Array(grainPixels()),
    format: 'rgba8unorm',
    label: 'hw-grain',
  });
  const stage = new Stage(ctx.renderer, atlas, pages, grain, new Backdrops(ctx.renderer));
  const icons = new Map<string, HTMLCanvasElement>();
  const urls = new Map<string, string>();

  function icon(id: string, size = 64): HTMLCanvasElement {
    const key = `${id}@${size}`;
    let cv = icons.get(key);
    if (cv) return cv;
    const src = iconSource(id);
    const [made, g] = canvas(size, size);
    cv = made;
    icons.set(key, cv);
    if (!src) {
      if (import.meta.env.DEV) console.warn(`art: unknown icon ${id}`);
      return cv;
    }
    setCtx(g);
    setSeed(boilSeed(0));
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if ('paint' in src) {
      g.translate(size / 2, size / 2);
      g.scale(size / 44, size / 44);
      src.paint();
      return cv;
    }
    const sp = atlas.sprites.get(src.sprite);
    const pose = sp?.poses.get(src.pose) ?? sp?.idle;
    if (!sp || !pose) {
      if (import.meta.env.DEV) console.warn(`art: icon ${id} has no sprite`);
      return cv;
    }
    const o = pose.start * FRAME_STRIDE;
    const f = atlas.frames;
    const w = f[o + 7]!;
    const h = f[o + 8]!;
    const s = (size * 0.94) / Math.max(w, h);
    g.translate(size / 2 - (f[o + 5]! + w / 2) * s, size / 2 - (f[o + 6]! + h / 2) * s);
    g.scale(s, s);
    paintFrame(sp.def, sp.def.poses[src.pose] ?? sp.def.poses.idle!, 0);
    return cv;
  }

  // Story plates are big (about 4 MB each), so only the last few shown are kept.
  const plates = new Map<string, HTMLCanvasElement>();
  function storyPlate(id: string): HTMLCanvasElement | null {
    const spec = STORY_PLATES[id];
    if (!spec) {
      if (import.meta.env.DEV) console.warn(`art: unknown story plate ${id}`);
      return null;
    }
    let cv = plates.get(id);
    if (cv) {
      plates.delete(id);
      plates.set(id, cv);
      return cv;
    }
    cv = renderSpec(spec, (spec.W ?? 640) * STORY_PLATE_RES, spec.t);
    cv.style.objectFit = 'cover';
    cv.style.objectPosition = `50% ${Math.round(spec.focus * 100)}%`;
    cv.setAttribute('aria-hidden', 'true');
    cv.dataset.plate = id;
    plates.set(id, cv);
    if (plates.size > STORY_PLATE_KEEP) {
      const oldest = plates.keys().next().value;
      if (oldest !== undefined) plates.delete(oldest);
    }
    return cv;
  }

  return {
    stage,
    icon,
    storyPlate,
    storyPlateIds,
    wear(staff, cloak, pack) {
      if (!setTravellerLook(staff, cloak, pack)) return false;
      stage.repaint('hero');
      // Icons of the traveller were drawn in the old look.
      for (const key of icons.keys()) {
        if (!key.startsWith('sprite:hero')) continue;
        icons.delete(key);
        urls.delete(key);
      }
      return true;
    },
    titleCover: () => createTitleCover(stage, ctx.renderer),
    iconUrl(id, size = 64) {
      const key = `${id}@${size}`;
      let u = urls.get(key);
      if (!u) {
        u = icon(id, size).toDataURL('image/png');
        urls.set(key, u);
      }
      return u;
    },
    iconIds: allIconIds,
    plate: renderPlate,
    info: {
      pages: atlas.pages.length,
      frames: atlas.frames.length / FRAME_STRIDE,
      bakeMs: atlas.bakeMs,
      pageSizes,
    },
    atlas,
  };
}
