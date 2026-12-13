/**
 * The hearth screen has a place for each thing (docs/design/menus.md §6). Every box on it has
 * a name (`data-hud`, and `data-touch` for a thumb's button), and this reads the boxes from
 * the page and holds them to the rule: no two touch, none nearer than 4 px to another, each
 * wholly on the screen and 8 px from its edge, and by touch no keeper under 44 px.
 *
 * On phones (667×375, 740×360, 844×390) in either hand, a tablet by touch, and 1280×720 on
 * keys and on a pad; with no keeper and with each number up to six; quiet, and with all the
 * news at once (a prompt at hand, a piece being made, a note, seven goods on the shelf);
 * and with the words at their largest on the smallest phone.
 *
 * On the dev server (`?scene=hearth`): the scene's dev hook sets the day, real layout answers.
 */
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { boot, DEV_URL, SCREENS_DIR, screen } from './helpers';

const KEEPERS = ['twigjack', 'tumblemoss', 'pailican', 'grubble', 'kilnback', 'glimmoth'];
const GOODS = ['berries', 'wood', 'stone', 'fibre', 'ore', 'ingots', 'tonics'];
const GAP = 4;
const EDGE = 8;
const THUMB = 44;

const hud = (page: Page): Locator => screen(page, 'hearth');
const overlay = (page: Page): Locator => page.locator('.tc-overlay');

interface Dev {
  __hw: {
    save: {
      update(fn: (d: { progress: Record<string, unknown> }) => void): void;
      flush(): void;
    };
    settings: { set(p: Record<string, unknown>): void };
  };
  __hwHearth: {
    state(): {
      stock: Record<string, number>;
      gearQueue: { gear: string; toLevel: number; progress: number }[];
      keepers: unknown[];
      seen: string[];
    };
    changed(): void;
    scene: {
      hero: { x: number; y: number };
      spots: { kind: string; x: number; y: number }[];
      spotN: number;
      note(id: string): void;
    };
  };
  __pad: { button(i: number, on: boolean): void };
}

const frames = (page: Page): Promise<unknown> =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** A later day at home with this many keepers, the fire lit. */
async function home(page: Page, keepers: number, settings: Record<string, unknown>): Promise<void> {
  await boot(page, DEV_URL);
  await page.evaluate(
    ([befriended, settings]) => {
      const ctx = (window as unknown as Dev).__hw;
      ctx.save.update((d) => {
        d.progress.tutorialDone = true;
        d.progress.freed = ['highDraught'];
        d.progress.befriended = befriended;
      });
      ctx.save.flush();
      ctx.settings.set(settings);
    },
    [KEEPERS.slice(0, keepers), settings] as const,
  );
  await boot(page, `${DEV_URL}?scene=hearth`);
  await expect(hud(page)).toHaveAttribute('data-lit', '1');
  // The dev route seats the first keeper for a hearth that has none: an empty house is made
  // by hand.
  if (keepers === 0) {
    await page.evaluate(() => {
      const hook = (window as unknown as Dev).__hwHearth;
      hook.state().keepers.length = 0;
      hook.changed();
    });
  }
  await expect(hud(page).locator('.hw-hearth-keeper')).toHaveCount(keepers);
}

/** All the news at once: seven goods, a piece on the bench, a note, and a prompt at hand. */
async function busy(page: Page): Promise<void> {
  await page.evaluate((goods) => {
    const hook = (window as unknown as Dev).__hwHearth;
    const state = hook.state();
    for (const g of goods) {
      state.stock[g] = 188;
      if (!state.seen.includes(g)) state.seen.push(g);
    }
    if (state.gearQueue.length === 0)
      state.gearQueue.push({ gear: 'staff', toLevel: 1, progress: 0 });
    hook.changed();
    hook.scene.note('tutorial.note.built');
  }, GOODS);
  // The first tonic in a store that had none is greeted with a moment (D-054), and a moment
  // covers the menu and the prompt. The fixture takes each moment as soon as it can be taken
  // (fixtures.ts), so the page is measured once it has gone: two frames for it to be raised.
  await frames(page);
  await expect(page.locator('.hw-moment')).toHaveCount(0);
  await expect(hud(page)).toHaveAttribute('data-prompt', /.+/);
  await expect(hud(page).locator('[data-hud="stock"] .hw-chip')).toHaveCount(GOODS.length);
  await expect(hud(page).locator('.hw-hearth-note')).toBeVisible();
  await expect(hud(page).locator('.hw-gearchip')).toBeVisible();
  await expect(hud(page).locator('[data-hud="prompt"]')).toBeVisible();
}

interface Box {
  name: string;
  x: number;
  y: number;
  r: number;
  b: number;
}

/** Every named box that can be seen, as the page lays it out. */
async function boxes(page: Page): Promise<{ boxes: Box[]; small: string[] }> {
  await frames(page);
  return page.evaluate((thumb) => {
    const seen = (el: HTMLElement): boolean => {
      if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const boxes: Box[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-hud], [data-touch]')) {
      if (!seen(el)) continue;
      const r = el.getBoundingClientRect();
      const name = el.dataset.hud ? `hud:${el.dataset.hud}` : `touch:${el.dataset.touch}`;
      boxes.push({ name, x: r.left, y: r.top, r: r.right, b: r.bottom });
    }
    const small: string[] = [];
    const touch = document.querySelector('.tc-overlay')?.getAttribute('data-input') === 'touch';
    if (touch) {
      for (const el of document.querySelectorAll<HTMLElement>('.hw-hearth-keeper')) {
        if (!seen(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < thumb - 0.5 || r.height < thumb - 0.5) {
          small.push(`${el.dataset.keeper} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      }
    }
    return { boxes, small };
  }, THUMB);
}

/** The rule itself. `want` names boxes that must be among those seen. */
async function expectFit(page: Page, label: string, want: string[]): Promise<void> {
  const view = page.viewportSize() ?? { width: 0, height: 0 };
  const found = await boxes(page);
  const bad: string[] = [];
  const names = found.boxes.map((b) => b.name);
  for (const name of want) if (!names.includes(name)) bad.push(`${name} is not on screen`);
  for (const b of found.boxes) {
    if (
      b.x < EDGE - 0.5 ||
      b.y < EDGE - 0.5 ||
      b.r > view.width - EDGE + 0.5 ||
      b.b > view.height - EDGE + 0.5
    ) {
      bad.push(
        `${b.name} is off the page or at its edge: ${Math.round(b.x)},${Math.round(b.y)} to ${Math.round(b.r)},${Math.round(b.b)}`,
      );
    }
  }
  for (let i = 0; i < found.boxes.length; i++) {
    for (let j = i + 1; j < found.boxes.length; j++) {
      const a = found.boxes[i] as Box;
      const b = found.boxes[j] as Box;
      const apart = Math.max(a.x - b.r, b.x - a.r, a.y - b.b, b.y - a.b);
      if (apart < GAP - 0.5) bad.push(`${a.name} and ${b.name} are ${Math.round(apart)} px apart`);
    }
  }
  for (const s of found.small) bad.push(`keeper ${s} is under ${THUMB} px`);
  expect(bad, label).toEqual([]);
}

const picture = (page: Page, name: string): Promise<Buffer> =>
  page.screenshot({ path: join(SCREENS_DIR, 'hearth-r8', `hud-${name}.png`) });

/** Every number of keepers, quiet and busy. */
async function everyHouse(
  page: Page,
  name: string,
  settings: Record<string, unknown>,
  ready: (page: Page) => Promise<void>,
  counts: number[] = [0, 1, 2, 3, 4, 5, 6],
): Promise<void> {
  for (const n of counts) {
    await home(page, n, settings);
    await ready(page);
    const base = ['hud:objective', 'hud:hearth', 'hud:menu'];
    if (n > 0) base.push('hud:keepers');
    await expectFit(page, `${name}, ${n} keepers, quiet`, base);
    await busy(page);
    await expectFit(page, `${name}, ${n} keepers, busy`, [
      ...base,
      'hud:stock',
      'hud:news',
      'hud:prompt',
    ]);
    if (n === 0 || n === 3 || n === 6) await picture(page, `${name}-${n}`);
  }
}

const PHONES = [
  { name: '667x375', width: 667, height: 375 },
  { name: '740x360', width: 740, height: 360 },
  { name: '844x390', width: 844, height: 390 },
];

test.describe('a place for each thing on the hearth screen', () => {
  test.describe('by touch', () => {
    test.use({ hasTouch: true, isMobile: true });
    const touching = async (page: Page): Promise<void> => {
      await expect(overlay(page)).toHaveAttribute('data-input', 'touch');
    };

    for (const size of PHONES) {
      for (const left of [false, true]) {
        const name = `${size.name}-${left ? 'left' : 'right'}`;
        test(`a phone, ${size.name}, ${left ? 'left' : 'right'} hand`, async ({ page }) => {
          test.setTimeout(240_000);
          await page.setViewportSize(size);
          await everyHouse(page, name, { touchLeft: left, textScale: 100 }, async (p) => {
            await touching(p);
            if (left) await expect(overlay(p)).toHaveAttribute('data-hand', 'left');
          });
        });
      }
    }

    test('the smallest phone with the largest words', async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize(PHONES[0] as (typeof PHONES)[number]);
      await everyHouse(
        page,
        '667x375-big',
        { touchLeft: false, textScale: 150 },
        touching,
        [0, 3, 6],
      );
    });

    test('a tablet, 1180×820', async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width: 1180, height: 820 });
      await everyHouse(page, '1180x820', { touchLeft: false, textScale: 100 }, touching);
    });
  });

  test.describe('at a desk, 1280×720', () => {
    test.use({ viewport: { width: 1280, height: 720 } });

    test('on keys', async ({ page }) => {
      test.setTimeout(240_000);
      await everyHouse(page, '1280x720-keys', { textScale: 100 }, async (p) => {
        await p.keyboard.press('Shift');
        await expect(overlay(p)).toHaveAttribute('data-input', 'keys');
      });
    });

    test('on a pad', async ({ page }) => {
      test.setTimeout(240_000);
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
        (window as unknown as Dev).__pad = {
          button(i, on) {
            pad.buttons[i] = button(on);
            pad.timestamp = performance.now();
            seen = true;
          },
        };
        navigator.getGamepads = () =>
          seen ? [pad as unknown as Gamepad, null, null, null] : [null, null, null, null];
      });
      await everyHouse(page, '1280x720-pad', { textScale: 100 }, async (p) => {
        // The left shoulder does nothing at home: it only says a pad is in the hands.
        await p.evaluate(() => (window as unknown as Dev).__pad.button(4, true));
        await frames(p);
        await p.evaluate(() => (window as unknown as Dev).__pad.button(4, false));
        await expect(overlay(p)).toHaveAttribute('data-input', 'pad');
      });
    });
  });
});
