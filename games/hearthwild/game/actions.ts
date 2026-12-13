/**
 * Input actions and default bindings (game-design §2). One table for the whole game: scenes read
 * actions, never keys. Pad buttons use the standard mapping (0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB,
 * 6 LT, 7 RT, 8 Select/View, 9 Start, 12-15 d-pad; axes 0/1 left stick).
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
  ledger: [{ key: 'Tab' }, { padButton: 8 }],
  // Plans are pad Y at the hearth. On the road Y eats and nothing reads `build`; the hearth's
  // own context takes `eat` off Y while it is open.
  build: [{ key: 'KeyB' }, { padButton: 3 }],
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
  menuLeft: [{ key: 'ArrowLeft' }, { key: 'KeyA' }, { padButton: 14 }],
  menuRight: [{ key: 'ArrowRight' }, { key: 'KeyD' }, { padButton: 15 }],
  confirm: [{ key: 'Enter' }, { key: 'Space' }, { key: 'KeyE' }, { padButton: 0 }],
  cancel: [{ key: 'Escape' }, { key: 'Backspace' }, { padButton: 1 }],
};

/** Keys that still reach the game while a plain DOM button has focus (back and navigation). */
export const BUTTON_KEYS = ['Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
