/**
 * Input actions and default bindings (game-design §2). One table for the whole game: scenes read
 * actions, never keys. Pad buttons use the standard mapping (0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB,
 * 6 LT, 7 RT, 8 Select/View, 9 Start, 10 L3, 11 R3 (the sticks pressed in), 12-15 d-pad; axes
 * 0/1 left stick). No pad button means two things: the fighting kit is the same at the hearth
 * and on the road (D-046).
 */

import type { Binding } from '@thunderclap-engine/engine/input';

export const ACTIONS = [
  'moveUp',
  'moveDown',
  'moveLeft',
  'moveRight',
  'strike',
  'sidestep',
  'blessing1',
  'blessing2',
  'blessing3',
  'blessing4',
  'interact',
  'eat',
  'ledger',
  'build',
  'pause',
  'menuUp',
  'menuDown',
  'menuLeft',
  'menuRight',
  'confirm',
  'cancel',
] as const;

export type Action = (typeof ACTIONS)[number];

const STICK = 0.5;

export const BINDINGS: Record<Action, Binding[]> = {
  moveUp: [
    { key: 'KeyW' },
    { key: 'ArrowUp' },
    { padAxis: 1, dir: -1, threshold: STICK },
    { padButton: 12 },
  ],
  moveDown: [
    { key: 'KeyS' },
    { key: 'ArrowDown' },
    { padAxis: 1, dir: 1, threshold: STICK },
    { padButton: 13 },
  ],
  moveLeft: [
    { key: 'KeyA' },
    { key: 'ArrowLeft' },
    { padAxis: 0, dir: -1, threshold: STICK },
    { padButton: 14 },
  ],
  moveRight: [
    { key: 'KeyD' },
    { key: 'ArrowRight' },
    { padAxis: 0, dir: 1, threshold: STICK },
    { padButton: 15 },
  ],
  strike: [{ key: 'KeyJ' }, { mouse: 0 }, { padButton: 2 }],
  sidestep: [{ key: 'Space' }, { padButton: 1 }],
  blessing1: [{ key: 'Digit1' }, { padButton: 4 }],
  blessing2: [{ key: 'Digit2' }, { padButton: 5 }],
  blessing3: [{ key: 'Digit3' }, { padButton: 6 }],
  blessing4: [{ key: 'Digit4' }, { padButton: 7 }],
  interact: [{ key: 'KeyE' }, { padButton: 0 }],
  eat: [{ key: 'KeyQ' }, { padButton: 3 }],
  // The keepers' ledger and the plans are pages of the book now (D-059): nothing is bound to
  // them, and Tab, B, Select and R3 are free. The names go once the hearth stops reading them.
  ledger: [],
  build: [],
  pause: [{ key: 'Escape' }, { padButton: 9 }],
  menuUp: [
    { key: 'ArrowUp' },
    { key: 'KeyW' },
    { padButton: 12 },
    { padAxis: 1, dir: -1, threshold: STICK },
  ],
  menuDown: [
    { key: 'ArrowDown' },
    { key: 'KeyS' },
    { padButton: 13 },
    { padAxis: 1, dir: 1, threshold: STICK },
  ],
  // The stick turns a page and picks a stop too, as it already walks a menu up and down.
  menuLeft: [
    { key: 'ArrowLeft' },
    { key: 'KeyA' },
    { padButton: 14 },
    { padAxis: 0, dir: -1, threshold: STICK },
  ],
  menuRight: [
    { key: 'ArrowRight' },
    { key: 'KeyD' },
    { padButton: 15 },
    { padAxis: 0, dir: 1, threshold: STICK },
  ],
  confirm: [{ key: 'Enter' }, { key: 'Space' }, { key: 'KeyE' }, { padButton: 0 }],
  cancel: [{ key: 'Escape' }, { key: 'Backspace' }, { padButton: 1 }],
};

/** Keys that still reach the game while a plain DOM button has focus (back and navigation). */
export const BUTTON_KEYS = ['Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

// ── Touch options (stored in the save's settings; the touch layer in ui/touch.ts reads them) ──

/** How the left thumb walks: a stick where it lands, a pinned stick, or taps on the ground. */
export const TOUCH_MOVES = ['float', 'fixed', 'tap'] as const;
export type TouchMove = (typeof TOUCH_MOVES)[number];

/** How solid the on-screen buttons are, percent. */
export const TOUCH_OPACITIES = [50, 70, 90, 100] as const;

export interface TouchSettings {
  /** Movement on touch (one of TOUCH_MOVES). */
  touchMove: TouchMove;
  /** Left-handed: the buttons on the left, the walking thumb on the right. */
  touchLeft: boolean;
  /** Button opacity, percent (one of TOUCH_OPACITIES). */
  touchOpacity: number;
  /** A short buzz under a pressed button, where the device can. */
  touchHaptics: boolean;
}

export const defaultTouchSettings = (): TouchSettings => ({
  touchMove: 'float',
  touchLeft: false,
  touchOpacity: 90,
  touchHaptics: true,
});

/** Make any loaded value valid touch settings (bad fields fall back to the defaults). */
export function repairTouchSettings(raw: unknown): TouchSettings {
  const d = defaultTouchSettings();
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  const move = TOUCH_MOVES.find((m) => m === r.touchMove) ?? d.touchMove;
  const want = typeof r.touchOpacity === 'number' ? r.touchOpacity : d.touchOpacity;
  const opacity = TOUCH_OPACITIES.reduce((a, b) =>
    Math.abs(b - want) < Math.abs(a - want) ? b : a,
  );
  return {
    touchMove: move,
    touchLeft: typeof r.touchLeft === 'boolean' ? r.touchLeft : d.touchLeft,
    touchOpacity: opacity,
    touchHaptics: typeof r.touchHaptics === 'boolean' ? r.touchHaptics : d.touchHaptics,
  };
}
