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
    const foot = body.querySelector<HTMLElement>('[data-hw-foot]');
    // A menu (the pause panel) is all main actions, Resume first: it has no foot to pin.
    if (!foot && !body.querySelector(':scope > .hw-menu')) out.push('no foot');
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
        await press(size, action(page, 'reset-story'));
        await fits(page, size, panel(page, 'hw-confirm'), `${tag}-reset`);
        await page.keyboard.press('Escape');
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
        await fits(page, size, panel(page, 'hw-pause-panel'), `${tag}-pause`);

        // On the road: the pause menu and the walk-home question.
        await boot(page, `${DEV_URL}?scene=expedition&dest=highDraught&stage=1&seed=3`);
        await setScale(page, scale);
        await touchOnce(page, size);
        await tap(page, 'Escape');
        const pause = panel(page, 'hw-pause-panel');
        await fits(page, size, pause, `${tag}-pause-road`);
        await press(size, pause.getByRole('button', { name: 'Walk home to the hearth' }));
        await fits(page, size, page.locator('.tc-panel[data-confirm="retreat"]'), `${tag}-walk`);

        // Coming home, and coming home from a fall.
        for (const [name, route] of [
          ['homecoming', 'homecoming'],
          ['fall', 'homecoming&woke'],
        ] as const) {
          await boot(page, `${DEV_URL}?scene=${route}`);
          await setScale(page, scale);
          const home = panel(page, 'hw-homecoming-panel');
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

    // The reset question on the title too.
    await boot(page, DEV_URL);
    await action(page, 'settings').click();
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
