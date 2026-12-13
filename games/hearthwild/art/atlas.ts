// Bakes every sprite frame into atlas pages at boot. `packShelves` is pure (unit-tested);
// `bakeAtlas` needs a DOM canvas.
import { boilSeed, type Ctx2D, setCtx, setSeed } from './ink';
import { paintFrame, SPRITES, type SpriteDef } from './sprites';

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
}
export interface Atlas {
  pages: HTMLCanvasElement[];
  frames: Float32Array;
  sprites: Map<string, AtlasSprite>;
  /** Milliseconds the bake took. */
  bakeMs: number;
}

const PAGE = 4096;
const PAD = 2;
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
        setSeed(boilSeed(i));
        paintFrame(d, P, i);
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
  const pack = packShelves(items, PAGE, PAD);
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
  for (let k = 0; k < list.length; k++) {
    const f = list[k]!;
    const it = items[k]!;
    const s = pack.slots[k]!;
    const g = ctxs[s.page]!;
    const res = f.d.res;
    g.save();
    g.beginPath();
    g.rect(s.x, s.y, it.w, it.h);
    g.clip();
    g.translate(s.x - f.x0 * res, s.y - f.y0 * res);
    g.scale(res, res);
    setCtx(g);
    setSeed(boilSeed(f.i));
    paintFrame(f.d, f.d.poses[f.pose]!, f.i);
    g.restore();
    const ph = pages[s.page]!.height;
    const o = k * FRAME_STRIDE;
    frames[o] = s.page;
    frames[o + 1] = s.x / PAGE;
    frames[o + 2] = s.y / ph;
    frames[o + 3] = (s.x + it.w) / PAGE;
    frames[o + 4] = (s.y + it.h) / ph;
    frames[o + 5] = f.x0;
    frames[o + 6] = f.y0;
    frames[o + 7] = it.w / res;
    frames[o + 8] = it.h / res;
    let sp = sprites.get(f.d.id);
    if (!sp) {
      sp = { def: f.d, poses: new Map(), idle: null as unknown as AtlasPose, blink: null };
      sprites.set(f.d.id, sp);
    }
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
  onProgress?.(1);
  return { pages, frames, sprites, bakeMs: performance.now() - t0 };
}
