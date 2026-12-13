// Bakes every sprite frame into atlas pages at boot. `packShelves` is pure (unit-tested);
// `bakeAtlas` needs a DOM canvas.
import { boilSeed, type Ctx2D, setCtx, setSeed } from './ink';
import { paintFrame, SPRITES, type SpriteDef, ZEE_FACE } from './sprites';

export interface PackItem {
  w: number;
  h: number;
}
export interface PackSlot {
  page: number;
  x: number;
  y: number;
}
export interface PackResult {
  slots: PackSlot[];
  /** Used height of each page. */
  heights: number[];
}
/**
 * Shelf packing: tallest first, left to right, new shelf when a row is full, new page when a
 * page is full. `slots[i]` is the top-left corner of `items[i]`; every item is separated from
 * its neighbours and the page edge by `pad` pixels.
 */
export function packShelves(items: readonly PackItem[], pageSize: number, pad: number): PackResult {
  const order = items.map((_, i) => i).sort((a, b) => items[b]!.h - items[a]!.h || a - b);
  const slots: PackSlot[] = new Array(items.length);
  const heights: number[] = [];
  let page = 0;
  let x = pad;
  let y = pad;
  let shelf = 0;
  for (const i of order) {
    const it = items[i]!;
    if (it.w + 2 * pad > pageSize || it.h + 2 * pad > pageSize) {
      throw new Error(`packShelves(): item ${i} (${it.w}×${it.h}) does not fit a ${pageSize} page`);
    }
    if (x + it.w + pad > pageSize) {
      x = pad;
      y += shelf + pad;
      shelf = 0;
    }
    if (y + it.h + pad > pageSize) {
      heights[page] = y;
      page++;
      x = pad;
      y = pad;
      shelf = 0;
    }
    slots[i] = { page, x, y };
    x += it.w + pad;
    if (it.h > shelf) shelf = it.h;
    heights[page] = y + shelf + pad;
  }
  return { slots, heights };
}

/** Floats per frame in `Atlas.frames`: page, u0, v0, u1, v1, ox, oy, w, h (ox..h in units). */
export const FRAME_STRIDE = 9;
export interface AtlasPose {
  start: number;
  n: number;
  fps: number;
  once: boolean;
}
export interface AtlasSprite {
  def: SpriteDef;
  poses: Map<string, AtlasPose>;
  idle: AtlasPose;
  blink: AtlasPose | null;
  /** Painted on demand into the bank page (big, rare figures), not at boot. */
  lazy: boolean;
  /** Its frames are in a page now. Always true for sprites baked at boot. */
  ready: boolean;
  /** `performance.now()` of the last time it was asked for (lazy sprites only). */
  used: number;
}
/**
 * One more page, painted on demand: the big figures a player meets once (a keeper's Hollow, a
 * Warden, the Ringwright) are only in memory while they are on stage.
 */
export interface Bank {
  /** Index of the bank's page among the sprite textures. */
  page: number;
  canvas: HTMLCanvasElement;
  /** The page never grows taller than this; the least recently used sprites make room. */
  maxHeight: number;
  /**
   * Paint these sprites into the page (and drop the ones not used for a while). True when the
   * page was repainted and must be uploaded again.
   */
  load(want: readonly AtlasSprite[]): boolean;
}
export interface Atlas {
  pages: HTMLCanvasElement[];
  frames: Float32Array;
  sprites: Map<string, AtlasSprite>;
  /** Milliseconds the bake took. */
  bakeMs: number;
  /** The on-demand page, when any sprite is lazy. */
  bank: Bank | null;
  /**
   * The page of sprites that can be painted again (`SpriteDef.fit`), or -1. Its canvas is kept
   * for the life of the game.
   */
  live: number;
  /**
   * Paint a `fit` sprite's frames again, as its painter draws them now. Returns the page to
   * upload again, or -1 when the sprite is not on the live page.
   */
  repaint(id: string): number;
}

const PAGE = 4096;
const PAD = 2;
/**
 * Bank page height in play (about 17 MB): room for the largest Hollow, or a Warden and a
 * smaller one. It is a soft limit: figures on stage together always stay.
 */
const BANK_HEIGHT = 1024;
/** A banked sprite nobody has drawn for this long gives its room back at the next repaint. */
const BANK_IDLE_MS = 20000;
// The measuring canvas: 1 px per unit, feet at (MX, MY).
const MW = 420;
const MH = 340;
const MX = 210;
const MY = 280;

function yieldNow(): Promise<void> {
  return new Promise((r) => setTimeout(r, 0));
}

/**
 * Paint every frame of every sprite twice: once small to find its tight bounds, then at full
 * resolution into its packed slot. Yields to the browser every few milliseconds.
 */
export async function bakeAtlas(onProgress?: (u: number) => void): Promise<Atlas> {
  const t0 = performance.now();
  // The one glyph in the atlas uses the bundled display face: wait for it (briefly) or the
  // fallback serif would be baked in.
  try {
    await Promise.race([
      document.fonts.load(ZEE_FACE, 'z'),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    // No font loading here: the fallback face is fine.
  }
  const mc = document.createElement('canvas');
  mc.width = MW;
  mc.height = MH;
  const m = mc.getContext('2d', { willReadFrequently: true }) as Ctx2D;
  interface F {
    d: SpriteDef;
    pose: string;
    i: number;
    x0: number;
    y0: number;
    w: number;
    h: number;
  }
  const list: F[] = [];
  let slice = performance.now();
  for (const d of SPRITES) {
    for (const pose of Object.keys(d.poses)) {
      const P = d.poses[pose]!;
      for (let i = 0; i < P.n; i++) {
        m.setTransform(1, 0, 0, 1, 0, 0);
        m.clearRect(0, 0, MW, MH);
        m.translate(MX, MY);
        setCtx(m);
        if (d.fit) {
          // Every look it can take, one over another: the box holds them all.
          d.fit(() => {
            setSeed(boilSeed(i));
            paintFrame(d, P, i);
          });
        } else {
          setSeed(boilSeed(i));
          paintFrame(d, P, i);
        }
        const px = m.getImageData(0, 0, MW, MH).data;
        let ax = MW;
        let ay = MH;
        let bx = -1;
        let by = -1;
        for (let y = 0; y < MH; y++) {
          const row = y * MW * 4 + 3;
          for (let x = 0; x < MW; x++) {
            if (px[row + x * 4]! > 0) {
              if (x < ax) ax = x;
              if (x > bx) bx = x;
              if (y < ay) ay = y;
              by = y;
            }
          }
        }
        if (bx < 0) {
          ax = MX - 1;
          bx = MX + 1;
          ay = MY - 1;
          by = MY + 1;
        }
        if (import.meta.env?.DEV && (ax === 0 || ay === 0 || bx === MW - 1 || by === MH - 1)) {
          console.warn(`art: sprite ${d.id}/${pose} touches the measuring canvas edge`);
        }
        // One unit of slack around the measured box (measured at 1 px per unit).
        const x0 = ax - MX - 1.5;
        const y0 = ay - MY - 1.5;
        list.push({ d, pose, i, x0, y0, w: bx - ax + 4, h: by - ay + 4 });
      }
    }
    if (performance.now() - slice > 10) {
      await yieldNow();
      slice = performance.now();
    }
  }
  onProgress?.(0.3);
  const items = list.map((f) => ({ w: Math.ceil(f.w * f.d.res), h: Math.ceil(f.h * f.d.res) }));
  // Frames of lazy sprites are measured now and painted later, into the bank page.
  const core: number[] = [];
  const liveKs: number[] = [];
  for (let k = 0; k < list.length; k++) {
    const d = list[k]!.d;
    if (d.fit) liveKs.push(k);
    else if (!d.lazy) core.push(k);
  }
  const corePack = packShelves(
    core.map((k) => items[k]!),
    PAGE,
    PAD,
  );
  const pack = { slots: new Array<PackSlot | undefined>(list.length), heights: corePack.heights };
  for (let n = 0; n < core.length; n++) pack.slots[core[n]!] = corePack.slots[n]!;
  // Sprites that are painted again get one page of their own, after the core pages.
  let live = -1;
  if (liveKs.length > 0) {
    const livePack = packShelves(
      liveKs.map((k) => items[k]!),
      PAGE,
      PAD,
    );
    if (livePack.heights.length !== 1) throw new Error('art: the live sprites need one page');
    live = pack.heights.length;
    pack.heights = [...pack.heights, livePack.heights[0]!];
    for (let n = 0; n < liveKs.length; n++) {
      const s = livePack.slots[n]!;
      pack.slots[liveKs[n]!] = { page: live, x: s.x, y: s.y };
    }
  }
  const pages: HTMLCanvasElement[] = [];
  const ctxs: Ctx2D[] = [];
  for (const h of pack.heights) {
    const cv = document.createElement('canvas');
    cv.width = PAGE;
    cv.height = Math.min(PAGE, Math.ceil(h / 4) * 4);
    pages.push(cv);
    ctxs.push(cv.getContext('2d') as Ctx2D);
  }
  const frames = new Float32Array(list.length * FRAME_STRIDE);
  const sprites = new Map<string, AtlasSprite>();
  /** Paint frame `k` at (x, y) of a page and record where it is. */
  const paintAt = (k: number, g: Ctx2D, page: number, x: number, y: number, ph: number) => {
    const f = list[k]!;
    const it = items[k]!;
    const res = f.d.res;
    g.save();
    g.beginPath();
    g.rect(x, y, it.w, it.h);
    g.clip();
    g.translate(x - f.x0 * res, y - f.y0 * res);
    g.scale(res, res);
    setCtx(g);
    setSeed(boilSeed(f.i));
    paintFrame(f.d, f.d.poses[f.pose]!, f.i);
    g.restore();
    const o = k * FRAME_STRIDE;
    frames[o] = page;
    frames[o + 1] = x / PAGE;
    frames[o + 2] = y / ph;
    frames[o + 3] = (x + it.w) / PAGE;
    frames[o + 4] = (y + it.h) / ph;
  };
  const lazyFrames = new Map<AtlasSprite, number[]>();
  for (let k = 0; k < list.length; k++) {
    const f = list[k]!;
    const it = items[k]!;
    const res = f.d.res;
    const o = k * FRAME_STRIDE;
    frames[o + 5] = f.x0;
    frames[o + 6] = f.y0;
    frames[o + 7] = it.w / res;
    frames[o + 8] = it.h / res;
    let sp = sprites.get(f.d.id);
    if (!sp) {
      sp = {
        def: f.d,
        poses: new Map(),
        idle: null as unknown as AtlasPose,
        blink: null,
        lazy: !!f.d.lazy,
        ready: !f.d.lazy,
        used: 0,
      };
      sprites.set(f.d.id, sp);
      if (sp.lazy) lazyFrames.set(sp, []);
    }
    const s = pack.slots[k];
    if (s) paintAt(k, ctxs[s.page]!, s.page, s.x, s.y, pages[s.page]!.height);
    else lazyFrames.get(sp)!.push(k);
    if (f.i === 0) {
      const P = f.d.poses[f.pose]!;
      sp.poses.set(f.pose, { start: k, n: P.n, fps: P.fps, once: !!P.once });
    }
    if (performance.now() - slice > 10) {
      onProgress?.(0.3 + (0.7 * k) / list.length);
      await yieldNow();
      slice = performance.now();
    }
  }
  for (const sp of sprites.values()) {
    sp.idle = sp.poses.get('idle')!;
    sp.blink = sp.poses.get('blink') ?? null;
  }
  let bank: Bank | null = null;
  if (lazyFrames.size > 0) {
    const cv = document.createElement('canvas');
    cv.width = 4;
    cv.height = 4;
    cv.getContext('2d');
    const loaded: AtlasSprite[] = [];
    const tryPack = (set: readonly AtlasSprite[]) => {
      const ks: number[] = [];
      for (const sp of set) for (const k of lazyFrames.get(sp)!) ks.push(k);
      const pk = packShelves(
        ks.map((k) => items[k]!),
        PAGE,
        PAD,
      );
      return { ks, pk };
    };
    const self: Bank = {
      page: pages.length,
      canvas: cv,
      maxHeight: BANK_HEIGHT,
      load(want) {
        const now = performance.now();
        const add: AtlasSprite[] = [];
        for (const sp of want) {
          if (!sp.lazy || sp.ready || add.includes(sp)) continue;
          sp.used = now;
          add.push(sp);
        }
        if (add.length === 0) return false;
        // Keep what is still in use, most recent first, then the newcomers ahead of them all.
        const keep = loaded
          .filter((sp) => now - sp.used < BANK_IDLE_MS)
          .sort((a, b) => b.used - a.used);
        let set = [...add, ...keep];
        let fit = tryPack(set);
        // Over the height: the least recently used go, but never one on stage this second (two
        // big figures drawn together must not evict each other every frame).
        while (
          set.length > 1 &&
          (fit.pk.heights.length > 1 ||
            ((fit.pk.heights[0] ?? 0) > self.maxHeight &&
              (set.length > add.length ? now - set[set.length - 1]!.used > 1000 : false)))
        ) {
          set = set.slice(0, -1);
          fit = tryPack(set);
        }
        for (const sp of loaded) sp.ready = false;
        loaded.length = 0;
        // Sizing the canvas clears it.
        cv.width = PAGE;
        cv.height = Math.min(PAGE, Math.ceil((fit.pk.heights[0] ?? 4) / 4) * 4);
        const g = cv.getContext('2d') as Ctx2D;
        for (let n = 0; n < fit.ks.length; n++) {
          const s = fit.pk.slots[n]!;
          if (s.page === 0) paintAt(fit.ks[n]!, g, self.page, s.x, s.y, cv.height);
        }
        for (const sp of set) {
          sp.ready = true;
          loaded.push(sp);
        }
        return true;
      },
    };
    bank = self;
  }
  const repaint = (id: string): number => {
    const sp = sprites.get(id);
    if (!sp?.def.fit || live < 0) return -1;
    const g = ctxs[live]!;
    const ph = pages[live]!.height;
    for (const k of liveKs) {
      if (list[k]!.d !== sp.def) continue;
      const s = pack.slots[k]!;
      const it = items[k]!;
      g.clearRect(s.x, s.y, it.w, it.h);
      paintAt(k, g, live, s.x, s.y, ph);
    }
    return live;
  };
  onProgress?.(1);
  return { pages, frames, sprites, bakeMs: performance.now() - t0, bank, live, repaint };
}
