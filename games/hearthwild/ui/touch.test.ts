import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../game/actions';
import {
  BUTTON_GAP,
  clusterLayout,
  FIXED_REACH,
  holdsButton,
  inMoveZone,
  inputMode,
  onSpot,
  pausePlace,
  promptHolds,
  promptVerb,
  SLIDE_SLOP,
  type Spot,
  STICK_RADIUS,
  Stick,
  stickRadius,
  stickRest,
  stickVector,
  TAP_ARRIVE,
  TAP_NEAR,
  TAP_SLOW,
  TAP_STALL,
  TAP_STUCK,
  TapWalk,
  TOUCH_BUTTONS,
  TouchState,
  tapIntent,
  tapSteer,
  touchLabel,
  touchUnit,
  verbIcon,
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
  it('never touches a thumb button, at any size, either hand, with every blessing out', () => {
    const sizes = [
      [667, 375],
      [740, 360],
      [800, 360],
      [844, 390],
      [932, 430],
      [1024, 768],
      [1180, 820],
      [1280, 720],
    ] as const;
    for (const [width, height] of sizes) {
      for (const left of [false, true]) {
        const view = { width, height };
        const frame = { left: 0, top: 0, right: width, bottom: height };
        const spots = clusterLayout(view, left, []);
        const plain = pausePlace(view, frame);
        const at = pausePlace(view, frame, 48, spots);
        const box = { l: width - at.right - 48, t: at.top, r: width - at.right, b: at.top + 48 };
        for (const sp of spots) {
          const h = sp.size / 2;
          const apart =
            box.l >= sp.x + h + 4 ||
            box.r <= sp.x - h - 4 ||
            box.t >= sp.y + h + 4 ||
            box.b <= sp.y - h - 4;
          expect(apart, `${width}x${height} ${left ? 'left' : 'right'}`).toBe(true);
        }
        // Still on the glass, on its own side of the middle, and no more than a nudge higher.
        expect(box.l).toBeGreaterThan(width / 2);
        expect(box.r).toBeLessThanOrEqual(width - 12);
        expect(plain.top - at.top).toBeLessThanOrEqual(5);
        expect(at.top).toBeLessThanOrEqual(plain.top);
        // Room enough already: it stays where it always was.
        if (height >= 700 || left) expect(at).toEqual(plain);
      }
    }
  });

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

describe('the fixed stick', () => {
  it('is the phone size on a phone and grows with the buttons on a tablet', () => {
    expect(stickRadius({ width: 667, height: 375 })).toBe(STICK_RADIUS);
    expect(stickRadius({ width: 844, height: 390 })).toBe(57);
    const tablet = stickRadius({ width: 1180, height: 820 });
    expect(tablet / STICK_RADIUS).toBeCloseTo(touchUnit({ width: 1180, height: 820 }) / 54.6, 1);
  });

  it("rests inside the picture, clear of a dark side bar, on the walking thumb's side", () => {
    // 844x390 with the 16:9 picture letterboxed: about 75 px of bar each side.
    const frame = { left: 75, top: 0, right: 769, bottom: 390 };
    const out = { x: 0, y: 0 };
    const r = stickRadius({ width: 844, height: 390 });
    stickRest(frame, false, r, out);
    expect(out.x - r).toBeGreaterThanOrEqual(frame.left + 14);
    expect(out.y + r).toBeLessThanOrEqual(frame.bottom - 14);
    stickRest(frame, true, r, out);
    expect(out.x + r).toBeLessThanOrEqual(frame.right - 14);
    // On a tablet with no side bars it sits the same way in from the corner.
    const big = stickRadius({ width: 1180, height: 820 });
    stickRest({ left: 0, top: 79, right: 1180, bottom: 742 }, false, big, out);
    expect(out.x).toBe(14 + big + 22);
    expect(out.y).toBe(742 - 14 - big - 12);
  });
});

describe('Stick', () => {
  it('starts under the thumb and gives nothing until the thumb moves', () => {
    const s = new Stick(56);
    s.begin(120, 300);
    expect([s.ox, s.oy]).toEqual([120, 300]);
    expect(s.v).toEqual([0, 0]);
    s.move(122, 301, true);
    expect(s.v).toEqual([0, 0]); // inside the dead zone
  });

  it('is analog: a walk near the centre, full speed at the rim', () => {
    const s = new Stick(56);
    s.begin(100, 100);
    s.move(100 + 22, 100, true);
    expect(s.v[0]).toBeGreaterThan(0.2);
    expect(s.v[0]).toBeLessThan(0.5);
    s.move(100 + 56, 100, true);
    expect(s.v[0]).toBe(1);
    expect(s.v[1]).toBe(0);
  });

  it('follows a thumb that drags past its rim, so turning back is one radius away', () => {
    const s = new Stick(56);
    s.begin(100, 200);
    s.move(300, 200, true);
    expect(s.ox).toBeCloseTo(244);
    expect(s.oy).toBeCloseTo(200);
    expect(s.kx).toBeCloseTo(56);
    expect(s.v[0]).toBe(1);
    // Pull back one radius: standing. A little more: walking the other way.
    s.move(244, 200, true);
    expect(s.v).toEqual([0, 0]);
    s.move(200, 200, true);
    expect(s.v[0]).toBeLessThan(-0.5);
    expect(s.ox).toBeCloseTo(244);
  });

  it('stays put when pinned: the knob stops at the rim, the centre does not move', () => {
    const s = new Stick(56);
    s.begin(120, 310, 92, 308);
    expect([s.ox, s.oy]).toEqual([92, 308]);
    expect(s.v[0]).toBeGreaterThan(0); // the thumb landed right of centre: already leaning
    s.move(400, 308, false);
    expect([s.ox, s.oy]).toEqual([92, 308]);
    expect(s.kx).toBeCloseTo(56);
    expect(s.v[0]).toBe(1);
    expect(FIXED_REACH).toBeGreaterThan(1);
  });

  it('gives nothing once the thumb lifts', () => {
    const s = new Stick(56);
    s.begin(10, 10);
    s.move(90, 10, true);
    s.end();
    expect(s.active).toBe(false);
    expect(s.v).toEqual([0, 0]);
    s.move(200, 10, true);
    expect(s.v).toEqual([0, 0]);
  });

  it('takes the left 45% of the screen, or the right 45% left-handed', () => {
    expect(inMoveZone(100, 844, false)).toBe(true);
    expect(inMoveZone(379, 844, false)).toBe(true);
    expect(inMoveZone(381, 844, false)).toBe(false);
    expect(inMoveZone(700, 844, false)).toBe(false);
    expect(inMoveZone(700, 844, true)).toBe(true);
    expect(inMoveZone(100, 844, true)).toBe(false);
  });
});

describe('tap to move', () => {
  it('steers straight at the tapped place, at full speed when far', () => {
    const v: [number, number] = [0, 0];
    expect(tapSteer(0, 0, 600, 0, v)).toBe(false);
    expect(v).toEqual([1, 0]);
    tapSteer(0, 0, 0, -600, v);
    expect(v[0]).toBeCloseTo(0);
    expect(v[1]).toBe(-1);
  });

  it('slows near the place and stops on it', () => {
    const v: [number, number] = [0, 0];
    tapSteer(0, 0, TAP_SLOW - 60, 0, v);
    expect(v[0]).toBeLessThan(1);
    expect(v[0]).toBeGreaterThan(0.4); // never so slow the traveller reads as standing
    expect(tapSteer(0, 0, TAP_ARRIVE - 1, 0, v)).toBe(true);
    expect(v).toEqual([0, 0]);
  });

  it('walks until it arrives', () => {
    const w = new TapWalk();
    expect(w.step(0, 0, 0.016)).toBe('idle');
    w.to(400, 0);
    let x = 0;
    let res = w.step(x, 0, 0.016);
    for (let i = 0; i < 400 && res === 'walking'; i++) {
      x += w.v[0] * 330 * 0.016;
      res = w.step(x, 0, 0.016);
    }
    expect(res).toBe('arrived');
    expect(Math.abs(400 - x)).toBeLessThanOrEqual(TAP_ARRIVE);
    expect(w.active).toBe(false);
    expect(w.v).toEqual([0, 0]);
  });

  /** Walk `w` over a field with one solid circle in it; returns how it ended and where. */
  const walkField = (
    w: TapWalk,
    from: [number, number],
    solid: (x: number, y: number) => boolean,
    seconds = 12,
  ): { res: string; x: number; y: number; t: number } => {
    let [x, y] = from;
    const dt = 1 / 60;
    let t = 0;
    let res: string = w.step(x, y, dt);
    while (res === 'walking' && t < seconds) {
      const nx = x + w.v[0] * 330 * dt;
      const ny = y + w.v[1] * 330 * dt;
      // As the scenes do: each axis moves by itself, so a body slides along what stops it.
      if (!solid(nx, y)) x = nx;
      if (!solid(x, ny)) y = ny;
      t += dt;
      res = w.step(x, y, dt);
    }
    return { res, x, y, t };
  };

  it('walks round a rock that stands in the way', () => {
    const w = new TapWalk();
    w.to(600, 0);
    // A rock dead ahead, 70 across: head-on, the traveller stops against it.
    const rock = (x: number, y: number) => Math.hypot(x - 300, y) < 70;
    const end = walkField(w, [0, 0], rock);
    expect(end.res).toBe('arrived');
    expect(Math.hypot(600 - end.x, end.y)).toBeLessThanOrEqual(TAP_ARRIVE);
  });

  it('gives up at a wall with no way round, far sooner than it would take to push it', () => {
    const w = new TapWalk();
    w.to(600, 0);
    const wall = (x: number) => x > 200;
    const end = walkField(w, [0, 0], wall);
    expect(end.res).toBe('blocked');
    expect(w.near).toBe(false);
    expect(w.active).toBe(false);
    // One try along the wall and back, not a second of leaning on it per side.
    expect(end.t).toBeLessThan(3);
  });

  it('takes the way round a scene gives it, though it leads away from the place at first', () => {
    // A long wall with its only gap 740 px down: the place is 600 px off, straight through it.
    const wall = (x: number, y: number) => x > 200 && x < 260 && y < 700;
    const via = { x: 0, y: 0 };
    // The scene's answer: 0 in plain sight, else how long the way round is and its next point.
    const way = (x: number, y: number): number => {
      if (x >= 260) return 0;
      via.x = y < 720 ? 170 : 300;
      via.y = 740;
      return Math.abs(via.x - x) + Math.abs(740 - y) + (y < 720 ? 130 : 0) + 740 + 300;
    };
    const w = new TapWalk();
    w.to(600, 0);
    let x = 0;
    let y = 0;
    const dt = 1 / 60;
    let t = 0;
    let farthest = 0;
    let res: string = w.step(x, y, dt, TAP_ARRIVE, true, way(x, y), via.x, via.y);
    while (res === 'walking' && t < 20) {
      const routed = way(x, y) > 0;
      // Full pace on the way round: the slow-down is for arriving.
      if (routed) expect(Math.hypot(w.v[0], w.v[1])).toBeCloseTo(1);
      const nx = x + w.v[0] * 330 * dt;
      const ny = y + w.v[1] * 330 * dt;
      if (!wall(nx, y)) x = nx;
      if (!wall(x, ny)) y = ny;
      t += dt;
      farthest = Math.max(farthest, Math.hypot(600 - x, y));
      res = w.step(x, y, dt, TAP_ARRIVE, true, way(x, y), via.x, via.y);
    }
    expect(res).toBe('arrived');
    expect(Math.hypot(600 - x, y)).toBeLessThanOrEqual(TAP_ARRIVE);
    // It went farther from the place than it began, for longer than a plain walk may go
    // without getting nearer, and was not given up on.
    expect(farthest).toBeGreaterThan(800);
    expect(t).toBeGreaterThan(TAP_STUCK * 2);
  });

  it('with no way round given, the same wall is still no way', () => {
    const wall = (x: number, y: number) => x > 200 && x < 260 && y < 700;
    const w = new TapWalk();
    w.to(600, 0);
    const end = walkField(w, [0, 0], wall);
    expect(end.res).toBe('blocked');
    expect(w.near).toBe(false);
  });

  it('gives up on a way round that something else has shut', () => {
    const w = new TapWalk();
    w.to(600, 0);
    // Told to head down, and held where it stands.
    let res: string = w.step(0, 0, 0.05, TAP_ARRIVE, true, 1500, 0, 400);
    let t = 0.05;
    while (res === 'walking' && t < 6) {
      res = w.step(0, 0, 0.05, TAP_ARRIVE, true, 1500, 0, 400);
      t += 0.05;
    }
    expect(res).toBe('blocked');
    expect(t).toBeLessThanOrEqual(TAP_STUCK + 0.1);
  });

  it('stops at once against the tapped thing itself, and says it is there', () => {
    const w = new TapWalk();
    w.to(300, 0);
    const bush = (x: number, y: number) => Math.hypot(x - 300, y) < 60;
    const end = walkField(w, [0, 0], bush);
    expect(end.res).toBe('blocked');
    expect(w.near).toBe(true);
    expect(Math.hypot(300 - end.x, end.y)).toBeLessThanOrEqual(TAP_NEAR);
  });

  it('never turns aside under a held finger: it gives up after the stall', () => {
    const w = new TapWalk();
    w.to(400, 0);
    let res = w.step(0, 0, 0.1, TAP_ARRIVE, false);
    let t = 0.1;
    while (res === 'walking' && t < 5) {
      res = w.step(0, 0, 0.1, TAP_ARRIVE, false);
      t += 0.1;
      expect(w.v[1]).toBe(0);
    }
    expect(res).toBe('blocked');
    expect(t).toBeGreaterThanOrEqual(TAP_STALL);
    expect(t).toBeLessThan(TAP_STALL + 0.3);
  });

  it('tries the other side when the first is shut, then gives up', () => {
    const w = new TapWalk();
    w.to(400, 0);
    const sides: number[] = [];
    let res = w.step(0, 0, 0.05);
    let t = 0.05;
    while (res === 'walking' && t < 5) {
      res = w.step(0, 0, 0.05);
      t += 0.05;
      const s = Math.sign(Math.round(w.v[1] * 100));
      if (s !== 0 && sides[sides.length - 1] !== s) sides.push(s);
    }
    expect(res).toBe('blocked');
    expect(sides).toEqual([1, -1]);
    expect(t).toBeLessThan(4 * TAP_STALL + 0.3);
  });

  it('keeps walking when the target moves under a held finger', () => {
    const w = new TapWalk();
    w.to(400, 0);
    w.step(0, 0, 0.016);
    w.to(0, 400);
    expect(w.step(0, 0, 0.016)).toBe('walking');
    expect(w.v[0]).toBeCloseTo(0);
    expect(w.v[1]).toBe(1);
  });

  it('stops short and strikes when a Hollow is in reach', () => {
    const w = new TapWalk();
    w.to(400, 0);
    expect(w.step(250, 0, 0.016, 190)).toBe('arrived');
    expect(tapIntent('expedition', 2, false, false)).toBe('strike');
    expect(tapIntent('expedition', 2, true, false)).toBe('strike');
  });

  it('uses what is in reach on arriving, but never sets a plan down', () => {
    expect(tapIntent('expedition', 0, true, false)).toBe('use');
    expect(tapIntent('hearth', 0, true, false)).toBe('use');
    expect(tapIntent('hearth', 0, true, true)).toBe('none');
    expect(tapIntent('hearth', 0, false, false)).toBe('none');
    // The hearth has the fighting kit: a Hollow (tonight's, or the straw one) is struck there too,
    // but never with a plan in both hands.
    expect(tapIntent('hearth', 3, false, false)).toBe('strike');
    expect(tapIntent('hearth', 3, true, true)).toBe('none');
    expect(tapIntent('expedition', 1, true, true)).toBe('none');
  });

  it('only walks in a meadow: the offer is the button, at a moment the player picks', () => {
    expect(tapIntent('befriend', 0, true, false)).toBe('none');
    expect(tapIntent('befriend', 0, false, false)).toBe('none');
  });
});

describe('holding a button', () => {
  it('keeps the hold while the finger slides a little off the rim', () => {
    const r = 31;
    expect(holdsButton(0, 0, r)).toBe(true);
    expect(holdsButton(r + 20, 0, r)).toBe(true);
    expect(holdsButton(0, -(r + SLIDE_SLOP - 1), r)).toBe(true);
  });

  it('lets go when the finger slides far away', () => {
    const r = 31;
    expect(holdsButton(r + SLIDE_SLOP + 1, 0, r)).toBe(false);
    expect(holdsButton(80, 80, r)).toBe(false);
  });

  it('presses again only once the finger is back on the button', () => {
    const r = 31;
    expect(holdsButton(r + 10, 0, r, 0)).toBe(false);
    expect(holdsButton(r - 1, 0, r, 0)).toBe(true);
  });

  it('pictures the verb', () => {
    expect(verbIcon('Gather')).toBe('gather');
    expect(verbIcon('greet')).toBe('talk');
    expect(verbIcon('Light')).toBe('light');
    // Banking a kiln plate (Cinder Steps) is fire kept: the flame, not the plain use mark.
    expect(verbIcon('Bank')).toBe('light');
    expect(verbIcon('')).toBe('use');
    expect(verbIcon('frobnicate')).toBe('use');
  });
});

describe('clusterLayout', () => {
  const views = [
    { width: 844, height: 390 },
    { width: 932, height: 430 },
    { width: 667, height: 375 },
    { width: 1180, height: 820 },
  ];
  const each = (fn: (spots: Spot[], view: { width: number; height: number }) => void): void => {
    for (const view of views) {
      for (const left of [false, true]) {
        fn(clusterLayout(view, left, []), view);
      }
    }
  };

  it('sizes the buttons for a thumb: 52 to 76 px, and Strike half as big again', () => {
    expect(touchUnit({ width: 844, height: 390 })).toBeCloseTo(54.6);
    expect(touchUnit({ width: 932, height: 430 })).toBeCloseTo(60.2);
    expect(touchUnit({ width: 1180, height: 820 })).toBe(76);
    expect(touchUnit({ width: 568, height: 320 })).toBe(52);
    const spots = clusterLayout({ width: 844, height: 390 }, false, []);
    expect(spots[1]!.size).toBeCloseTo(81.9);
    // Use is big too: the one thing at hand should be easy to hit.
    expect(spots[0]!.size).toBeCloseTo(70.98);
  });

  it('keeps every button at least 48 px and inside the view', () => {
    each((spots, view) => {
      expect(spots).toHaveLength(8);
      for (const s of spots) {
        expect(s.size).toBeGreaterThanOrEqual(48);
        expect(s.x - s.size / 2).toBeGreaterThanOrEqual(8);
        expect(s.x + s.size / 2).toBeLessThanOrEqual(view.width - 8);
        expect(s.y - s.size / 2).toBeGreaterThanOrEqual(8);
        expect(s.y + s.size / 2).toBeLessThanOrEqual(view.height - 8);
      }
    });
  });

  it("leaves at least 8 px between every two buttons, the blessings' corners included", () => {
    expect(BUTTON_GAP).toBe(8);
    // A blessing (slots 4 to 7) is a square with corners rounded by about 16 px: the edge of a
    // square of half-width h - c, grown by c.
    const CORNER = 16;
    const core = (i: number, size: number): [number, number] =>
      i >= 4 ? [size / 2 - CORNER, CORNER] : [0, size / 2];
    each((spots, view) => {
      for (let i = 0; i < spots.length; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          const a = spots[i]!;
          const b = spots[j]!;
          const [ha, ra] = core(i, a.size);
          const [hb, rb] = core(j, b.size);
          const dx = Math.max(0, Math.abs(a.x - b.x) - ha - hb);
          const dy = Math.max(0, Math.abs(a.y - b.y) - ha - hb);
          const gap = Math.hypot(dx, dy) - ra - rb;
          expect(
            gap,
            `${TOUCH_BUTTONS[i]} and ${TOUCH_BUTTONS[j]} at ${view.width}x${view.height}`,
          ).toBeGreaterThanOrEqual(BUTTON_GAP);
        }
      }
    });
  });

  it('knows a finger on a button, or just off its rim', () => {
    const spot = { x: 100, y: 100, size: 60 };
    expect(onSpot(100, 100, spot)).toBe(true);
    expect(onSpot(129, 100, spot)).toBe(true);
    expect(onSpot(135, 100, spot)).toBe(false);
    expect(onSpot(135, 100, spot, 10)).toBe(true);
    expect(onSpot(145, 100, spot, 10)).toBe(false);
  });

  it('puts the big button in the bottom right corner, or the bottom left left-handed', () => {
    const view = { width: 844, height: 390 };
    const right = clusterLayout(view, false, []);
    const left = clusterLayout(view, true, []);
    expect(right[1]!.x).toBeGreaterThan(view.width - 80);
    expect(right[1]!.y).toBeGreaterThan(view.height - 80);
    expect(left[1]!.x).toBeLessThan(80);
    for (let i = 0; i < 8; i++) {
      expect(left[i]!.x).toBeCloseTo(view.width - right[i]!.x);
      expect(left[i]!.y).toBeCloseTo(right[i]!.y);
    }
  });

  it('keeps Use out of the ring under the thumb: past the blessings, up and inward', () => {
    for (const view of views) {
      const s = clusterLayout(view, false, []);
      const from = (i: number): number => Math.hypot(s[i]!.x - s[1]!.x, s[i]!.y - s[1]!.y);
      // Step and Eat are the inner ring, the blessings the outer one; Use is beyond them all.
      for (let i = 2; i < 8; i++) expect(from(0)).toBeGreaterThan(from(i) + s[i]!.size / 2);
      expect(from(2)).toBeCloseTo(from(3));
      expect(from(4)).toBeGreaterThan(from(2));
      expect(s[0]!.x).toBeLessThan(s[1]!.x);
      expect(s[0]!.y).toBeLessThan(s[1]!.y);
    }
  });

  it('never moves a button for the place it is in: one layout for the hearth and the road', () => {
    // The layout takes no scene: a place hides what it does not have, and the rest stay put.
    expect(clusterLayout.length).toBe(3);
  });

  it('reuses the spots it is given', () => {
    const out: Spot[] = [];
    clusterLayout({ width: 844, height: 390 }, false, out);
    const first = out[0];
    clusterLayout({ width: 932, height: 430 }, true, out);
    expect(out[0]).toBe(first);
  });
});
