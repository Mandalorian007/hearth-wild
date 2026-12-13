/**
 * Every panel fits the glass (panels-r5): a pinned title, a body that scrolls, and a pinned
 * foot with Close and the main action. At a phone on its side, a tablet and a laptop, at text
 * 100% and 150%, every panel is opened and every control in it is checked: it can be brought
 * into full view and pressed (nothing covers its middle), the foot is on screen wherever the
 * body is scrolled, a "more below" cue shows while there is more, and on touch nothing pressable
 * is under 44 px.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, SCREENS_DIR, screen, shot, tap } from './helpers';

interface Size {
  name: string;
  width: number;
  height: number;
  touch: boolean;
  mobile: boolean;
}

const SIZES: readonly Size[] = [
  { name: '667', width: 667, height: 375, touch: true, mobile: true },
  { name: '844', width: 844, height: 390, touch: true, mobile: true },
  { name: '1180', width: 1180, height: 820, touch: true, mobile: false },
  { name: '1280', width: 1280, height: 720, touch: false, mobile: false },
];

type Dev = {
  __hw: {
    settings: { set(p: { textScale: number }): void };
    save: {
      update(fn: (d: { progress: Record<string, unknown> }) => void): void;
      flush(): void;
    };
    ui: { toasts: { show(m: string, o: { duration: number }): void } };
    flow: { fall(): void };
    panels: { pause(): void };
  };
  __hwHearth: {
    state(): {
      pack: { berries: number };
      stock: Record<string, number>;
      loadout: (string | null)[];
    };
    changed(): void;
    panels: Record<string, (...a: unknown[]) => void>;
  };
};

/** Standard-mapping gamepad buttons. */
const PAD_START = 9;
const PAD_DOWN = 13;

interface PadWindow {
  __pad: { axes(x: number, y: number): void; button(i: number, on: boolean): void };
}

/**
 * Plug a stand-in pad into the page before it loads (`navigator.getGamepads()`, standard
 * mapping). As with a real one, the page cannot see it until a button or the stick is touched.
 */
async function plugPad(page: Page): Promise<void> {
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
      axes(x, y) {
        pad.axes[0] = x;
        pad.axes[1] = y;
        pad.timestamp = performance.now();
        seen = true;
      },
      button(i, on) {
        pad.buttons[i] = button(on);
        pad.timestamp = performance.now();
        seen = true;
      },
    };
    navigator.getGamepads = () =>
      seen ? [pad as unknown as Gamepad, null, null, null] : [null, null, null, null];
  });
}

const padButton = (page: Page, i: number, on: boolean): Promise<void> =>
  page.evaluate(([b, down]) => (window as unknown as PadWindow).__pad.button(b, down), [
    i,
    on,
  ] as const);

const frames = (page: Page): Promise<unknown> =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** A stage of the first road, the same every time. */
const ROAD = `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`;

/** What is wrong with the top panel as it stands, as readable lines (empty: it fits). */
async function misfits(page: Page, touch: boolean): Promise<string[]> {
  return page.evaluate(async (touch) => {
    const out: string[] = [];
    const settle = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const panels = document.querySelectorAll<HTMLElement>('.tc-panel');
    const top = panels[panels.length - 1];
    if (!top) return ['no panel'];
    const name = (el: Element) =>
      (el.textContent || el.getAttribute('aria-label') || (el as HTMLInputElement).type || '')
        .trim()
        .slice(0, 30);
    const inView = (r: DOMRect) =>
      r.top >= -1 && r.left >= -1 && r.bottom <= vh + 1 && r.right <= vw + 1;
    const p = top.getBoundingClientRect();
    if (!inView(p)) out.push(`panel off the glass ${Math.round(p.bottom)}`);
    const body = top.querySelector<HTMLElement>('.hw-panel-body');
    if (!body) return [...out, 'no body'];
    // A frame (the book) keeps its foot under the page, outside the part that scrolls, and
    // shows it only when it holds a button; a panel pins its last row of buttons.
    const frame = top.classList.contains('hw-frame');
    const foot = frame
      ? top.querySelector<HTMLElement>('.hw-frame-foot')
      : body.querySelector<HTMLElement>('[data-hw-foot]');
    // A panel with nothing to press but Close has no foot: Close is at its top right.
    if (!foot && !top.querySelector('.hw-frame-close')) out.push('no foot');
    /** Fully on the glass and on top where a finger lands (its middle). */
    const pressable = (el: HTMLElement): string | null => {
      const r = el.getBoundingClientRect();
      if (!inView(r)) return `off the glass at ${Math.round(r.top)}..${Math.round(r.bottom)}`;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const target = el.closest('label') ?? el;
      if (!hit || !(target.contains(hit) || hit.contains(el))) {
        return `covered by ${hit ? (hit as HTMLElement).className || hit.tagName : 'nothing'}`;
      }
      if (touch) {
        const box = target.getBoundingClientRect();
        if (box.height < 43.5 || box.width < 43.5) {
          return `${Math.round(box.width)}x${Math.round(box.height)}, under 44 px`;
        }
      }
      return null;
    };
    const controls = [
      ...top.querySelectorAll<HTMLElement>('button:not([disabled]), input, select'),
    ].filter((el) => el.getClientRects().length > 0);
    const max = body.scrollHeight - body.clientHeight;
    // The foot, wherever the body is scrolled to; the cue says when there is more below.
    for (const at of [0, 0.5, 1]) {
      body.scrollTop = max * at;
      await settle();
      for (const b of foot?.querySelectorAll<HTMLElement>('button') ?? []) {
        const why = pressable(b);
        if (why) out.push(`foot "${name(b)}" at ${at}: ${why}`);
      }
    }
    // Every control can be brought into view and pressed.
    for (const el of controls) {
      if (foot?.contains(el)) continue;
      el.scrollIntoView({ block: 'nearest' });
      await settle();
      const why = pressable(el);
      if (why) out.push(`"${name(el)}": ${why}`);
    }
    body.scrollTop = 0;
    return out;
  }, touch);
}

/** The "more below" cue is shown exactly while the body has more below. */
async function cueIsTrue(page: Page, top: Locator): Promise<void> {
  const body = top.locator('.hw-panel-body');
  const more = await body.evaluate((b) => b.scrollHeight - b.clientHeight > 4);
  await body.evaluate((b) => {
    b.scrollTop = 0;
  });
  if (more) {
    await expect(top).toHaveAttribute('data-more', '');
    await expect(top.locator('.hw-panel-more')).toBeVisible();
    await body.evaluate((b) => {
      b.scrollTop = b.scrollHeight;
    });
  }
  await expect(top).not.toHaveAttribute('data-more', '');
  await expect(top.locator('.hw-panel-more')).toBeHidden();
  await body.evaluate((b) => {
    b.scrollTop = 0;
  });
  await page.waitForTimeout(50);
}

async function fits(page: Page, size: Size, top: Locator, label: string): Promise<void> {
  await expect(top).toBeVisible();
  // Once it has risen into place.
  await expect
    .poll(() => top.evaluate((el) => el.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual(size.height);
  // Once its rise has finished: a panel still scaling in measures a pixel short.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  await page.waitForTimeout(100);
  expect(await misfits(page, size.touch), label).toEqual([]);
  await cueIsTrue(page, top);
  if (size.name !== '1280') await shot(page, `panels-r5/${label}`);
}

const setScale = (page: Page, scale: number) =>
  page.evaluate((s) => (window as unknown as Dev).__hw.settings.set({ textScale: s }), scale);

/** One finger on an empty spot, so the game reads the player as playing by touch. */
async function touchOnce(page: Page, size: Size): Promise<void> {
  if (!size.touch) return;
  await page.touchscreen.tap(size.width / 2, size.height / 2);
  await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
}

async function press(size: Size, target: Locator): Promise<void> {
  if (size.touch) await target.tap();
  else await target.click();
}

/** A hearth with two keepers, stock, a carried blessing and a slot open: every panel has rows. */
async function richHearth(page: Page): Promise<void> {
  await boot(page, DEV_URL);
  await page.evaluate(() => {
    const c = (window as unknown as Dev).__hw;
    c.save.update((d) => {
      d.progress.tutorialDone = true;
      d.progress.freed = ['highDraught', 'greenwake'];
      d.progress.befriended = ['twigjack', 'mossback'];
    });
    c.save.flush();
  });
  await boot(page, `${DEV_URL}?scene=hearth`);
  await expect(screen(page, 'hearth')).toBeVisible();
  await page.evaluate(() => {
    const k = (window as unknown as Dev).__hwHearth;
    const s = k.state();
    s.pack.berries = 3;
    Object.assign(s.stock, { berries: 30, wood: 40, stone: 30 });
    s.loadout[0] = 'galeStep';
    k.changed();
  });
}

test.beforeAll(() => {
  mkdirSync(join(SCREENS_DIR, 'panels-r5'), { recursive: true });
});

for (const size of SIZES) {
  test.describe(`panels at ${size.width}x${size.height}`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      hasTouch: size.touch,
      isMobile: size.mobile,
    });

    for (const scale of [100, 150] as const) {
      const tag = `${size.name}-${scale}`;

      test(`at ${scale}% text every panel fits and every control is in reach`, async ({ page }) => {
        test.setTimeout(150_000);
        // The title's panels.
        await boot(page, DEV_URL);
        await setScale(page, scale);
        // A tap on the bare title page means "Begin"; the first tap goes on Settings itself.
        await press(size, action(page, 'settings'));
        const settings = panel(page, 'hw-settings-panel');
        await fits(page, size, settings, `${tag}-settings`);
        await page.keyboard.press('Escape');
        await expect(page.locator('.tc-panel')).toHaveCount(0);
        await press(size, action(page, 'how-to-play'));
        await fits(page, size, panel(page, 'hw-how-panel'), `${tag}-how`);
        await page.keyboard.press('Escape');

        // The hearth's panels.
        await richHearth(page);
        await setScale(page, scale);
        await touchOnce(page, size);
        for (const [name, open] of [
          ['plans', 'plans'],
          ['ledger', 'ledger'],
          ['keeper', 'keeper'],
          ['hearthstone', 'hearthstone'],
          ['gear', 'gear'],
          ['store', 'store'],
        ] as const) {
          await page.evaluate(
            ([fn]) => {
              const p = (window as unknown as Dev).__hwHearth.panels;
              if (fn === 'keeper') p.keeper?.('twigjack');
              else p[fn]?.();
            },
            [open],
          );
          const top = page.locator('.tc-panel.hw-home-panel');
          await fits(page, size, top, `${tag}-${name}`);
          await page.evaluate(() => (window as unknown as Dev).__hwHearth.panels.close?.());
          await expect(page.locator('.tc-panel')).toHaveCount(0);
        }
        await tap(page, 'Escape');
        const book = panel(page, 'hw-pause-panel');
        await fits(page, size, book, `${tag}-pause`);
        // The book's Settings in play ends with the story: its two doors and their questions.
        await press(size, book.getByRole('tab', { name: 'Settings' }));
        await fits(page, size, book, `${tag}-settings-play`);
        for (const door of ['close-book', 'reset-story'] as const) {
          await action(page, door).scrollIntoViewIfNeeded();
          await press(size, action(page, door));
          await fits(page, size, panel(page, 'hw-confirm'), `${tag}-${door}`);
          await page.keyboard.press('Escape');
          await expect(panel(page, 'hw-confirm')).toHaveCount(0);
        }

        // On the road: the pause menu and the walk-home question.
        await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`);
        await setScale(page, scale);
        await touchOnce(page, size);
        await tap(page, 'Escape');
        const pause = panel(page, 'hw-pause-panel');
        await fits(page, size, pause, `${tag}-pause-road`);
        await press(size, pause.getByRole('button', { name: 'Walk home to the hearth' }));
        await fits(page, size, page.locator('.tc-panel[data-confirm="retreat"]'), `${tag}-walk`);

        // Coming home, and coming home from a fall (a real one: the lantern gutters on the road).
        for (const name of ['homecoming', 'fall'] as const) {
          if (name === 'fall') {
            await boot(page, ROAD);
            await expect(screen(page, 'expedition')).toBeVisible();
            await page.evaluate(() => (window as unknown as Dev).__hw.flow.fall());
          } else await boot(page, `${DEV_URL}?scene=homecoming`);
          await setScale(page, scale);
          const home = panel(page, 'hw-homecoming-panel');
          const kind = home.locator('.hw-home');
          if (name === 'fall') await expect(kind).toHaveAttribute('data-kind', 'fell');
          else await expect(kind).not.toHaveAttribute('data-kind', 'fell');
          await fits(page, size, home, `${tag}-${name}`);
          // What to do next is above the fold: in view with the body at its top.
          await expect(home.locator('[data-role="next"]')).toBeInViewport({ ratio: 1 });
          await expect(action(page, 'close-homecoming')).toBeInViewport({ ratio: 1 });
        }
      });
    }
  });
}

test.describe('panel keys', () => {
  test('left and right move between the answers of a two-button question', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`);
    await tap(page, 'Escape');
    const pause = panel(page, 'hw-pause-panel');
    await expect(pause).toBeVisible();
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    const stay = ask.getByRole('button', { name: 'Stay' });
    const go = ask.getByRole('button', { name: 'Walk home' });
    await expect(stay).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(go).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(stay).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(go).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(ask).toHaveCount(0);

    // The reset question too, from the book's Settings.
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(screen(page, 'hearth')).toBeVisible();
    await tap(page, 'Escape');
    await panel(page, 'hw-pause-panel').getByRole('tab', { name: 'Settings' }).click();
    await action(page, 'reset-story').click();
    const reset = panel(page, 'hw-confirm');
    const keep = reset.getByRole('button', { name: 'Keep my story' });
    await expect(keep).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(reset.getByRole('button', { name: 'Erase the story' })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(keep).toBeFocused();
  });

  test('Escape in Gear opened from the hearthstone closes one layer', async ({ page }) => {
    await richHearth(page);
    await page.evaluate(() => (window as unknown as Dev).__hwHearth.panels.hearthstone?.());
    const stone = panel(page, 'hw-hearthstone-panel');
    await expect(stone).toBeVisible();
    await stone.getByRole('button', { name: 'Gear from the hearth' }).click();
    const gear = panel(page, 'hw-gear-panel');
    await expect(gear).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(gear).toHaveCount(0);
    await expect(stone).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('the touch rows come first in settings', async ({ page }) => {
    await boot(page, DEV_URL);
    await action(page, 'settings').tap();
    const settings = panel(page, 'hw-settings-panel');
    await expect(settings.locator('h3')).toHaveText(['Touch', 'Sound', 'Comfort']);
    await expect(settings.locator('[data-touch-settings] h3')).toBeInViewport();
  });

  test('no key names on touch: no blessing number, no Use chip by the page turn', async ({
    page,
  }) => {
    await boot(page, `${DEV_URL}?scene=story&chapter=chapter.greenwake`);
    await page.touchscreen.tap(422, 120);
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
    const story = screen(page, 'story');
    await expect(story).toBeVisible();
    await expect(story.locator('.hw-key:visible')).toHaveCount(0);

    await page.evaluate(() => {
      const c = (window as unknown as Dev).__hw;
      c.save.update((d) => {
        d.progress.tutorialDone = true;
      });
      c.save.flush();
    });
    await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`);
    await page.touchscreen.tap(422, 120);
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
    const road = screen(page, 'expedition');
    await expect(road).toBeVisible();
    for (const key of await road.locator('.hw-key[data-for="touch"]:visible').all()) {
      await expect(key).not.toHaveText(/^[1-4]$/);
    }
  });

  test('a toast stays clear of the chips at the hearth and on the road', async ({ page }) => {
    for (const route of ['hearth', 'expedition&dest=highDraught&stage=1&seed=3']) {
      await boot(page, `${DEV_URL}?scene=${route}`);
      await page.touchscreen.tap(422, 200);
      await page.evaluate(() =>
        (window as unknown as Dev).__hw.ui.toasts.show(
          'A keeper has finished the nest. It is ready.',
          { duration: 8000 },
        ),
      );
      const toast = page.locator('.tc-toast');
      await expect(toast).toBeVisible();
      await page.waitForTimeout(500);
      const hits = await toast.evaluate((t) => {
        const r = t.getBoundingClientRect();
        return [...document.querySelectorAll<HTMLElement>('.hw-chip')]
          .filter((c) => {
            const b = c.getBoundingClientRect();
            if (b.width === 0 || b.height === 0) return false;
            return !(
              b.right <= r.left ||
              b.left >= r.right ||
              b.bottom <= r.top ||
              b.top >= r.bottom
            );
          })
          .map((c) => c.textContent?.trim() ?? '');
      });
      expect(hits, route).toEqual([]);
      await shot(page, `panels-r5/844-toast-${route.split('&')[0]}`);
    }
  });
});

/** The fall page, opened under a stopped clock so "its first second" is exact, never a race. */
async function fallUnderStoppedClock(page: Page, before: () => Promise<void>): Promise<Locator> {
  await page.clock.install();
  await boot(page, ROAD);
  await expect(screen(page, 'expedition')).toBeVisible();
  await before();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
  await page.evaluate(() => (window as unknown as Dev).__hw.flow.fall());
  await page.clock.runFor(100);
  const home = panel(page, 'hw-homecoming-panel');
  await expect(home).toBeVisible();
  await expect(home.locator('.hw-home')).toHaveAttribute('data-kind', 'fell');
  return home;
}

test.describe('a page that opens after a fight', () => {
  test('keys still in flight from the fight do not close the fall page', async ({ page }) => {
    // Sidestep and Strike are down when the lantern gutters.
    const home = await fallUnderStoppedClock(page, async () => {
      await page.keyboard.down('Space');
      await page.keyboard.down('KeyJ');
    });
    const close = action(page, 'close-homecoming');
    const spot = await close.boundingBox();
    if (!spot) throw new Error('no close button');
    const mid = { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 };

    // Its first second: the button is off and looks it, and nothing closes the page.
    await expect(home).toHaveAttribute('data-settling', '');
    await expect(close).toBeDisabled();
    for (const key of ['Enter', 'Escape', 'KeyQ', 'KeyE']) await page.keyboard.press(key);
    await page.mouse.click(mid.x, mid.y);
    await page.clock.runFor(800);
    await expect(home).toHaveAttribute('data-settling', '');
    await expect(home).toBeVisible();

    // After it: the button is on and has the focus.
    await page.clock.runFor(200);
    await expect(home).not.toHaveAttribute('data-settling', '');
    await expect(close).toBeEnabled();
    await expect(close).toBeFocused();

    // The keys held since the fight come up over the focused button: that is not a press.
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyJ');
    // Strike, Sidestep, Eat, Use and Esc never close it, nor does a click beside it.
    for (const key of ['Space', 'KeyJ', 'KeyQ', 'KeyE', 'Escape']) await page.keyboard.press(key);
    await page.mouse.click(6, 6);
    await page.clock.runFor(100);
    await expect(home).toBeVisible();

    // Its own button does: Enter (the click beside the page took the focus; Enter still finds it).
    await page.keyboard.press('Enter');
    await page.clock.runFor(100);
    await page.clock.resume();
    await expect(home).toHaveCount(0);
    await expect(screen(page, 'hearth')).toBeVisible();
  });

  test('a mouse button held since the fight does not click it; a new click does', async ({
    page,
  }) => {
    let at = { x: 0, y: 0 };
    const home = await fallUnderStoppedClock(page, async () => {
      // Strike is the mouse too: the button is down, over where the page's button will be.
      at = { x: 640, y: 600 };
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
    });
    const close = action(page, 'close-homecoming');
    await page.clock.runFor(1100);
    await expect(close).toBeEnabled();
    const spot = await close.boundingBox();
    if (!spot) throw new Error('no close button');
    await page.mouse.move(spot.x + spot.width / 2, spot.y + spot.height / 2);
    await page.mouse.up();
    await page.clock.runFor(100);
    await expect(home).toBeVisible();

    await close.click();
    await page.clock.runFor(100);
    await page.clock.resume();
    await expect(home).toHaveCount(0);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('a thumb still tapping Strike does not close the fall page', async ({ page }) => {
      const home = await fallUnderStoppedClock(page, async () => {
        await page.touchscreen.tap(422, 120);
        await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
      });
      const close = action(page, 'close-homecoming');
      const spot = await close.boundingBox();
      if (!spot) throw new Error('no close button');
      const mid = { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 };

      // Taps on the button itself in the first second do nothing.
      await page.touchscreen.tap(mid.x, mid.y);
      await page.clock.runFor(400);
      await page.touchscreen.tap(mid.x, mid.y);
      await page.clock.runFor(400);
      await expect(home).toHaveAttribute('data-settling', '');
      await expect(home).toBeVisible();

      // Nor does a tap beside the page, at any time.
      await page.clock.runFor(200);
      await expect(close).toBeEnabled();
      await page.touchscreen.tap(8, 8);
      await page.clock.runFor(100);
      await expect(home).toBeVisible();

      await page.touchscreen.tap(mid.x, mid.y);
      await page.clock.runFor(100);
      await page.clock.resume();
      await expect(home).toHaveCount(0);
    });
  });

  test('any panel: a key held when it opens does nothing until it is let go', async ({ page }) => {
    await boot(page, DEV_URL);
    await action(page, 'how-to-play').focus();
    // Enter goes down on How to play and stays down: its repeats must not press a thing.
    await page.keyboard.down('Enter');
    const how = panel(page, 'hw-how-panel');
    await expect(how).toBeVisible();
    // Nothing to press on this page: the focus is on its tab.
    await expect(how.getByRole('tab', { name: 'How to play' })).toBeFocused();
    await how.locator('.hw-frame-close').focus();
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await expect(how).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(how).toHaveCount(0);
  });
});

test.describe('how to play', () => {
  // A short window with a keyboard: the page is longer than the glass.
  test.use({ viewport: { width: 844, height: 390 } });

  const top = (page: Page): Promise<number> =>
    panel(page, 'hw-how-panel')
      .locator('.hw-panel-body')
      .evaluate((b) => b.scrollTop);

  test('Up and Down scroll the page, and its tab keeps the focus', async ({ page }) => {
    await boot(page, DEV_URL);
    await action(page, 'how-to-play').click();
    const how = panel(page, 'hw-how-panel');
    const tab = how.getByRole('tab', { name: 'How to play' });
    await expect(tab).toBeFocused();
    await expect(how).toHaveAttribute('data-more', '');
    expect(await top(page)).toBe(0);

    await page.keyboard.press('ArrowDown');
    await expect.poll(() => top(page)).toBeGreaterThan(0);
    await expect(tab).toBeFocused();
    for (let i = 0; i < 12 && (await how.getAttribute('data-more')) !== null; i++) {
      await page.keyboard.press('ArrowDown');
    }
    // The end of the page: the cue goes.
    await expect(how).not.toHaveAttribute('data-more', '');
    await expect(tab).toBeFocused();
    for (let i = 0; i < 14 && (await top(page)) > 0; i++) await page.keyboard.press('ArrowUp');
    await expect.poll(() => top(page)).toBe(0);
    await expect(tab).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(how).toHaveCount(0);
  });

  test('the stick and the d-pad scroll it', async ({ page }) => {
    await plugPad(page);
    await boot(page, DEV_URL);
    await action(page, 'how-to-play').click();
    const how = panel(page, 'hw-how-panel');
    await expect(how).toHaveAttribute('data-more', '');

    await padButton(page, PAD_DOWN, true);
    await expect(how).not.toHaveAttribute('data-more', '');
    await padButton(page, PAD_DOWN, false);
    const end = await top(page);
    expect(end).toBeGreaterThan(0);

    await page.evaluate(() => (window as unknown as PadWindow).__pad.axes(0, -1));
    await expect.poll(() => top(page)).toBe(0);
    await page.evaluate(() => (window as unknown as PadWindow).__pad.axes(0, 0));
    // The focus never left the book's top row.
    await expect(how.locator('.hw-frame-top :focus')).toHaveCount(1);
  });

  test('no key cap is empty: an action with no button here says so', async ({ page }) => {
    await plugPad(page);
    for (const route of ['hearth', 'expedition&dest=highDraught&stage=1&seed=3']) {
      await boot(page, `${DEV_URL}?scene=${route}`);
      await tap(page, 'Escape');
      await panel(page, 'hw-pause-panel').getByRole('tab', { name: 'How to play' }).click();
      const table = panel(page, 'hw-how-panel').locator('.hw-controls');
      await expect(table).toBeVisible();
      const caps = await table.locator('kbd.hw-key').allTextContents();
      expect(caps.length, route).toBeGreaterThan(8);
      expect(
        caps.filter((c) => c.trim() === ''),
        route,
      ).toEqual([]);
      // No cell is empty either.
      const cells = await table.locator('tbody td').allTextContents();
      expect(
        cells.filter((c) => c.trim() === ''),
        route,
      ).toEqual([]);
      // Every gamepad glyph says which action it is for, so the pad's own names can reach it.
      const padCaps = table.locator('tbody td[data-col="pad"] kbd.hw-key');
      for (const cap of await padCaps.all()) await expect(cap).toHaveAttribute('data-pad-act');
    }
  });
});

test.describe('how to play on a phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('Use is described as the button reads on the glass', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=hearth`);
    await page.touchscreen.tap(422, 200);
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
    await page.evaluate(() => (window as unknown as Dev).__hw.panels.pause());
    await panel(page, 'hw-pause-panel').getByRole('tab', { name: 'How to play' }).tap();
    const how = panel(page, 'hw-how-panel');
    const table = how.locator('.hw-controls');
    const use = table.locator('tbody tr').nth(1).locator('td[data-col="touch"]');
    await expect(use).toBeVisible();
    await expect(use).toHaveText(
      'The gold button. It names what it does here: Gather, Light, Open.',
    );
    await expect(use.locator('kbd')).toHaveCount(0);
    // The notes name the gold button by the job it has in each place, as the glass does: no
    // button on a phone ever reads "Use" while there is something to do with it.
    const said = (place: string) => how.locator(`[data-how="${place}"] .hw-key:visible`);
    await expect(said('hearth')).toHaveText(['Gather']);
    await expect(said('road')).toHaveText(['Strike', 'Sidestep', 'Eat', 'Gather']);
    await expect(said('meadow')).toHaveText(['Offer']);
    // Menus: a page after a fight is the one that a tap outside does not close.
    await expect(table.locator('tbody tr').last().locator('td[data-col="touch"]')).toHaveText(
      'Tap what you want. Tap outside a page to close it. A page after a fight closes only by its button.',
    );
    // Nowhere on the page is Sidestep called by its old short name.
    await expect(how).not.toContainText(/\bStep\b/);
  });

  test('in a meadow the prompt names the gold button as the button names itself', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, `${DEV_URL}?scene=befriend&region=highDraught&seed=4&berries=4`);
    const root = screen(page, 'befriend');
    await expect(root).toBeVisible();
    // Walk into the ring by keys, only while it looks (moving while it looks away startles it).
    for (let i = 0; i < 6 && (await root.getAttribute('data-near')) === null; i++) {
      await expect(root).toHaveAttribute('data-mood', 'curious', { timeout: 30_000 });
      await page.keyboard.down('KeyD');
      await expect
        .poll(
          async () =>
            (await root.getAttribute('data-near')) !== null ||
            (await root.getAttribute('data-mood')) !== 'curious',
          { intervals: [40] },
        )
        .toBe(true);
      await page.keyboard.up('KeyD');
    }
    await expect(root).toHaveAttribute('data-near', '');
    // A finger on the glass: the hands come up.
    await page.touchscreen.tap(422, 24);
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
    // Its next look: the chip asks for an offer, and its glyph and the button say "Offer".
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.offer', {
      timeout: 30_000,
    });
    const glyph = root.locator('.hwx-prompt .hw-chip .hw-key:visible');
    const use = page.locator('.hw-tb[data-touch="interact"]');
    await expect(glyph).toHaveText(['Offer']);
    await expect(use).toBeVisible();
    await expect(use).toContainText('Offer');
    await expect(use).not.toContainText('Use');
    await shot(page, 'join-r7/meadow-offer-844');
  });
});

test.describe('how to play on a small phone', () => {
  test.use({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true });

  /** The table's columns in view, and whether any cell of it runs past the page's right edge. */
  const table = (page: Page): Promise<{ cols: string[]; past: number }> =>
    panel(page, 'hw-how-panel')
      .locator('.hw-panel-body')
      .evaluate((body) => {
        const right = body.getBoundingClientRect().right;
        const seen = (el: Element): boolean => (el as HTMLElement).offsetParent !== null;
        const cells = [...body.querySelectorAll('.hw-controls th, .hw-controls td')].filter(seen);
        return {
          cols: [...body.querySelectorAll('.hw-controls thead th')]
            .filter(seen)
            .map((th) => (th.textContent ?? '').trim()),
          past: cells.filter((c) => c.getBoundingClientRect().right > right + 1).length,
        };
      });

  const open = async (page: Page, by: 'click' | 'tap' = 'click'): Promise<void> => {
    await page.evaluate(() => (window as unknown as Dev).__hw.panels.pause());
    await panel(page, 'hw-pause-panel').getByRole('tab', { name: 'How to play' })[by]();
    await expect(panel(page, 'hw-how-panel')).toBeVisible();
  };

  test('the table shows the one column for the hand in use, and none of it is cut off', async ({
    page,
  }) => {
    await plugPad(page);
    await boot(page, `${DEV_URL}?scene=hearth`);
    // Keys in hand: the keys column, whole.
    await tap(page, 'ArrowLeft');
    await open(page);
    expect(await table(page)).toEqual({ cols: ['To do this', 'Keys and mouse'], past: 0 });
    // A pad in hand: its column takes the place of the keys.
    await padButton(page, 13, true);
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-device', 'gamepad');
    await padButton(page, 13, false);
    expect(await table(page)).toEqual({ cols: ['To do this', 'Gamepad'], past: 0 });
    await expect(
      panel(page, 'hw-how-panel').locator('.hw-controls td[data-col="pad"]').last(),
    ).toBeVisible();
    await shot(page, 'join-r7/how-667-pad-table');
  });

  test('by touch the table is the touch column, whole', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=hearth`);
    await page.touchscreen.tap(333, 12);
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
    await open(page, 'tap');
    expect(await table(page)).toEqual({ cols: ['To do this', 'Touch'], past: 0 });
  });
});

test.describe('the pause menu on a gamepad', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  /** Press Start the way a thumb does: down across two frames, then up. */
  async function start(page: Page): Promise<void> {
    await padButton(page, PAD_START, true);
    await frames(page);
    await padButton(page, PAD_START, false);
    await frames(page);
  }

  test('Start opens it and Start closes it, one press each', async ({ page }) => {
    await plugPad(page);
    await boot(page, `${DEV_URL}?scene=hearth`);
    await expect(screen(page, 'hearth')).toBeVisible();
    const pause = panel(page, 'hw-pause-panel');

    await start(page);
    await expect(pause).toBeVisible();
    await start(page);
    await expect(pause).toHaveCount(0);
    // The press that closed it did not open it again.
    await frames(page);
    await frames(page);
    await expect(pause).toHaveCount(0);
    await start(page);
    await expect(pause).toBeVisible();

    // A long press is one press: it opens the menu and leaves it open.
    await start(page);
    await expect(pause).toHaveCount(0);
    await padButton(page, PAD_START, true);
    await expect(pause).toBeVisible();
    for (let i = 0; i < 5; i++) await frames(page);
    await expect(pause).toBeVisible();
    await padButton(page, PAD_START, false);
    await frames(page);
    await expect(pause).toBeVisible();

    // Held as it closes: it stays closed until Start is let go and pressed again.
    await padButton(page, PAD_START, true);
    await expect(pause).toHaveCount(0);
    for (let i = 0; i < 5; i++) await frames(page);
    await expect(pause).toHaveCount(0);
    await padButton(page, PAD_START, false);
    await frames(page);
    await expect(pause).toHaveCount(0);
  });

  test('on any page of the book, Start closes the book', async ({ page }) => {
    await plugPad(page);
    await boot(page, `${DEV_URL}?scene=hearth`);
    await start(page);
    const pause = panel(page, 'hw-pause-panel');
    await expect(pause).toBeVisible();
    await pause.getByRole('tab', { name: 'Settings' }).click();
    await expect(panel(page, 'hw-settings-panel')).toBeVisible();
    await start(page);
    await frames(page);
    await expect(pause).toHaveCount(0);
    // Over a question, Start leaves the pages as they are.
    await start(page);
    await expect(pause).toBeVisible();
    await pause.getByRole('tab', { name: 'Settings' }).click();
    await action(page, 'reset-story').click();
    const ask = panel(page, 'hw-confirm');
    await expect(ask).toBeVisible();
    await start(page);
    await frames(page);
    await expect(ask).toBeVisible();
    await expect(pause).toHaveCount(1);
  });
});

test.describe('the title menu', () => {
  for (const size of SIZES) {
    for (const scale of [100, 150] as const) {
      test.describe(`at ${size.width}×${size.height}, text ${scale}%`, () => {
        test.use({
          viewport: { width: size.width, height: size.height },
          hasTouch: size.touch,
          isMobile: size.mobile,
        });

        test('every button is on the glass, with and without a save', async ({ page }) => {
          const offGlass = () =>
            page.evaluate(() => {
              const out: string[] = [];
              const items = document.querySelectorAll<HTMLElement>(
                '.hw-title .hw-menu button, .hw-title .hw-menu .hw-where',
              );
              for (const el of items) {
                const r = el.getBoundingClientRect();
                const name = (el.textContent ?? '').trim().slice(0, 24);
                if (r.width === 0 || r.height === 0) continue;
                if (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth)
                  out.push(`"${name}" ends at ${Math.round(r.bottom)} of ${innerHeight}`);
                if (el.scrollWidth > el.clientWidth + 1) out.push(`"${name}" is cut short`);
                const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                if (el.tagName === 'BUTTON' && !(hit && el.contains(hit)))
                  out.push(`"${name}" is covered`);
              }
              return out;
            });

          // A finger, where no button is: touch makes every button at least 44 px tall.
          const cornerTouch = async () => {
            if (!size.touch) return;
            await page.touchscreen.tap(6, 6);
            await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
          };

          // No save: New story, How to play, Settings.
          await boot(page, DEV_URL);
          await setScale(page, scale);
          await cornerTouch();
          const menu = screen(page, 'title').locator('.hw-menu');
          await expect(menu.getByRole('button')).toHaveText([
            'New story',
            'How to play',
            'Settings',
          ]);
          expect(await offGlass(), 'no save').toEqual([]);

          // A save: Continue first, and where the story stands.
          await page.evaluate(() => {
            const c = (window as unknown as Dev).__hw;
            c.save.update((d) => {
              d.progress.tutorialDone = true;
            });
            c.save.flush();
          });
          await boot(page, DEV_URL);
          await setScale(page, scale);
          await cornerTouch();
          await expect(action(page, 'continue')).toBeVisible();
          await expect(menu.getByRole('button')).toHaveCount(4);
          expect(await offGlass(), 'with a save').toEqual([]);
          mkdirSync(join(SCREENS_DIR, 'shell-r6'), { recursive: true });
          await shot(page, `shell-r6/title-save-${size.name}${scale === 150 ? '-big' : ''}`);
          // And each can be pressed: the last one opens.
          const settings = action(page, 'settings');
          if (size.touch) await settings.tap();
          else await settings.click();
          await expect(panel(page, 'hw-settings-panel')).toBeVisible();
        });
      });
    }
  }
});
