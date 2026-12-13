/**
 * Room at the hearth, drawn (space-r7, D-049): the edge of the warm light as a line exactly at
 * the rule's radius, the lit cells and the next level's ring while a building is in hand, the
 * carried building's footprint in its three states, the arrow to a place that is lit, and the
 * hearth gaining a level: the line rolls out, then the shared moment says what it gave.
 *
 * Gold only. Nothing here is frost: the dark outside the light is not harm, only not yet home.
 * Everything drawn each frame reuses its scratch; nothing in `draw*` or `tick` allocates (the
 * page's boxes are read five times a second, and only while the next level's tag is up).
 */
import type { Stage } from '../../art';
import { BUILDING_DEFS } from '../../content/buildings';
import { GRID, WARMTH } from '../../content/hearth';
import { line } from '../../content/lines';
import { BUILDING_NAMES } from '../../content/lines/hearth';
import type { GameCtx } from '../../game/ctx';
import {
  cellLit,
  type HearthState,
  radiusAt,
  roomGained,
  slotsFor,
  TOP_RANK,
  warmthProgress,
} from '../../rules/hearth';
import type { BuildingId } from '../../rules/types';
import { chip } from '../../ui/kit';
import { showMoment } from '../../ui/moment';

type GroundLayer = Stage['ground'];
type FxLayer = Stage['fx'];

const CELL = GRID.cell;
const GOLD = '#ffd983';
const INK = '#3a2e3f';
/** A place that is not free: dark brown, never frost. */
const BROWN = '#4a3222';
/** A place that is free but outside the light. */
const GREY = '#b9ad9c';

const COLS = GRID.maxX - GRID.minX + 2;
const ROWS = GRID.maxY - GRID.minY + 2;

/** Seconds: the line starts to roll, has rolled, and the plate comes. */
const ROLL_FROM = 0.45;
const ROLL_TO = 1.35;
const GROW_S = 1.5;
/** A press after this long skips to the plate. */
const SKIP_AFTER = 0.8;
/** The next level's ring stays this long after a level-up. */
const RING_S = 2.4;
/** The next level's tag keeps this far from every other box and from the page's edge, CSS px. */
const TAG_GAP = 10;
/** The page's boxes are read again this often while the tag is up, s. */
const TAG_LOOK = 0.2;
/** Boxes the tag steps clear of, at most. */
const TAG_BOXES = 40;
/** Rings of cells a level-up ticks through, at most. */
const TICKS = 4;

export type GhostLook = 'lit' | 'dark' | 'no';

/** What a hearth level gave, in the moment's own lines (most important first). */
export function levelChanges(state: HearthState, from: number, to: number): string[] {
  const out: string[] = [];
  const room = roomGained(state, from, to);
  out.push(
    room >= 2 ? line('hearthScene.level.room', { n: room }) : line('hearthScene.level.further'),
  );
  const keepers = state.keepers.length;
  if (slotsFor(keepers, to) > slotsFor(keepers, from)) out.push(line('hearthScene.level.slot'));
  for (const [kind, def] of Object.entries(BUILDING_DEFS)) {
    if (def.unlockRank !== undefined && def.unlockRank > from && def.unlockRank <= to) {
      out.push(line('hearthScene.level.plan', { building: BUILDING_NAMES[kind as BuildingId] }));
    }
  }
  return out;
}

/**
 * A level-up is owed and its moment will say this itself (a slot, when `plan` is null, or a
 * plan the level unlocks): the scene then keeps its own toast quiet, so it is said once.
 */
export function momentWillSay(state: HearthState, plan: BuildingId | null): boolean {
  const from = state.rankShown ?? state.rank;
  if (from >= state.rank) return false;
  if (plan === null) {
    const keepers = state.keepers.length;
    return slotsFor(keepers, state.rank) > slotsFor(keepers, from);
  }
  const at = BUILDING_DEFS[plan].unlockRank;
  return at !== undefined && at > from && at <= state.rank;
}

/**
 * The hearthstone's own page on the light: how much more warmth the next level needs, what it
 * gives, and what warms a hearth, with the rule's numbers.
 */
export function levelLines(state: HearthState): string[] {
  const out: string[] = [];
  const w = warmthProgress(state);
  if (w.next !== null && state.rank < TOP_RANK) {
    const next = state.rank + 1;
    out.push(line('hearthScene.level.needs', { n: Math.max(0, w.next - w.warmth), next }));
    const room = roomGained(state, state.rank, next);
    out.push(
      room >= 2
        ? line('hearthScene.level.gives', { next, n: room })
        : line('hearthScene.level.givesLittle', { next }),
    );
  }
  out.push(
    line('hearthScene.level.raises', {
      light: WARMTH.perLight,
      keeper: WARMTH.perKeeper,
      building: WARMTH.perBuildingLevel,
      mastery: WARMTH.perMastery,
      gear: WARMTH.perGearLevel,
    }),
  );
  return out;
}

/**
 * The hearth gained a level: the shared moment (D-050), called from here and nowhere else. The
 * scene's old toast and fanfare are gone, so nothing says it twice.
 */
export function showHearthLevel(
  ctx: GameCtx,
  state: HearthState,
  from: number,
  to: number,
): Promise<void> {
  return showMoment(ctx, {
    kind: 'hearth',
    title: line('hearthScene.hud.level', { rank: to }),
    picture: 'sprite:hearth',
    pause: false,
    changes: levelChanges(state, from, to),
  });
}

export class Space {
  /** Seconds into the level-up's growth, or -1. */
  private growT = -1;
  private growFrom = 0;
  private growTo = 0;
  private fromRank = 1;
  private showing = false;
  private ringT = 0;
  private ticks = 0;
  /** Set when the level-up changed what must be saved; the scene takes it. */
  saved = false;

  /** Corners of lit cells, as flags over the grid's corner lattice, for `dotsR`. */
  private readonly corners = new Uint8Array(COLS * ROWS);
  private dotsR = -1;

  /** The next level's tag, on the page over its ring. */
  readonly tag: HTMLElement = chip('', 'lantern');
  private tagText = '';
  private tagX = -9999;
  private tagY = -9999;
  private tagOn = false;

  constructor(private readonly ctx: GameCtx) {
    const t = this.tag;
    t.classList.add('hw-space-tag');
    t.dataset.role = 'next-level';
    // A named box of the page (menus.md §6): it keeps clear of the others, and the fit test
    // reads it with them.
    t.dataset.hud = 'level';
    t.hidden = true;
    t.style.position = 'absolute';
    t.style.left = '0';
    t.style.top = '0';
    t.style.pointerEvents = 'none';
    t.style.whiteSpace = 'nowrap';
  }

  /** The level-up has the page: the scene stands still (its clock too) until it is let go. */
  get holding(): boolean {
    return this.growT >= 0 || this.showing;
  }

  /** The line is rolling out: the camera looks at the hearthstone. */
  get growing(): boolean {
    return this.growT >= 0;
  }

  /** The next level's ring shows: a building is in hand, or a level has just come. */
  ringShown(build: boolean): boolean {
    return build || this.growT >= 0 || this.ringT > 0;
  }

  /**
   * Once an update, before the scene's own work. A level the traveller has not watched arrive
   * (won at home, or while away) starts when `free` (no page or panel over the meadow).
   * Returns true while the scene should stand still.
   */
  tick(dt: number, state: HearthState, free: boolean): boolean {
    if (state.rankShown === undefined || state.rankShown > state.rank) {
      state.rankShown = state.rank;
    }
    if (this.ringT > 0 && !this.showing) this.ringT -= dt;
    if (this.growT < 0) {
      if (!this.showing && free && state.rankShown < state.rank) {
        this.fromRank = state.rankShown;
        this.growFrom = radiusAt(state.rankShown, state.kindle);
        this.growTo = radiusAt(state.rank, state.kindle);
        this.growT = 0;
        this.ticks = 0;
        this.root().dataset.levelUp = 'grow';
      }
      return this.holding;
    }
    this.growT += dt;
    // A soft rising tick as each ring of cells takes the light.
    const u = this.rollU();
    const due = Math.min(TICKS, Math.floor(u * TICKS + 0.001));
    if (due > this.ticks && u > 0) {
      this.ticks = due;
      this.ctx.sfx('chip', { rate: 1 + due * 0.12, gain: 0.7 });
    }
    const skip = this.growT > SKIP_AFTER && this.ctx.input.pressed('confirm');
    if (this.growT >= GROW_S || skip || this.ctx.settings.reducedMotion) {
      this.growT = -1;
      this.showing = true;
      this.ringT = RING_S;
      const from = this.fromRank;
      const to = state.rank;
      state.rankShown = to;
      this.saved = true;
      const root = this.root();
      root.dataset.levelUp = 'moment';
      root.dataset.levelShown = String(to);
      void showHearthLevel(this.ctx, state, from, to).then(() => {
        this.showing = false;
        delete root.dataset.levelUp;
      });
    }
    return true;
  }

  private root(): HTMLElement {
    return this.tag.parentElement ?? this.ctx.ui.root;
  }

  private rollU(): number {
    const u = (this.growT - ROLL_FROM) / (ROLL_TO - ROLL_FROM);
    const c = Math.max(0, Math.min(1, u));
    return c * c * (3 - 2 * c);
  }

  /** The radius the picture shows: the rule's, except while the line rolls out to it. */
  radius(state: HearthState): number {
    if (this.growT >= 0) return this.growFrom + (this.growTo - this.growFrom) * this.rollU();
    // Owed and not yet shown (a page is still over the meadow): the old light, until it grows.
    if (!this.showing && state.rankShown !== undefined && state.rankShown < state.rank) {
      return radiusAt(state.rankShown, state.kindle);
    }
    return radiusAt(state.rank, state.kindle);
  }

  /**
   * The edge of the light: full colour inside, darker and greyer outside, and one warm gold line
   * exactly where "lit" ends. When the hearth is kindled a thinner line stays at its own radius.
   */
  drawEdge(g: GroundLayer, state: HearthState, t: number, calm: boolean): void {
    const r = this.radius(state);
    // Outside: the dusk's own ink, laid as one very wide ring from the line outward.
    const wide = 5200;
    g.ring(0, 0, r + wide / 2, r + wide / 2, INK, wide, 0, 0, 0, 0.3);
    g.dab(0, 0, r, r, GOLD, 0.07, 0.25);
    const breathe = calm ? 5 : 5 + Math.sin((t * Math.PI * 2) / 3);
    g.ring(0, 0, r, r, GOLD, breathe + 6, 0, 0, 0, 0.16);
    g.ring(0, 0, r, r, GOLD, breathe, 0, 0, 0, 0.85);
    if (state.kindle > 0 && this.growT < 0) {
      const own = radiusAt(state.rank, 0);
      if (r - own > 12) g.ring(0, 0, own, own, GOLD, 2.5, 0, 0, 0, 0.5);
    }
  }

  private fillCorners(r: number): void {
    const q = Math.round(r);
    if (q === this.dotsR) return;
    this.dotsR = q;
    const c = this.corners;
    c.fill(0);
    for (let y = GRID.minY; y <= GRID.maxY; y++) {
      for (let x = GRID.minX; x <= GRID.maxX; x++) {
        if (!cellLit(x, y, q)) continue;
        const i = (y - GRID.minY) * COLS + (x - GRID.minX);
        c[i] = 1;
        c[i + 1] = 1;
        c[i + COLS] = 1;
        c[i + COLS + 1] = 1;
      }
    }
  }

  /**
   * The grid as the picture of the rule: a faint gold dot at each corner of a lit cell, none
   * outside the light. Only what the camera sees is drawn.
   */
  drawCells(
    g: GroundLayer,
    state: HearthState,
    camX: number,
    camY: number,
    halfW: number,
    halfH: number,
  ): void {
    this.fillCorners(this.radius(state));
    const c = this.corners;
    const x0 = Math.max(0, Math.floor((camX - halfW) / CELL) - GRID.minX);
    const x1 = Math.min(COLS - 1, Math.ceil((camX + halfW) / CELL) - GRID.minX);
    const y0 = Math.max(0, Math.floor((camY - halfH) / CELL) - GRID.minY);
    const y1 = Math.min(ROWS - 1, Math.ceil((camY + halfH) / CELL) - GRID.minY);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (c[y * COLS + x] !== 1) continue;
        g.dab((x + GRID.minX) * CELL, (y + GRID.minY) * CELL, 7, 7, GOLD, 0.6);
      }
    }
  }

  /**
   * Where the edge will be at the next level: a thin dotted ring, and its tag ("Level 3") on
   * the page over the part of the ring nearest the middle of the view. `w`/`h` are the page in
   * frame px. Call once a frame: with no building in hand (`build`) and no level just come it
   * only puts the tag away.
   */
  drawNext(
    g: GroundLayer,
    state: HearthState,
    build: boolean,
    t: number,
    camX: number,
    camY: number,
    zoom: number,
    w: number,
    h: number,
  ): void {
    const shownRank = this.growT >= 0 ? state.rank : state.rank + 1;
    if (!this.ringShown(build) || shownRank > TOP_RANK) {
      this.putTag(false, 0, 0, '');
      return;
    }
    const r = radiusAt(shownRank, state.kindle);
    const fade = build || this.growT >= 0 ? 1 : Math.min(1, this.ringT);
    g.ring(0, 0, r, r, GOLD, 3.5, 5, 15, t * 5, 0.7 * fade);
    // The tag rides the ring at the place nearest the middle of the view that is clear of the
    // page's own furniture: every named box as the page lays it out now (thirty-two places
    // round the ring are tried; none clear, and the tag waits).
    let sx = 0;
    let sy = 0;
    let best = Number.POSITIVE_INFINITY;
    if (!this.showing) {
      if (t < this.lookAt || t - this.lookAt >= TAG_LOOK) {
        this.lookAt = t;
        this.look(w);
      }
      const edge = TAG_GAP / this.unit;
      const hw = this.tagHalfW;
      const hh = this.tagHalfH;
      const boxes = this.boxes;
      const n = this.boxN * 4;
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const px = w / 2 + (Math.cos(a) * r - camX) * zoom;
        const py = h / 2 + (Math.sin(a) * r - camY) * zoom;
        if (px - hw < edge || px + hw > w - edge || py - hh < edge || py + hh > h - edge) continue;
        let clear = true;
        for (let b = 0; b < n; b += 4) {
          if (
            px + hw > boxes[b]! &&
            px - hw < boxes[b + 2]! &&
            py + hh > boxes[b + 1]! &&
            py - hh < boxes[b + 3]!
          ) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
        const score =
          Math.hypot(px - w / 2, py - h / 2) + (py > h / 2 ? 60 : 0) + (px > w / 2 ? 30 : 0);
        if (score < best) {
          best = score;
          sx = px;
          sy = py;
        }
      }
    }
    if (best === Number.POSITIVE_INFINITY) {
      this.putTag(false, 0, 0, '');
      return;
    }
    if (this.tagRank !== shownRank) {
      this.tagRank = shownRank;
      this.tagLine = line('hearthScene.plans.level', { level: shownRank });
    }
    this.putTag(true, sx, sy, this.tagLine);
  }

  private tagRank = -1;
  private tagLine = '';
  /** The page's named boxes, each grown by the gap: x0, y0, x1, y1 in frame px. */
  private readonly boxes = new Float32Array(TAG_BOXES * 4);
  private boxN = 0;
  private lookAt = -1;
  /** CSS px to one frame px. */
  private unit = 1;
  /** Half the tag's own size, frame px (a guess until it has been seen). */
  private tagHalfW = 84;
  private tagHalfH = 30;

  /**
   * Read where the page's named boxes are (`data-hud`, and a thumb's `data-touch`), so the tag
   * can stand clear of them. Not each frame: every `TAG_LOOK` seconds, and only while the ring
   * shows. `w` is the page's width in frame px.
   */
  private look(w: number): void {
    const root = this.root();
    const frame = root.getBoundingClientRect();
    if (frame.width <= 0 || w <= 0) return;
    const unit = frame.width / w;
    this.unit = unit;
    const gap = TAG_GAP / unit;
    const boxes = this.boxes;
    let n = 0;
    const all = (root.closest('.tc-overlay') ?? root).querySelectorAll<HTMLElement>(
      '[data-hud], [data-touch]',
    );
    for (let i = 0; i < all.length && n < TAG_BOXES; i++) {
      const el = all[i]!;
      if (el.offsetParent === null) continue;
      const box = el.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) continue;
      if (el === this.tag) {
        this.tagHalfW = box.width / unit / 2;
        this.tagHalfH = box.height / unit / 2;
        continue;
      }
      const at = n * 4;
      boxes[at] = (box.left - frame.left) / unit - gap;
      boxes[at + 1] = (box.top - frame.top) / unit - gap;
      boxes[at + 2] = (box.right - frame.left) / unit + gap;
      boxes[at + 3] = (box.bottom - frame.top) / unit + gap;
      n++;
    }
    this.boxN = n;
  }

  private putTag(on: boolean, x: number, y: number, text: string): void {
    const el = this.tag;
    if (on !== this.tagOn) {
      this.tagOn = on;
      el.hidden = !on;
    }
    if (!on) return;
    if (text !== this.tagText) {
      this.tagText = text;
      el.textContent = text;
    }
    const qx = Math.round(x / 4) * 4;
    const qy = Math.round(y / 4) * 4;
    if (qx === this.tagX && qy === this.tagY) return;
    this.tagX = qx;
    this.tagY = qy;
    el.style.transform = `translate(calc(${qx} * var(--tc-unit, 1px)), calc(${qy} * var(--tc-unit, 1px))) translate(-50%, -50%)`;
  }

  /**
   * A carried building's footprint. Gold where it is free and lit. Grey, with the cells outside
   * the light drawn darker, where it is free but its middle is in the dark. Dark brown with a
   * "no" mark where the ground is taken.
   */
  drawGhost(
    g: GroundLayer,
    state: HearthState,
    kind: BuildingId,
    cx: number,
    cy: number,
    look: GhostLook,
  ): void {
    const def = BUILDING_DEFS[kind];
    const x0 = cx * CELL;
    const y0 = cy * CELL;
    const w = def.w * CELL;
    const h = def.h * CELL;
    const mx = x0 + w / 2;
    const my = y0 + h / 2;
    const hex = look === 'lit' ? GOLD : look === 'dark' ? GREY : BROWN;
    if (look === 'lit') {
      g.dab(mx, my, w * 0.56, h * 0.56, GOLD, 0.22, 0.2);
    } else if (look === 'dark') {
      const r = this.radius(state);
      for (let j = 0; j < def.h; j++) {
        for (let i = 0; i < def.w; i++) {
          const lit = cellLit(cx + i, cy + j, r);
          g.dab(
            x0 + (i + 0.5) * CELL,
            y0 + (j + 0.5) * CELL,
            CELL * 0.5,
            CELL * 0.5,
            lit ? GREY : INK,
            lit ? 0.2 : 0.42,
            0.1,
          );
        }
      }
    } else {
      g.dab(mx, my, w * 0.56, h * 0.56, BROWN, 0.2, 0.2);
      // The "no" mark: a ring with a bar through it.
      g.ring(mx, my, 34, 34, BROWN, 8, 0, 0, 0, 0.95);
      for (let i = -2; i <= 2; i++) g.dab(mx + i * 11, my + i * 11, 8, 8, BROWN, 0.95);
    }
    const a = look === 'lit' ? 0.95 : 0.85;
    g.dab(mx, y0, w * 0.52, 5, hex, a);
    g.dab(mx, y0 + h, w * 0.52, 5, hex, a);
    g.dab(x0, my, 5, h * 0.52, hex, a);
    g.dab(x0 + w, my, 5, h * 0.52, hex, a);
  }

  /** "Or put it there": a gold arrow over the ground to a free, lit place, outlined in gold. */
  drawThere(
    g: GroundLayer,
    fx: FxLayer,
    kind: BuildingId,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    t: number,
  ): void {
    const def = BUILDING_DEFS[kind];
    const w = def.w * CELL;
    const h = def.h * CELL;
    const ax = (fromX + def.w / 2) * CELL;
    const ay = (fromY + def.h / 2) * CELL;
    const x0 = toX * CELL;
    const y0 = toY * CELL;
    const bx = x0 + w / 2;
    const by = y0 + h / 2;
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    g.dab(bx, by, w * 0.56, h * 0.56, GOLD, 0.16 * pulse, 0.2);
    g.dab(bx, y0, w * 0.52, 5, GOLD, pulse);
    g.dab(bx, y0 + h, w * 0.52, 5, GOLD, pulse);
    g.dab(x0, by, 5, h * 0.52, GOLD, pulse);
    g.dab(x0 + w, by, 5, h * 0.52, GOLD, pulse);
    const dx = bx - ax;
    const dy = by - ay;
    const d = Math.hypot(dx, dy);
    if (d < CELL) return;
    const ux = dx / d;
    const uy = dy / d;
    // Dots that walk toward the place, from the ghost's edge to the outline's.
    const start = Math.min(w, h) * 0.5 + 20;
    const end = d - Math.min(w, h) * 0.5 - 46;
    const march = (t * 70) % 46;
    for (let s = start + march; s < end; s += 46) {
      g.dab(ax + ux * s, ay + uy * s, 9, 9, GOLD, 0.9);
    }
    // The head, over everything so a tree never hides where it points.
    const hx = ax + ux * (end + 26);
    const hy = ay + uy * (end + 26);
    const px = -uy;
    const py = ux;
    fx.streak(hx, hy, hx - ux * 44 + px * 30, hy - uy * 44 + py * 30, 12, GOLD, 0.95);
    fx.streak(hx, hy, hx - ux * 44 - px * 30, hy - uy * 44 - py * 30, 12, GOLD, 0.95);
  }

  /** A gold outline round a building that can be picked up, or the dotted one it left behind. */
  drawLift(
    g: GroundLayer,
    kind: BuildingId,
    cx: number,
    cy: number,
    t: number,
    left: boolean,
  ): void {
    const def = BUILDING_DEFS[kind];
    const w = def.w * CELL;
    const h = def.h * CELL;
    const mx = cx * CELL + w / 2;
    const my = cy * CELL + h / 2;
    if (left) g.ring(mx, my, w * 0.56, h * 0.5, GOLD, 4, 6, 14, 0, 0.6);
    else g.ring(mx, my, w * 0.6, h * 0.54, GOLD, 6, 22, 12, t * 14, 0.95);
  }
}
