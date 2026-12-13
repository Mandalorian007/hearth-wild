/**
 * Making a friend, by hand: read the creature and offer when it is curious. The keyboard and
 * the fingers here are real ones; the test reads the keeper the way a player does (the scene
 * publishes what it shows on its root: `data-mood`, `data-near`, `data-turning`, `data-trust`,
 * `data-berries`, `data-why`, `data-prompt`). Nothing here waits on the clock to act: every
 * press follows a fact on the page.
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { boot, DEV_URL, PREVIEW_URL, panel, screen, shot, tap } from './helpers';

const meadow = (page: Page) => screen(page, 'befriend');
const num = async (root: Locator, key: string) => Number(await root.getAttribute(`data-${key}`));
const route = (region: string, more = '') =>
  `${DEV_URL}?scene=befriend&region=${region}&seed=4${more}`;

/** The creature is looking at the traveller, with time left on the look. */
async function curious(root: Locator): Promise<void> {
  await expect(root).toHaveAttribute('data-mood', 'curious', { timeout: 30_000 });
  await expect(root).not.toHaveAttribute('data-turning', '');
}

/** Walk right, only while it is looking, until the traveller is in the gold ring. */
async function walkUp(page: Page, root: Locator): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await curious(root);
    await page.keyboard.down('KeyD');
    await expect
      .poll(
        async () =>
          (await root.getAttribute('data-near')) !== null ||
          (await root.getAttribute('data-mood')) !== 'curious' ||
          (await root.getAttribute('data-turning')) !== null,
        { intervals: [40] },
      )
      .toBe(true);
    await page.keyboard.up('KeyD');
    if ((await root.getAttribute('data-near')) !== null) return;
  }
  throw new Error('never reached the ring');
}

test.describe('befriend', () => {
  test('a friend is made by reading it: offer when it is curious', async ({ page }) => {
    test.setTimeout(150_000);
    await boot(page, route('highDraught', '&berries=4'));
    const root = meadow(page);
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-keeper', 'twigjack');
    // One prompt at a time. It opens looking away: wait.
    await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.wait');
    await shot(page, 'befriend-wary');
    await curious(root);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.walk');
    await walkUp(page, root);

    let offers = 0;
    for (; offers < 12; offers++) {
      // Wait for the look (or for trust to fill while standing still).
      await expect
        .poll(
          async () => {
            const mood = await root.getAttribute('data-mood');
            const turning = (await root.getAttribute('data-turning')) !== null;
            return mood === 'friends' || (mood === 'curious' && !turning);
          },
          { timeout: 30_000, intervals: [50] },
        )
        .toBe(true);
      if ((await root.getAttribute('data-mood')) === 'friends') break;
      // Trust never reads full before the friends beat.
      expect(await num(root, 'trust')).toBeLessThan(100);
      await expect(root).toHaveAttribute('data-prompt', /^befriend\.prompt\.offer(Hand)?$/);
      await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
      if (offers === 0) await shot(page, 'befriend');
      const before = await num(root, 'trust');
      await tap(page, 'KeyE');
      // It lands: glad, and the bar says why.
      await expect(root).toHaveAttribute('data-mood', /^(glad|friends)$/);
      if ((await root.getAttribute('data-mood')) === 'friends') break;
      await expect(root).toHaveAttribute('data-why', /^befriend\.why\.(glad|streak|hand)$/);
      expect(await num(root, 'trust')).toBeGreaterThan(before);
      if (offers === 1) await shot(page, 'befriend-glad');
    }
    await expect(root).toHaveAttribute('data-mood', 'friends');
    // Read well: a handful of berries, no startle, and each berry given left the pack.
    expect(offers).toBeGreaterThanOrEqual(2);
    await expect(root).toHaveAttribute('data-startles', '0');
    expect(await num(root, 'spent')).toBeLessThanOrEqual(4);
    expect((await num(root, 'spent')) + (await num(root, 'berries'))).toBe(4);
    await expect(root.locator('.hwx-banner')).toBeVisible();
    await expect(root.locator('.hwx-banner')).toContainText('Not one startle');
    await expect(root).toHaveAttribute('data-trust', '100');
    await shot(page, 'befriend-friends');
    // The plate stays until the traveller says so: nothing leaves on a timer.
    const walk = root.locator('[data-action="walk-home"]');
    await expect(walk).toBeVisible();
    await expect(walk).toContainText('Walk home together');
    await expect(root).toHaveAttribute('data-prompt', 'befriend.walkHome');
    await page.waitForTimeout(4000);
    await expect(root.locator('.hwx-banner')).toBeVisible();
    await expect(root.locator('.hwx-caption')).toContainText('Lends Gale Step');
    await shot(page, 'befriend-walk-home');
    await tap(page, 'KeyE');
    // The flow takes everyone home.
    await expect(screen(page, 'hearth')).toBeAttached({ timeout: 15_000 });
    await expect(meadow(page)).toHaveCount(0);
  });

  test('a berry pushed at the wrong moment is wasted, and footsteps startle it', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, route('highDraught', '&berries=4'));
    const root = meadow(page);
    await walkUp(page, root);
    // Let the look go by, then push a berry at its back.
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.wary');
    // The first time ever, the rule is taught before it costs anything: the berry is kept and
    // the page says why.
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.taught');
    await expect(root.locator('.hwm-why')).toContainText('Offer when it looks at you');
    await expect(root).toHaveAttribute('data-berries', '4');
    await expect(root).toHaveAttribute('data-spent', '0');
    await shot(page, 'befriend-taught');
    // Only once. The next push at its back is the real thing: the berry is gone.
    await expect(root).toHaveAttribute('data-mood', 'wary');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.grudging');
    await expect(root).toHaveAttribute('data-berries', '3');
    await expect(root).toHaveAttribute('data-streak', '0');
    // Then walk on it while it still looks away: it startles and trust slips.
    await page.keyboard.down('KeyA');
    await expect(root).toHaveAttribute('data-mood', 'startled', { timeout: 10_000 });
    await page.keyboard.up('KeyA');
    await expect(root).toHaveAttribute('data-startles', '1');
    await expect(root).toHaveAttribute('data-why', /^befriend\.why\.(rushed|noLoss)$/);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.startled');
    await shot(page, 'befriend-startle');
    // Nothing is lost for good: it settles, looks back, and the offer stands.
    await expect(root).not.toHaveAttribute('data-mood', 'startled', { timeout: 20_000 });
    await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
    await walkUp(page, root);
    await curious(root);
    const before = await num(root, 'trust');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.glad');
    expect(await num(root, 'trust')).toBeGreaterThan(before);
  });

  test('the berries shown are the pack, and an empty hand still makes a friend', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    // Without the dev override the page counts exactly what the flow holds.
    await boot(page, route('highDraught'));
    const root = meadow(page);
    await expect(root).toBeVisible();
    const held = await page.evaluate(() =>
      (window as unknown as { __hw: { flow: { berries(): number } } }).__hw.flow.berries(),
    );
    await expect(root).toHaveAttribute('data-berries', String(held));
    await expect(root.locator('.hwm-pack')).toContainText(String(held));

    await boot(page, route('highDraught', '&berries=1'));
    await expect(root.locator('.hwm-pack')).toContainText('1');
    await walkUp(page, root);
    await curious(root);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.offer');
    await expect(root.locator('.hwx-prompt')).toContainText('offer a berry');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-berries', '0');
    await expect(root).toHaveAttribute('data-spent', '1');
    await expect(root.locator('.hwm-pack')).toContainText('0');
    // The pack is empty: the next look is met with an open hand, which costs nothing.
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await curious(root);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.offerHand');
    const before = await num(root, 'trust');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.hand');
    expect(await num(root, 'trust')).toBeGreaterThan(before);
    await expect(root).toHaveAttribute('data-spent', '1');
  });

  test('grubble will not eat from the hand: set it down and step back', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, route('shalefall', '&berries=4'));
    const root = meadow(page);
    await expect(root).toHaveAttribute('data-keeper', 'grubble');
    await walkUp(page, root);
    await curious(root);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.setDown');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-laid', '');
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.stepBack');
    await expect(root).toHaveAttribute('data-berries', '3');
    await shot(page, 'befriend-set-down');
    const before = await num(root, 'trust');
    await page.keyboard.down('KeyA');
    await expect(root).not.toHaveAttribute('data-laid', '', { timeout: 10_000 });
    await page.keyboard.up('KeyA');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.glad');
    expect(await num(root, 'trust')).toBeGreaterThan(before);
  });

  test('walking home from the meadow asks first', async ({ page }) => {
    await boot(page, route('highDraught'));
    const root = meadow(page);
    await expect(root).toBeVisible();
    await tap(page, 'Escape');
    const pause = panel(page, 'hw-pause-panel');
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    await expect(ask).toBeVisible();
    await expect(ask).toContainText('Twigjack');
    await ask.getByRole('button', { name: 'Stay' }).click();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(root).toBeVisible();

    await page.waitForTimeout(300);
    await tap(page, 'Escape');
    await pause.getByRole('button', { name: 'Walk home to the hearth' }).click();
    await page
      .locator('.tc-panel[data-confirm="retreat"]')
      .getByRole('button', { name: 'Walk home' })
      .click();
    await expect(screen(page, 'hearth')).toBeAttached();
    await expect(meadow(page)).toHaveCount(0);
  });

  test('the meadow route is a dev tool: a production build ignores it', async ({ page }) => {
    await boot(page, `${PREVIEW_URL}?scene=befriend&region=highDraught&bot=1`);
    await expect(screen(page, 'title')).toBeVisible();
    await expect(meadow(page)).toHaveCount(0);
  });
});

test.describe('befriend by touch, on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  test('the thumb walks up and the Use button offers when it is curious', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, route('highDraught', '&berries=4'));
    const root = meadow(page);
    await expect(root).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ id: 0, x, y }],
      });
    // The left thumb leans right, only while it is looking.
    const ox = Math.round(844 * 0.16);
    const oy = Math.round(390 * 0.7);
    for (let i = 0; i < 6 && (await root.getAttribute('data-near')) === null; i++) {
      await curious(root);
      await finger('touchStart', ox, oy);
      await finger('touchMove', ox + 50, oy);
      await expect
        .poll(
          async () =>
            (await root.getAttribute('data-near')) !== null ||
            (await root.getAttribute('data-mood')) !== 'curious' ||
            (await root.getAttribute('data-turning')) !== null,
          { intervals: [40] },
        )
        .toBe(true);
      await finger('touchEnd');
    }
    await expect(root).toHaveAttribute('data-near', '');
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
    // While it looks away the Use button is quiet; when it is curious it lights.
    const use = page.locator('.hw-tb[data-touch="interact"]');
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await expect(use).not.toHaveAttribute('data-live', '');
    await shot(page, 'befriend-touch-wary');
    await curious(root);
    await expect(use).toHaveAttribute('data-live', '');
    // The prompt, the trust bar and the creature's hint are all on the phone's screen.
    for (const part of ['.hwx-prompt .hw-chip', '.hwm-trust', '.hwx-caption']) {
      const box = await root.locator(part).boundingBox();
      expect(box, part).not.toBeNull();
      if (!box) continue;
      expect(box.x, part).toBeGreaterThanOrEqual(0);
      expect(box.y, part).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, part).toBeLessThanOrEqual(844);
      expect(box.y + box.height, part).toBeLessThanOrEqual(390);
    }
    await shot(page, 'befriend-touch');
    const before = await num(root, 'trust');
    await use.tap();
    await expect(root).toHaveAttribute('data-why', 'befriend.why.glad');
    await expect(root).toHaveAttribute('data-berries', '3');
    expect(await num(root, 'trust')).toBeGreaterThan(before);
  });
});
