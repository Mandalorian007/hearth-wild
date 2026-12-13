// The Stage: the one way scenes draw the world. Sprites from the atlas (feet-anchored,
// y-sorted), ground decals under them, then the warm/cold light map multiplied over both, then
// unlit effects, paper grain and the vignette. No allocation per frame: commands go into
// preallocated typed arrays and are submitted in `end`.
import type { Camera, Frame, Material, Renderer, Texture } from '@thunderclap-engine/engine/render';
import type { ElementId } from '../rules/types';
import type { Atlas, AtlasPose, AtlasSprite } from './atlas';
import { FRAME_STRIDE } from './atlas';
import { BAND, COLD_RGB, ELR, rgb01, srgbToLinear, WARM_RGB } from './ink';
import {
  AMB_BLIGHT,
  AMB_DAY,
  AMB_DUSK,
  AMB_GOLD,
  AMB_MAP,
  AMB_NIGHT,
  type Amb3,
  BAND_H,
  BAND_HORIZON,
  TILE_H,
  TILE_W,
} from './painters/backdrops';
import {
  DECAL_WGSL,
  GLOW_WGSL,
  GRAIN_WGSL,
  LIGHT_BLOCK_FLOATS,
  LIGHTMAP_WGSL,
  MAX_LIGHTS,
  SPRITE_FROST,
  SPRITE_PAINT,
  SPRITE_RIM,
  spriteWgsl,
} from './shaders';

/** World pixels per painted unit: the artifact's 640×360 picture fills the 1920×1080 design. */
export const UNIT = 3;

/** The ambient of a scene: the light map's vertical gradient (sRGB 0..1) and the vignette. */
export interface Ambient {
  top: readonly [number, number, number];
  mid: readonly [number, number, number];
  bottom: readonly [number, number, number];
  vignette: number;
}
function amb(a: Amb3, vignette: number): Ambient {
  return { top: rgb01(a[0]), mid: rgb01(a[1]), bottom: rgb01(a[2]), vignette };
}
/** The artifact's ambients. */
export const AMBIENT = {
  day: amb(AMB_DAY, 0.45),
  gold: amb(AMB_GOLD, 0.55),
  dusk: amb(AMB_DUSK, 0.55),
  night: amb(AMB_NIGHT, 0.55),
  blight: amb(AMB_BLIGHT, 0.7),
  map: amb(AMB_MAP, 0.38),
} as const satisfies Record<string, Ambient>;
export type AmbientId = keyof typeof AMBIENT;

export type LightKind = 'warm' | 'cold' | ElementId;

export interface SpriteOpts {
  /** Pose name; default `idle`. Unknown poses fall back to `idle`. */
  pose?: string;
  /** Face left. */
  flip?: boolean;
  /** Multiplies the painted size. Default 1. */
  scale?: number;
  alpha?: number;
  /** Linear RGB multiplier. */
  tint?: readonly [number, number, number];
  /** Lift off the ground, in world px (the sort point stays at the feet). */
  hop?: number;
  /** Explicit frame of the pose (wraps). `NaN`, like leaving it out, plays the pose by the clock. */
  frame?: number;
  /** 0..1 through a play-once pose (strikes, attacks). */
  progress?: number;
  /** Offsets this sprite's animation clock, in seconds, so a crowd is not in step. */
  phase?: number;
  /** 0..1 flash toward warm white (a hit landing). */
  flash?: number;
  /** 0..1 desaturate. */
  grey?: number;
  /** 0..1 show only the bottom part (a building going up). Default 1. */
  reveal?: number;
  /** Feeds the bloom. Default 0. */
  emissive?: number;
  /** Sort as if the feet were at this y. `NaN`, like leaving it out, sorts by the feet. */
  sortY?: number;
}

/** A sprite options object with every field present: what `spriteOpts()` makes. */
export type SpriteScratch = { -readonly [K in keyof SpriteOpts]-?: SpriteOpts[K] };

/**
 * One layout for every options object the stage reads. Fractions first, so every number field is
 * laid out as a double from the start and a later fractional value never changes the layout.
 */
class Scratch {
  pose = 'idle';
  flip = false;
  scale = 0.5;
  alpha = 0.5;
  tint: readonly [number, number, number] = WHITE;
  hop = 0.5;
  frame = 0.5;
  progress = 0.5;
  phase = 0.5;
  flash = 0.5;
  grey = 0.5;
  reveal = 0.5;
  emissive = 0.5;
  sortY = 0.5;
}

/**
 * The options object to keep and reuse for `stage.sprite`: every field present, at its default.
 * Make one per scene (or per module), set what a sprite needs, call `resetSpriteOpts` between
 * sprites.
 *
 * Use this for anything drawn every frame, instead of an object literal. The stage reads thirteen
 * fields per sprite. Handed objects of more than four different layouts (a literal with other
 * fields, or the same fields in another order, is another layout), V8 falls back to a generic
 * read that makes a small heap object for every fractional number it reads: about 80 bytes per
 * sprite, measured, for the rest of the session. Objects from here share one layout, and the
 * stage copies any other object into one of these first (`adopt`), so only the sprites drawn
 * with a literal pay that price.
 */
export function spriteOpts(): SpriteScratch {
  return resetSpriteOpts(new Scratch());
}

/** Put every field of a `spriteOpts()` object back to its default. Returns the object. */
export function resetSpriteOpts(o: SpriteScratch): SpriteScratch {
  o.pose = 'idle';
  o.flip = false;
  o.scale = 1;
  o.alpha = 1;
  o.tint = WHITE;
  o.hop = 0;
  o.frame = Number.NaN;
  o.progress = 0;
  o.phase = 0;
  o.flash = 0;
  o.grey = 0;
  o.reveal = 1;
  o.emissive = 0;
  o.sortY = Number.NaN;
  return o;
}

/** Where a backdrop comes from; `ArtBackdrops` in `backdrops-gpu.ts` supplies them lazily. */
export interface BackdropSource {
  plate(id: string): Texture;
  tile(palette: string): Texture;
  band(palette: string): Texture;
  /** Linear RGB to clear to behind a palette (its sky top). */
  sky(palette: string): readonly [number, number, number];
}

const S_STRIDE = 14;
/** How far the horizon strip slides per pixel of camera travel (the ground slides 1). */
const HORIZON_SLIDE = 0.12;
const D_STRIDE = 16;
const MAX_SPRITES = 2048;
const MAX_FX_SPRITES = 512;
const MAX_DECALS = 1024;
const WHITE: readonly [number, number, number] = [1, 1, 1];
/** What a sprite drawn without options gets: the shared layout, all defaults. Never written. */
const NO_OPTS: SpriteOpts = spriteOpts();
/** Where `adopt` puts the options of a sprite drawn with some other object. */
const STRAY = new Scratch();

/**
 * Copy options that are not a `spriteOpts()` object into one. Kept out of `pushSprite` so the
 * generic reads (and what they allocate) stay here, charged only to the callers that need them.
 */
function adopt(opts: SpriteOpts): Scratch {
  const o = STRAY;
  o.pose = opts.pose ?? 'idle';
  o.flip = opts.flip ?? false;
  o.scale = opts.scale ?? 1;
  o.alpha = opts.alpha ?? 1;
  o.tint = opts.tint ?? WHITE;
  o.hop = opts.hop ?? 0;
  o.frame = opts.frame ?? Number.NaN;
  o.progress = opts.progress ?? 0;
  o.phase = opts.phase ?? 0;
  o.flash = opts.flash ?? 0;
  o.grey = opts.grey ?? 0;
  o.reveal = opts.reveal ?? 1;
  o.emissive = opts.emissive ?? 0;
  o.sortY = opts.sortY ?? Number.NaN;
  return o;
}
/** Harm's colour, and nothing else's. */
const FROST = '#bfeee6';
/** How much a companion's lit frost feeds the bloom. */
const FROST_EMISSIVE = 0.6;
const O_BACK = 0;
const O_DECAL = 1;
const O_SPRITE = 2;
const O_LIGHT = 3;
const O_GLOW = 4;
const O_FX = 5;
const O_GRAIN = 6;
const O_VIG = 7;
/** How much a round light lifts what it touches (the artifact's 'lighter' pass, see shaders). */
const GLOW_GAIN = 2.2;
const GLOW_ADD = 0.5;

class SpriteList {
  readonly data: Float32Array;
  readonly key: Float32Array;
  readonly order: Uint16Array;
  n = 0;
  constructor(readonly cap: number) {
    this.data = new Float32Array(cap * S_STRIDE);
    this.key = new Float32Array(cap);
    this.order = new Uint16Array(cap);
  }
  /** Insertion sort of the draw order by key (stable; nearly sorted frame to frame). */
  sort(): void {
    const { key, order, n } = this;
    for (let i = 0; i < n; i++) order[i] = i;
    for (let i = 1; i < n; i++) {
      const v = order[i]!;
      const k = key[v]!;
      let j = i - 1;
      while (j >= 0 && key[order[j]!]! > k) {
        order[j + 1] = order[j]!;
        j--;
      }
      order[j + 1] = v;
    }
  }
}
class DecalList {
  readonly data: Float32Array;
  n = 0;
  constructor(readonly cap: number) {
    this.data = new Float32Array(cap * D_STRIDE);
  }
  push(
    kind: number,
    x: number,
    y: number,
    w: number,
    h: number,
    rot: number,
    rgb: readonly [number, number, number] | Float32Array,
    a: number,
    p0 = 0,
    p1 = 0,
    p2 = 0,
    p3 = 0,
    arc = 1,
    emissive = 0,
  ): void {
    if (this.n >= this.cap) return;
    const d = this.data;
    const o = this.n++ * D_STRIDE;
    d[o] = kind;
    d[o + 1] = x;
    d[o + 2] = y;
    d[o + 3] = w;
    d[o + 4] = h;
    d[o + 5] = rot;
    d[o + 6] = rgb[0]!;
    d[o + 7] = rgb[1]!;
    d[o + 8] = rgb[2]!;
    d[o + 9] = a;
    d[o + 10] = p0;
    d[o + 11] = p1;
    d[o + 12] = p2;
    d[o + 13] = p3;
    d[o + 14] = arc;
    d[o + 15] = emissive;
  }
}

const hexCache = new Map<string, Float32Array>();
/** Linear RGB of a hex colour, cached (no allocation after the first use of a colour). */
export function lin(hex: string): Float32Array {
  let v = hexCache.get(hex);
  if (!v) {
    const s = rgb01(hex);
    v = new Float32Array([srgbToLinear(s[0]), srgbToLinear(s[1]), srgbToLinear(s[2])]);
    hexCache.set(hex, v);
  }
  return v;
}
const INK_LIN = lin('#2a2130');
const GOLD_LIN = lin('#ffd983');
const CREAM_LIN = lin('#f6ead0');
/** Frost: harm only. */
const FROST_LIN = lin('#bfeee6');
const VIG_LIN = lin('#22182c');
const BAND_LIN = BAND.map((b) => lin(b[2]));

/** Ground marks drawn under the sprites and lit with them. All sizes in world px. */
export class GroundLayer {
  /** @internal */
  constructor(
    private readonly list: DecalList,
    private readonly stage: Stage,
  ) {}
  /** A soft contact shadow (most sprites already paint their own). */
  shadow(x: number, y: number, rx: number, ry = rx * 0.3, alpha = 0.3): void {
    this.list.push(0, x, y, rx * 2, ry * 2, 0, INK_LIN, alpha, 0.35);
  }
  /** A flat ellipse of colour. `soft` 0 = hard edge, 1 = fades from the centre. */
  dab(x: number, y: number, rx: number, ry: number, hex: string, alpha = 1, soft = 0): void {
    this.list.push(0, x, y, rx * 2, ry * 2, 0, lin(hex), alpha, soft);
  }
  /**
   * A flat rectangle centred on (x, y), `w` by `h`, turned by `rot` radians: walls, water,
   * boards, a lane. `feather` px fades its edge inward; `radius` rounds its corners.
   */
  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    hex: string,
    alpha = 1,
    feather = 1.5,
    radius = 0,
    rot = 0,
  ): void {
    this.list.push(6, x, y, w, h, rot, lin(hex), alpha, feather, radius);
  }
  /** An inked ellipse outline; `dash`/`gap` 0 = solid; `arc` 0..1 draws part of it from the top. */
  ring(
    x: number,
    y: number,
    rx: number,
    ry: number,
    hex: string,
    width: number,
    dash = 0,
    gap = 0,
    offset = 0,
    alpha = 1,
    arc = 1,
  ): void {
    const pad = width * 0.5 + 5;
    this.list.push(
      1,
      x,
      y,
      (rx + pad) * 2,
      (ry + pad) * 2,
      0,
      lin(hex),
      alpha,
      width,
      dash,
      gap,
      offset,
      arc,
    );
  }
  /**
   * The four blessing bands around the traveller's feet. `k0..k3` are each band's size 0..1
   * (0 = not carried), innermost first; they spin with the stage clock.
   */
  bands(x: number, y: number, k0: number, k1: number, k2: number, k3: number, scale = 1): void {
    const t = this.stage.time;
    const u = UNIT * scale;
    const m = Math.max(k0, k1, k2, k3);
    const cy = y + u;
    if (m > 0) this.list.push(0, x, cy, 100 * m * u, 38 * m * u, 0, GOLD_LIN, 0.16, 0);
    for (let i = 3; i >= 0; i--) {
      const k = i === 0 ? k0 : i === 1 ? k1 : i === 2 ? k2 : k3;
      if (k <= 0) continue;
      const b = BAND[i]!;
      const lw = b[3] * u;
      const pad = lw * 0.5 + 5;
      this.list.push(
        1,
        x,
        cy,
        (b[0] * k * u + pad) * 2,
        (b[1] * k * u + pad) * 2,
        0,
        BAND_LIN[i]!,
        1,
        lw,
        b[4][0]! * u,
        b[4][1]! * u,
        t * b[5] * u,
        1,
      );
    }
  }
  /** The befriending ring: a dashed cream guide and a gold arc filled to `trust` 0..1. */
  trustRing(x: number, y: number, trust: number, radius = 40 * UNIT): void {
    const ry = radius * 0.35;
    const u = UNIT;
    const cy = y + u;
    const p0 = 2.4 * u * 0.5 + 5;
    this.list.push(
      1,
      x,
      cy,
      (radius + p0) * 2,
      (ry + p0) * 2,
      0,
      CREAM_LIN,
      0.5,
      2.4 * u,
      3 * u,
      6 * u,
      0,
      1,
    );
    if (trust > 0) {
      const p1 = 4 * u * 0.5 + 5;
      this.list.push(
        1,
        x,
        cy,
        (radius + p1) * 2,
        (ry + p1) * 2,
        0,
        GOLD_LIN,
        1,
        4 * u,
        0,
        0,
        0,
        Math.min(1, trust),
      );
    }
  }
  /** A straight attack telegraph from (x0, y0) to (x1, y1); `u` 0..1 fills it. Frost. */
  telegraphLine(x0: number, y0: number, x1: number, y1: number, width: number, u: number): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) + width;
    this.list.push(
      4,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      len,
      width,
      Math.atan2(dy, dx),
      FROST_LIN,
      0.9,
      0,
      0,
      u,
    );
  }
  /** A round attack telegraph (an ellipse on the ground); `u` 0..1 fills it. Frost. */
  telegraphCircle(x: number, y: number, radius: number, u: number, squash = 0.5): void {
    this.list.push(2, x, y, radius * 2, radius * 2 * squash, 0, FROST_LIN, 0.9, 0, 0, u);
  }
  /** A cone telegraph toward `angle` (radians, 0 = right), `halfAngle` wide. Frost. */
  telegraphCone(
    x: number,
    y: number,
    radius: number,
    angle: number,
    halfAngle: number,
    u: number,
    squash = 0.5,
  ): void {
    this.list.push(
      3,
      x,
      y,
      radius * 2,
      radius * 2 * squash,
      0,
      FROST_LIN,
      0.9,
      halfAngle,
      angle,
      u,
    );
  }
  /** A warm pulsing mark on the ground (the way on, an exit, a thing to pick up). */
  pathMarker(x: number, y: number, radius = 14 * UNIT): void {
    const p = 0.5 + 0.5 * Math.sin(this.stage.time * 3);
    this.list.push(0, x, y, radius * 2, radius * 0.7, 0, GOLD_LIN, 0.22 + 0.12 * p, 0.6);
    this.ring(
      x,
      y,
      radius * (0.8 + 0.2 * p),
      radius * 0.35 * (0.8 + 0.2 * p),
      '#ffd983',
      2.2 * UNIT,
      4 * UNIT,
      5 * UNIT,
      this.stage.time * 20,
      0.9,
    );
  }
}

/** Unlit marks drawn over the light map: sparks, hearts, smoke, washes. */
export class FxLayer {
  /** @internal */
  constructor(
    private readonly list: DecalList,
    private readonly sprites: SpriteList,
    private readonly stage: Stage,
  ) {}
  /** A flat ellipse of colour (the artifact's `dab`). `soft` 1 fades from the centre. */
  dab(
    x: number,
    y: number,
    rx: number,
    ry: number,
    hex: string,
    alpha = 1,
    soft = 0,
    emissive = 0,
  ): void {
    this.list.push(0, x, y, rx * 2, ry * 2, 0, lin(hex), alpha, soft, 0, 0, 0, 1, emissive);
  }
  ring(x: number, y: number, rx: number, ry: number, hex: string, width: number, alpha = 1): void {
    const pad = width * 0.5 + 5;
    this.list.push(1, x, y, (rx + pad) * 2, (ry + pad) * 2, 0, lin(hex), alpha, width, 0, 0, 0, 1);
  }
  /** A flat rectangle over the light map (murk, a pale band of wind). See `GroundLayer.rect`. */
  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    hex: string,
    alpha = 1,
    feather = 1.5,
    radius = 0,
    rot = 0,
  ): void {
    this.list.push(6, x, y, w, h, rot, lin(hex), alpha, feather, radius);
  }
  /** A streak from (x0,y0) to (x1,y1). */
  streak(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    width: number,
    hex: string,
    alpha = 1,
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    this.list.push(
      0,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      Math.hypot(dx, dy) + width,
      width,
      Math.atan2(dy, dx),
      lin(hex),
      alpha,
      0.5,
    );
  }
  /** Tint the whole view (a warm wash when light returns; a fade). */
  wash(hex: string, alpha: number): void {
    const s = this.stage;
    this.list.push(
      0,
      s.viewX + s.viewW / 2,
      s.viewY + s.viewH / 2,
      s.viewW * 4,
      s.viewH * 4,
      0,
      lin(hex),
      alpha,
      0,
    );
  }
  /** Any atlas sprite, unlit and unsorted (hearts, sparks, a keeper's echo). */
  sprite(id: string, x: number, y: number, opts: SpriteOpts = NO_OPTS): void {
    this.stage.pushSprite(this.sprites, id, x, y, opts);
  }
  /**
   * The outline of a sprite, drawn over everything: call it with the same id, place and options
   * as the `stage.sprite` it outlines, and the figure's edge still reads when something stands in
   * front of it (the hero over a Warden). Frost by default: it marks harm. `opts.alpha` scales it.
   */
  rim(id: string, x: number, y: number, opts: SpriteOpts = NO_OPTS, hex: string = FROST): void {
    this.stage.pushSprite(this.sprites, id, x, y, opts, SPRITE_RIM, lin(hex));
  }
}

export class Stage {
  /** Seconds on the stage clock (`tick`); drives boil, idles and spinning bands. */
  time = 0;
  /** Hold boil and idle loops on their first frame (the reduced-motion setting). */
  reducedMotion = false;
  /** Paper grain strength and vignette on/off (settings may turn them down). */
  grain = 0.24;
  /** The view in world px, valid between `begin` and `end`. */
  viewX = 0;
  viewY = 0;
  viewW = 1920;
  viewH = 1080;
  readonly ground: GroundLayer;
  readonly fx: FxLayer;
  /** Counts of the last `end`, for the perf readout. */
  readonly stats = { sprites: 0, decals: 0, lights: 0, fx: 0 };

  private readonly spriteMat: Material;
  private readonly decalMat: Material;
  private readonly lightMat: Material;
  private readonly glowMat: Material;
  private readonly grainMat: Material;
  private readonly backMats = new Map<Texture, Material>();
  private readonly world = new SpriteList(MAX_SPRITES);
  /** Lazy sprites asked for and not yet painted; loaded at the next `begin`. */
  private readonly wanted: AtlasSprite[] = [];
  /** The wall clock, read once a frame in `begin`: the sprite cache's "last asked for" stamp. */
  private now = 0.5;
  private bankTex: Texture | null = null;
  /** The texture of the atlas's live page (sprites that are painted again), if there is one. */
  private liveTex: Texture | null = null;
  private readonly fxSprites = new SpriteList(MAX_FX_SPRITES);
  private readonly decals = new DecalList(MAX_DECALS);
  private readonly fxDecals = new DecalList(MAX_DECALS);
  private readonly block = new Float32Array(LIGHT_BLOCK_FLOATS);
  private lightCount = 0;
  private vignette = 0.55;
  private readonly clearRgb = new Float32Array([0.027, 0.02, 0.04]);
  // Backdrop commands of this frame (at most a few).
  private readonly back: {
    mat: Material;
    x: number;
    y: number;
    w: number;
    h: number;
    u0: number;
    v0: number;
    u1: number;
    v1: number;
  }[] = [];
  private backN = 0;
  // Scratch draw params, reused for every quad.
  private readonly tint = new Float32Array(4);
  private readonly uv = new Float32Array(4);
  private readonly params = new Float32Array(4);
  private readonly p: {
    x: number;
    y: number;
    w: number;
    h: number;
    rotation: number;
    tint: Float32Array;
    uv: Float32Array;
    params: Float32Array;
    emissive: number;
    order: number;
  };

  constructor(
    private readonly renderer: Renderer,
    private readonly atlas: Atlas,
    pages: readonly Texture[],
    grainTex: Texture,
    private readonly backdrops: BackdropSource,
  ) {
    this.p = {
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      rotation: 0,
      tint: this.tint,
      uv: this.uv,
      params: this.params,
      emissive: 0,
      order: 0,
    };
    this.spriteMat = renderer.createMaterial({
      label: 'hw-sprite',
      wgsl: spriteWgsl(pages.length + (atlas.bank ? 1 : 0)),
      textures: pages.length + (atlas.bank ? 1 : 0),
      blend: 'alpha',
      sampler: 'linear-clamp',
    });
    for (let i = 0; i < pages.length; i++) this.spriteMat.setTexture(i, pages[i]!);
    if (atlas.bank) this.uploadBank();
    if (atlas.live >= 0) this.liveTex = pages[atlas.live] ?? null;
    this.decalMat = renderer.createMaterial({
      label: 'hw-decal',
      wgsl: DECAL_WGSL,
      blend: 'alpha',
    });
    this.lightMat = renderer.createMaterial({
      label: 'hw-lightmap',
      wgsl: LIGHTMAP_WGSL,
      blend: 'multiply',
      uniformBytes: LIGHT_BLOCK_FLOATS * 4,
    });
    this.glowMat = renderer.createMaterial({
      label: 'hw-glow',
      wgsl: GLOW_WGSL,
      blend: 'additive',
    });
    this.grainMat = renderer.createMaterial({
      label: 'hw-grain',
      wgsl: GRAIN_WGSL,
      blend: 'multiply',
      textures: 1,
      sampler: 'linear-repeat',
    });
    this.grainMat.setTexture(0, grainTex);
    this.ground = new GroundLayer(this.decals, this);
    this.fx = new FxLayer(this.fxDecals, this.fxSprites, this);
    for (let i = 0; i < 4; i++) {
      this.back.push({ mat: this.spriteMat, x: 0, y: 0, w: 0, h: 0, u0: 0, v0: 0, u1: 1, v1: 1 });
    }
  }

  /** Advance the stage clock. Call once per update. */
  tick(dt: number): void {
    this.time += dt;
  }

  /**
   * Start a frame. `ambient` sets the light map's gradient and the vignette; pass `to` and `u`
   * to cross-fade two ambients (day into dusk).
   */
  begin(camera: Camera, ambient: Ambient, to?: Ambient, u = 0): void {
    const W = camera.screen.width;
    const H = camera.screen.height;
    const z = camera.zoom || 1;
    this.viewW = W / z;
    this.viewH = H / z;
    this.viewX = camera.x + W / 2 - this.viewW / 2;
    this.viewY = camera.y + H / 2 - this.viewH / 2;
    this.now = performance.now();
    if (this.wanted.length > 0) this.loadWanted();
    this.world.n = 0;
    this.fxSprites.n = 0;
    this.decals.n = 0;
    this.fxDecals.n = 0;
    this.lightCount = 0;
    this.backN = 0;
    const b = this.block;
    const k = to ? Math.min(1, Math.max(0, u)) : 0;
    const t2 = to ?? ambient;
    for (let i = 0; i < 3; i++) {
      b[i] = ambient.top[i]! + (t2.top[i]! - ambient.top[i]!) * k;
      b[4 + i] = ambient.mid[i]! + (t2.mid[i]! - ambient.mid[i]!) * k;
      b[8 + i] = ambient.bottom[i]! + (t2.bottom[i]! - ambient.bottom[i]!) * k;
    }
    this.vignette = ambient.vignette + (t2.vignette - ambient.vignette) * k;
    this.clearRgb[0] = 0.027;
    this.clearRgb[1] = 0.02;
    this.clearRgb[2] = 0.04;
  }

  /**
   * A whole painted picture, 640×360 units (1920×1080 px), with its top-left at (x, y):
   * `hearth` (dusk meadow with the paths and the forge clearing), `dusk`, `gold`, `blight`,
   * `map`.
   */
  plate(id: string, x = 0, y = 0): void {
    this.pushBack(
      this.backMat(this.backdrops.plate(id), false),
      x,
      y,
      TILE_W * UNIT,
      TILE_H * UNIT,
      0,
      0,
      1,
      1,
    );
  }

  /**
   * A scrolling field: the palette's ground tiled across the view, and its sky, hills and
   * treeline as a strip whose horizon sits at world y = `horizonY` (so the field's playable
   * ground starts just below it). Palettes: `dusk`, `gold`, `blight`, `<region>:gold`,
   * `<region>:blight`, `ringworks`.
   */
  field(palette: string, horizonY = 0): void {
    const sky = this.backdrops.sky(palette);
    this.clearRgb[0] = sky[0];
    this.clearRgb[1] = sky[1];
    this.clearRgb[2] = sky[2];
    const tw = TILE_W * UNIT;
    const th = TILE_H * UNIT;
    const top = horizonY + (BAND_H - BAND_HORIZON) * UNIT - 2;
    // The strip fades out over its last 26 units: the tile must lie under all of that.
    const y0 = Math.max(this.viewY - 2, top - 27 * UNIT);
    const y1 = this.viewY + this.viewH + 2;
    if (y1 > y0) {
      const x0 = this.viewX - 2;
      const x1 = this.viewX + this.viewW + 2;
      this.pushBack(
        this.backMat(this.backdrops.tile(palette), true),
        x0,
        y0,
        x1 - x0,
        y1 - y0,
        x0 / tw,
        y0 / th,
        x1 / tw,
        y1 / th,
      );
    }
    const bh = BAND_H * UNIT;
    const by = horizonY - BAND_HORIZON * UNIT;
    if (by + bh > this.viewY && by < this.viewY + this.viewH) {
      // The strip wraps every two tiles (`skyBandWrap`), and slides a little with the camera:
      // far hills move slower than the ground. With the camera at 0 it is the artifact's strip.
      const u0 = (this.viewX * HORIZON_SLIDE) / (2 * tw);
      this.pushBack(
        this.backMat(this.backdrops.band(palette), true),
        this.viewX,
        by,
        this.viewW,
        bh,
        u0,
        0.002,
        u0 + this.viewW / (2 * tw),
        0.998,
      );
    }
  }

  private backMat(tex: Texture, repeat: boolean): Material {
    let m = this.backMats.get(tex);
    if (!m) {
      m = this.renderer.createSpriteMaterial({
        texture: tex,
        label: 'hw-backdrop',
        blend: 'alpha',
        sampler: repeat ? 'linear-repeat' : 'linear-clamp',
      });
      this.backMats.set(tex, m);
    }
    return m;
  }
  private pushBack(
    mat: Material,
    x: number,
    y: number,
    w: number,
    h: number,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
  ): void {
    if (this.backN >= this.back.length) return;
    const b = this.back[this.backN++]!;
    b.mat = mat;
    b.x = x;
    b.y = y;
    b.w = w;
    b.h = h;
    b.u0 = u0;
    b.v0 = v0;
    b.u1 = u1;
    b.v1 = v1;
  }

  /** Whether the atlas has this sprite (and, if given, this pose). */
  has(id: string, pose?: string): boolean {
    const s = this.atlas.sprites.get(id);
    return !!s && (pose === undefined || s.poses.has(pose));
  }

  /**
   * Paint these sprites now if they are painted on demand (a keeper's Hollow, a Warden, the
   * Ringwright), so their first frame on stage does not hitch. Call it while a scene loads;
   * drawing one without it works too, one frame late. Other ids are ignored.
   */
  prepare(ids: readonly string[]): void {
    for (const id of ids) {
      const sp = this.atlas.sprites.get(id);
      if (sp?.lazy && !sp.ready && !this.wanted.includes(sp)) this.wanted.push(sp);
    }
    this.loadWanted();
  }
  private loadWanted(): void {
    const bank = this.atlas.bank;
    if (this.wanted.length === 0 || !bank) return;
    const repainted = bank.load(this.wanted);
    this.wanted.length = 0;
    if (repainted) this.uploadBank();
  }
  /**
   * Paint a sprite again as its painter draws it now (the traveller, when what they wear
   * changed) and upload its page. Costs a few milliseconds: for a change, never per frame.
   */
  repaint(id: string): void {
    const page = this.atlas.repaint(id);
    if (page < 0) return;
    const old = this.liveTex;
    this.liveTex = this.renderer.textureFromSource(this.atlas.pages[page]!, `hw-atlas-${page}`);
    this.spriteMat.setTexture(page, this.liveTex);
    old?.destroy();
  }
  private uploadBank(): void {
    const bank = this.atlas.bank;
    if (!bank) return;
    const old = this.bankTex;
    this.bankTex = this.renderer.textureFromSource(bank.canvas, 'hw-atlas-bank');
    this.spriteMat.setTexture(bank.page, this.bankTex);
    old?.destroy();
  }

  /**
   * Draw a sprite with its feet at (x, y) in world px. Sprites are y-sorted among themselves and
   * lit by the light map.
   */
  sprite(id: string, x: number, y: number, opts: SpriteOpts = NO_OPTS): void {
    this.pushSprite(this.world, id, x, y, opts);
  }

  /**
   * @internal
   * Called a hundred times a frame: nothing in here may allocate. The rare paths (a sprite still
   * to paint, a frost twin, options that are not a `spriteOpts()` object) live in their own
   * functions.
   */
  pushSprite(
    list: SpriteList,
    id: string,
    x: number,
    y: number,
    given: SpriteOpts,
    mode: number = SPRITE_PAINT,
    rgb?: ArrayLike<number>,
  ): void {
    const sp = this.atlas.sprites.get(id);
    if (!sp || list.n >= list.cap) return;
    if (sp.lazy && !this.onStage(sp)) return;
    // One layout from here on, every field a value, whatever the caller handed over.
    const opts = given instanceof Scratch ? given : adopt(given);
    let pose: AtlasPose = sp.idle;
    if (opts.pose !== 'idle') pose = sp.poses.get(opts.pose) ?? sp.idle;
    const t = this.time + opts.phase;
    // NaN is "no frame given": the pose plays by the clock.
    const fixed = !Number.isNaN(opts.frame);
    let f: number;
    if (fixed) f = ((Math.floor(opts.frame) % pose.n) + pose.n) % pose.n;
    else if (pose.once) f = Math.min(pose.n - 1, Math.max(0, Math.floor(opts.progress * pose.n)));
    else if (this.reducedMotion && pose.fps < 4) f = 0;
    else if (pose.fps < 4 && pose.n > 2) {
      // Slow boils play there and back, so a breath never jumps at the loop.
      const span = 2 * pose.n - 2;
      f = Math.floor(t * pose.fps) % span;
      if (f >= pose.n) f = span - f;
    } else f = Math.floor(t * pose.fps) % pose.n;
    // A blink every few seconds, out of step between sprites.
    if (pose === sp.idle && sp.blink && !fixed && (t * 1.07 + opts.phase * 2.3) % 3.7 < 0.14) {
      pose = sp.blink;
      f = 0;
    }
    const d = list.data;
    const i = list.n++;
    const o = i * S_STRIDE;
    const tint: ArrayLike<number> = rgb ?? opts.tint;
    d[o] = pose.start + f;
    d[o + 1] = x;
    d[o + 2] = y - opts.hop;
    d[o + 3] = opts.flip ? -opts.scale : opts.scale;
    d[o + 4] = opts.alpha;
    d[o + 5] = tint[0]!;
    d[o + 6] = tint[1]!;
    d[o + 7] = tint[2]!;
    d[o + 8] = opts.flash;
    d[o + 9] = opts.grey;
    d[o + 10] = opts.reveal;
    d[o + 11] = opts.emissive;
    d[o + 12] = mode;
    // NaN is "no sort point given": the feet. Two stores, not one of `a ? b : c`: choosing
    // between a number read from a field and an argument made V8 box the field's number first
    // (12 bytes a sprite, measured).
    const sortY = opts.sortY;
    if (Number.isNaN(sortY)) list.key[i] = y;
    else list.key[i] = sortY;
    if (mode === SPRITE_PAINT && sp.def.frostLit && list === this.world) this.frostTwin(d, o);
  }

  /** A sprite painted on demand: asked for now, on stage from the next frame. */
  private onStage(sp: AtlasSprite): boolean {
    if (!sp.ready) {
      if (!this.wanted.includes(sp)) this.wanted.push(sp);
      return false;
    }
    sp.used = this.now;
    return true;
  }

  /** A companion's frost is its own light: the same frame again, frost only, over the light map. */
  private frostTwin(d: Float32Array, o: number): void {
    const fx = this.fxSprites;
    if (fx.n >= fx.cap) return;
    const fd = fx.data;
    const q = fx.n++ * S_STRIDE;
    for (let k = 0; k < 12; k++) fd[q + k] = d[o + k]!;
    fd[q + 5] = 1;
    fd[q + 6] = 1;
    fd[q + 7] = 1;
    fd[q + 8] = 0;
    fd[q + 9] = 0;
    fd[q + 11] = FROST_EMISSIVE;
    fd[q + 12] = SPRITE_FROST;
  }

  /**
   * A light in the light map. Warm for the traveller's lantern, fires, lamps and windows; cold
   * for everything hostile; an element name for that element's colour. `squash` < 1 flattens it
   * into a pool on the ground (those do not glow); round lights also lift what they touch.
   */
  light(
    x: number,
    y: number,
    radius: number,
    kind: LightKind = 'warm',
    intensity = 1,
    squash = 1,
  ): void {
    const c = kind === 'warm' ? WARM_RGB : kind === 'cold' ? COLD_RGB : ELR[kind];
    this.lightRgb(x, y, radius, c[0] / 255, c[1] / 255, c[2] / 255, intensity, squash);
  }
  /** A light of any colour (sRGB 0..1), for the artifact's exact light lists. */
  lightRgb(
    x: number,
    y: number,
    radius: number,
    r: number,
    g: number,
    b: number,
    intensity = 1,
    squash = 1,
  ): void {
    if (this.lightCount >= MAX_LIGHTS || intensity <= 0 || radius <= 0) return;
    const o = 16 + this.lightCount++ * 8;
    const k = this.block;
    k[o] = x;
    k[o + 1] = y;
    k[o + 2] = radius;
    k[o + 3] = squash;
    k[o + 4] = r;
    k[o + 5] = g;
    k[o + 6] = b;
    k[o + 7] = intensity;
  }

  private drawDecals(frame: Frame, list: DecalList, order: number): void {
    const { p, tint, uv, params } = this;
    const d = list.data;
    p.order = order;
    for (let i = 0; i < list.n; i++) {
      const o = i * D_STRIDE;
      uv[0] = d[o]!;
      uv[1] = d[o + 14]!;
      uv[2] = d[o]!;
      uv[3] = d[o + 14]!;
      p.x = d[o + 1]!;
      p.y = d[o + 2]!;
      p.w = d[o + 3]!;
      p.h = d[o + 4]!;
      p.rotation = d[o + 5]!;
      tint[0] = d[o + 6]!;
      tint[1] = d[o + 7]!;
      tint[2] = d[o + 8]!;
      tint[3] = d[o + 9]!;
      params[0] = d[o + 10]!;
      params[1] = d[o + 11]!;
      params[2] = d[o + 12]!;
      params[3] = d[o + 13]!;
      p.emissive = d[o + 15]!;
      frame.sprite(this.decalMat, p);
    }
  }
  private drawSprites(frame: Frame, list: SpriteList, order: number, sorted: boolean): void {
    const { p, tint, uv, params } = this;
    const d = list.data;
    const fr = this.atlas.frames;
    if (sorted) list.sort();
    p.order = order;
    p.rotation = 0;
    for (let n = 0; n < list.n; n++) {
      const o = (sorted ? list.order[n]! : n) * S_STRIDE;
      const fo = d[o]! * FRAME_STRIDE;
      const sc = d[o + 3]!;
      const s = Math.abs(sc) * UNIT;
      const flip = sc < 0;
      const rev = Math.min(1, Math.max(0, d[o + 10]!));
      const ox = fr[fo + 5]!;
      const oy = fr[fo + 6]!;
      const w = fr[fo + 7]!;
      const h = fr[fo + 8]!;
      const cx = (ox + w / 2) * s;
      // With `reveal`, keep the bottom edge and show the lowest part of the frame.
      const hh = h * rev;
      p.x = d[o + 1]! + (flip ? -cx : cx);
      p.y = d[o + 2]! + (oy + h - hh / 2) * s;
      p.w = w * s;
      p.h = hh * s;
      const u0 = fr[fo + 1]!;
      const u1 = fr[fo + 3]!;
      const v1 = fr[fo + 4]!;
      uv[0] = flip ? u1 : u0;
      uv[1] = v1 - (v1 - fr[fo + 2]!) * rev;
      uv[2] = flip ? u0 : u1;
      uv[3] = v1;
      tint[0] = d[o + 5]!;
      tint[1] = d[o + 6]!;
      tint[2] = d[o + 7]!;
      tint[3] = d[o + 4]!;
      params[0] = fr[fo]!;
      params[1] = d[o + 8]!;
      params[2] = d[o + 9]!;
      params[3] = d[o + 12]!;
      p.emissive = d[o + 11]!;
      frame.sprite(this.spriteMat, p);
    }
  }

  /** Submit the frame: backdrop, decals, sorted sprites, light map, glows, effects, grain, vignette. */
  end(frame: Frame): void {
    const { p, tint, uv, params } = this;
    frame.clear(this.clearRgb[0]!, this.clearRgb[1]!, this.clearRgb[2]!);
    p.rotation = 0;
    p.emissive = 0;
    params[0] = 0;
    params[1] = 0;
    params[2] = 0;
    params[3] = 0;
    tint[0] = 1;
    tint[1] = 1;
    tint[2] = 1;
    tint[3] = 1;
    p.order = O_BACK;
    for (let i = 0; i < this.backN; i++) {
      const b = this.back[i]!;
      p.x = b.x + b.w / 2;
      p.y = b.y + b.h / 2;
      p.w = b.w;
      p.h = b.h;
      uv[0] = b.u0;
      uv[1] = b.v0;
      uv[2] = b.u1;
      uv[3] = b.v1;
      frame.sprite(b.mat, p);
    }
    this.drawDecals(frame, this.decals, O_DECAL);
    this.drawSprites(frame, this.world, O_SPRITE, true);

    // The light map: one multiply quad over the view.
    const k = this.block;
    k[12] = this.viewY;
    k[13] = this.viewH;
    k[14] = this.lightCount;
    k[15] = GLOW_GAIN;
    this.lightMat.setUniforms(k);
    const cx = this.viewX + this.viewW / 2;
    const cy = this.viewY + this.viewH / 2;
    p.rotation = 0;
    p.emissive = 0;
    p.x = cx;
    p.y = cy;
    p.w = this.viewW + 4;
    p.h = this.viewH + 4;
    uv[0] = 0;
    uv[1] = 0;
    uv[2] = 1;
    uv[3] = 1;
    tint[0] = 1;
    tint[1] = 1;
    tint[2] = 1;
    tint[3] = 1;
    p.order = O_LIGHT;
    frame.sprite(this.lightMat, p);
    p.order = O_GLOW;
    for (let i = 0; i < this.lightCount; i++) {
      const o = 16 + i * 8;
      if (k[o + 3]! < 0.999) continue;
      p.x = k[o]!;
      p.y = k[o + 1]!;
      p.w = k[o + 2]!;
      p.h = k[o + 2]!;
      tint[0] = k[o + 4]! * GLOW_ADD;
      tint[1] = k[o + 5]! * GLOW_ADD;
      tint[2] = k[o + 6]! * GLOW_ADD;
      tint[3] = k[o + 7]! * 0.3;
      p.emissive = 0.6;
      frame.sprite(this.glowMat, p);
    }
    this.drawDecals(frame, this.fxDecals, O_FX);
    this.drawSprites(frame, this.fxSprites, O_FX, false);

    p.rotation = 0;
    p.emissive = 0;
    p.x = cx;
    p.y = cy;
    p.w = this.viewW + 4;
    p.h = this.viewH + 4;
    if (this.grain > 0) {
      // 320×180 of noise across the design view, as in the artifact; anchored to the screen.
      uv[0] = 0;
      uv[1] = 0;
      uv[2] = 1;
      uv[3] = 1;
      params[0] = this.grain;
      tint[3] = 1;
      p.order = O_GRAIN;
      frame.sprite(this.grainMat, p);
    }
    if (this.vignette > 0) {
      uv[0] = 5;
      uv[1] = 1;
      uv[2] = 5;
      uv[3] = 1;
      params[0] = this.viewH * 0.42;
      params[1] = this.viewW * 0.62;
      tint[0] = VIG_LIN[0]!;
      tint[1] = VIG_LIN[1]!;
      tint[2] = VIG_LIN[2]!;
      // The artifact blends in sRGB; the same darkening in linear needs a stronger alpha.
      tint[3] = 1 - (1 - Math.min(1, this.vignette)) ** 2.2;
      p.order = O_VIG;
      frame.sprite(this.decalMat, p);
    }
    this.stats.sprites = this.world.n;
    this.stats.decals = this.decals.n;
    this.stats.lights = this.lightCount;
    this.stats.fx = this.fxDecals.n + this.fxSprites.n;
  }
}
