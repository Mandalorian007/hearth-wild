/**
 * The shell read cold, at a phone's landscape size and at a laptop's: every page between the
 * title and the end of the book says what to do next, and what its buttons do. One walk of the
 * whole road per size (the fights end through the dev flow, as in journey.spec.ts); the fixture
 * fails the walk on a console error or a widget that spills out of the page.
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, openMap, panel, screen, shot, skipTutorial } from './helpers';
import {
  clearStage,
  closeHomecoming,
  fallInStage,
  finishBefriend,
  freeRegion,
  setOut,
} from './journey-steps';

const TAG = process.env.SHELL_TAG ?? 'after';

/** The homecoming page's own children, by what they are, in the order the page holds them. */
const homeOrder = (home: Locator): Promise<string[]> =>
  home
    .locator('.hw-home')
    .evaluate((root) =>
      [...root.children].map(
        (el) =>
          (el as HTMLElement).dataset.role ??
          (el.classList.contains('hw-home-head')
            ? 'head'
            : el.querySelector('[data-role="days"]')
              ? 'days'
              : (el as HTMLElement).dataset.end !== undefined
                ? 'end'
                : el.tagName.toLowerCase()),
      ),
    );

/** "What to do next" is the page's third thing: after the headline and the days, in the DOM. */
async function expectNextFirst(home: Locator): Promise<void> {
  const order = await homeOrder(home);
  expect(order.slice(0, 3)).toEqual(['head', 'days', 'next']);
  expect(order.at(-1)).toBe('end');
  // And on screen it is in view without scrolling.
  await expect(home.locator('[data-role="next"]')).toBeInViewport({ ratio: 1 });
}

/** Read the open chapter page by page; say what the last page's button read. */
async function lastButtonOf(page: Page, chapter: string): Promise<string> {
  const story = page.locator(`.hw-screen[data-screen="story"][data-chapter="${chapter}"]`);
  await expect(story).toBeVisible();
  const turn = story.locator('[data-action="turn-page"]');
  for (let i = 0; i < 12; i++) {
    if ((await turn.getAttribute('data-last')) === 'true') break;
    await expect(turn).toHaveText('Turn the page');
    const at = await story.getAttribute('data-page');
    await turn.click();
    await expect(story).not.toHaveAttribute('data-page', at ?? '');
  }
  const words = (await turn.textContent()) ?? '';
  await turn.click();
  await expect(story).toHaveCount(0);
  return words;
}

type Keeper = { fed: boolean; rested: boolean; skill: number };
type DevHearth = { keepers: Keeper[]; loadout: (string | null)[] };
type DevSave = { update(fn: (d: { hearth: DevHearth | null }) => void): void; flush(): void };
type HearthEdit = { carry?: string; fed?: boolean; skill?: number };
/**
 * Dev server only: set the first keeper's care and skill, and what the first slot carries. The
 * hearth scene owns the live hearth and saves it as it leaves, so the edit is made from the map
 * (the hearth is at rest in the save), and the map is opened again to read it.
 */
async function withHearth(page: Page, edit: HearthEdit): Promise<void> {
  await openMap(page);
  await page.evaluate((e) => {
    const { save } = (window as unknown as { __hw: { save: DevSave } }).__hw;
    save.update((d) => {
      const keeper = d.hearth?.keepers[0];
      if (!d.hearth || !keeper) throw new Error('no keeper at the hearth');
      if (e.carry !== undefined) d.hearth.loadout[0] = e.carry;
      if (e.fed !== undefined) keeper.fed = e.fed;
      if (e.skill !== undefined) keeper.skill = e.skill;
    });
    save.flush();
  }, edit);
  await action(page, 'close-map').click();
  await expect(screen(page, 'hearth')).toBeVisible();
}

for (const size of [
  { name: '667', width: 667, height: 375 },
  { name: '1280', width: 1280, height: 720 },
]) {
  test.describe(`the shell at ${size.width}x${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('every page says what to do next, from the title to the end of the book', async ({
      page,
    }) => {
      test.setTimeout(300_000);
      const s = (name: string) => shot(page, `journey-r6/${TAG}-${size.name}-${name}`);
      await boot(page, DEV_URL);
      await s('01-title');

      // The prologue: a page to turn, and a way past it.
      await action(page, 'new-story').click();
      const story = screen(page, 'story');
      await expect(story).toHaveAttribute('data-chapter', 'prologue');
      await expect(action(page, 'turn-page')).toHaveAttribute('data-last', 'false');
      await expect(action(page, 'turn-page')).toContainText('Turn the page');
      await s('02-prologue');
      await action(page, 'skip-story').click();
      await skipTutorial(page);
      await expect(screen(page, 'hearth')).toBeVisible();

      // The map names the staff as the forge does, not as a bare level.
      await openMap(page);
      const map = screen(page, 'map');
      const carry = map.locator('.hw-map-carry');
      await expect(carry).toContainText('Untempered staff');
      await expect(carry).not.toContainText('level');
      await expect(carry.locator('[data-role="dimmed"]')).toHaveCount(0);
      await s('05-map-first');
      await action(page, 'close-map').click();

      // A fall: the page says what to do next straight after the headline.
      await setOut(page, 'highDraught');
      await clearStage(page);
      await fallInStage(page);
      const home = panel(page, 'hw-homecoming-panel');
      await expect(home).toBeVisible();
      await expectNextFirst(home);
      await s('06-home-fell');
      await action(page, 'close-homecoming').click();

      // A keeper comes home: the same order, with the news below it.
      await setOut(page, 'highDraught', false);
      for (let stage = 2; stage <= 3; stage++) await clearStage(page, stage);
      await finishBefriend(page);
      await expect(home).toBeVisible();
      await expectNextFirst(home);
      await s('07-home-keeper');
      await closeHomecoming(page, 'highDraught');

      // A dimmed blessing at tier I: the map says why, and that nothing is lost yet.
      await withHearth(page, { carry: 'galeStep', fed: false });
      await openMap(page);
      const chip = carry.locator('[data-dimmed]');
      const note = carry.locator('[data-role="dimmed"]');
      await expect(chip).toHaveText('Gale Step I, dimmed');
      await expect(note).toHaveText(
        'Gale Step is dimmed: Twigjack went hungry. Tier I cannot go lower, so it costs nothing yet. It clears when Twigjack eats.',
      );
      await s('08-map-dimmed-tier1');
      await action(page, 'close-map').click();

      // At tier II it costs a tier: the chip and the line both say which.
      await withHearth(page, { skill: 4 });
      await openMap(page);
      await expect(chip).toHaveText('Gale Step I, dimmed from II');
      await expect(note).toHaveText(
        'Gale Step is dimmed: Twigjack went hungry. It casts at tier I, not II, until Twigjack eats.',
      );
      await expect(note).toBeInViewport({ ratio: 1 });
      // Harm alone is frost: a dimmed blessing is the player's own, and never that colour.
      for (const el of [chip, note]) {
        const colours = await el.evaluate((n) => {
          const c = getComputedStyle(n);
          return [c.color, c.backgroundColor, c.borderTopColor].join(' ');
        });
        expect(colours).not.toContain('191, 238, 230');
      }
      await s('08-map-dimmed-tier2');
      await action(page, 'close-map').click();

      // Fed again, it is whole again, and the map says nothing.
      await withHearth(page, { fed: true });
      await openMap(page);
      await expect(carry).toContainText('Gale Step II');
      await expect(carry.locator('[data-dimmed]')).toHaveCount(0);
      await expect(note).toHaveCount(0);
      await action(page, 'close-map').click();

      // Continue says where the story stands, and breaks between its parts, never inside one.
      await page.reload();
      await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
      const where = screen(page, 'title').locator('[data-role="where"]');
      await expect(where).toHaveText('Chapter 2 · The Greenwake · One keeper home');
      const split = await where.evaluate((el) =>
        [...el.querySelectorAll('span')].map((part) => part.getClientRects().length),
      );
      expect(split).toEqual([1, 1, 1]);
      await s('09-title-continue');
      await action(page, 'continue').click();
      await expect(screen(page, 'hearth')).toBeVisible();

      // A page where the story turns leads home, and says so.
      await setOut(page, 'greenwake');
      for (let stage = 1; stage <= 3; stage++) await clearStage(page, stage);
      await finishBefriend(page);
      await expect(home).toBeVisible();
      await action(page, 'close-homecoming').click();
      expect(await lastButtonOf(page, 'turn.greenwake')).toBe('Back to the hearth');
      await expect(screen(page, 'hearth')).toBeVisible();

      for (const region of ['lowFens', 'shalefall', 'cinderSteps', 'stormfield'] as const) {
        await freeRegion(page, region);
      }

      // The last page: how to answer is on the page, for the hand in use.
      await setOut(page, 'ringworks');
      for (let stage = 1; stage <= 2; stage++) await clearStage(page, stage);
      const ending = screen(page, 'ending');
      await expect(ending).toBeVisible();
      const how = ending.locator('[data-role="how"]');
      await expect(how.locator(':scope > span[data-for="keys"]')).toBeVisible();
      await expect(how.locator(':scope > span[data-for="keys"]')).toContainText(
        'Move to an answer',
      );
      await expect(how.locator(':scope > span[data-for="touch"]')).toBeHidden();
      await expect(ending).toContainText('Your hearth is kept either way.');
      // The way out without choosing is whole on the page, at this size too.
      const back = action(page, 'ending-back');
      await expect(back).toBeInViewport({ ratio: 1 });
      const inPage = await back.evaluate((el) => {
        const b = el.getBoundingClientRect();
        const p = (el.closest('.hw-page') as HTMLElement).getBoundingClientRect();
        return b.right <= p.right && b.left >= p.left;
      });
      expect(inPage).toBe(true);
      await s('10-ending');

      // The ending's last button turns to the credits; the credits' goes home. Neither "Begin".
      await action(page, 'ending-mend').click();
      expect(await lastButtonOf(page, 'mend')).toBe('Turn the page');
      await expect(story).toHaveAttribute('data-chapter', 'credits');
      await s('11-credits');
      expect(await lastButtonOf(page, 'credits')).toBe('Back to the hearth');

      // Home: the book is finished, the hearth is not, and the page says both.
      await expect(home).toBeVisible();
      await expect(home.locator('[data-role="headline"]')).toHaveText(
        'The book is read to its end. Your hearth goes on.',
      );
      await expect(home.locator('[data-role="after"]')).toContainText(
        'The road sign can turn the last page back',
      );
      await expectNextFirst(home);
      await s('12-home-after-ending');
      await action(page, 'close-homecoming').click();
      await expect(page.locator('.tc-panel')).toHaveCount(0);
      await expect(screen(page, 'hearth')).toBeVisible();

      // The map after the end: the Ringworks is read, not "freed", and its button says what it does.
      await openMap(page);
      const detail = map.locator('.hw-map-detail');
      await expect(detail).toHaveAttribute('data-state', 'ended');
      await expect(detail).toContainText('Read');
      await expect(detail).not.toContainText('Freed');
      await expect(detail.locator('[data-role="turn-back-note"]')).toHaveText(
        'Turn back the last page to choose again. Your hearth and its keepers stay as they are.',
      );
      await expect(action(page, 'turn-back')).toBeInViewport({ ratio: 1 });
      await s('14-map-ended');

      // A freed road can still be walked after the end.
      await action(page, 'place-greenwake').click();
      await expect(action(page, 'embark-greenwake')).toBeEnabled();
      await s('15-map-ended-freed');

      // Turned back and kept instead: the credits were read once, so this ending leads home.
      await action(page, 'place-ringworks').click();
      await action(page, 'turn-back').click();
      await expect(ending).toBeVisible();
      await action(page, 'ending-keep').click();
      expect(await lastButtonOf(page, 'keep')).toBe('Back to the hearth');
      await expect(screen(page, 'hearth')).toBeVisible();
      // No days pass for a page turned back: there is no report to read, only the hearth.
      await expect(page.locator('.tc-panel')).toHaveCount(0);

      await page.reload();
      await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
      await expect(where).toHaveText('A seventh ring · All six keepers home');
      await s('16-title-ended');
    });
  });
}
