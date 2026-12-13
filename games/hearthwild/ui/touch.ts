/**
 * Touch play (ws/touch, rebuilt in ws/touch-arpg): the walking thumb on one side, the action
 * buttons in an arc under the other, and a pause button, as DOM over the canvas. They press the
 * game's ordinary actions through the engine's `input.addActionSource`, so no scene knows touch
 * exists.
 *
 *   installTouch(ctx);        // once, in main.ts, after the game ctx is built
 *
 * What this module owns:
 * - `data-input` on the overlay root: `touch`, `pad` or `keys`, the device last used. The kit's
 *   glyphs and this sheet key on it. Touch is on from the start on a touch-only device, switches
 *   on at the first finger, and off at the first key, mouse press or pad button.
 * - Moving, three ways (Settings, kept in the save): a free stick that starts under the thumb
 *   and follows it, a fixed stick in the corner, or taps on the ground (`TapWalk`). All three
 *   feed the same move actions, analog.
 * - The buttons (`clusterLayout`): Strike in the corner, Use (only when something is in reach,
 *   named for what it will do, with a ring for holds), Step, Eat and the blessings round it.
 *   Shown only in touch mode, in a play scene (hearth, expedition, meadow), with no panel open.
 *   Menus, panels, the map and the story are DOM buttons already: they take taps.
 * - Prompts on touch: "Press" reads "Tap", and they name the Use button as it reads.
 * - The touch rows for the Settings page (`touchSettingsSection`, placed by `ui/panels.ts`), and
 *   the "turn your device" page in portrait.
 *
 * Why DOM buttons and not canvas zones (`createTouchZones`): the canvas is letterboxed, so on a
 * phone a third of the thumb's reach is outside it; and a first finger on the canvas is also
 * mouse button 0, which is bound to strike. A pad under the HUD takes those touches instead.
 */

import type { ActionSource } from '@thunderclap-engine/engine/input';
import { isTouchOnly } from '@thunderclap-engine/engine/platform';
import { h, button as tcButton, toggle } from '@thunderclap-engine/engine/ui';
import { line, registerLines } from '../content/lines';
import { type Action, TOUCH_MOVES, TOUCH_OPACITIES, type TouchMove } from '../game/actions';
import type { GameCtx } from '../game/ctx';

/** This module's copy. Registered here so the touch layer needs no other workstream's file. */
export const TOUCH_LINES = {
  'touch.use': 'Use',
  'touch.offer': 'Offer',
  'touch.strike': 'Strike',
  'touch.sidestep': 'Sidestep',
  'touch.eat': 'Eat',
  'touch.pause': 'Menu',
  'touch.back': 'Back',
  'touch.move': 'your left thumb',
  'touch.move.right': 'your right thumb',
  'touch.move.tap': 'a tap on the ground',
  'touch.hint.tap': 'Tap the ground to walk',
  'touch.blocked': 'No way there',
  'touch.key.blessing': 'tap its picture',
  'touch.hold': 'hold',
  'touch.set.title': 'Touch',
  'touch.set.move': 'Move with',
  'touch.set.move.float': 'Free stick',
  'touch.set.move.fixed': 'Fixed stick',
  'touch.set.move.tap': 'Tap to walk',
  'touch.set.opacity': 'Button opacity',
  'touch.set.left': 'Left-handed buttons',
  'touch.set.haptics': 'Buzz on press',
  'touch.blessing': 'Blessing {n}',
  'touch.word.press': 'Press',
  'touch.word.tap': 'Tap',
  'touch.turn.title': 'Turn your device',
  'touch.turn.body': 'Hearthwild is a wide book. Turn it on its side and your story goes on.',
  'touch.how.col': 'Touch',
  'touch.how.move': 'Drag a thumb on the left, or tap the ground (Settings)',
  'touch.how.blessings': 'Tap its picture',
  // A page after a fight (a fall, a homecoming) ignores a tap outside it (D-044, press guard).
  'touch.how.menus':
    'Tap what you want. Tap outside a page to close it. A page after a fight closes only by its button.',
} as const;

registerLines(TOUCH_LINES);

/** The buttons, in the order of their slots in `TouchState`. */
export const TOUCH_BUTTONS = [
  'interact',
  'strike',
  'sidestep',
  'eat',
  'blessing1',
  'blessing2',
  'blessing3',
  'blessing4',
  'pause',
] as const;

export type TouchButton = (typeof TOUCH_BUTTONS)[number];

/** Action → button slot. The Use button is also `confirm` (it sets a plan down). */
const SLOT: Readonly<Record<string, number>> = {
  interact: 0,
  confirm: 0,
  strike: 1,
  sidestep: 2,
  eat: 3,
  blessing1: 4,
  blessing2: 5,
  blessing3: 6,
  blessing4: 7,
  pause: 8,
};

const LABEL: Partial<Record<Action, keyof typeof TOUCH_LINES>> = {
  interact: 'touch.use',
  confirm: 'touch.use',
  strike: 'touch.strike',
  sidestep: 'touch.sidestep',
  eat: 'touch.eat',
  pause: 'touch.pause',
  cancel: 'touch.back',
};

/**
 * What the player taps for an action, as they read it on the button ("Use", "Strike"; a
 * blessing is its slot number), or null when touch has no button for it (menus are tapped).
 */
export function touchLabel(action: Action): string | null {
  const blessing = /^blessing([1-4])$/.exec(action)?.[1];
  if (blessing) return blessing;
  const id = LABEL[action];
  return id ? line(id) : null;
}

/**
 * The same, for the middle of a sentence ("Gale Step clears them ({key})"). A blessing's button
 * is its picture: the number on it is small, and "(1)" would read as a key.
 */
export function touchWords(action: Action): string | null {
  return action.startsWith('blessing') ? line('touch.key.blessing') : touchLabel(action);
}

/** The stick's reach in CSS px on a phone, and the fractions of it that read as nothing and as full tilt. */
export const STICK_RADIUS = 56;
const DEAD = 0.14;
const FULL = 0.9;

/**
 * A thumb offset from the stick's centre → a stick vector, length 0..1, into `out`. Inside the
 * dead zone it is zero; from there the length ramps to 1 at `FULL` of the radius and stays: a
 * thumb near the centre walks, a thumb at the rim runs.
 */
export function stickVector(
  dx: number,
  dy: number,
  out: [number, number],
  radius = STICK_RADIUS,
): [number, number] {
  const len = Math.hypot(dx, dy);
  const u = len / radius;
  if (u <= DEAD) {
    out[0] = 0;
    out[1] = 0;
    return out;
  }
  const m = Math.min(1, (u - DEAD) / (FULL - DEAD));
  out[0] = (dx / len) * m;
  out[1] = (dy / len) * m;
  return out;
}

/** The share of the screen's width, on the walking thumb's side, where a stick may start. */
export const MOVE_ZONE = 0.45;

/** True when a touch at `x` (0 at the left edge) is on the walking thumb's side. */
export function inMoveZone(x: number, width: number, leftHanded: boolean): boolean {
  return leftHanded ? x >= width * (1 - MOVE_ZONE) : x <= width * MOVE_ZONE;
}

/** How far from a pinned stick's centre a thumb may land and still take it (in radii). */
export const FIXED_REACH = 2.2;

/**
 * One stick, as numbers: where its centre is, where the knob is, and the vector it gives.
 * Pure (no DOM). A floating stick starts under the thumb and follows a thumb that drags past
 * its rim, so turning back is always one radius away; a pinned stick stays where it is put.
 */
export class Stick {
  /** Centre, in the pad's CSS px. */
  ox = 0;
  oy = 0;
  /** Knob offset from the centre, never past the rim. */
  kx = 0;
  ky = 0;
  /** The vector, each axis -1..1. */
  readonly v: [number, number] = [0, 0];
  active = false;

  /** Its reach in CSS px: it grows with the buttons on a big screen (`stickRadius`). */
  constructor(public radius = STICK_RADIUS) {}

  /** A thumb came down at (px, py) with the stick's centre at (ox, oy). */
  begin(px: number, py: number, ox = px, oy = py): void {
    this.active = true;
    this.ox = ox;
    this.oy = oy;
    this.move(px, py, false);
  }

  /** The thumb is now at (px, py). With `follow`, the centre is dragged after it. */
  move(px: number, py: number, follow: boolean): void {
    if (!this.active) return;
    let dx = px - this.ox;
    let dy = py - this.oy;
    const len = Math.hypot(dx, dy);
    if (len > this.radius) {
      const k = this.radius / len;
      if (follow) {
        this.ox += dx * (1 - k);
        this.oy += dy * (1 - k);
      }
      dx *= k;
      dy *= k;
    }
    this.kx = dx;
    this.ky = dy;
    stickVector(dx, dy, this.v, this.radius);
  }

  end(): void {
    this.active = false;
    this.kx = 0;
    this.ky = 0;
    this.v[0] = 0;
    this.v[1] = 0;
  }
}

// ── Tap to move ──

/** World px: close enough to the tapped place to stop. */
export const TAP_ARRIVE = 34;
/** World px: inside this the traveller slows, so they stop on the place and not past it. */
export const TAP_SLOW = 170;
/** The slowest a tap walks (the hearth reads less than 0.15 as standing). */
const TAP_MIN = 0.42;
/** World px: with a Hollow in a strike's reach, a tap stops this far off and strikes (the strike steps in). */
export const TAP_STRIKE_REACH = 190;
/** A touch shorter than this (ms) that moved less than `TAP_SLOP` px is a tap; else a hold. */
export const TAP_MS = 320;
export const TAP_SLOP = 14;

/**
 * Steer from the hero to a tapped world point: the move vector into `out`, and true once the
 * hero is within `arrive` of it (the vector is then zero).
 */
export function tapSteer(
  hx: number,
  hy: number,
  tx: number,
  ty: number,
  out: [number, number],
  arrive = TAP_ARRIVE,
): boolean {
  const dx = tx - hx;
  const dy = ty - hy;
  const d = Math.hypot(dx, dy);
  if (d <= arrive) {
    out[0] = 0;
    out[1] = 0;
    return true;
  }
  const m =
    d >= TAP_SLOW ? 1 : TAP_MIN + (1 - TAP_MIN) * Math.max(0, (d - arrive) / (TAP_SLOW - arrive));
  out[0] = (dx / d) * m;
  out[1] = (dy / d) * m;
  return false;
}

/**
 * Seconds without progress before a tap walk does something about it. Longer than the 0.2 s
 * between two readings of where the hearth says the traveller is.
 */
export const TAP_STALL = 0.3;
/** How far a walk turns aside to go round what stopped it (degrees), and for how long (s). */
export const TAP_TURN = 60;
export const TAP_ROUND = 0.45;
/** Stopped this close to the tapped place (px), the walk is as good as there: it is the thing. */
export const TAP_NEAR = 120;
/** A way round counts when it brings the traveller this much nearer (px) than ever before. */
const TAP_GAIN = 10;
/** Seconds a walk may go on without getting nearer than it has been before it gives up. */
export const TAP_STUCK = 1.6;

const TURN_COS = Math.cos((TAP_TURN * Math.PI) / 180);
const TURN_SIN = Math.sin((TAP_TURN * Math.PI) / 180);

/**
 * A walk to a tapped place. Pure: `step` takes where the hero is and gives the move vector and
 * what happened: still `walking`, `arrived`, or `blocked`.
 *
 * Stopped by something (no progress for `TAP_STALL` s), it turns `TAP_TURN` degrees aside for
 * `TAP_ROUND` s to slide round it, then heads straight again; if that side is shut too it tries
 * the other. It gives up (`blocked`) as soon as a way round has not brought it nearer (one try
 * along an open wall, both sides in a corner), and at the latest after `TAP_STUCK` s of getting
 * no nearer. `near` then says whether it stopped at the tapped
 * place itself (a tap on a bush stops at the bush) or short of it.
 *
 * A scene that knows its walls may give `step` the way round (`far` > 0: how long the walk
 * still is, and the next point of it in plain sight). The walk then heads for that point at
 * full pace and counts getting nearer along the way, not as the crow flies; it arrives as
 * before, once the tapped place itself is in plain sight (`far` 0).
 */
export class TapWalk {
  x = 0;
  y = 0;
  active = false;
  /** After `blocked`: it stopped within `TAP_NEAR` of the tapped place. */
  near = false;
  readonly v: [number, number] = [0, 0];
  private ax = 0;
  private ay = 0;
  private still = 0;
  /** 0 straight at it; 1 or -1 while going round on that side. */
  private side = 0;
  private sideT = 0;
  /** The side to try first (the one that worked last). */
  private first = 1;
  private tries = 0;
  private best = Number.POSITIVE_INFINITY;
  private stuck = 0;
  private tx = 0;
  private ty = 0;
  /** The last step went by a way round (`far` > 0). */
  private routed = false;

  /** Walk to (x, y), in world px. Calling it again while walking only moves the target. */
  to(x: number, y: number): void {
    // A new place (not the same one, re-aimed under a resting finger) starts the walk afresh.
    if (!this.active || Math.abs(x - this.tx) > 24 || Math.abs(y - this.ty) > 24) {
      this.still = 0;
      this.side = 0;
      this.tries = 0;
      this.best = Number.POSITIVE_INFINITY;
      this.stuck = 0;
      this.tx = x;
      this.ty = y;
    }
    this.active = true;
    this.near = false;
    this.x = x;
    this.y = y;
  }

  stop(): void {
    this.active = false;
    this.still = 0;
    this.side = 0;
    this.v[0] = 0;
    this.v[1] = 0;
  }

  private block(d: number): 'blocked' {
    this.stop();
    this.near = d <= TAP_NEAR;
    return 'blocked';
  }

  /**
   * `round` false (a finger held down steers by hand) never turns aside. `far` > 0: the scene's
   * way round is `far` px long and (`viaX`, `viaY`) is the next point of it.
   */
  step(
    hx: number,
    hy: number,
    dt: number,
    arrive = TAP_ARRIVE,
    round = true,
    far = 0,
    viaX = 0,
    viaY = 0,
  ): 'idle' | 'walking' | 'arrived' | 'blocked' {
    if (!this.active) return 'idle';
    const routed = far > 0;
    if (routed !== this.routed) {
      // The two ways of measuring "nearer" do not compare: start the count again.
      this.routed = routed;
      this.best = Number.POSITIVE_INFINITY;
      this.stuck = 0;
    }
    let d = far;
    if (routed) {
      const dx = viaX - hx;
      const dy = viaY - hy;
      const m = Math.hypot(dx, dy) || 1;
      this.v[0] = dx / m;
      this.v[1] = dy / m;
    } else {
      if (tapSteer(hx, hy, this.x, this.y, this.v, arrive)) {
        this.stop();
        return 'arrived';
      }
      d = Math.hypot(this.x - hx, this.y - hy);
    }
    if (d < this.best - TAP_GAIN) {
      this.best = d;
      this.tries = 0;
      this.stuck = 0;
    } else if (round) {
      this.stuck += dt;
      if (this.stuck >= TAP_STUCK) return this.block(d);
    }
    const moved = Math.abs(hx - this.ax) > 6 || Math.abs(hy - this.ay) > 6;
    if (moved) {
      this.ax = hx;
      this.ay = hy;
      this.still = 0;
    } else this.still += dt;

    if (this.side !== 0) {
      this.sideT += dt;
      // Shut on this side too: straight to the other, if it has not been tried.
      if (this.still >= TAP_STALL && this.tries < 2) {
        this.side = -this.side;
        this.sideT = 0;
        this.still = 0;
        this.tries++;
      } else if (this.sideT >= TAP_ROUND || this.still >= TAP_STALL) {
        this.first = this.side;
        this.side = 0;
        this.still = 0;
      }
    } else if (this.still >= TAP_STALL) {
      // Up against it. At the tapped place, with no way tried that helped, or no leave to turn.
      if (!round || d <= TAP_NEAR || this.tries >= 1) return this.block(d);
      this.side = this.first;
      this.sideT = 0;
      this.still = 0;
      this.tries++;
    }
    if (this.side !== 0) {
      const x = this.v[0];
      const y = this.v[1];
      const m = Math.hypot(x, y) || 1;
      // Full pace while going round: the slow-down is for arriving.
      this.v[0] = (x * TURN_COS - y * TURN_SIN * this.side) / m;
      this.v[1] = (x * TURN_SIN * this.side + y * TURN_COS) / m;
    }
    return 'walking';
  }
}

/**
 * What a finished tap walk does: swing if a Hollow is in a strike's reach (`hollows` counts
 * those), else use what is in reach, else nothing.
 */
export function tapIntent(
  scene: string,
  hollows: number,
  useLive: boolean,
  placing: boolean,
): 'strike' | 'use' | 'none' {
  // On the road and at home alike (the hearth has the whole fighting kit).
  if ((scene === 'expedition' || scene === 'hearth') && hollows > 0 && !placing) return 'strike';
  // In a meadow the offer is a choice of moment, made with the button; a tap only walks.
  if (scene === 'befriend') return 'none';
  // A plan in the hand is set down on purpose, with the button; a tap only walks.
  return useLive && !placing ? 'use' : 'none';
}

// ── Buttons ──

/** CSS px a held finger may slide past a button's rim before the hold lets go. */
export const SLIDE_SLOP = 44;

/** True while a finger at (dx, dy) from a button's centre still holds it. */
export function holdsButton(dx: number, dy: number, radius: number, slop = SLIDE_SLOP): boolean {
  return dx * dx + dy * dy <= (radius + slop) * (radius + slop);
}

export interface Spot {
  /** Centre, in CSS px from the view's top left. */
  x: number;
  y: number;
  /** Diameter. */
  size: number;
}

/** The base button size for a view: 14% of its short side, 52 to 76 CSS px. */
export function touchUnit(view: { width: number; height: number }): number {
  return Math.max(52, Math.min(76, Math.min(view.width, view.height) * 0.14));
}

const EDGE = 14;
const RAD = Math.PI / 180;
/**
 * Degrees round the big button, 180 = level with it towards the screen's middle, 90 = above.
 * With the gaps below they leave at least `BUTTON_GAP` CSS px between any two buttons on every
 * screen from 667x375 up (the blessings are rounded squares: their corners count).
 */
const INNER = [186, 82] as const; // Sidestep, Eat
const OUTER = [174, 145, 115, 85] as const; // blessings 1..4
/** Where Use stands, past the outer arc, up and towards the middle of the screen. */
const USE_AT = 128;
/** Use's size, in button units: big, so the one thing at hand is easy to hit. */
const USE_SIZE = 1.3;
/** CSS px from the big button to the inner arc, and from the inner arc to the outer one. */
const INNER_GAP = 14;
const OUTER_GAP = 12;
/** The least room between two buttons, so a thumb on one never lands on its neighbour. */
export const BUTTON_GAP = 8;

/** The stick's reach for a view: the phone size, grown with the buttons on a tablet. */
export function stickRadius(view: { width: number; height: number }): number {
  return Math.max(STICK_RADIUS, Math.round(touchUnit(view) * 1.04));
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Where a fixed stick rests: in the bottom corner on the walking thumb's side, inside the frame
 * (the canvas), so it never sits on the dark bar beside a letterboxed picture. `frame` is in the
 * same px as the result.
 */
export function stickRest(
  frame: Box,
  leftHanded: boolean,
  radius: number,
  out: { x: number; y: number },
): { x: number; y: number } {
  const inset = EDGE + radius + 22;
  out.x = leftHanded ? frame.right - inset : frame.left + inset;
  out.y = frame.bottom - EDGE - radius - 12;
  return out;
}

/** True when (x, y) is on a button at `spot`, or within `margin` px of its rim. */
export function onSpot(x: number, y: number, spot: Spot, margin = 0): boolean {
  const r = spot.size / 2 + margin;
  const dx = x - spot.x;
  const dy = y - spot.y;
  return dx * dx + dy * dy <= r * r;
}

/**
 * Where the action buttons go. The ring under the thumb holds only what is always there: Strike
 * in the bottom corner, Step beside it and Eat above it, the blessings on a second arc. Use (the
 * verb for the thing at hand: gather, talk, open, set down) comes and goes, so it has a place of
 * its own past the outer arc, and nothing moves when it appears or leaves. The places are the
 * same in every scene: a button a place does not have is absent and the rest stay put.
 * `out[i]` is the spot of `TOUCH_BUTTONS[i]` (pause is placed by `pausePlace`). `leftHanded`
 * mirrors it all to the bottom left.
 */
export function clusterLayout(
  view: { width: number; height: number },
  leftHanded: boolean,
  out: Spot[],
): Spot[] {
  const t = touchUnit(view);
  const s = t * 1.5;
  const cx = view.width - EDGE - s / 2;
  const cy = view.height - EDGE - s / 2;
  const r1 = s / 2 + INNER_GAP + (t * 1.15) / 2;
  const r2 = r1 + (t * 1.15) / 2 + OUTER_GAP + t / 2;
  // Past the blessings' corners (they are rounded squares), with the same room between.
  const u = t * USE_SIZE;
  const r3 = r2 + t * 0.66 + BUTTON_GAP + u / 2;
  const put = (i: number, x: number, y: number, size: number): void => {
    const spot = out[i] ?? { x: 0, y: 0, size: 0 };
    out[i] = spot;
    spot.x = leftHanded ? view.width - x : x;
    spot.y = y;
    spot.size = size;
  };
  const arc = (i: number, r: number, deg: number, size: number): void =>
    put(i, cx + r * Math.cos(deg * RAD), cy - r * Math.sin(deg * RAD), size);
  arc(0, r3, USE_AT, u);
  put(1, cx, cy, s);
  arc(2, r1, INNER[0], t);
  arc(3, r1, INNER[1], t);
  for (let i = 0; i < 4; i++) arc(4 + i, r2, OUTER[i]!, t);
  return out;
}

/**
 * The verb of a prompt for the Use button: "Hold Use to light the hearthstone" → "Light".
 * Null when the line has no "to <verb>" (the button then keeps its own name).
 */
export function promptVerb(text: string): string | null {
  const word = /\bto ([a-z]{2,9})\b/i.exec(text)?.[1];
  return word ? word[0]!.toUpperCase() + word.slice(1).toLowerCase() : null;
}

/** True when a prompt asks for a hold, not a tap. */
export function promptHolds(text: string): boolean {
  return /\bhold\b/i.test(text);
}

/**
 * What the fingers are doing, as the engine reads it once a frame. Pure: no DOM. A tap that
 * starts and ends between two frames still counts as one press (it is latched for a frame).
 */
export class TouchState implements ActionSource {
  private readonly down = new Uint8Array(TOUCH_BUTTONS.length);
  private readonly tapped = new Uint8Array(TOUCH_BUTTONS.length);
  private readonly latched = new Uint8Array(TOUCH_BUTTONS.length);
  private x = 0;
  private y = 0;

  press(slot: number): void {
    this.down[slot] = 1;
    this.tapped[slot] = 1;
  }

  release(slot: number): void {
    this.down[slot] = 0;
  }

  /** The stick, each axis -1..1 (right and down are positive). */
  setStick(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }

  /** Let go of everything (the controls were hidden, the page lost focus). */
  releaseAll(): void {
    this.down.fill(0);
    this.tapped.fill(0);
    this.latched.fill(0);
    this.x = 0;
    this.y = 0;
  }

  update(): void {
    this.latched.set(this.tapped);
    this.tapped.fill(0);
  }

  value(action: string): number {
    switch (action) {
      case 'moveLeft':
        return Math.max(-this.x, 0);
      case 'moveRight':
        return Math.max(this.x, 0);
      case 'moveUp':
        return Math.max(-this.y, 0);
      case 'moveDown':
        return Math.max(this.y, 0);
    }
    const slot = SLOT[action];
    return slot !== undefined && (this.down[slot] || this.latched[slot]) ? 1 : 0;
  }

  /** A finger came down since the last frame: a new press even if the action was still on. */
  fresh(action: string): boolean {
    const slot = SLOT[action];
    return slot !== undefined && this.latched[slot] === 1;
  }
}

export type InputMode = 'touch' | 'pad' | 'keys';

/** The glyph family for the engine's last-used device. */
export function inputMode(device: string): InputMode {
  if (device === 'touch' || device === 'pen') return 'touch';
  return device === 'gamepad' ? 'pad' : 'keys';
}

/** After a finger lifts from a panel, how long its click is waited for before the hand changes. */
const PRESS_SETTLE_MS = 400;

/** An aside in brackets about clicking, with the space before it. */
const CLICK_ASIDE = / ?\([^)]*\bclicks?\b[^)]*\)/;

/** Scenes where the hands are on the field. Everything else is tapped as DOM. */
const PLAY_SCENES: readonly string[] = ['hearth', 'expedition', 'befriend'];

/** Where the pause button goes: in a letterbox bar when there is one, else under the HUD. */
export function pausePlace(
  view: { width: number; height: number },
  frame: { left: number; top: number; right: number; bottom: number },
  size = 48,
  avoid: readonly Spot[] | null = null,
): { right: number; top: number } {
  const side = view.width - frame.right;
  const above = frame.top;
  const room = size + 12;
  if (side >= room) {
    PAUSE_AT.right = Math.round((side - size) / 2);
    PAUSE_AT.top = Math.round(above + 10);
  } else if (above >= room) {
    PAUSE_AT.right = 12;
    PAUSE_AT.top = Math.round((above - size) / 2);
  } else {
    // No bars: below the chips in the top right corner of the page.
    PAUSE_AT.right = 12;
    PAUSE_AT.top = Math.round(above + (frame.bottom - frame.top) * 0.27);
  }
  if (!avoid) return { right: PAUSE_AT.right, top: PAUSE_AT.top };
  // On a short screen the thumb's buttons reach up to where Pause would stand. It gives way:
  // a few px up if that is enough (the chips above it leave that much), else along towards
  // the middle of the screen, past the button it would touch. Twice, for a second neighbour.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < avoid.length && i < PAUSE; i++) {
      const sp = avoid[i]!;
      const h = sp.size / 2 + PAUSE_GAP;
      const left = view.width - PAUSE_AT.right - size;
      if (left >= sp.x + h || left + size <= sp.x - h) continue;
      if (PAUSE_AT.top >= sp.y + h || PAUSE_AT.top + size <= sp.y - h) continue;
      const up = Math.floor(sp.y - h - size);
      if (sp.y > PAUSE_AT.top && PAUSE_AT.top - up <= PAUSE_LIFT && up >= above) {
        PAUSE_AT.top = up;
      } else if (sp.x > view.width / 2) {
        PAUSE_AT.right = Math.ceil(view.width - (sp.x - h));
      } else {
        PAUSE_AT.right = Math.floor(view.width - (sp.x + h) - size);
      }
    }
  }
  return { right: PAUSE_AT.right, top: PAUSE_AT.top };
}

/** CSS px kept between Pause and a thumb button, and how far up Pause may go to keep them. */
const PAUSE_GAP = 4;
const PAUSE_LIFT = 5;
const PAUSE_AT = { right: 0, top: 0 };

const CSS = /* css */ `
.tc-overlay .hw-touch-pad, .tc-overlay .hw-touch, .tc-overlay .hw-rotate {
  position: absolute; inset: 0; touch-action: none; -webkit-touch-callout: none;
  -webkit-user-select: none; user-select: none;
}
.tc-overlay .hw-touch-pad { pointer-events: auto; --ta: 0.9; }
.tc-overlay .hw-touch { pointer-events: none; --ta: 0.9; }
.tc-overlay .hw-touch-pad[hidden], .tc-overlay .hw-touch[hidden] { display: none; }

/* The stick: a gold ring where the thumb came down, and a knob under the thumb. --r is its
   reach (stickRadius): bigger on a tablet, with the buttons. */
.tc-overlay .hw-touch-stick {
  position: absolute; left: 0; top: 0; width: calc(var(--r, 56px) * 2); height: calc(var(--r, 56px) * 2);
  margin: calc(var(--r, 56px) * -1) 0 0 calc(var(--r, 56px) * -1);
  box-sizing: border-box; border-radius: 50%; pointer-events: none;
  border: 3px solid rgba(255, 217, 131, 0.6); background: rgba(42, 33, 48, 0.24);
  opacity: var(--ta); transition: opacity 160ms ease-out;
}
.tc-overlay .hw-touch-knob {
  position: absolute; left: 50%; top: 50%; width: calc(var(--r, 56px) * 0.86); height: calc(var(--r, 56px) * 0.86);
  margin: calc(var(--r, 56px) * -0.43) 0 0 calc(var(--r, 56px) * -0.43);
  box-sizing: border-box; border-radius: 50%; border: 3px solid var(--hw-ink);
  background: radial-gradient(circle at 40% 35%, var(--hw-glow), var(--hw-lantern) 75%);
  box-shadow: 0 0 14px rgba(255, 217, 131, 0.55);
}
/* Free stick at rest: a faint place for a thumb until the first drag, then nothing. */
.tc-overlay .hw-touch-pad[data-move="float"] .hw-touch-stick[data-rest] { opacity: calc(var(--ta) * 0.5); border-style: dashed; }
.tc-overlay .hw-touch-pad[data-move="float"][data-used] .hw-touch-stick[data-rest] { opacity: 0; }
/* Fixed stick at rest: always there, a little quieter. */
.tc-overlay .hw-touch-pad[data-move="fixed"] .hw-touch-stick[data-rest] { opacity: calc(var(--ta) * 0.75); }
.tc-overlay .hw-touch-pad[data-move="tap"] .hw-touch-stick { display: none; }
.tc-overlay .hw-touch-pad[data-want] .hw-touch-knob { animation: hw-touch-want 1400ms ease-in-out infinite; }

/* Tap to walk: a gold mark on the ground where the traveller is going. */
.tc-overlay .hw-touch-mark {
  position: absolute; left: 0; top: 0; width: 44px; height: 22px; margin: -11px 0 0 -22px;
  box-sizing: border-box; border-radius: 50%; pointer-events: none;
  border: 3px solid var(--hw-glow); background: rgba(255, 217, 131, 0.22);
  box-shadow: 0 0 14px rgba(255, 217, 131, 0.8); animation: hw-touch-mark 900ms ease-in-out infinite;
}
.tc-overlay .hw-touch-mark[hidden] { display: none; }
@keyframes hw-touch-mark { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }
.tc-overlay .hw-touch-hint {
  position: absolute; left: 0; top: 0; transform: translate(-50%, -50%); pointer-events: none; white-space: nowrap;
  padding: 6px 12px; border-radius: 999px; border: 2px dashed rgba(255, 217, 131, 0.6);
  background: rgba(42, 33, 48, 0.5); color: var(--hw-glow);
  font-family: var(--tc-font-body); font-weight: 700; font-size: 13px; line-height: 1.2;
}
/* A tap walk that found no way: the mark goes dashed and still, and says so. Gold: it is yours. */
.tc-overlay .hw-touch-no {
  position: absolute; left: 0; top: 0; width: 44px; height: 22px; margin: -11px 0 0 -22px;
  box-sizing: border-box; border-radius: 50%; pointer-events: none;
  border: 3px dashed var(--hw-glow); background: rgba(42, 33, 48, 0.35);
}
.tc-overlay .hw-touch-no[hidden] { display: none; }
.tc-overlay .hw-touch-no b {
  position: absolute; left: 50%; bottom: 100%; transform: translate(-50%, -8px); white-space: nowrap;
  padding: 5px 12px; border-radius: 999px; border: 2px solid var(--hw-glow);
  background: rgba(42, 33, 48, 0.86); color: var(--hw-glow);
  font-family: var(--tc-font-body); font-weight: 700; font-size: 15px; line-height: 1.2;
}
.tc-overlay .hw-touch-pad:not([data-move="tap"]) .hw-touch-hint,
.tc-overlay .hw-touch-pad[data-used] .hw-touch-hint { display: none; }

/* The buttons. Gold: they are yours. Each is placed by clusterLayout (left, top, --s). */
.tc-overlay .hw-tb {
  position: absolute; box-sizing: border-box; width: var(--s, 56px); height: var(--s, 56px);
  margin: calc(var(--s, 56px) / -2) 0 0 calc(var(--s, 56px) / -2); padding: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
  appearance: none; -webkit-appearance: none; pointer-events: auto; touch-action: none; cursor: pointer;
  border: 3px solid var(--hw-ink); border-radius: 50%; color: var(--hw-ink);
  background: radial-gradient(circle at 40% 30%, var(--hw-glow), var(--hw-lantern) 78%);
  box-shadow: 0 4px 0 var(--hw-ink), 0 0 0 2px rgba(255, 217, 131, 0.28);
  font-family: var(--tc-font-body); font-weight: 800; font-size: max(12px, calc(var(--s, 56px) * 0.23)); line-height: 1; letter-spacing: 0.01em;
  opacity: var(--ta); -webkit-tap-highlight-color: transparent; overflow: hidden;
  -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
  transition: transform 60ms ease-out, opacity 160ms ease-out;
}
.tc-overlay .hw-tb[data-down] { opacity: 1; transform: translateY(3px) scale(0.94); box-shadow: 0 1px 0 var(--hw-ink), 0 0 18px rgba(255, 217, 131, 0.9); }
.tc-overlay .hw-tb small { font-size: 11px; font-weight: 700; opacity: 0.85; }
.tc-overlay .hw-tb small:empty { display: none; }
.tc-overlay .hw-tb[hidden] { display: none; }
.tc-overlay .hw-tb svg { width: calc(var(--s, 56px) * 0.36); height: calc(var(--s, 56px) * 0.36); flex: none; display: block; pointer-events: none; }
.tc-overlay .hw-tb svg path { fill: none; stroke: var(--hw-ink); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.tc-overlay .hw-tb[data-touch="strike"] { font-size: calc(var(--s, 56px) * 0.2); }
.tc-overlay .hw-tb[data-touch="sidestep"] { font-size: max(11px, calc(var(--s, 56px) * 0.19)); letter-spacing: -0.01em; }

.tc-overlay .hw-touch-blessings .hw-tb { border-radius: 16px 18px 15px 19px; background: var(--hw-paper); --cd: 0; }
/* The open ring is this blessing's own (the HUD slot's data-ring): lantern gold, never frost. */
.tc-overlay .hw-touch-blessings .hw-tb[data-ring] {
  background: #fff3c9; z-index: 1;
  box-shadow: 0 0 0 5px var(--hw-glow), 0 0 26px 8px rgba(255, 201, 77, 0.85);
  animation: hw-tb-ring 0.7s ease-in-out infinite;
}
@keyframes hw-tb-ring { 50% { box-shadow: 0 0 0 9px var(--hw-glow), 0 0 40px 16px rgba(255, 201, 77, 0.95); } }
@media (prefers-reduced-motion: reduce) { .tc-overlay .hw-touch-blessings .hw-tb[data-ring] { animation: none; } }
.tc-overlay .hw-touch-blessings .hw-tb img { width: 78%; height: 78%; display: block; pointer-events: none; }
.tc-overlay .hw-tb b {
  position: absolute; right: 2px; bottom: 1px; font-size: 11px; line-height: 1.3; padding: 0 4px; border-radius: 8px;
  background: var(--hw-ink); color: var(--hw-glow);
}
.tc-overlay .hw-tb[data-touch="eat"] b { right: auto; left: 50%; top: 2px; bottom: auto; transform: translateX(20%); }
.tc-overlay .hw-tb b:empty { display: none; }
.tc-overlay .hw-tb i.hw-tb-sweep {
  position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: conic-gradient(rgba(42, 33, 48, 0.72) calc(360deg * var(--cd, 0)), rgba(42, 33, 48, 0) 0);
}
.tc-overlay .hw-tb[data-state="ready"] { box-shadow: 0 4px 0 var(--hw-ink), 0 0 16px rgba(255, 217, 131, 0.75); }
.tc-overlay .hw-tb[data-state="active"] { box-shadow: 0 4px 0 var(--hw-ink), 0 0 0 4px var(--hw-glow); }
.tc-overlay .hw-tb[data-dimmed] img { opacity: 0.4; filter: grayscale(1); }
.tc-overlay .hw-tb[data-off] { opacity: calc(var(--ta) * 0.45); }

/* Use: only there when something is in reach, and it says what it will do. A hold fills the ring.
   In the meadow it stays (the one button there): dim paper until a tap would be taken, then gold. */
.tc-overlay .hw-tb[data-touch="interact"] { box-shadow: 0 4px 0 var(--hw-ink), 0 0 20px rgba(255, 217, 131, 0.9); transition: transform 60ms ease-out, opacity 160ms ease-out, visibility 0s; }
.tc-overlay .hw-touch:not([data-scene="befriend"]) .hw-tb[data-touch="interact"]:not([data-live]):not([data-down]) {
  opacity: 0; visibility: hidden; transition: opacity 160ms ease-out 200ms, visibility 0s 360ms;
}
.tc-overlay .hw-touch[data-scene="befriend"] .hw-tb[data-touch="interact"]:not([data-live]):not([data-down]) {
  opacity: calc(var(--ta, 0.9) * 0.4); background: var(--hw-paper); box-shadow: 0 4px 0 var(--hw-ink);
}
/* Friends: there is nothing left to offer, and the way home is the one gold thing to press. */
.tc-overlay:has(.hw-screen[data-mood="friends"]) .hw-touch[data-scene="befriend"] .hw-tb[data-touch="interact"]:not([data-live]):not([data-down]) {
  opacity: 0; visibility: hidden;
}
.tc-overlay .hw-tb i.hw-tb-ring {
  position: absolute; inset: 0; border-radius: 50%; pointer-events: none; display: none;
  background: conic-gradient(#fff6d6 calc(360deg * var(--hold, 0)), rgba(42, 33, 48, 0.5) 0);
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px));
}
.tc-overlay .hw-tb[data-hold] i.hw-tb-ring { display: block; }
.tc-overlay .hw-touch[data-want="strike"] .hw-tb[data-touch="strike"],
.tc-overlay .hw-touch[data-want="sidestep"] .hw-tb[data-touch="sidestep"],
.tc-overlay .hw-touch[data-want="eat"] .hw-tb[data-touch="eat"],
.tc-overlay .hw-touch[data-want="interact"] .hw-tb[data-touch="interact"] { animation: hw-touch-want 1400ms ease-in-out infinite; }
@keyframes hw-touch-want {
  0%, 100% { box-shadow: 0 4px 0 var(--hw-ink), 0 0 0 rgba(255, 217, 131, 0); }
  50% { box-shadow: 0 4px 0 var(--hw-ink), 0 0 26px 6px rgba(255, 217, 131, 0.95); }
}

/* Which buttons each place has. */
/* The fighting buttons are there wherever the fighting kit is (the road, a lit hearth), in the
   same places; where it is not, they are absent and nothing else moves. */
.tc-overlay .hw-touch:not([data-arms]) .hw-tb[data-touch="strike"],
.tc-overlay .hw-touch:not([data-arms]) .hw-tb[data-touch="sidestep"],
.tc-overlay .hw-touch:not([data-arms]) .hw-tb[data-touch="eat"],
.tc-overlay .hw-touch:not([data-arms]) .hw-touch-blessings { display: none; }
/* A plan in both hands: the fighting buttons stay where they are, and wait. */
.tc-overlay .hw-touch[data-full] .hw-tb[data-touch="strike"],
.tc-overlay .hw-touch[data-full] .hw-tb[data-touch="sidestep"],
.tc-overlay .hw-touch[data-full] .hw-tb[data-touch="eat"],
.tc-overlay .hw-touch[data-full] .hw-touch-blessings .hw-tb { opacity: calc(var(--ta) * 0.4); filter: grayscale(0.8); }

/* The Menu button (it was Pause): a book and its word, where the page leaves room. */
.tc-overlay .hw-tb[data-touch="pause"] { width: 48px; height: 48px; margin: 0; gap: 0; background: var(--hw-paper); font-size: 10px; font-weight: 700; line-height: 1.1; border-radius: 14px 16px 13px 17px; }
.tc-overlay .hw-tb[data-touch="pause"] svg { width: 24px; height: 24px; }
.tc-overlay .hw-tb[data-touch="pause"] svg path { stroke-width: 2; }

/* The scenes' HUD under a thumb (their sheets are theirs; these rules only apply on touch). */
.tc-overlay[data-input="touch"] .hwx-bar { display: none; }
/* Plans and Ledger, and the prompt over them, sit between the thumbs: never under a button. */
.tc-overlay[data-input="touch"] .hw-hearth-bar {
  left: calc((100% + var(--hw-touch-left-w, 0px) - var(--hw-touch-right-w, 0px)) / 2);
  bottom: 6px; transform: translateX(-50%); gap: 10px;
}
.tc-overlay[data-input="touch"] .hw-hearth-prompt {
  left: calc(var(--hw-touch-left-w, 0px) + 8px); right: calc(var(--hw-touch-right-w, 0px) + 8px);
  bottom: 62px; gap: 4px;
}
.tc-overlay[data-input="touch"] .hw-hearth-prompt .hw-chip {
  max-width: 100%; box-sizing: border-box; white-space: normal; text-align: center;
  font-size: max(13px, calc(26 * var(--tc-unit, 1px))); padding: 4px 12px; line-height: 1.2;
}
/* A keeper's chip is a button: finger-sized under a finger, and two abreast once there are many. */
.tc-overlay[data-input="touch"] .hw-hearth-keeper { min-height: 44px; box-sizing: border-box; }
.tc-overlay[data-input="touch"] .hw-hearth-keepers[data-many] { display: grid; grid-template-columns: auto auto; justify-content: start; }
@media (pointer: coarse) {
  .tc-overlay .hw-hearth-keeper { min-height: 44px; box-sizing: border-box; }
}
.tc-overlay[data-input="touch"] .hw-hearth-bar .tc-button { min-height: 48px; min-width: 76px; padding: 4px 16px; font-size: max(14px, calc(26 * var(--tc-unit, 1px))); }
/* Map stops are drawn small on a phone: give each a finger-sized place to land. */
.tc-overlay[data-input="touch"] .hw-stop::before { content: ''; position: absolute; inset: -10px; border-radius: 50%; }
.tc-overlay[data-input="touch"] .hw-hearth-pack { right: auto; bottom: auto; left: calc(28 * var(--tc-unit, 1px)); top: 46%; }
.tc-overlay[data-input="touch"][data-hand="left"] .hw-hearth-pack { left: auto; right: calc(28 * var(--tc-unit, 1px)); }
.tc-overlay[data-input="touch"] .hw-screen .tc-button { min-height: min(var(--tc-tap-min, 44px), 44px); }
.tc-overlay[data-input="touch"] .tc-button .hw-keys { display: none; }

/* The touch rows in Settings: there on a device with a touch screen. */
.tc-overlay .hw-touch-settings .hw-seg { flex-wrap: wrap; }
/* Its heading is the first thing in its own box, and still a heading between two sections. */
.tc-overlay .hw-panel .hw-touch-settings h3:first-child { margin-top: 16px; }

/* A phone lays panels out in CSS px, but the pages are drawn in design px (1920 wide): at one
   CSS px each a page is twice the height of the phone. Scale the page to the phone instead. */
.tc-overlay[data-units="css"][data-form-factor] > .tc-layer:is([data-layer="panels"], [data-layer="toasts"]) {
  --tc-unit: clamp(0.55px, calc(100vh / 700), 1px);
}
.tc-overlay[data-units="css"][data-form-factor] .tc-layer[data-layer="panels"] .tc-panel {
  box-sizing: border-box; max-width: calc(100vw - 16px); min-width: 0; overscroll-behavior: contain;
}
/* How to play on a phone: the page is narrow, so the table shows one column, for the hand in
   use (a pad paired with a phone has no keyboard beside it), and what a row does may wrap. */
.tc-overlay[data-units="css"][data-form-factor^="phone"][data-device="gamepad"] .hw-controls [data-col="keys"],
.tc-overlay[data-units="css"][data-form-factor^="phone"]:not([data-device="gamepad"]) .hw-controls [data-col="pad"] { display: none; }
.tc-overlay[data-units="css"][data-form-factor^="phone"] .hw-controls tbody th { white-space: normal; }

/* Portrait: one gentle page. */
.tc-overlay .hw-rotate {
  display: none; pointer-events: auto; flex-direction: column; align-items: center; justify-content: center;
  gap: 18px; padding: 24px; box-sizing: border-box; text-align: center;
  background: radial-gradient(circle at 50% 38%, #4a3f5e 0%, #2a2433 70%); color: var(--hw-text);
}
.tc-overlay .hw-rotate h2 { margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 30px; color: var(--hw-glow); }
.tc-overlay .hw-rotate p { margin: 0; max-width: 300px; font-family: var(--tc-font-body); font-size: 17px; line-height: 1.35; }
.tc-overlay .hw-rotate-book {
  width: 56px; height: 92px; box-sizing: border-box; border: 4px solid var(--hw-glow); border-radius: 12px;
  box-shadow: 0 0 24px rgba(255, 217, 131, 0.45); position: relative; animation: hw-rotate 2600ms ease-in-out infinite;
}
.tc-overlay .hw-rotate-book::after {
  content: ''; position: absolute; left: 50%; bottom: 6px; width: 16px; height: 4px; margin-left: -8px;
  border-radius: 2px; background: var(--hw-glow);
}
@keyframes hw-rotate { 0%, 25% { transform: rotate(0deg); } 60%, 100% { transform: rotate(90deg); } }
@media (orientation: portrait) {
  .tc-overlay[data-input="touch"] .hw-rotate { display: flex; }
}
@media (orientation: portrait) and (pointer: coarse) {
  .tc-overlay .hw-rotate { display: flex; }
}
.tc-overlay[data-reduced-motion] .hw-rotate-book { animation: none; transform: rotate(90deg); }
.tc-overlay[data-reduced-motion] .hw-tb, .tc-overlay[data-reduced-motion] .hw-touch-knob,
.tc-overlay[data-reduced-motion] .hw-touch-mark { animation: none !important; }
`;

let styled: WeakSet<Document> | undefined;

function ensureTouchStyles(doc: Document): void {
  styled ??= new WeakSet();
  if (styled.has(doc)) return;
  styled.add(doc);
  const el = doc.createElement('style');
  el.dataset.hw = 'touch';
  el.textContent = CSS;
  doc.head.append(el);
}

// ── Pictures on the buttons (drawn here, as paths: no image files) ──

/** An open book: the Menu button's picture, by touch and by keys (`ui/panels.ts`). */
export const BOOK_PATH =
  'M12 6.5C9.5 4.6 6.2 4.2 3 5.2v13c3.2-1 6.5-.6 9 1.3 2.5-1.9 5.8-2.3 9-1.3v-13c-3.2-1-6.5-.6-9 1.3zM12 6.5v13';

const ICONS = {
  menu: BOOK_PATH,
  strike: 'M19 5 L8 16 M19 5 l-5 1 M19 5 l-1 5 M5 13 l6 6 M4 20 l3 -3',
  sidestep: 'M5 6 l6 6 l-6 6 M13 6 l6 6 l-6 6',
  eat: 'M10 10 a5.5 5.5 0 1 0 0.01 0 M10 10 c0 -3 1 -5 4 -6 M19 3 v6 M16 6 h6',
  use: 'M12 8.5 a3.5 3.5 0 1 0 0.01 0 M12 2 v3 M12 19 v3 M2 12 h3 M19 12 h3',
  gather: 'M5 19 C5 9 11 5 19 5 C19 13 15 19 5 19 Z M5 19 L13 11',
  talk: 'M4 5 h16 v11 h-9 l-4 4 v-4 h-3 Z',
  light: 'M12 3 C16 8 18 11 18 15 a6 6 0 0 1 -12 0 C6 12 8 10 9 7 C10 9 11 9 12 3 Z',
  open: 'M7 21 V4 h10 v17 M4 21 h16 M14 12 v1.5',
} as const;

type IconId = keyof typeof ICONS;

const VERB_ICON: Readonly<Record<string, IconId>> = {
  gather: 'gather',
  pick: 'gather',
  take: 'gather',
  carry: 'gather',
  store: 'gather',
  greet: 'talk',
  talk: 'talk',
  ask: 'talk',
  offer: 'talk',
  help: 'talk',
  meet: 'talk',
  light: 'light',
  warm: 'light',
  kindle: 'light',
  bank: 'light',
  open: 'open',
  enter: 'open',
  go: 'open',
  leave: 'open',
  read: 'open',
};

/** The picture for a Use verb ("Gather" → a leaf); a plain mark when there is none for it. */
export function verbIcon(verb: string): IconId {
  return VERB_ICON[verb.toLowerCase()] ?? 'use';
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function icon(doc: Document, id: IconId): { svg: SVGElement; path: SVGElement } {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = doc.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', ICONS[id]);
  svg.append(path);
  return { svg, path };
}

// ── Settings rows ──

/**
 * The touch rows for the Settings page: how to move, button opacity, left-handed, buzz.
 * `ui/panels.ts` places it after Comfort, only where there is a touch screen.
 */
export function touchSettingsSection(ctx: GameCtx): HTMLElement {
  const { settings } = ctx;
  const seg = <T extends string | number>(
    label: string,
    id: string,
    attr: string,
    values: readonly T[],
    name: (v: T) => string,
    current: () => T,
    pick: (v: T) => void,
  ): HTMLElement => {
    const buttons = values.map((v) => {
      const b = tcButton(name(v), () => {
        ctx.sfx('confirm');
        pick(v);
        sync();
      });
      b.setAttribute(attr, String(v));
      return b;
    });
    const sync = (): void => {
      for (let i = 0; i < buttons.length; i++) {
        buttons[i]!.setAttribute('aria-pressed', String(values[i] === current()));
      }
    };
    sync();
    return h(
      'div',
      { class: 'tc-field' },
      h('span', { id }, label),
      h('div', { class: 'hw-seg', role: 'group', 'aria-labelledby': id }, ...buttons),
    );
  };
  const move = seg(
    line('touch.set.move'),
    'hw-touch-move-label',
    'data-move',
    TOUCH_MOVES,
    (m) => line(`touch.set.move.${m}`),
    () => settings.get().touchMove,
    (m) => settings.set({ touchMove: m }),
  );
  const opacity = seg(
    line('touch.set.opacity'),
    'hw-touch-opacity-label',
    'data-opacity',
    TOUCH_OPACITIES,
    (v) => `${v}%`,
    () => settings.get().touchOpacity,
    (v) => settings.set({ touchOpacity: v }),
  );
  const left = toggle(line('touch.set.left'), settings.get().touchLeft, (on) =>
    settings.set({ touchLeft: on }),
  );
  const buzz = toggle(line('touch.set.haptics'), settings.get().touchHaptics, (on) =>
    settings.set({ touchHaptics: on }),
  );
  return h(
    'section',
    { class: 'hw-touch-settings', 'data-touch-settings': '' },
    h('h3', null, line('touch.set.title')),
    h('div', { class: 'hw-col' }, move, opacity, left.element, buzz.element),
  );
}

/**
 * What the touch controls cover, for scenes that must keep a sign, an exit or an arrow out from
 * under a thumb. Boxes are in client px (as `getBoundingClientRect` and
 * `ctx.surface.logicalToClient` give). A box with nothing in it is all zeros: the buttons and
 * the stick are both empty while the hands are hidden (keys, a pad, a panel, a menu).
 *
 * The same, as CSS lengths on the overlay root, for HUD rules: `--hw-touch-left-w` and
 * `--hw-touch-left-h` are how far the controls in the frame's bottom left corner reach into the
 * frame (right and up from that corner); `--hw-touch-right-w` and `--hw-touch-right-h` the same
 * for the bottom right. The buttons' corner is as tall as Use's place above them (its width is
 * the buttons' own). Whichever hand is set, `0px` while the hands are hidden. For example
 * `right: max(16px, calc(var(--hw-touch-right-w, 0px) + 12px))`.
 */
export interface TouchKeepOut {
  /** The hands are on the field. */
  readonly shown: boolean;
  /** The fighting buttons (Strike and round it), where the place has them. */
  readonly buttons: Readonly<Box>;
  /** Use's own place, past the cluster: kept while it is hidden, since it comes and goes. */
  readonly use: Readonly<Box>;
  /** The stick at rest (fixed, or a free stick's resting place). Empty when tapping to walk. */
  readonly stick: Readonly<Box>;
  /** The pause button. */
  readonly pause: Readonly<Box>;
}

const keepOuts = new WeakMap<HTMLElement, TouchKeepOut>();

/**
 * The touch controls' boxes on the overlay `root` (`ctx.ui.root`), or null before the touch
 * layer is installed. The object is live (it changes as the layout does): read it, do not keep it.
 */
export function touchKeepOut(root: HTMLElement): Readonly<TouchKeepOut> | null {
  return keepOuts.get(root) ?? null;
}

/** True when a client point is under a shown touch control, or within `margin` px of one. */
export function touchCovers(root: HTMLElement, x: number, y: number, margin = 0): boolean {
  const k = keepOuts.get(root);
  if (!k?.shown) return false;
  return (
    inBox(k.buttons, x, y, margin) ||
    inBox(k.use, x, y, margin) ||
    inBox(k.stick, x, y, margin) ||
    inBox(k.pause, x, y, margin)
  );
}

function inBox(b: Readonly<Box>, x: number, y: number, margin: number): boolean {
  return (
    b.right > b.left &&
    x >= b.left - margin &&
    x <= b.right + margin &&
    y >= b.top - margin &&
    y <= b.bottom + margin
  );
}

export interface TouchControls {
  readonly state: TouchState;
  /** What the controls cover (`touchKeepOut`). */
  keepOut(): Readonly<TouchKeepOut>;
  /**
   * Where a tap is walking the traveller, in world px, or null. The layer steers the ordinary
   * move actions towards it, so a scene needs nothing; one that wants to path round things can
   * read it.
   */
  moveTarget(): Readonly<{ x: number; y: number }> | null;
  dispose(): void;
}

interface BlessingButton {
  el: HTMLButtonElement;
  img: HTMLImageElement;
  sweep: HTMLElement;
  from: HTMLElement | null;
  state: string;
  /** Mirrors the HUD slot's `data-dimmed`: it still casts, a tier lower, with its sweep. */
  dimmed: boolean;
  /** Mirrors the HUD slot's `data-ring`: the open ring is this blessing's own, cast it now. */
  ring: boolean;
  cd: string;
}

/** Scenes that say where the traveller is (`data-hero`, `data-tx`/`data-ty`): a tap can walk. */
/** Seconds the "no way there" cue stays up. */
const NO_WAY_SECONDS = 1.4;
const WATCH: MutationObserverInit = { childList: true, subtree: true, characterData: true };
const TAP_SCENES: readonly string[] = ['hearth', 'expedition', 'befriend'];
/**
 * What the road's screen root answers. `hwHollowAt`: which Hollow is under a point (frame px),
 * or -1. `hwWayTo`: the traveller's way to a world point: 0 when it is in plain sight (walk
 * straight), the walk's length in px when there is a way round (`out` is then the next point of
 * it), -1 when there is none.
 */
type HollowPick = HTMLElement & {
  hwHollowAt?: (x: number, y: number) => number;
  hwWayTo?: (x: number, y: number, out: { x: number; y: number }) => number;
};
/** Seconds Use's place stays a control after it fades. */
const USE_GONE = 0.6;
const USE = 0;
const STRIKE = 1;
const PAUSE = 8;
/**
 * CSS px round a button's rim that still count as the button for a finger on the field: a thumb
 * that misses a button by a little is pressing it, not walking.
 */
const CONTROL_SLOP = 10;
/**
 * World px: tapping to walk, a finger this near the traveller while Use is live is on the thing
 * they stand at. It uses it (a hold is the same hold as on the button) and never walks.
 */
export const TAP_HAND = 110;

/** Build the touch layer on the overlay and feed it into the game's input. */
export function installTouch(ctx: GameCtx): TouchControls {
  const { ui, input } = ctx;
  const root = ui.root;
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const hud = ui.layers.hud;
  ensureTouchStyles(doc);

  const state = new TouchState();
  const offs: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(
    el: EventTarget,
    type: K | string,
    fn: (e: never) => void,
    opts?: AddEventListenerOptions | boolean,
  ): void => {
    el.addEventListener(type, fn as EventListener, opts);
    offs.push(() => el.removeEventListener(type, fn as EventListener, opts));
  };

  // ---- elements ----
  const knob = h('i', { class: 'hw-touch-knob' });
  const stickEl = h(
    'div',
    { class: 'hw-touch-stick', 'data-rest': '', 'aria-hidden': 'true' },
    knob,
  );
  const mark = h('i', { class: 'hw-touch-mark', hidden: '', 'aria-hidden': 'true' });
  const hint = h('div', { class: 'hw-touch-hint', 'aria-hidden': 'true' }, line('touch.hint.tap'));
  const no = h(
    'i',
    { class: 'hw-touch-no', hidden: '', role: 'status' },
    h('b', null, line('touch.blocked')),
  );
  const pad = h('div', { class: 'hw-touch-pad', hidden: '' }, stickEl, mark, no, hint);

  const buttons: HTMLButtonElement[] = [];
  const make = (id: TouchButton, label: string, ...kids: (Node | string)[]): HTMLButtonElement => {
    const el = h(
      'button',
      { class: 'hw-tb', type: 'button', tabindex: '-1', 'data-touch': id, 'aria-label': label },
      ...kids,
    ) as HTMLButtonElement;
    buttons[SLOT[id]!] = el;
    return el;
  };
  // Use: a picture, the verb of what it will do here ("Gather"), "hold" when it needs holding,
  // and a ring that fills while it is held.
  const useName = line('touch.use');
  const offerName = line('touch.offer');
  const useIcon = icon(doc, 'use');
  const useWord = h('span', null, useName);
  const useHold = h('small');
  const use = make(
    'interact',
    useName,
    h('i', { class: 'hw-tb-ring' }),
    useIcon.svg,
    useWord,
    useHold,
  );
  const strike = make(
    'strike',
    line('touch.strike'),
    icon(doc, 'strike').svg,
    line('touch.strike'),
  );
  const sidestepSweep = h('i', { class: 'hw-tb-sweep' });
  const sidestep = make(
    'sidestep',
    line('touch.sidestep'),
    icon(doc, 'sidestep').svg,
    line('touch.sidestep'),
    sidestepSweep,
  );
  const eatCount = h('b');
  const eat = make('eat', line('touch.eat'), icon(doc, 'eat').svg, line('touch.eat'), eatCount);
  const blessings: BlessingButton[] = [];
  const blessingRow = h('div', { class: 'hw-touch-blessings' });
  for (let i = 0; i < 4; i++) {
    const img = h('img', { alt: '' }) as HTMLImageElement;
    const sweep = h('i', { class: 'hw-tb-sweep' });
    const el = make(TOUCH_BUTTONS[4 + i]!, line('touch.blessing', { n: i + 1 }), img, sweep);
    el.hidden = true;
    blessings.push({ el, img, sweep, from: null, state: '', dimmed: false, ring: false, cd: '' });
    blessingRow.append(el);
  }
  // The Menu button: it opens the book, and the game waits under it. It keeps the pause
  // button's name and place (`data-touch="pause"`), and wears a gold dot when something in
  // the book is ready.
  const pause = make(
    'pause',
    line('touch.pause'),
    icon(doc, 'menu').svg,
    line('touch.pause'),
    h('span', { class: 'hw-menu-dot', hidden: '', 'aria-hidden': 'true' }),
  );
  pause.dataset.hud = 'menu';
  const layer = h(
    'div',
    { class: 'hw-touch', hidden: '' },
    pause,
    blessingRow,
    eat,
    use,
    sidestep,
    strike,
  );

  const turn = h(
    'div',
    { class: 'hw-rotate', role: 'status' },
    h('div', { class: 'hw-rotate-book', 'aria-hidden': 'true' }),
    h('h2', null, line('touch.turn.title')),
    h('p', null, line('touch.turn.body')),
  );

  // The pad sits under the HUD (its buttons stay tappable); the buttons sit over it, under panels.
  hud.before(pad);
  (ui.layers.captions ?? hud).after(layer);
  root.append(turn);
  if ((win?.navigator.maxTouchPoints ?? 0) > 0) root.dataset.touchable = '';

  // ---- mode ----
  let mode: InputMode = 'keys';
  let shown = false;
  let scene = '';
  let dirty = true;
  /** Seconds since the buttons last copied the HUD (the engine may step more than once a frame). */
  let sinceMirror = 0;
  let screenEl: HTMLElement | null = null;
  let promptEl: HTMLElement | null = null;
  let eatFrom: HTMLElement | null = null;
  let eatN: HTMLElement | null = null;
  let eatText = '';
  let stepFrom: HTMLElement | null = null;
  let stepCd = '';
  let eatOff = false;
  let useLive = false;
  /** The fighting kit is in the hands here: the road, or a lit hearth. */
  let kit = false;
  let placingSeen = '';
  let useGone = 0;
  let useHolds = false;
  let useVerb = '';
  let holdShown = '';
  let holdT = 0;

  // ---- settings ----
  let kind: TouchMove = 'float';
  let leftHanded = false;
  let haptics = true;
  const moveKind = (): TouchMove => {
    const want = ctx.settings.get().touchMove;
    return want === 'tap' && !TAP_SCENES.includes(scene) ? 'float' : want;
  };
  const moveWord = (): string =>
    kind === 'tap' ? line('touch.move.tap') : line(leftHanded ? 'touch.move.right' : 'touch.move');

  const press = line('touch.word.press');
  const tap = line('touch.word.tap');

  const swapWord = (el: Element, from: string, to: string): boolean => {
    let changed = false;
    for (const node of el.childNodes) {
      if (node.nodeType === 1 && (node as Element).classList.contains('hw-keys')) continue;
      const text = node.textContent ?? '';
      if (node.nodeType === 3 || (node.nodeType === 1 && node.childNodes.length <= 1)) {
        if (text === from || text.startsWith(`${from} `)) {
          node.textContent = to + text.slice(from.length);
          changed = true;
        }
      }
    }
    return changed;
  };

  /**
   * A prompt written for a mouse too ("Tap or hold (a click strikes too): ...") loses the aside
   * about clicking: there is no click on a phone. The words it had are kept on the chip.
   */
  const dropClick = (chip: HTMLElement): void => {
    for (const node of chip.childNodes) {
      if (node.nodeType === 1 && (node as Element).classList.contains('hw-keys')) continue;
      if (node.nodeType !== 3 && node.childNodes.length > 1) continue;
      const text = node.textContent ?? '';
      if (!text.includes('click')) continue;
      const said = text.replace(CLICK_ASIDE, '');
      if (said === text) continue;
      chip.dataset.hwClick = text;
      node.textContent = said;
      return;
    }
  };

  /** Undo "Tap" on prompts a scene will not rebuild (it caches them by their text). */
  const untap = (): void => {
    for (const el of hud.querySelectorAll('[data-hw-tap]')) {
      swapWord(el, tap, press);
      el.removeAttribute('data-hw-tap');
    }
    for (const el of hud.querySelectorAll<HTMLElement>('[data-hw-click]')) {
      const text = el.dataset.hwClick ?? '';
      const said = text.replace(CLICK_ASIDE, '');
      for (const node of el.childNodes) {
        if (node.textContent === said) node.textContent = text;
      }
      delete el.dataset.hwClick;
    }
  };

  // A press that began on a panel keeps the hand it began with until its click: changing hands
  // shows or hides key chips, the tab row closes up, and the click would land on another tab.
  let panelPress = false;
  let pressTimer = 0;

  const syncMode = (): void => {
    const next = inputMode(input.lastDevice);
    if (next === mode && root.dataset.input === next) return;
    if (panelPress && root.dataset.input === mode) return;
    mode = next;
    root.dataset.input = next;
    if (next !== 'touch') untap();
    dirty = true;
  };
  offs.push(input.on('device', syncMode));

  /** The press on a panel is over (its click came, or never will): take up the hand now. */
  const settlePress = (): void => {
    if (pressTimer) window.clearTimeout(pressTimer);
    pressTimer = 0;
    if (!panelPress) return;
    panelPress = false;
    syncMode();
  };
  /** A lifted finger's click follows in a moment; a drag or a scroll never sends one. */
  const pressLifted = (): void => {
    if (!panelPress) return;
    if (pressTimer) window.clearTimeout(pressTimer);
    pressTimer = window.setTimeout(settlePress, PRESS_SETTLE_MS);
  };
  offs.push(settlePress);

  // A finger anywhere (a menu button, a panel) is touch; a mouse press anywhere is not.
  on(
    doc,
    'pointerdown',
    (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Node && ui.layers.panels.contains(t)) {
        if (pressTimer) window.clearTimeout(pressTimer);
        pressTimer = 0;
        panelPress = true;
      } else settlePress();
      if (e.pointerType === 'touch' || e.pointerType === 'pen') input.lastDevice = 'touch';
      else if (e.pointerType === 'mouse') input.lastDevice = 'mouse';
    },
    true,
  );
  on(doc, 'pointerup', pressLifted, true);
  on(doc, 'pointercancel', pressLifted, true);
  // By the capture phase the click has its target: the row may move now.
  on(doc, 'click', settlePress, true);
  // No long-press menu, no text selection and no pinch while a finger is the hand in use. A
  // touch that starts on an open panel is the panel's: none of this touches it.
  const panelsLayer = ui.layers.panels;
  const onPanel = (e: Event): boolean => {
    const t = e.target;
    return t instanceof Node && panelsLayer.contains(t);
  };
  on(doc, 'contextmenu', (e: Event) => {
    if (mode === 'touch' && !onPanel(e)) e.preventDefault();
  });
  on(doc, 'selectstart', (e: Event) => {
    if (mode === 'touch' && shown && !onPanel(e)) e.preventDefault();
  });
  on(doc, 'gesturestart', (e: Event) => {
    if (!onPanel(e)) e.preventDefault();
  });
  if (isTouchOnly()) input.lastDevice = 'touch';
  syncMode();

  // ---- geometry (set by layout) ----
  let viewL = 0;
  let viewT = 0;
  let viewW = 1;
  let viewH = 1;
  let restX = 0;
  let restY = 0;
  const rest = { x: 0, y: 0 };
  const frame: Box = { left: 0, top: 0, right: 1, bottom: 1 };
  const spots: Spot[] = [];
  for (let i = 0; i < TOUCH_BUTTONS.length; i++) spots.push({ x: 0, y: 0, size: 48 });

  // ---- buttons ----
  const ids = new Int32Array(TOUCH_BUTTONS.length).fill(-1);
  const downNow = new Uint8Array(TOUCH_BUTTONS.length);
  const setDown = (slot: number, down: boolean): void => {
    if ((downNow[slot] === 1) === down) return;
    downNow[slot] = down ? 1 : 0;
    buttons[slot]!.toggleAttribute('data-down', down);
    if (down) state.press(slot);
    else state.release(slot);
  };
  const buzz = (ms: number): void => {
    if (!haptics) return;
    try {
      win?.navigator.vibrate?.(ms);
    } catch {
      // A browser that refuses to buzz: the button still works.
    }
  };

  // What a finished tap walk is doing for the player: one swing, or the Use button held.
  let autoSlot = -1;
  let autoT = 0;
  const endAuto = (): void => {
    if (autoSlot === -1) return;
    const slot = autoSlot;
    autoSlot = -1;
    if (ids[slot] === -1 && !(slot === USE && handUse)) setDown(slot, false);
  };
  const startAuto = (slot: number, seconds: number): void => {
    endAuto();
    autoSlot = slot;
    autoT = seconds;
    setDown(slot, true);
  };

  for (let slot = 0; slot < buttons.length; slot++) {
    const el = buttons[slot]!;
    on(el, 'pointerdown', (e: PointerEvent) => {
      if (ui.stack.hasModal) return;
      e.preventDefault();
      // Pause is not a held button: it shows the press and opens on the tap's click, below.
      if (slot === PAUSE) {
        el.toggleAttribute('data-down', true);
        return;
      }
      if (ids[slot] !== -1) return;
      endAuto();
      ids[slot] = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // A pointer that is already gone: the release below still runs on its pointerup.
      }
      setDown(slot, true);
      buzz(slot === STRIKE ? 12 : 8);
    });
    // A held finger may slide a little off the button and still hold it; far off lets go, and
    // sliding back on presses again.
    on(el, 'pointermove', (e: PointerEvent) => {
      if (e.pointerId !== ids[slot]) return;
      const spot = spots[slot]!;
      const dx = e.clientX - viewL - spot.x;
      const dy = e.clientY - viewT - spot.y;
      const r = spot.size / 2;
      if (downNow[slot]) {
        if (!holdsButton(dx, dy, r)) setDown(slot, false);
      } else if (holdsButton(dx, dy, r, 0)) setDown(slot, true);
    });
    const up = (e: PointerEvent): void => {
      if (slot === PAUSE) el.removeAttribute('data-down');
      if (e.pointerId !== ids[slot]) return;
      ids[slot] = -1;
      if (autoSlot !== slot) setDown(slot, false);
    };
    on(el, 'pointerup', up);
    on(el, 'pointercancel', up);
    on(el, 'lostpointercapture', up);
  }
  // Pause opens on the click that ends the tap, never on the finger coming down. The menu
  // lies under the finger once it is open, and the engine closes a panel on a click outside
  // it: opened on the way down (as a polled action was, whenever a frame fell between the
  // finger landing and lifting), the same tap's click then closed it, and Pause did nothing.
  on(buttons[PAUSE]!, 'click', (e: MouseEvent) => {
    e.preventDefault();
    if (!shown || ui.stack.hasModal) return;
    buzz(8);
    ctx.panels.pause();
  });
  /**
   * The button has a place in this scene (the sheet's "which buttons each place has"). Use's
   * place is kept while it is hidden: it comes and goes with what is in reach.
   */
  const present = (slot: number): boolean => {
    // Use's place is its own while it shows, and for a moment after (the thumb going for it as
    // the bush goes bare lands there); the rest of the time the ground under it is ground.
    if (slot === USE) return useLive || useGone > 0 || scene === 'befriend';
    if (!kit) return false;
    return slot < 4 || !buttons[slot]!.hidden;
  };
  const dropButtons = (): void => {
    autoSlot = -1;
    for (let slot = 0; slot < buttons.length; slot++) {
      ids[slot] = -1;
      downNow[slot] = 0;
      buttons[slot]!.removeAttribute('data-down');
    }
  };

  // ---- the walking thumb: a stick, or taps on the ground ----
  const stick = new Stick(STICK_RADIUS);
  let handUse = false;
  const walk = new TapWalk();
  const logical = { x: 0, y: 0 };
  const world = { x: 0, y: 0, z: 0 };
  const target = { x: 0, y: 0 };
  const via = { x: 0, y: 0 };
  let padId = -1;
  /** What the finger on the field is doing: moving one of three ways, or using the thing at hand. */
  let padKind: TouchMove | 'use' = 'float';
  // (`handUse`, above: that finger is holding Use; let go when it lifts or Use goes.)
  let tapX = 0;
  let tapY = 0;
  let tapX0 = 0;
  let tapY0 = 0;
  let tapAt = 0;
  let tapDragged = false;
  let tapQuick = false;
  let sx = Number.NaN;
  let sy = Number.NaN;
  let kx = Number.NaN;
  let ky = Number.NaN;
  let mx = Number.NaN;
  let my = Number.NaN;
  let heroStr = '';
  let hx = 0;
  let hy = 0;
  let last = 0;

  const drawStick = (): void => {
    const x = Math.round(stick.active ? stick.ox : restX);
    const y = Math.round(stick.active ? stick.oy : restY);
    if (x !== sx || y !== sy) {
      sx = x;
      sy = y;
      stickEl.style.transform = `translate(${x}px, ${y}px)`;
    }
    const dx = Math.round(stick.kx);
    const dy = Math.round(stick.ky);
    if (dx !== kx || dy !== ky) {
      kx = dx;
      ky = dy;
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  };
  const stopWalk = (): void => {
    walk.stop();
    tapQuick = false;
    if (!mark.hidden) mark.hidden = true;
  };
  /** The Hollow the walking tap landed on, or -1. */
  let tapHollow = -1;
  /** The "no way there" cue, where the mark was: seconds left of it. */
  let noT = 0;
  const hideNo = (): void => {
    noT = 0;
    if (!no.hidden) no.hidden = true;
  };
  const showNo = (): void => {
    noT = NO_WAY_SECONDS;
    no.style.transform = mark.style.transform;
    no.hidden = false;
  };
  const releaseHand = (): void => {
    if (!handUse) return;
    handUse = false;
    if (ids[USE] === -1 && autoSlot !== USE) setDown(USE, false);
  };
  const restPad = (): void => {
    padId = -1;
    releaseHand();
    stick.end();
    stopWalk();
    hideNo();
    state.setStick(0, 0);
    stickEl.dataset.rest = '';
    drawStick();
  };
  const markUsed = (): void => {
    if (!('used' in pad.dataset)) pad.dataset.used = '';
  };

  /**
   * The Hollow under a finger on the road (the road's own `hwHollowAt`: it knows their shapes),
   * or -1. Asked once, on the tap.
   */
  const hollowUnder = (x: number, y: number): number => {
    if (!kit || screenEl === null) return -1;
    ctx.surface.clientToLogical(x + viewL, y + viewT, logical);
    return (screenEl as HollowPick).hwHollowAt?.(logical.x, logical.y) ?? -1;
  };

  /**
   * A finger on the field where a control is (or Use, while it is hidden: it fades away when a
   * bush is bare, and the thumb that was going for it lands there). That finger is the
   * control's, never a walk.
   */
  const onControls = (x: number, y: number): boolean => {
    for (let i = 0; i < PAUSE; i++) {
      if (present(i) && onSpot(x, y, spots[i]!, CONTROL_SLOP)) return true;
    }
    return false;
  };

  /**
   * Tapping to walk, with Use live: the finger is on the traveller or the thing they stand at.
   * Not in a meadow (the offer is the button's), nor with a plan in the hand.
   */
  const atHand = (x: number, y: number): boolean => {
    if (!useLive || scene === 'befriend' || (screenEl?.dataset.placing ?? '') !== '') return false;
    if (!readHero()) return false;
    ctx.surface.clientToLogical(x + viewL, y + viewT, logical);
    ctx.camera.screenToWorld(logical.x, logical.y, world);
    return Math.hypot(world.x - hx, world.y - hy) <= TAP_HAND;
  };

  on(pad, 'pointerdown', (e: PointerEvent) => {
    if (!shown || ui.stack.hasModal) return;
    e.preventDefault();
    if (padId !== -1) return;
    const x = e.clientX - viewL;
    const y = e.clientY - viewT;
    if (onControls(x, y)) return;
    if (kind === 'tap' && atHand(x, y)) {
      // The same as a finger on Use: a tap uses it, a hold holds it (and fills the ring).
      endAuto();
      stopWalk();
      hideNo();
      state.setStick(0, 0);
      handUse = true;
      setDown(USE, true);
      buzz(8);
      padId = e.pointerId;
      padKind = 'use';
      try {
        pad.setPointerCapture(e.pointerId);
      } catch {
        // As below.
      }
      return;
    }
    if (kind === 'tap') {
      endAuto();
      hideNo();
      tapHollow = hollowUnder(x, y);
      tapX = tapX0 = x;
      tapY = tapY0 = y;
      tapAt = e.timeStamp;
      tapDragged = false;
      tapQuick = false;
      aim();
    } else {
      // A finger on a Hollow is a swing at it (the road leans the swing to the finger),
      // anywhere on the glass: in the walking thumb's half too, where a Hollow beside the
      // traveller stands while the camera rests at the road's start. The thumb that landed
      // there still takes the stick, below.
      if (hollowUnder(x, y) >= 0) startAuto(STRIKE, 0.4);
      // Only the walking thumb's side takes a stick: the rest of the field is quiet.
      if (!inMoveZone(x, viewW, leftHanded)) return;
      if (kind === 'fixed') {
        if (Math.hypot(x - restX, y - restY) > stick.radius * FIXED_REACH) return;
        stick.begin(x, y, restX, restY);
      } else stick.begin(x, y);
      state.setStick(stick.v[0], stick.v[1]);
      delete stickEl.dataset.rest;
      drawStick();
    }
    padId = e.pointerId;
    padKind = kind;
    markUsed();
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {
      // As above.
    }
  });
  on(pad, 'pointermove', (e: PointerEvent) => {
    if (e.pointerId !== padId || padKind === 'use') return;
    const x = e.clientX - viewL;
    const y = e.clientY - viewT;
    if (padKind === 'tap') {
      tapX = x;
      tapY = y;
      if (Math.hypot(x - tapX0, y - tapY0) > TAP_SLOP) tapDragged = true;
      return;
    }
    stick.move(x, y, padKind === 'float');
    state.setStick(stick.v[0], stick.v[1]);
    drawStick();
  });
  const padUp = (e: PointerEvent): void => {
    if (e.pointerId !== padId) return;
    if (padKind === 'use') {
      padId = -1;
      releaseHand();
      return;
    }
    if (padKind !== 'tap') {
      restPad();
      return;
    }
    padId = -1;
    // A tap walks all the way there and then does the plain thing; a hold only steers.
    if (e.type === 'pointerup' && !tapDragged && e.timeStamp - tapAt < TAP_MS) tapQuick = true;
    else {
      stopWalk();
      state.setStick(0, 0);
    }
  };
  on(pad, 'pointerup', padUp);
  on(pad, 'pointercancel', padUp);
  on(pad, 'lostpointercapture', padUp);

  /** Where the scene says the traveller is, in world px. False when it does not say. */
  const readHero = (): boolean => {
    const d = screenEl?.dataset;
    if (!d) return false;
    if (scene !== 'expedition') {
      const s = d.hero;
      if (!s) return false;
      if (s !== heroStr) {
        heroStr = s;
        const c = s.indexOf(',');
        hx = Number(s.slice(0, c));
        hy = Number(s.slice(c + 1));
      }
      return Number.isFinite(hx) && Number.isFinite(hy);
    }
    if (d.tx === undefined || d.ty === undefined) return false;
    hx = Number(d.tx);
    hy = Number(d.ty);
    return Number.isFinite(hx) && Number.isFinite(hy);
  };

  /** Point the walk at the ground under the finger. */
  const aim = (): void => {
    ctx.surface.clientToLogical(tapX + viewL, tapY + viewT, logical);
    ctx.camera.screenToWorld(logical.x, logical.y, world);
    walk.to(world.x, world.y);
  };

  /** One frame of a tap walk: steer, mark the ground, and act on arriving. */
  const driveTap = (dt: number): void => {
    const held = padId !== -1 && padKind === 'tap';
    if (!held && !walk.active) return;
    if (!readHero()) {
      stopWalk();
      state.setStick(0, 0);
      return;
    }
    // The finger stays put on the glass while the world scrolls under it: aim again.
    if (held) aim();
    // The road says which Hollow a strike would reach (D-016). With one in reach, a tap near it
    // stops a strike's step short and swings; with none, the tap is only a walk.
    // A tap on a Hollow itself is a strike however far off it stands: walk into reach, swing.
    const hollows = kit && (tapHollow >= 0 || Number(screenEl?.dataset.target ?? -1) >= 0) ? 1 : 0;
    const reach = !held && tapQuick && hollows > 0 ? TAP_STRIKE_REACH : TAP_ARRIVE;
    // A tap walks round a wall when the scene knows the way (the road does); a held finger
    // steers by hand, straight at where it points.
    const far = held ? 0 : ((screenEl as HollowPick).hwWayTo?.(walk.x, walk.y, via) ?? 0);
    const res = walk.step(hx, hy, dt, reach, !held, far, via.x, via.y);
    state.setStick(walk.v[0], walk.v[1]);
    if (res === 'walking' || held) {
      ctx.camera.worldToScreen(walk.x, walk.y, 0, world);
      ctx.surface.logicalToClient(world.x, world.y, logical);
      const x = Math.round(logical.x - viewL);
      const y = Math.round(logical.y - viewT);
      if (x !== mx || y !== my) {
        mx = x;
        my = y;
        mark.style.transform = `translate(${x}px, ${y}px)`;
      }
      if (mark.hidden) mark.hidden = false;
      return;
    }
    // Arrived, or up against something. Stopped at the tapped thing itself (a bush is solid)
    // is as good as there; stopped short of it, the walk says so and does nothing else.
    const quick = tapQuick;
    const short = res === 'blocked' && !walk.near;
    stopWalk();
    if (!quick) return;
    const placing = (screenEl?.dataset.placing ?? '') !== '';
    const intent = tapIntent(scene, hollows, useLive, placing);
    if (intent === 'strike') startAuto(STRIKE, 0.4);
    // (A meadow has nothing in the way but the creature itself: walking up to it is no failure.)
    else if (short && scene !== 'befriend') showNo();
    // A press (a door, a sign, a word) is done on arriving. A hold (gathering, lighting) is the
    // player's own, the same everywhere (D-033): Use is there, says "hold" and pulses.
    else if (intent === 'use' && !useHolds) startAuto(USE, 0.12);
  };

  // ---- what the controls cover (touchKeepOut) ----
  const keep = {
    shown: false,
    buttons: { left: 0, top: 0, right: 0, bottom: 0 },
    use: { left: 0, top: 0, right: 0, bottom: 0 },
    stick: { left: 0, top: 0, right: 0, bottom: 0 },
    pause: { left: 0, top: 0, right: 0, bottom: 0 },
  };
  keepOuts.set(root, keep);
  offs.push(() => keepOuts.delete(root));
  const clear = (b: Box): void => {
    b.left = 0;
    b.top = 0;
    b.right = 0;
    b.bottom = 0;
  };
  const grow = (b: Box, x: number, y: number, r: number): void => {
    if (b.right <= b.left) {
      b.left = x - r;
      b.top = y - r;
      b.right = x + r;
      b.bottom = y + r;
      return;
    }
    b.left = Math.min(b.left, x - r);
    b.top = Math.min(b.top, y - r);
    b.right = Math.max(b.right, x + r);
    b.bottom = Math.max(b.bottom, y + r);
  };
  const cssVars = ['', '', '', ''];
  const setVar = (i: number, name: string, px: number): void => {
    const v = `${Math.max(0, Math.round(px))}px`;
    if (cssVars[i] === v) return;
    cssVars[i] = v;
    root.style.setProperty(name, v);
  };
  /** Work out the boxes from the layout, and publish them. Called on layout and show. */
  const publishKeep = (): void => {
    keep.shown = shown;
    clear(keep.buttons);
    clear(keep.use);
    clear(keep.stick);
    clear(keep.pause);
    if (shown) {
      for (let i = STRIKE; i < PAUSE; i++) {
        if (!present(i)) continue;
        const sp = spots[i]!;
        grow(keep.buttons, sp.x + viewL, sp.y + viewT, sp.size / 2 + 4);
      }
      const us = spots[USE]!;
      grow(keep.use, us.x + viewL, us.y + viewT, us.size / 2 + 4);
      if (kind !== 'tap') grow(keep.stick, restX + viewL, restY + viewT, stick.radius);
      const ps = spots[PAUSE]!;
      grow(keep.pause, ps.x + viewL, ps.y + viewT, 24);
    }
    // As CSS lengths into the frame from its bottom corners.
    const fl = frame.left + viewL;
    const fr = frame.right + viewL;
    const fb = frame.bottom + viewT;
    const leftBox = leftHanded ? keep.buttons : keep.stick;
    const rightBox = leftHanded ? keep.stick : keep.buttons;
    const has = (b: Box): boolean => b.right > b.left;
    // Use stands above the buttons, on their side: that corner is as tall as Use's place, so
    // what a scene lifts clear of the corner (the road's arrow) never lands under Use.
    const top = (b: Box): number =>
      b === keep.buttons && has(keep.use) ? Math.min(b.top, keep.use.top) : b.top;
    setVar(0, '--hw-touch-left-w', has(leftBox) ? leftBox.right - fl : 0);
    setVar(1, '--hw-touch-left-h', has(leftBox) ? fb - top(leftBox) : 0);
    setVar(2, '--hw-touch-right-w', has(rightBox) ? fr - rightBox.left : 0);
    setVar(3, '--hw-touch-right-h', has(rightBox) ? fb - top(rightBox) : 0);
  };

  // ---- layout ----
  const layout = (): void => {
    const view = root.getBoundingClientRect();
    const canvas = ctx.surface.canvas.getBoundingClientRect();
    viewL = view.left;
    viewT = view.top;
    viewW = Math.max(1, view.width);
    viewH = Math.max(1, view.height);
    frame.left = canvas.left - view.left;
    frame.top = canvas.top - view.top;
    frame.right = canvas.right - view.left;
    frame.bottom = canvas.bottom - view.top;
    // No canvas size yet: the whole view.
    if (frame.right - frame.left < 1 || frame.bottom - frame.top < 1) {
      frame.left = 0;
      frame.top = 0;
      frame.right = viewW;
      frame.bottom = viewH;
    }
    clusterLayout({ width: viewW, height: viewH }, leftHanded, spots);
    const at = pausePlace({ width: view.width, height: view.height }, frame, 48, spots);
    pause.style.right = `${at.right}px`;
    pause.style.top = `${at.top}px`;
    const ps = spots[PAUSE]!;
    ps.x = viewW - at.right - 24;
    ps.y = at.top + 24;
    for (let i = 0; i < PAUSE; i++) {
      const spot = spots[i]!;
      const st = buttons[i]!.style;
      st.left = `${Math.round(spot.x)}px`;
      st.top = `${Math.round(spot.y)}px`;
      st.setProperty('--s', `${Math.round(spot.size)}px`);
    }
    // The stick grows with the buttons, and rests inside the picture, clear of a dark side bar.
    stick.radius = stickRadius({ width: viewW, height: viewH });
    pad.style.setProperty('--r', `${stick.radius}px`);
    stickRest(frame, leftHanded, stick.radius, rest);
    restX = rest.x;
    restY = rest.y;
    hint.style.left = `${Math.round(viewW * (leftHanded ? 0.72 : 0.28))}px`;
    hint.style.top = `${Math.round(viewH * 0.8)}px`;
    drawStick();
    publishKeep();
  };
  const resize = new ResizeObserver(layout);
  resize.observe(root);
  resize.observe(ctx.surface.canvas);
  offs.push(() => resize.disconnect());

  const applySettings = (): void => {
    const s = ctx.settings.get();
    leftHanded = s.touchLeft;
    haptics = s.touchHaptics;
    const a = String(s.touchOpacity / 100);
    pad.style.setProperty('--ta', a);
    layer.style.setProperty('--ta', a);
    root.dataset.hand = leftHanded ? 'left' : 'right';
    const next = moveKind();
    if (next !== kind || pad.dataset.move !== next) {
      kind = next;
      pad.dataset.move = next;
      delete pad.dataset.used;
      restPad();
    }
    layout();
    dirty = true;
  };
  offs.push(ctx.settings.onChange(applySettings));
  applySettings();

  // Portrait in the middle of play: pause, so the story waits behind the page.
  const portrait = win?.matchMedia?.('(orientation: portrait)');
  if (portrait) {
    on(portrait, 'change', () => {
      if (portrait.matches && shown) ctx.panels.pause();
    });
  }
  const dropAll = (): void => {
    state.releaseAll();
    dropButtons();
    restPad();
  };
  on(win ?? doc, 'blur', dropAll);

  // ---- what the scene shows ----
  // Watched only while fingers are the hands in use: a keyboard or pad player's HUD changes
  // (every count and prompt) wake nothing here.
  const watch = new MutationObserver(() => {
    dirty = true;
  });
  let watching = false;
  offs.push(() => watch.disconnect());
  const setUse = (verb: string, hold: boolean, live: boolean): void => {
    if (useLive && !live) useGone = USE_GONE;
    useLive = live;
    useHolds = hold;
    // In the meadow the one thing the button ever does is offer, lit or not.
    const word = verb || (scene === 'befriend' ? offerName : useName);
    if (word !== useVerb) {
      useVerb = word;
      useWord.textContent = word;
      useIcon.path.setAttribute('d', ICONS[verbIcon(verb || (word === offerName ? word : ''))]);
    }
    const small = hold ? line('touch.hold') : '';
    if (useHold.textContent !== small) useHold.textContent = small;
    use.toggleAttribute('data-hold', hold);
    use.toggleAttribute('data-live', live);
  };

  /** A prompt chip as a sentence: its words and the touch glyph, spaced. */
  const chipText = (chip: Element): string => {
    let text = '';
    for (const node of chip.childNodes) {
      const part =
        node.nodeType === 1 && (node as Element).classList.contains('hw-keys')
          ? ((node as Element).querySelector('[data-for="touch"]')?.textContent ?? '')
          : (node.textContent ?? '');
      text += `${part} `;
    }
    return text;
  };

  const asksUse = new RegExp(`\\b${useName}\\b`);

  /** Read the scene's HUD: which place this is, what is carried, what the prompt asks for. */
  const rescan = (): void => {
    const el = hud.querySelector<HTMLElement>(':scope > .hw-screen:last-of-type');
    screenEl = el;
    const name = el?.dataset.screen ?? '';
    if (name !== scene) {
      // A new place starts with empty hands: a thumb still on the stick or a button from the
      // last one moves and presses nothing here until it lifts and comes down again.
      if (scene !== '') dropAll();
      scene = name;
      layer.dataset.scene = name;
      heroStr = '';
      if (moveKind() !== kind) applySettings();
    }
    eatFrom = null;
    eatN = null;
    stepFrom = null;
    promptEl = null;
    for (const b of blessings) b.from = null;
    let nextKit = false;
    let want = '';
    let word = '';
    let hold = false;
    let live = false;
    if (el && PLAY_SCENES.includes(name)) {
      // No fight buttons while a Warden's ground mends: the fight is over (D-064).
      nextKit =
        (name === 'expedition' && el.dataset.glade !== 'mending' && el.dataset.glade !== 'ring') ||
        (name === 'hearth' && 'fight' in el.dataset);
      if (nextKit) {
        // The road's pack, or the hearth's (the same bar is at both).
        eatFrom = el.querySelector<HTMLElement>('.hwx-pack .hw-keys');
        eatN = el.querySelector<HTMLElement>('.hwx-pack .hwx-item span, .hw-hearth-eat-n');
        stepFrom = el.querySelector<HTMLElement>('.hwx-slot[data-act="sidestep"]');
        for (const slot of el.querySelectorAll<HTMLElement>('.hwx-slot[data-blessing]')) {
          const b = blessings[Number(slot.dataset.slot)];
          if (!b) continue;
          b.from = slot;
          const src = slot.querySelector('img')?.getAttribute('src') ?? '';
          if (b.img.getAttribute('src') !== src) b.img.setAttribute('src', src);
          const title = slot.getAttribute('aria-label');
          if (title && b.el.getAttribute('aria-label') !== title) {
            b.el.setAttribute('aria-label', title);
          }
        }
      }
      if (mode === 'touch') {
        // The walk glyph is the hearth's own: give it a touch reading.
        const moving = moveWord();
        for (const keys of el.querySelectorAll<HTMLElement>('.hw-keys')) {
          const mine = keys.querySelector<HTMLElement>('[data-for="touch"][data-act="move"]');
          if (mine) {
            if (mine.textContent !== moving) mine.textContent = moving;
            continue;
          }
          if (keys.querySelector('[data-for="touch"]')) continue;
          if (keys.querySelector('[data-for="keys"]')?.textContent !== 'W A S D') continue;
          keys.append(
            h('kbd', { class: 'hw-key', 'data-for': 'touch', 'data-act': 'move' }, moving),
          );
        }
        for (const chip of el.querySelectorAll<HTMLElement>('.hw-prompt, .hwx-prompt .hw-chip')) {
          if (chip.hidden) continue;
          if (swapWord(chip, press, tap)) chip.dataset.hwTap = '';
          if (!('hwClick' in chip.dataset)) dropClick(chip);
          const glyph = chip.querySelector<HTMLElement>('.hw-key[data-for="touch"]');
          const act = glyph?.dataset.act ?? '';
          const uses = act === 'interact' || act === 'confirm';
          // The button will read as its verb here ("Gather"), so the prompt names it the same.
          if (uses && glyph && glyph.textContent !== useName) glyph.textContent = useName;
          const text = chipText(chip);
          if (uses || (!glyph && asksUse.test(text))) {
            live = true;
            hold = promptHolds(text);
            word = promptVerb(text) ?? '';
            want = 'interact';
            promptEl = chip;
            if (glyph && word && glyph.textContent !== word) glyph.textContent = word;
          } else if (act) want = act;
          break;
        }
      }
    }
    for (const b of blessings) {
      const off = b.from === null;
      if (b.el.hidden !== off) b.el.hidden = off;
    }
    if (nextKit !== kit) {
      kit = nextKit;
      layer.toggleAttribute('data-arms', kit);
      if (!kit) dropButtons();
    }
    placingSeen = el?.getAttribute('data-placing') || '';
    layer.toggleAttribute('data-full', kit && placingSeen !== '');
    setUse(word, hold, live);
    if ((layer.dataset.want ?? '') !== want) layer.dataset.want = want;
    pad.toggleAttribute('data-want', want === 'move');
    publishKeep();
  };

  /** Cooldowns and what is in the pack, copied from the scene's own HUD. */
  const mirror = (): void => {
    for (let i = 0; i < blessings.length; i++) {
      const b = blessings[i]!;
      const from = b.from;
      if (!from) continue;
      const st = from.dataset.state ?? '';
      if (st !== b.state) {
        b.state = st;
        b.el.dataset.state = st;
      }
      const dimmed = from.hasAttribute('data-dimmed');
      if (dimmed !== b.dimmed) {
        b.dimmed = dimmed;
        b.el.toggleAttribute('data-dimmed', dimmed);
      }
      const ring = from.hasAttribute('data-ring');
      if (ring !== b.ring) {
        b.ring = ring;
        b.el.toggleAttribute('data-ring', ring);
      }
      const cd = from.style.getPropertyValue('--cd');
      if (cd !== b.cd) {
        b.cd = cd;
        b.el.style.setProperty('--cd', cd || '0');
      }
    }
    if (stepFrom) {
      const cd = stepFrom.style.getPropertyValue('--cd');
      if (cd !== stepCd) {
        stepCd = cd;
        sidestep.style.setProperty('--cd', cd || '0');
      }
    }
    const n = eatN?.textContent ?? '';
    if (n !== eatText) {
      eatText = n;
      eatCount.textContent = n;
    }
    // Nothing to eat, or a berry still working (the scene says so): Eat waits, dimmed.
    const off =
      (eatFrom?.hasAttribute('data-hide') ?? false) ||
      n === '0' ||
      screenEl?.dataset.eating === '1';
    if (off !== eatOff) {
      eatOff = off;
      eat.toggleAttribute('data-off', off);
    }
  };

  /** The ring on Use: the scene's own hold progress where it shows one, else "held". */
  const ring = (dt: number): void => {
    let v = '0';
    if (useHolds && downNow[USE]) {
      holdT += dt;
      // The hearth puts its hold on the chip, the road on the box round it.
      v =
        promptEl?.style.getPropertyValue('--hold') ||
        promptEl?.parentElement?.style.getPropertyValue('--hold') ||
        '';
      if (v === '') v = holdT >= 0.5 ? '1' : holdT >= 0.25 ? '0.5' : '0.15';
    } else holdT = 0;
    if (v !== holdShown) {
      holdShown = v;
      use.style.setProperty('--hold', v);
    }
  };

  const show = (next: boolean): void => {
    shown = next;
    pad.hidden = !next;
    layer.hidden = !next;
    if (!next) dropAll();
    publishKeep();
  };

  // The engine calls this once a frame, before it reads the actions.
  const source: ActionSource = {
    update() {
      // The game's tick clock (ms): it moves by the fixed step before each step and stands
      // still while the game is paused, so a tap walk or a hold runs on the game's own time.
      const now = ctx.clock.now();
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      state.update();
      if (mode === 'touch') {
        if (!watching) {
          watching = true;
          watch.observe(hud, WATCH);
          dirty = true;
        }
        // The hearth says its kit and a plan in the hand as attributes (not watched): ask.
        if (scene === 'hearth' && screenEl !== null) {
          if (screenEl.hasAttribute('data-fight') !== kit) dirty = true;
          else if (kit && (screenEl.getAttribute('data-placing') || '') !== placingSeen)
            dirty = true;
        }
        if (dirty) {
          dirty = false;
          rescan();
        }
      } else if (watching) {
        watching = false;
        watch.disconnect();
      }
      const next =
        mode === 'touch' && screenEl !== null && PLAY_SCENES.includes(scene) && !ui.stack.hasModal;
      if (next !== shown) show(next);
      if (!shown) return;
      if (useGone > 0) useGone -= dt;
      if (kind === 'tap') driveTap(dt);
      if (noT > 0) {
        noT -= dt;
        if (noT <= 0) hideNo();
      }
      // The thing at hand is used up (the bush is bare): the finger on it lets go, and stays
      // still until it lifts.
      if (handUse && !useLive) releaseHand();
      if (autoSlot !== -1) {
        autoT -= dt;
        if (autoT <= 0 || (autoSlot === USE && !useLive)) endAuto();
      }
      ring(dt);
      sinceMirror += dt;
      if (sinceMirror >= 0.05) {
        sinceMirror = 0;
        mirror();
      }
    },
    value: (action) => (shown ? state.value(action) : 0),
    fresh: (action) => shown && state.fresh(action),
  };
  offs.push(input.addActionSource(source));

  return {
    state,
    keepOut: () => keep,
    moveTarget() {
      if (!walk.active) return null;
      target.x = walk.x;
      target.y = walk.y;
      return target;
    },
    dispose() {
      for (const off of offs) off();
      untap();
      pad.remove();
      layer.remove();
      turn.remove();
      delete root.dataset.input;
      delete root.dataset.hand;
      delete root.dataset.touchable;
      for (const name of [
        '--hw-touch-left-w',
        '--hw-touch-left-h',
        '--hw-touch-right-w',
        '--hw-touch-right-h',
      ]) {
        root.style.removeProperty(name);
      }
    },
  };
}
