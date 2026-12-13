import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../game/actions';
import {
  inputMode,
  pausePlace,
  promptHolds,
  promptVerb,
  STICK_RADIUS,
  stickVector,
  TOUCH_BUTTONS,
  TouchState,
  touchLabel,
} from './touch';

const slot = (name: (typeof TOUCH_BUTTONS)[number]): number => TOUCH_BUTTONS.indexOf(name);

describe('TouchState', () => {
  it('holds an action while a finger is down', () => {
    const s = new TouchState();
    s.press(slot('strike'));
    s.update();
    expect(s.value('strike')).toBe(1);
    expect(s.fresh('strike')).toBe(true);
    s.update();
    expect(s.value('strike')).toBe(1);
    expect(s.fresh('strike')).toBe(false);
    s.release(slot('strike'));
    s.update();
    expect(s.value('strike')).toBe(0);
  });

  it('counts a tap that starts and ends between two frames, for one frame', () => {
    const s = new TouchState();
    s.press(slot('sidestep'));
    s.release(slot('sidestep'));
    s.update();
    expect(s.value('sidestep')).toBe(1);
    s.update();
    expect(s.value('sidestep')).toBe(0);
  });

  it('reads a second tap in the next frame as a new press', () => {
    const s = new TouchState();
    s.press(slot('eat'));
    s.update();
    s.release(slot('eat'));
    s.press(slot('eat'));
    s.update();
    expect(s.value('eat')).toBe(1);
    expect(s.fresh('eat')).toBe(true);
  });

  it('feeds confirm from the Use button, so a plan can be set down', () => {
    const s = new TouchState();
    s.press(slot('interact'));
    s.update();
    expect(s.value('interact')).toBe(1);
    expect(s.value('confirm')).toBe(1);
  });

  it('turns the stick into the four move actions', () => {
    const s = new TouchState();
    s.setStick(-0.5, 1);
    expect(s.value('moveLeft')).toBe(0.5);
    expect(s.value('moveRight')).toBe(0);
    expect(s.value('moveDown')).toBe(1);
    expect(s.value('moveUp')).toBe(0);
  });

  it('lets go of everything at once', () => {
    const s = new TouchState();
    s.press(slot('strike'));
    s.setStick(1, 0);
    s.releaseAll();
    s.update();
    expect(s.value('strike')).toBe(0);
    expect(s.value('moveRight')).toBe(0);
  });

  it('ignores actions it has no button for', () => {
    const s = new TouchState();
    expect(s.value('ledger')).toBe(0);
    expect(s.fresh('ledger')).toBe(false);
  });

  it('only names actions the game has', () => {
    for (const name of TOUCH_BUTTONS) expect(ACTIONS).toContain(name);
  });
});

describe('stickVector', () => {
  const out: [number, number] = [0, 0];

  it('is still inside the dead zone', () => {
    expect(stickVector(4, -3, out)).toEqual([0, 0]);
  });

  it('is full tilt at the rim, in the direction of the thumb', () => {
    stickVector(STICK_RADIUS, 0, out);
    expect(out[0]).toBeCloseTo(1);
    expect(out[1]).toBeCloseTo(0);
    stickVector(0, -STICK_RADIUS * 3, out);
    expect(out[1]).toBeCloseTo(-1);
  });

  it('ramps between, and never passes 1', () => {
    stickVector(STICK_RADIUS * 0.5, 0, out);
    expect(out[0]).toBeGreaterThan(0.3);
    expect(out[0]).toBeLessThan(0.7);
    stickVector(40, 40, out);
    expect(Math.hypot(out[0], out[1])).toBeLessThanOrEqual(1.0001);
  });
});

describe('prompt reading', () => {
  it('takes the verb for the Use button', () => {
    expect(promptVerb('Hold Use to light the hearthstone')).toBe('Light');
    expect(promptVerb('Press to gather berries')).toBe('Gather');
    expect(promptVerb('Your flame is low.')).toBeNull();
  });

  it('knows a hold from a tap', () => {
    expect(promptHolds('Hold Use to gather')).toBe(true);
    expect(promptHolds('Tap Use to open the hearthstone')).toBe(false);
  });
});

describe('labels and mode', () => {
  it('names the button for each play action, and none for menus', () => {
    expect(touchLabel('interact')).toBe('Use');
    expect(touchLabel('strike')).toBe('Strike');
    expect(touchLabel('blessing3')).toBe('3');
    expect(touchLabel('moveLeft')).toBeNull();
  });

  it('maps the last device to a glyph family', () => {
    expect(inputMode('touch')).toBe('touch');
    expect(inputMode('pen')).toBe('touch');
    expect(inputMode('gamepad')).toBe('pad');
    expect(inputMode('keyboard')).toBe('keys');
    expect(inputMode('mouse')).toBe('keys');
  });
});

describe('pausePlace', () => {
  it('uses the side bar on a wide phone', () => {
    const at = pausePlace(
      { width: 844, height: 390 },
      { left: 75, top: 0, right: 768, bottom: 390 },
    );
    expect(at.right).toBe(14);
    expect(at.top).toBe(10);
  });

  it('uses the top bar on a tall tablet', () => {
    const at = pausePlace(
      { width: 1180, height: 820 },
      { left: 0, top: 78, right: 1180, bottom: 742 },
    );
    expect(at).toEqual({ right: 12, top: 15 });
  });

  it('sits under the corner chips when the page fills the view', () => {
    const at = pausePlace(
      { width: 1280, height: 720 },
      { left: 0, top: 0, right: 1280, bottom: 720 },
    );
    expect(at.right).toBe(12);
    expect(at.top).toBeGreaterThan(150);
  });
});
