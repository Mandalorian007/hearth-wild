/**
 * Screenshots for humans, written to docs/design/screens/local/ (git-ignored): every screen
 * around the play (title, how to play, settings, every story page, the map, the homecoming
 * report, the last page, pause and its questions) at 1280×720 and 1920×1080, and again at the
 * largest text size. They assert nothing about pixels; the fixtures still fail them on console
 * errors and layout overflow, and each page is checked for text that spills out of its box.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, openMap, panel, screen, shot, skipTutorial, tap } from './helpers';
import {
  clearStage,
  fallInStage,
  finishBefriend,
  freeRegion,
  setOut,
  toFirstHearth,
} from './journey-steps';

const SIZES = [
  { name: '720', width: 1280, height: 720 },
  { name: '1080', width: 1920, height: 1080 },
] as const;

/** Every chapter the story reader can open, in reading order. */
const CHAPTERS = [
  'prologue',
  'chapter.highDraught',
  'chapter.greenwake',
  'turn.greenwake',
  'chapter.lowFens',
  'turn.lowFens',
  'chapter.shalefall',
  'turn.shalefall',
  'chapter.cinderSteps',
  'turn.cinderSteps',
  'chapter.stormfield',
  'turn.stormfield',
  'ringworks',
  'mend',
  'keep',
  'credits',
];

type DevSettings = { __hw: { settings: { set(patch: { textScale: number }): void } } };

/** Dev server only: set the text size the way the settings panel does. */
async function textScale(page: Page, scale: number): Promise<void> {
  await page.evaluate((s) => {
    (window as unknown as DevSettings).__hw.settings.set({ textScale: s });
  }, scale);
}

/**
 * Nothing may spill: no part of a page, panel or note may be cut off by its own box or hang
 * outside the frame. A panel taller than the frame may scroll inside itself (the engine's
 * panels do); that is reported by name so a screen that needs scrolling is known.
 */
async function spills(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const frame = document.querySelector('.tc-overlay')?.getBoundingClientRect();
    if (!frame) return out;
    // Under an open panel only the top panel is the player's to read.
    const panels = [...document.querySelectorAll<HTMLElement>('.tc-panel')];
    const top = panels[panels.length - 1];
    const boxes = top
      ? [top]
      : [
          ...document.querySelectorAll<HTMLElement>(
            '.hw-page, .hw-map-detail, .hw-map-carry, .hw-map-plate, .hw-title .hw-menu, .hw-choice',
          ),
        ];
    for (const el of boxes) {
      const r = el.getBoundingClientRect();
      const name = el.className.split(' ').slice(-2).join('.');
      if (r.left < frame.left - 1 || r.right > frame.right + 1) out.push(`${name} is off the side`);
      if (r.top < frame.top - 1 || r.bottom > frame.bottom + 1)
        out.push(`${name} is off the frame`);
      if (el.scrollHeight > el.clientHeight + 2 && !el.classList.contains('hw-map-plate'))
        out.push(`${name} scrolls (${el.scrollHeight} in ${el.clientHeight})`);
      for (const child of el.querySelectorAll<HTMLElement>('button, h2, p, li, .hw-chip')) {
        const c = child.getBoundingClientRect();
        if (c.width === 0 || c.height === 0) continue;
        if (c.right > r.right + 2 || c.left < r.left - 2)
          out.push(`${name}: "${(child.textContent ?? '').slice(0, 30)}" sticks out sideways`);
      }
    }
    return out;
  });
}

async function shotAndCheck(page: Page, name: string, allowScroll = false): Promise<void> {
  await shot(page, name);
  const found = (await spills(page)).filter((s) => !(allowScroll && s.includes('scrolls')));
  expect.soft(found, name).toEqual([]);
}

for (const size of SIZES) {
  for (const scale of [100, 150] as const) {
    const tag = scale === 100 ? size.name : `${size.name}-big`;

    test.describe(`screens at ${size.width}×${size.height}, text ${scale}%`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test('title, how to play, settings', async ({ page }) => {
        await boot(page, DEV_URL);
        await textScale(page, scale);
        await expect(screen(page, 'title')).toBeVisible();
        // The cover prints a version and a short commit at most: never a branch name.
        const mark = screen(page, 'title').locator('.hw-release');
        if ((await mark.count()) > 0) {
          await expect(mark).toHaveText(
            /^Edition (v\d+\.\d+(\.\d+)?( · [0-9a-f]{7})?|[0-9a-f]{7})$/,
          );
        }
        await shotAndCheck(page, `title-${tag}`);

        await action(page, 'how-to-play').click();
        await expect(panel(page, 'hw-how-panel')).toBeVisible();
        await shotAndCheck(page, `how-to-play-${tag}`);
        await page.keyboard.press('Escape');

        await action(page, 'settings').click();
        await expect(panel(page, 'hw-settings-panel')).toBeVisible();
        await shotAndCheck(page, `settings-${tag}`);
        // No story to close or reset from the cover: that group is in the book, in play.
        await expect(action(page, 'reset-story')).toHaveCount(0);
      });

      test('every story page', async ({ page }) => {
        test.setTimeout(120_000);
        await boot(page, DEV_URL);
        await textScale(page, scale);
        for (const chapter of CHAPTERS) {
          await boot(page, `${DEV_URL}?scene=story&chapter=${chapter}`);
          const story = screen(page, 'story');
          await expect(story).toHaveAttribute('data-chapter', chapter);
          for (let i = 1; i < 12; i++) {
            await shotAndCheck(page, `story-${chapter}-${i}-${tag}`);
            const turn = action(page, 'turn-page');
            if ((await turn.getAttribute('data-last')) === 'true') break;
            await turn.click();
          }
        }
      });

      test('map, homecoming, pause', async ({ page }) => {
        test.setTimeout(120_000);
        await boot(page, DEV_URL);
        await textScale(page, scale);
        await toFirstHearth(page);

        await tap(page, 'Escape');
        await expect(panel(page, 'hw-pause-panel')).toBeVisible();
        await shotAndCheck(page, `pause-${tag}`);
        // Settings is a page of the book; its last group asks before it resets the story.
        await panel(page, 'hw-pause-panel').getByRole('tab', { name: 'Settings' }).click();
        await shotAndCheck(page, `settings-play-${tag}`);
        await action(page, 'reset-story').click();
        await expect(panel(page, 'hw-confirm')).toBeVisible();
        await shotAndCheck(page, `settings-reset-${tag}`);
        await page.keyboard.press('Escape');
        await expect(panel(page, 'hw-confirm')).toHaveCount(0);
        await tap(page, 'Escape');
        await expect(panel(page, 'hw-pause-panel')).toHaveCount(0);

        await openMap(page);
        // The map quotes the hearth's own day numbers.
        const away = screen(page, 'map').locator('[data-role="away"]');
        const [today, back] = ((await away.textContent()) ?? '').match(/Day (\d+)/g) ?? [];
        const day0 = Number(today?.slice(4));
        expect(day0).toBeGreaterThan(0);
        expect(Number(back?.slice(4))).toBe(day0 + 2);
        await expect(away).toContainText(`or Day ${day0 + 1} if you fall`);
        await expect(screen(page, 'map').locator('[data-role="gloss"]')).toContainText(
          'A keeper is a creature',
        );
        await shotAndCheck(page, `map-first-${tag}`);
        await action(page, 'place-shalefall').click();
        await shotAndCheck(page, `map-locked-${tag}`);
        await action(page, 'place-ringworks').click();
        await shotAndCheck(page, `map-ringworks-locked-${tag}`);
        await action(page, 'close-map').click();

        // A fall, then the report of it.
        await setOut(page, 'highDraught');
        await clearStage(page);
        await page.waitForTimeout(500);
        await tap(page, 'Escape');
        await expect(panel(page, 'hw-pause-panel')).toBeVisible();
        await shotAndCheck(page, `pause-away-${tag}`);
        await panel(page, 'hw-pause-panel')
          .getByRole('button', { name: 'Walk home to the hearth' })
          .click();
        await expect(page.locator('.tc-panel[data-confirm="retreat"], .hw-confirm')).toBeVisible();
        await shotAndCheck(page, `pause-walk-home-${tag}`);
        await page.keyboard.press('Escape');
        await expect(page.locator('.tc-panel')).toHaveCount(0);
        await fallInStage(page);
        const report = panel(page, 'hw-homecoming-panel');
        await expect(report).toBeVisible();
        // A fall is titled as a fall, a day sooner than the map's two, and says what starts again.
        await expect(report).not.toContainText('When you come home');
        await expect(report).toContainText('You fell on the road');
        await expect(report.locator('[data-role="days"]')).toContainText(
          `You left on Day ${day0} and woke on the morning of Day ${day0 + 1}.`,
        );
        await expect(report.locator('[data-role="resume"]')).toHaveText(
          'Stages you cleared stay cleared. Stage 2 of 3 starts again from its beginning.',
        );
        // What a fall costs, and where Warmth stands and what moves it.
        await expect(report.locator('[data-role="days"]')).toContainText(
          'A fall ends the road a day early. You keep what you gathered.',
        );
        await expect(report.locator('[data-role="warmth"]')).toContainText(
          /^Warmth \d+ of \d+ for Hearth level \d+\. /,
        );
        await shotAndCheck(page, `homecoming-fell-${tag}`);
        await action(page, 'close-homecoming').click();

        // The keeper comes home.
        await setOut(page, 'highDraught', false);
        await clearStage(page);
        await clearStage(page);
        await finishBefriend(page);
        await expect(report).toBeVisible();
        // The keeper is home: the page does not also say nobody lives here, and the next step
        // is the one the hearth asks for first (a nest, then the blessing).
        await expect(report).toContainText('When you come home');
        await expect(report).not.toContainText('No keeper lives here yet');
        await expect(report.locator('[data-role="days"]')).toContainText(
          `You left on Day ${day0 + 1}. It is the morning of Day ${day0 + 3}.`,
        );
        await expect(report.locator('[data-role="next"] p')).toContainText(
          'Twigjack needs a nest first. Then set Gale Step at the hearthstone.',
        );
        await expect(report.locator('[data-role="rank"]')).toContainText('Hearth level');
        await shotAndCheck(page, `homecoming-keeper-${tag}`);
        await action(page, 'close-homecoming').click();
        await expect(page.locator('.tc-panel')).toHaveCount(0);

        await openMap(page);
        await shotAndCheck(page, `map-second-${tag}`);
        await action(page, 'place-highDraught').click();
        await shotAndCheck(page, `map-freed-${tag}`);
      });

      test('the end of the road: map, last page, title with a story to continue', async ({
        page,
      }) => {
        test.setTimeout(180_000);
        await boot(page, DEV_URL);
        await textScale(page, scale);
        await toFirstHearth(page);
        for (const region of [
          'highDraught',
          'greenwake',
          'lowFens',
          'shalefall',
          'cinderSteps',
          'stormfield',
        ] as const) {
          await freeRegion(page, region);
        }
        await openMap(page);
        await shotAndCheck(page, `map-ringworks-open-${tag}`);
        await action(page, 'close-map').click();

        await setOut(page, 'ringworks');
        await clearStage(page);
        await clearStage(page);
        await expect(screen(page, 'ending')).toBeVisible();
        await shotAndCheck(page, `ending-choice-${tag}`);
        await tap(page, 'ArrowRight');
        await shotAndCheck(page, `ending-choice-focus-${tag}`);
        await action(page, 'ending-back').click();
        await expect(panel(page, 'hw-homecoming-panel')).toBeVisible();
        await shotAndCheck(page, `homecoming-ringworks-${tag}`);
        await action(page, 'close-homecoming').click();
        await openMap(page);
        await shotAndCheck(page, `map-last-page-${tag}`);

        await page.reload();
        await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
        await shotAndCheck(page, `title-continue-${tag}`);
        await action(page, 'new-story').click();
        await expect(panel(page, 'hw-confirm')).toBeVisible();
        await shotAndCheck(page, `title-new-story-ask-${tag}`);
      });
    });
  }
}

/**
 * The map on a phone held sideways (844×390): text stops shrinking there while the page goes
 * on shrinking, so this is where the note and its buttons would hang out of the frame.
 */
type MapFit = { out: string[]; hint: string; keys: string[]; overlap: boolean };

async function mapFit(page: Page): Promise<MapFit> {
  return page.evaluate(() => {
    const seen = (el: Element): boolean => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    };
    const root = document.querySelector('.hw-screen[data-screen="map"]') as HTMLElement;
    const detail = root.querySelector('.hw-map-detail') as HTMLElement;
    const d = detail.getBoundingClientRect();
    const out: string[] = [];
    for (const el of root.querySelectorAll<HTMLElement>('button, h1, h2, h3, p, .hw-chip')) {
      if (!seen(el)) continue;
      const r = el.getBoundingClientRect();
      const text = (el.textContent ?? '').trim().slice(0, 30);
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
        out.push(`"${text}" is off the screen`);
      if (detail.contains(el) && (r.bottom > d.bottom + 1 || r.right > d.right + 1))
        out.push(`"${text}" hangs out of the note`);
    }
    const hint = root.querySelector('.hw-map-keys') as HTMLElement;
    const title = (root.querySelector('.hw-map-title') as HTMLElement).getBoundingClientRect();
    const h = hint.getBoundingClientRect();
    return {
      out,
      // The words of the hint that is shown (its glyphs are counted apart, below).
      hint: [...hint.querySelectorAll<HTMLElement>('span[data-for]')]
        .filter(seen)
        .flatMap((span) => [...span.childNodes])
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? '')
        .join(' ')
        .trim(),
      keys: [...root.querySelectorAll<HTMLElement>('.hw-key')]
        .filter(seen)
        .map((k) => k.dataset.for ?? ''),
      overlap:
        h.left < title.right &&
        h.right > title.left &&
        h.top < title.bottom &&
        h.bottom > title.top,
    };
  });
}

test.describe('the map on a phone, 844×390', () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test('with keys: the hint names the keys, and the note and its buttons fit', async ({ page }) => {
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    await openMap(page);
    await expect(action(page, 'embark-highDraught')).toBeFocused();
    for (const stop of ['highDraught', 'shalefall', 'ringworks']) {
      await action(page, `place-${stop}`).focus();
      await expect(screen(page, 'map').locator('.hw-map-detail')).toHaveAttribute(
        'data-dest',
        stop,
      );
      const fit = await mapFit(page);
      expect(fit.out, stop).toEqual([]);
      expect(fit.overlap, stop).toBe(false);
      expect(fit.hint).toContain('Move along the road');
      expect(fit.hint).not.toContain('Tap');
      expect(fit.keys.length).toBeGreaterThan(0);
      expect(fit.keys).not.toContain('touch');
    }
    await action(page, 'place-highDraught').focus();
    await expect(action(page, 'close-map')).toBeInViewport({ ratio: 1 });
    await shot(page, 'map-phone-keys');
  });

  test.describe('with a finger', () => {
    test.use({ hasTouch: true, isMobile: true });

    test('the hint says to tap and names no key, and everything fits', async ({ page }) => {
      await boot(page, DEV_URL);
      await action(page, 'new-story').tap();
      await action(page, 'skip-story').tap();
      await skipTutorial(page);
      await openMap(page);
      for (const stop of ['shalefall', 'highDraught']) {
        await action(page, `place-${stop}`).tap();
        await expect(screen(page, 'map').locator('.hw-map-detail')).toHaveAttribute(
          'data-dest',
          stop,
        );
        await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
        const fit = await mapFit(page);
        expect(fit.out, stop).toEqual([]);
        expect(fit.overlap, stop).toBe(false);
        expect(fit.hint).toBe('Tap a stop on the road');
        expect(fit.keys).toEqual([]);
      }
      await expect(action(page, 'embark-highDraught')).toBeInViewport({ ratio: 1 });
      await expect(action(page, 'close-map')).toBeInViewport({ ratio: 1 });
      await shot(page, 'map-phone-touch');
    });
  });
});

test.describe('the map before the first day is done (dev route)', () => {
  test('every closed stop says why, in whole words', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=map`);
    const map = screen(page, 'map');
    await expect(map).toBeVisible();
    const state = map.locator('.hw-map-detail [data-role="state"]');
    for (const stop of ['highDraught', 'greenwake', 'stormfield', 'ringworks']) {
      await action(page, `place-${stop}`).focus();
      await expect(map.locator('.hw-map-detail')).toHaveAttribute('data-dest', stop);
      await expect(state).toHaveText(
        'The road does not open yet. First finish your first day at the hearth.',
      );
      await expect(action(page, `place-${stop}`)).not.toHaveAttribute(
        'aria-label',
        /undefined|[{}]/,
      );
    }
    await expect(map).not.toContainText('undefined');
    await expect(action(page, 'embark-ringworks')).toBeDisabled();
  });
});
