import { describe, expect, it } from 'vitest';
import { createPressGuard, SETTLE_MS } from './press-guard';

describe('press guard: any panel', () => {
  it('ignores a key that was held when the panel opened, until it is let go', () => {
    const g = createPressGuard({ openedAt: 1000 });
    // Sidestep was down before the panel: the browser sends repeats, then the release.
    expect(g.keyDown('Space', true, 1010)).toBe(false);
    expect(g.keyDown('Space', true, 1500)).toBe(false);
    expect(g.keyUp('Space')).toBe(false);
    // Pressed again, on the panel: it counts, and so do its repeats and its release.
    expect(g.keyDown('Space', false, 1600)).toBe(true);
    expect(g.keyDown('Space', true, 1700)).toBe(true);
    expect(g.keyUp('Space')).toBe(true);
  });

  it('takes a fresh key at once when there is no settle time', () => {
    const g = createPressGuard({ openedAt: 1000 });
    expect(g.settling(1000)).toBe(false);
    expect(g.keyDown('Enter', false, 1000)).toBe(true);
    expect(g.keyDown('KeyJ', false, 1001)).toBe(true);
  });

  it('does not click for a pointer that went down before the panel opened', () => {
    const g = createPressGuard({ openedAt: 1000 });
    expect(g.click(true, 1005)).toBe(false);
    expect(g.pointerDown(1, 1100)).toBe(true);
    expect(g.click(true, 1150)).toBe(true);
    // A label hands its click on to its box: the same press may click twice.
    expect(g.click(true, 1160)).toBe(true);
  });

  it('lets a click made by a key or by code through', () => {
    const g = createPressGuard({ openedAt: 1000 });
    expect(g.click(false, 1001)).toBe(true);
  });
});

describe('press guard: a page that follows a fight', () => {
  const open = () => createPressGuard({ openedAt: 5000, settleMs: SETTLE_MS, keys: 'page' });

  it('ignores every press that begins in the first second', () => {
    const g = open();
    expect(g.settling(5000)).toBe(true);
    expect(g.settling(5999)).toBe(true);
    expect(g.settling(6000)).toBe(false);
    expect(g.keyDown('Enter', false, 5400)).toBe(false);
    expect(g.pointerDown(1, 5500)).toBe(false);
    expect(g.click(true, 5600)).toBe(false);
    expect(g.click(false, 5700)).toBe(false);
  });

  it('a press that began in the first second still does not count after it', () => {
    const g = open();
    expect(g.keyDown('Enter', false, 5900)).toBe(false);
    expect(g.keyDown('Enter', true, 6100)).toBe(false);
    expect(g.keyUp('Enter')).toBe(false);
    expect(g.pointerDown(7, 5950)).toBe(false);
    expect(g.click(true, 6050)).toBe(false);
  });

  it('never reads Strike, Sidestep or Eat, however late', () => {
    const g = open();
    for (const code of ['Space', 'KeyJ', 'KeyQ', 'KeyE', 'Escape', 'Backspace']) {
      expect(g.keyDown(code, false, 9000)).toBe(false);
      expect(g.keyUp(code)).toBe(false);
    }
  });

  it('reads Enter, a click and the scrolling keys once it has settled', () => {
    const g = open();
    expect(g.keyDown('Enter', false, 6000)).toBe(true);
    expect(g.keyUp('Enter')).toBe(true);
    expect(g.keyDown('ArrowDown', false, 6001)).toBe(true);
    expect(g.pointerDown(1, 6100)).toBe(true);
    expect(g.click(true, 6150)).toBe(true);
    expect(g.click(false, 6200)).toBe(true);
  });

  it('a finger that lands early and another that lands late: only the late one clicks', () => {
    const g = open();
    expect(g.pointerDown(1, 5990)).toBe(false);
    expect(g.pointerDown(2, 6200)).toBe(true);
    expect(g.click(true, 6250)).toBe(true);
  });
});
