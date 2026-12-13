/**
 * Screenshots for humans, written to docs/design/screens/local/ (git-ignored): every screen
 * around the play (title, how to play, settings, every story page, the map, the homecoming
 * report, the last page, pause and its questions) at 1280×720 and 1920×1080, and again at the
 * largest text size. They assert nothing about pixels; the fixtures still fail them on console
 * errors and layout overflow, and each page is checked for text that spills out of its box.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, openMap, panel, screen, shot, tap } from './helpers';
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
        await shotAndCheck(page, `title-${tag}`);

        await action(page, 'how-to-play').click();
        await expect(panel(page, 'hw-how-panel')).toBeVisible();
        await shotAndCheck(page, `how-to-play-${tag}`);
        await page.keyboard.press('Escape');

        await action(page, 'settings').click();
        await expect(panel(page, 'hw-settings-panel')).toBeVisible();
        await shotAndCheck(page, `settings-${tag}`);
        await action(page, 'reset-story').click();
        await expect(panel(page, 'hw-confirm')).toBeVisible();
        await shotAndCheck(page, `settings-reset-${tag}`);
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
            if ((await turn.textContent()) === 'Close the chapter') break;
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
        await tap(page, 'Escape');
        await expect(panel(page, 'hw-pause-panel')).toHaveCount(0);

        await openMap(page);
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
        await expect(panel(page, 'hw-homecoming-panel')).toBeVisible();
        await shotAndCheck(page, `homecoming-fell-${tag}`);
        await action(page, 'close-homecoming').click();

        // The keeper comes home.
        await setOut(page, 'highDraught', false);
        await clearStage(page);
        await clearStage(page);
        await finishBefriend(page);
        await expect(panel(page, 'hw-homecoming-panel')).toBeVisible();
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
