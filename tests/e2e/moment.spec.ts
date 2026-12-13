/**
 * The "you got something" moment (ui/moment.ts), in its dev room (`?scene=moment`): every kind
 * opens at every size; a medium or large one takes no press until its guard is down and then
 * lets go by key, by tap and by a pad; a small one never takes a press or focus; three queued
 * show one at a time; with less motion there is no burst; and each fits a phone, a wide phone
 * and a laptop at both ends of the text size with nothing cut off or overlapping.
 *
 * The pad is the stand-in from gamepad.spec.ts (`navigator.getGamepads()` with the standard
 * mapping), not a real one.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { DEV_URL, SCREENS_DIR, screen, shot, tap } from './helpers';

const KINDS = ['gear', 'blessing', 'keeper', 'building', 'hearth', 'warden'] as const;
type Kind = (typeof KINDS)[number];
type Size = 'small' | 'medium' | 'large';

interface Dev {
  __hw: { settings: { set(p: { textScale?: number; reducedMotion?: boolean }): void } };
}
interface PadWindow {
  __pad: { button(i: number, on: boolean): void };
}

const overlay = (page: Page): Locator => page.locator('.tc-overlay');
const moment = (page: Page): Locator => page.locator('.hw-moment');
const small = (page: Page): Locator => page.locator('.hw-moment-small');
const status = (page: Page): Locator => page.locator('.hw-moment-room [data-role="status"]');
const take = (page: Page): Locator => page.locator('.hw-moment [data-role="take"]');

const frames = (page: Page): Promise<unknown> =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

// The dev server compiles each module the first time it is asked for, so on a busy machine the
// first load can take longer than the shared `boot` allows. Same ready mark, a longer wait.
test.describe.configure({ timeout: 90_000 });

async function room(page: Page): Promise<void> {
  await page.goto(`${DEV_URL}?scene=moment`);
  await expect(page.locator('#app[data-ready="true"]')).toBeVisible({ timeout: 60_000 });
  await expect(screen(page, 'moment-room')).toBeVisible();
}

/** Press a room button from script: a moment on screen covers the room, as it should. */
const pressRoom = (page: Page, id: string): Promise<void> =>
  page.evaluate(
    (i) => (document.querySelector(`[data-tc-id="${i}"]`) as HTMLButtonElement).click(),
    id,
  );

const open = (page: Page, kind: Kind, size: Size): Promise<void> =>
  pressRoom(page, `moment-${kind}-${size}`);

const armed = (page: Page): Promise<void> => expect(moment(page)).toHaveAttribute('data-armed', '');

const resolved = async (page: Page): Promise<number> =>
  Number(await status(page).getAttribute('data-resolved'));

/** Run every animation that ends to its end, so a measure or a picture is of the settled moment. */
const settle = (page: Page, selector: string): Promise<void> =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    for (const a of el.getAnimations({ subtree: true })) {
      if (a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY) a.finish();
    }
  }, selector);

test.beforeAll(() => {
  mkdirSync(join(SCREENS_DIR, 'moment-r7'), { recursive: true });
});

test.describe('the guard and letting go', () => {
  test('nothing lets a moment go before the guard is down', async ({ page }) => {
    await room(page);
    // In one task, so the guard cannot have run out: open it, then press everything at once.
    const early = await page.evaluate(() => {
      (document.querySelector('[data-tc-id="moment-gear-medium"]') as HTMLButtonElement).click();
      const host = document.querySelector<HTMLElement>('.hw-moment');
      if (!host) return null;
      const btn = host.querySelector<HTMLButtonElement>('[data-role="take"]');
      for (const code of ['Enter', 'Space', 'KeyE', 'Escape']) {
        document.dispatchEvent(
          new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }),
        );
      }
      host.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      host.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      btn?.click();
      return {
        open: host.isConnected,
        state: host.dataset.state ?? '',
        armed: host.hasAttribute('data-armed'),
        disabled: btn?.disabled ?? false,
      };
    });
    expect(early).toEqual({ open: true, state: '', armed: false, disabled: true });
    await armed(page);
    await expect(take(page)).toBeEnabled();
    await expect(take(page)).toBeFocused();
    expect(await resolved(page)).toBe(0);
  });

  test('a key held through the guard does not let go; a new press does', async ({ page }) => {
    await room(page);
    await page.keyboard.down('Space');
    await open(page, 'blessing', 'large');
    await armed(page);
    // The held key repeats: still not a press.
    await page.keyboard.down('Space');
    await frames(page);
    await expect(moment(page)).not.toHaveAttribute('data-state', 'out');
    expect(await resolved(page)).toBe(0);
    await page.keyboard.up('Space');
    await frames(page);
    await expect(moment(page)).toBeVisible();
    await tap(page, 'Space');
    await expect(moment(page)).toHaveCount(0);
    await expect(status(page)).toHaveAttribute('data-resolved', '1');
    await expect(overlay(page)).not.toHaveAttribute('data-hw-moment');
  });

  for (const key of ['Enter', 'KeyE', 'Escape']) {
    test(`${key} lets go once the guard is down`, async ({ page }) => {
      await room(page);
      await open(page, 'keeper', 'large');
      await armed(page);
      await tap(page, key);
      await expect(moment(page)).toHaveCount(0);
      await expect(status(page)).toHaveAttribute('data-resolved', '1');
    });
  }

  test('a click on the button lets go, and so does a click on the picture', async ({ page }) => {
    await room(page);
    await open(page, 'gear', 'medium');
    await armed(page);
    await take(page).click();
    await expect(moment(page)).toHaveCount(0);
    await open(page, 'hearth', 'large');
    await armed(page);
    await page.locator('.hw-moment canvas').click();
    await expect(moment(page)).toHaveCount(0);
    await expect(status(page)).toHaveAttribute('data-resolved', '2');
  });

  test('a pad held through the guard does not let go; a new press of A or B does', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const button = (on: boolean) => ({ pressed: on, touched: on, value: on ? 1 : 0 });
      const pad = {
        id: 'Stand-in pad (STANDARD GAMEPAD)',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: 0,
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => button(false)),
      };
      let seen = false;
      (window as unknown as PadWindow).__pad = {
        button(i, on) {
          pad.buttons[i] = button(on);
          pad.timestamp = performance.now();
          seen = true;
        },
      };
      navigator.getGamepads = () =>
        seen ? [pad as unknown as Gamepad, null, null, null] : [null, null, null, null];
    });
    const set = (i: number, on: boolean): Promise<void> =>
      page.evaluate(([b, o]) => (window as unknown as PadWindow).__pad.button(b, o), [
        i,
        on,
      ] as const);
    await room(page);
    for (const [button, pause] of [
      [0, true],
      [1, true],
      [0, false],
    ] as const) {
      await page.locator('[data-opt="run"]').setChecked(!pause);
      await set(button, true);
      await frames(page);
      await open(page, 'warden', 'large');
      await armed(page);
      await frames(page);
      await expect(moment(page)).not.toHaveAttribute('data-state', 'out');
      await set(button, false);
      await frames(page);
      await expect(moment(page)).toBeVisible();
      await set(button, true);
      await frames(page);
      await set(button, false);
      await expect(moment(page)).toHaveCount(0);
    }
    await expect(status(page)).toHaveAttribute('data-resolved', '3');
  });
});

/**
 * A Strike key press with the focus on the page: the engine leaves keys alone while a button or
 * a field has the focus, so that Space on a button is the button's.
 */
async function strike(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await tap(page, 'KeyJ');
}

test.describe('the world behind a moment', () => {
  test('paused, the scene stands still; not paused, it runs and takes no press', async ({
    page,
  }) => {
    await room(page);
    const ticks = async (): Promise<number> =>
      Number(await status(page).getAttribute('data-ticks'));
    await expect.poll(ticks).toBeGreaterThan(0);

    await open(page, 'hearth', 'large');
    await armed(page);
    await expect(overlay(page)).toHaveAttribute('data-hw-moment', 'large');
    const before = await ticks();
    for (let i = 0; i < 15; i++) await frames(page);
    expect(await ticks()).toBe(before);
    await tap(page, 'Enter');
    await expect(moment(page)).toHaveCount(0);

    await page.locator('[data-opt="run"]').check();
    await open(page, 'hearth', 'large');
    await armed(page);
    const running = await ticks();
    await expect.poll(ticks).toBeGreaterThan(running + 10);
    // Strike, and the confirm that lets go: neither reaches the scene under the moment.
    await strike(page);
    await expect(moment(page)).toBeVisible();
    await tap(page, 'Enter');
    await expect(moment(page)).toHaveCount(0);
    for (let i = 0; i < 4; i++) await frames(page);
    await expect(status(page)).toHaveAttribute('data-presses', '0');
    // And the scene has its keys back afterwards.
    await strike(page);
    await expect(status(page)).toHaveAttribute('data-presses', '1');
  });
});

test.describe('small moments and the queue', () => {
  test('a small moment takes no press and no focus, and goes on its own', async ({ page }) => {
    await room(page);
    await page.locator('[data-tc-id="moment-three"]').focus();
    await open(page, 'building', 'small');
    await expect(small(page)).toBeVisible();
    await expect(page.locator('[data-tc-id="moment-three"]')).toBeFocused();
    await expect(overlay(page)).not.toHaveAttribute('data-hw-moment');
    expect(await small(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    await strike(page);
    await expect(status(page)).toHaveAttribute('data-presses', '1');
    await expect(small(page)).toBeVisible();
    await expect(small(page)).toHaveCount(0, { timeout: 8000 });
    await expect(status(page)).toHaveAttribute('data-resolved', '1');
  });

  test('three in a row show one at a time, in order', async ({ page }) => {
    await room(page);
    await pressRoom(page, 'moment-three');
    await expect(small(page)).toBeVisible();
    await expect(moment(page)).toHaveCount(0);
    await expect(moment(page)).toHaveAttribute('data-size', 'medium', { timeout: 8000 });
    await expect(small(page)).toHaveCount(0);
    await expect(status(page)).toHaveAttribute('data-resolved', '1');
    await armed(page);
    await tap(page, 'Enter');
    await expect(moment(page)).toHaveAttribute('data-size', 'large');
    await expect(page.locator('.hw-moment')).toHaveCount(1);
    await expect(status(page)).toHaveAttribute('data-resolved', '2');
    await armed(page);
    await tap(page, 'Enter');
    await expect(moment(page)).toHaveCount(0);
    await expect(status(page)).toHaveAttribute('data-resolved', '3');
  });
});

test.describe('less motion', () => {
  test('no burst, no motes, no counting: one fade, and the guard still holds', async ({ page }) => {
    await room(page);
    await page.evaluate(() =>
      (window as unknown as Dev).__hw.settings.set({ reducedMotion: true }),
    );
    await open(page, 'gear', 'large');
    await expect(moment(page)).toHaveAttribute('data-reduced', '');
    await expect(
      page.locator(
        '.hw-moment :is(.hw-moment-burst, .hw-moment-rays, .hw-moment-motes, .hw-moment-roll)',
      ),
    ).toHaveCount(0);
    const moving = await moment(page).evaluate(
      (el) =>
        el
          .getAnimations({ subtree: true })
          .filter((a) => (a.effect as KeyframeEffect | null)?.target !== el).length,
    );
    expect(moving).toBe(0);
    await expect(page.locator('.hw-moment-changes li').first()).toHaveText(
      'Strike hits for 14, was 10',
    );
    await armed(page);
    await shot(page, 'moment-r7/reduced-gear-large');
    await tap(page, 'Enter');
    await expect(moment(page)).toHaveCount(0);
  });
});

const VIEWS = [
  { name: '667', width: 667, height: 375, touch: true },
  { name: '844', width: 844, height: 390, touch: true },
  { name: '1280', width: 1280, height: 720, touch: false },
] as const;

interface Misfit {
  what: string;
  why: string;
}

/** Everything a moment shows is inside the picture, uncut, in order and not on top of each other. */
const misfits = (page: Page, selector: string, touch: boolean): Promise<Misfit[]> =>
  page.evaluate(
    ([sel, isTouch]) => {
      const out: { what: string; why: string }[] = [];
      const host = document.querySelector<HTMLElement>(sel as string);
      if (!host) return [{ what: 'moment', why: 'not on screen' }];
      const layer = (host.closest('.tc-layer') as HTMLElement).getBoundingClientRect();
      const view = { w: window.innerWidth, h: window.innerHeight };
      const small = host.classList.contains('hw-moment-small');
      const parts = small
        ? [host]
        : [...host.querySelectorAll<HTMLElement>('.hw-moment-stage > *')];
      let last = Number.NEGATIVE_INFINITY;
      for (const el of parts) {
        const what = el.className.split(' ')[0] ?? el.tagName;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) out.push({ what, why: 'empty' });
        if (r.left < layer.left - 0.5 || r.right > layer.right + 0.5)
          out.push({ what, why: 'wider than the picture' });
        if (r.top < layer.top - 0.5 || r.bottom > layer.bottom + 0.5)
          out.push({ what, why: 'off the picture' });
        if (r.left < -0.5 || r.right > view.w + 0.5 || r.top < -0.5 || r.bottom > view.h + 0.5)
          out.push({ what, why: 'off the page' });
        if (!el.classList.contains('hw-moment-pic') && el.scrollWidth > el.clientWidth + 1)
          out.push({ what, why: 'words cut off' });
        if (!small) {
          if (r.top < last - 0.5) out.push({ what, why: 'on top of the part above' });
          last = r.bottom;
        }
      }
      if (small) return out;
      const art = (host.querySelector('.hw-moment-art') as HTMLElement).getBoundingClientRect();
      const pic = (host.querySelector('.hw-moment-pic') as HTMLElement).getBoundingClientRect();
      if (art.top < pic.top - 0.5 || art.bottom > pic.bottom + 0.5)
        out.push({ what: 'picture', why: 'spills onto the words' });
      if (art.height < view.h * 0.2)
        out.push({ what: 'picture', why: `only ${Math.round(art.height)} px tall` });
      if (Math.abs(art.width - art.height) > 1) out.push({ what: 'picture', why: 'not square' });
      const btn = (host.querySelector('[data-role="take"]') as HTMLElement).getBoundingClientRect();
      if (isTouch && (btn.height < 44 || btn.width < 44))
        out.push({ what: 'button', why: `${Math.round(btn.width)}x${Math.round(btn.height)}` });
      return out;
    },
    [selector, touch] as const,
  );

for (const view of VIEWS) {
  test.describe(`the fit at ${view.width}x${view.height}`, () => {
    test.use({
      viewport: { width: view.width, height: view.height },
      hasTouch: view.touch,
      isMobile: view.touch,
    });

    for (const scale of [100, 150] as const) {
      test(`every kind at every size fits at ${scale}% text`, async ({ page }) => {
        test.setTimeout(180_000);
        await room(page);
        await page.evaluate(
          (s) => (window as unknown as Dev).__hw.settings.set({ textScale: s }),
          scale,
        );
        if (view.touch) {
          await page.touchscreen.tap(view.width - 8, view.height - 8);
          await expect(overlay(page)).toHaveAttribute('data-input', 'touch');
        }
        for (const kind of KINDS) {
          for (const size of ['medium', 'large'] as const) {
            const label = `${kind}-${size}-${view.name}-${scale}`;
            await open(page, kind, size);
            await expect(moment(page)).toHaveAttribute('data-size', size);
            await armed(page);
            await settle(page, '.hw-moment');
            expect(await misfits(page, '.hw-moment', view.touch), label).toEqual([]);
            await shot(page, `moment-r7/${label}`);
            if (view.touch) await take(page).tap();
            else await take(page).click();
            await expect(moment(page)).toHaveCount(0);
          }
          const label = `${kind}-small-${view.name}-${scale}`;
          await open(page, kind, 'small');
          await expect(small(page)).toBeVisible();
          await settle(page, '.hw-moment-small');
          expect(await misfits(page, '.hw-moment-small', view.touch), label).toEqual([]);
          await shot(page, `moment-r7/${label}`);
          await pressRoom(page, 'moment-clear');
          await expect(small(page)).toHaveCount(0);
        }
      });
    }
  });
}
