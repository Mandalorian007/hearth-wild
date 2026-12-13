/**
 * Making a friend, by hand, where the Warden fell (D-064): the Warden's ground mends, a ring of
 * light brings the creature, and the befriending is played there. The first tests reach it
 * through a Warden's fall (the rules bot holds the fight, hurried on the dev clock; the
 * befriending is by real keys and real fingers). The rest open the same ground already mended
 * (`?scene=befriend`: a keeper left waiting), which is the same phase from the ring on.
 *
 * Read the creature and offer when it is curious. The keyboard and
 * the fingers here are real ones; the test reads the keeper the way a player does (the scene
 * publishes what it shows on its root: `data-mood`, `data-near`, `data-turning`, `data-trust`,
 * `data-berries`, `data-why`, `data-prompt`, `data-thought`, `data-hand`). Nothing here waits on the clock to act: every
 * press follows a fact on the page.
 */
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { boot, DEV_URL, PREVIEW_URL, panel, screen, shot, tap } from './helpers';
import { Fingers, fastForward, gameSeconds, until, walkTo } from './kit';
import { setQuery } from './play-steps';

const meadow = (page: Page) => screen(page, 'befriend');
const num = async (root: Locator, key: string) => Number(await root.getAttribute(`data-${key}`));
const route = (region: string, more = '') =>
  `${DEV_URL}?scene=befriend&region=${region}&seed=4${more}`;

/** The creature is looking at the traveller, with time left on the look. */
async function curious(root: Locator): Promise<void> {
  await expect(root).toHaveAttribute('data-mood', 'curious', { timeout: 30_000 });
  await expect(root).not.toHaveAttribute('data-turning', '');
}

/**
 * The chip, the prompt and the offer window, read in one go: they must tell the same story in
 * the same frame (the cold review saw the chip lag the creature).
 */
async function agrees(root: Locator): Promise<void> {
  const [mood, chipText, open, prompt] = await root.evaluate((el) => [
    el.getAttribute('data-mood'),
    el.querySelector('.hwm-mood')?.textContent ?? '',
    el.hasAttribute('data-open'),
    el.getAttribute('data-prompt') ?? '',
  ]);
  const word: Record<string, string> = {
    curious: 'Curious',
    wary: 'Looking away',
    startled: 'Startled',
    glad: 'Glad',
    friends: 'Friends',
  };
  expect(chipText).toBe(word[mood ?? '']);
  expect(open).toBe(mood === 'curious' && !prompt.includes('stepBack'));
  if (/prompt\.(offer|setDown)/.test(prompt)) expect(mood).toBe('curious');
  if (/prompt\.(wary|turning|wait|arriving)/.test(prompt)) expect(mood).toBe('wary');
}

/** A world point the page publishes as "x,y". */
async function point(root: Locator, key: string): Promise<[number, number]> {
  const [x, y] = ((await root.getAttribute(`data-${key}`)) ?? '').split(',').map(Number);
  return [x ?? Number.NaN, y ?? Number.NaN];
}

/**
 * Walk toward the creature (it sits where the ring left it: any side of the traveller), only
 * while it is looking, until the traveller is in the gold ring.
 */
async function walkUp(page: Page, root: Locator): Promise<void> {
  const seat = await point(root, 'seat');
  for (let i = 0; i < 8; i++) {
    await curious(root);
    await walkTo(
      page,
      seat,
      (d) => d.near !== undefined || d.mood !== 'curious' || d.turning !== undefined,
      { must: false, slack: 24 },
    );
    if ((await root.getAttribute('data-near')) !== null) return;
  }
  throw new Error('never reached the ring');
}

/**
 * A Warden's ground on the dev route, the fight played by the rules bot and hurried on the dev
 * clock until the Warden falls. The bot lets go there: the befriending is by hand. Returns the
 * road's screen, which is still up while the ground mends.
 */
async function wardenFalls(page: Page, region: string, more = ''): Promise<Locator> {
  await boot(page, `${DEV_URL}?scene=expedition&dest=${region}&stage=3&bot=1&seed=7${more}`);
  const road = screen(page, 'expedition');
  await expect(road).toHaveAttribute('data-bot', '1');
  await expect(road).toHaveAttribute('data-glade', 'fight');
  await setQuery(page, 'bot', null);
  await fastForward(
    page,
    400,
    async () => (await road.getAttribute('data-glade').catch(() => null)) !== 'fight',
  );
  await expect(road).toHaveAttribute('data-glade', 'mending');
  return road;
}

const flowState = (page: Page): Promise<string> =>
  page.evaluate(() => (window as unknown as { __hw: { flow: { state: string } } }).__hw.flow.state);

test.describe('befriend', () => {
  test('the Warden falls, the glade mends, a ring brings the creature, and a friend is made by reading it', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const road = await wardenFalls(page, 'highDraught', '&berries=4');
    // The fight is over where you stand: no scene change, nothing left that can harm.
    await expect(road).toHaveAttribute('data-status', 'cleared');
    await expect(road).toHaveAttribute('data-hollows', '0');
    expect(await flowState(page)).toBe('befriend');
    await shot(page, 'befriend-r8/1280-1-fall');
    // It says so in words, and the fight's buttons and goal are put away.
    await expect(road).toHaveAttribute('data-prompt', 'glade.mending');
    await expect(road.locator('.hwx-prompt')).toContainText('The fight is over');
    await expect(road.locator('.hwx-bar')).toBeHidden();
    await expect(road.locator('.hw-objective')).toBeHidden();
    // The fight's keys do nothing now and say nothing: the page stays as it is.
    const said = await road.locator('.hwx-prompt').textContent();
    for (const key of ['KeyJ', 'Space', 'KeyQ', 'Digit1']) await tap(page, key);
    // (The mending lasts a few seconds of game time. On a slow run the ring may already have
    // come and taken the road's page down, and then there is nothing left here to compare.)
    const after = await road
      .locator('.hwx-prompt')
      .textContent({ timeout: 1000 })
      .catch(() => null);
    if (after !== null) {
      expect(after).toBe(said);
      await gameSeconds(page, 0.5);
      await shot(page, 'befriend-r8/1280-2-mending');
    }
    // The ring: the road's page comes down and the befriending's goes up, on the same ground.
    const root = meadow(page);
    await expect(root).toBeVisible({ timeout: 20_000 });
    await expect(screen(page, 'expedition')).toHaveCount(0);
    await expect(root).toHaveAttribute('data-keeper', 'twigjack');
    await expect(root).toHaveAttribute('data-arriving', '');
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.ring');
    await expect(root.locator('.hwx-prompt')).toContainText('The glade is safe now');
    await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
    // No creature yet, so nothing to read: no trust bar and no mood until it has stepped out.
    await expect(root.locator('.hwm-trust')).toBeHidden();
    await expect(root.locator('.hwm-why')).toBeHidden();
    await shot(page, 'befriend-r8/1280-3-ring');
    // The creature steps out, and the befriending begins right there.
    await until(
      page,
      'the creature to step out of the ring',
      async () => (await root.getAttribute('data-arriving')) === null,
    );
    // One prompt at a time. It opens looking away, not yet having seen you: watch.
    await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.arriving');
    await expect(root.locator('.hwm-trust')).toBeVisible();
    await shot(page, 'befriend-r8/1280-4-first-prompt');
    // A press before it has ever looked is ignored, and spends nothing. (Pressed at once: the
    // line is only true, and only shown, until its first look, a couple of seconds in. Every
    // line the page shows is noted as it changes, so a short one cannot be missed.)
    await root.evaluate((el) => {
      const seen: string[] = [];
      (window as unknown as { __why: string[] }).__why = seen;
      new MutationObserver(() => seen.push(el.getAttribute('data-why') ?? '')).observe(el, {
        attributes: true,
        attributeFilter: ['data-why'],
      });
    });
    await tap(page, 'KeyE');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __why: string[] }).__why))
      .toContain('befriend.why.early');
    await expect(root).toHaveAttribute('data-berries', '4');
    await agrees(root);
    await shot(page, 'befriend-wary');
    // The three pips say what they count.
    const row = root.locator('.hwm-streak');
    await expect(row).toBeVisible();
    await expect(row).toContainText('In a row');
    await expect(row).toHaveAttribute('aria-label', /Berries it took in a row: 0\./);
    await expect(row.locator('i')).toHaveCount(3);
    await curious(root);
    // "It has not looked at you yet" is gone the moment it looks.
    await expect(root).not.toHaveAttribute('data-why', 'befriend.why.early');
    // There are berries in the pack, so it thinks of one.
    await expect(root).toHaveAttribute('data-thought', 'berry');
    await agrees(root);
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
      await agrees(root);
      if (offers === 0) await shot(page, 'befriend');
      const before = await num(root, 'trust');
      const berry = (await num(root, 'berries')) > 0;
      await tap(page, 'KeyE');
      // It lands: glad, and the bar says why.
      await expect(root).toHaveAttribute('data-mood', /^(glad|friends)$/);
      if ((await root.getAttribute('data-mood')) === 'friends') break;
      await agrees(root);
      const gain = (await num(root, 'trust')) - before;
      // The number in the line is the number the bar moved by.
      const said = /Trust \+(\d+)/.exec((await root.locator('.hwm-why').textContent()) ?? '');
      expect(said, 'the line names its gain').not.toBeNull();
      expect(Number(said?.[1])).toBe(gain);
      if (berry) {
        // A berry: the big, warm response, worth well over the open hand's handful.
        await expect(root).toHaveAttribute('data-why', /^befriend\.why\.(glad|streak)$/);
        await expect(root).toHaveAttribute('data-gift', 'berry');
        await expect(root.locator('.hwm-why')).toHaveAttribute('data-big', '');
        await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.glad');
        expect(gain).toBeGreaterThanOrEqual(12);
      } else {
        // The pack is empty: an open hand, the small response.
        await expect(root).toHaveAttribute('data-why', 'befriend.why.hand');
        await expect(root).toHaveAttribute('data-gift', 'hand');
        await expect(root.locator('.hwm-why')).not.toHaveAttribute('data-big', '');
        expect(gain).toBeLessThanOrEqual(7);
      }
      if (offers === 0) await shot(page, 'befriend-glad');
    }
    await expect(root).toHaveAttribute('data-mood', 'friends');
    // Read well: a handful of berries, no startle, and each berry given left the pack.
    expect(offers).toBeGreaterThanOrEqual(2);
    await expect(root).toHaveAttribute('data-startles', '0');
    expect(await num(root, 'spent')).toBeLessThanOrEqual(4);
    expect((await num(root, 'spent')) + (await num(root, 'berries'))).toBe(4);
    await expect(root.locator('.hwx-banner')).toBeVisible();
    await expect(root.locator('.hwx-banner')).toContainText('You read it well. Not one startle.');
    await expect(root.locator('.hwx-banner')).toContainText(/Friends in \d+ seconds\./);
    await expect(root).toHaveAttribute('data-trust', '100');
    await shot(page, 'befriend-friends');
    await shot(page, 'befriend-r8/1280-5-friends');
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

  test('a berry pushed at the wrong moment is kept, a second push and footsteps startle it', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await boot(page, route('highDraught', '&berries=4'));
    const root = meadow(page);
    const why = root.locator('.hwm-why');
    await walkUp(page, root);
    // Let the look go by (and its moment of grace), then push a berry at its back.
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.wary');
    await expect(root).not.toHaveAttribute('data-takes', '');
    // The first time ever, the rule is taught: the berry is kept and the page says why.
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.taught');
    await expect(why).toContainText('Offer when it looks at you');
    await expect(root).toHaveAttribute('data-berries', '4');
    await expect(root).toHaveAttribute('data-spent', '0');
    await shot(page, 'befriend-taught');
    // The next push at its back is not taken either. The berry is kept, the line has no
    // number in it, and the bar does not move: standing still earns nothing after a push.
    await expect(root).toHaveAttribute('data-mood', 'wary');
    await expect(root).not.toHaveAttribute('data-takes', '');
    await expect(root).toHaveAttribute('data-hushed', '');
    const held = await num(root, 'trust');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', /^befriend\.why\.(kept|notYet)$/);
    expect(await why.textContent()).not.toMatch(/[+−]\s?\d/);
    await expect(root).toHaveAttribute('data-berries', '4');
    await expect(root).toHaveAttribute('data-spent', '0');
    await expect(root).toHaveAttribute('data-hand', 'berry');
    await expect(root).toHaveAttribute('data-startles', '0');
    await shot(page, 'befriend-kept');
    // When it looks back, nothing about "not looking" is left on the page, and trust is where
    // it was: no press at its back earned anything.
    await curious(root);
    await expect(root).not.toHaveAttribute('data-why', /kept|taught|notYet|hushed|patience/);
    expect(await why.textContent()).not.toMatch(/not looking/);
    expect(await num(root, 'trust')).toBe(held);
    await agrees(root);
    // A berry offered now is taken gladly: the first to leave the pack.
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.glad');
    await expect(root).toHaveAttribute('data-berries', '3');
    await expect(root).toHaveAttribute('data-streak', '1');
    await expect(root.locator('.hwm-streak')).toHaveAttribute('aria-label', /in a row: 1\./);
    // It chews and looks away. Two pushes in that one look: the second startles it, trust
    // slips, and still no berry is lost.
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await expect(root).not.toHaveAttribute('data-turning', '');
    const before = await num(root, 'trust');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.kept');
    await expect(why).toContainText('Once more and it startles');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-mood', 'startled');
    await expect(root).toHaveAttribute('data-startles', '1');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.pushed');
    const lost = before - (await num(root, 'trust'));
    expect(lost).toBeGreaterThan(0);
    // The loss in the line is the loss on the bar.
    expect(await why.textContent()).toContain(`Trust −${lost}`);
    await expect(root).toHaveAttribute('data-berries', '3');
    await expect(root).toHaveAttribute('data-streak', '0');
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.startled');
    await shot(page, 'befriend-startle');
    // It settles into a look away. Walk on it then: it startles again.
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await page.keyboard.down('KeyA');
    await expect(root).toHaveAttribute('data-mood', 'startled', { timeout: 10_000 });
    await page.keyboard.up('KeyA');
    await expect(root).toHaveAttribute('data-startles', '2');
    await expect(root).toHaveAttribute('data-why', /^befriend\.why\.(rushed|noLoss)$/);
    // Nothing is lost for good: it settles, looks back, and the offer stands.
    await expect(root).not.toHaveAttribute('data-mood', 'startled', { timeout: 20_000 });
    await expect(root.locator('.hwx-prompt .hw-chip')).toHaveCount(1);
    await walkUp(page, root);
    await curious(root);
    const low = await num(root, 'trust');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.glad');
    expect(await num(root, 'trust')).toBeGreaterThan(low);
    await expect(root).toHaveAttribute('data-berries', '2');
  });

  test('arriving with no berries: the page says an open hand works, and no berry is drawn', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await boot(page, route('highDraught', '&berries=0'));
    const root = meadow(page);
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-berries', '0');
    // Said plainly on arrival, beside the bar and where the count would be.
    await expect(root).toHaveAttribute('data-why', 'befriend.why.noBerries');
    await expect(root.locator('.hwm-why')).toHaveText(
      'No berries in your pack. An open hand works too. It takes longer.',
    );
    await expect(root.locator('.hwm-pack')).toHaveText('No berries');
    await expect(root.locator('.hwm-pack img')).toBeHidden();
    expect(
      await root.locator('.hwm-pack').evaluate((el) => Number(getComputedStyle(el).opacity)),
    ).toBe(1);
    // Nothing to count in a row, so no pips.
    await expect(root.locator('.hwm-streak')).toBeHidden();
    await shot(page, 'befriend-no-berries');
    // When it looks, it thinks of a hand, never of a berry the traveller does not have.
    await curious(root);
    await expect(root).toHaveAttribute('data-thought', 'hand');
    await walkUp(page, root);
    await curious(root);
    await expect(root).toHaveAttribute('data-thought', 'hand');
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.offerHand');
    await expect(root.locator('.hwx-prompt')).toContainText('offer an open hand');
    await shot(page, 'befriend-no-berries-curious');
    const before = await num(root, 'trust');
    await tap(page, 'KeyE');
    // The hand held out is empty, and it is taken as a hand.
    await expect(root).toHaveAttribute('data-hand', 'empty');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.hand');
    await expect(root).toHaveAttribute('data-gift', 'hand');
    // It nods at the hand: the chewing pose, with a berry in its mouth, is not drawn.
    await expect(root).toHaveAttribute('data-mood', 'glad');
    await expect(root).not.toHaveAttribute('data-chews', '');
    const gain = (await num(root, 'trust')) - before;
    expect(gain).toBeGreaterThan(0);
    await expect(root.locator('.hwm-why')).toContainText(`Trust +${gain}.`);
    await expect(root).toHaveAttribute('data-spent', '0');
    await expect(root).toHaveAttribute('data-streak', '0');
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
    // (A fresh save holds none: then the chip says "No berries", not "0".)
    await expect(root.locator('.hwm-pack')).toContainText(held > 0 ? String(held) : 'No berries');

    await boot(page, route('highDraught', '&berries=1'));
    await expect(root.locator('.hwm-pack')).toContainText('1');
    await walkUp(page, root);
    await curious(root);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.offer');
    await expect(root.locator('.hwx-prompt')).toContainText('offer a berry');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-berries', '0');
    await expect(root).toHaveAttribute('data-spent', '1');
    // The berry left the hand as it was taken.
    await expect(root).toHaveAttribute('data-hand', 'empty');
    await expect(root.locator('.hwm-pack')).toHaveText('No berries');
    // The pack is empty: the next look is met with an open hand, which costs nothing.
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await curious(root);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.offerHand');
    await expect(root).toHaveAttribute('data-thought', 'hand');
    const before = await num(root, 'trust');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', 'befriend.why.hand');
    // The open hand gets the small response, and says a berry is worth three.
    await expect(root).toHaveAttribute('data-gift', 'hand');
    await expect(root.locator('.hwm-why')).not.toHaveAttribute('data-big', '');
    await expect(root.locator('.hwm-why')).toContainText('A berry is worth three');
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.gladHand');
    const gain = (await num(root, 'trust')) - before;
    expect(gain).toBeGreaterThan(0);
    expect(gain).toBeLessThanOrEqual(7);
    await expect(root).toHaveAttribute('data-spent', '1');
  });

  test('"not yet": a press while it turns back spends nothing', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, route('highDraught', '&berries=4'));
    const root = meadow(page);
    await walkUp(page, root);
    // Stand through the look away until the tell: it is turning back.
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await expect(root).toHaveAttribute('data-turning', '', { timeout: 20_000 });
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.turning');
    await expect(root.locator('.hwx-prompt')).toContainText('Not yet');
    await agrees(root);
    await shot(page, 'befriend-not-yet');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', /^befriend\.why\.(notYet|glad)$/);
    // Pressed in the last moment of the turn, the berry is taken gladly; otherwise it waits.
    if ((await root.getAttribute('data-why')) === 'befriend.why.notYet') {
      await expect(root).toHaveAttribute('data-berries', '4');
    }
    await expect(root).toHaveAttribute('data-startles', '0');
    expect(await root.locator('.hwx-banner').isVisible()).toBe(false);
  });

  test('a key held as the meadow opens does nothing until it is let go', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, route('highDraught', '&berries=4'));
    const root = meadow(page);
    await expect(root).toBeVisible();
    await expect(root).not.toHaveAttribute('data-hold', '');
    // Arrive again with walk and Use both held down, as from the road.
    await page.keyboard.down('KeyA');
    await page.keyboard.down('KeyE');
    await page.evaluate(() => {
      const hw = (window as unknown as { __hw: { flow: { jump(n: string, p: object): void } } })
        .__hw;
      hw.flow.jump('befriend', { region: 'highDraught', keeper: 'twigjack' });
    });
    await expect(root).toHaveAttribute('data-hold', '');
    // Its first look away goes by: held feet never startle it, the held key spends nothing.
    await expect(root).toHaveAttribute('data-mood', 'curious', { timeout: 20_000 });
    await expect(root).toHaveAttribute('data-startles', '0');
    await expect(root).toHaveAttribute('data-berries', '4');
    await expect(root).toHaveAttribute('data-hold', '');
    await page.keyboard.up('KeyA');
    await page.keyboard.up('KeyE');
    await expect(root).not.toHaveAttribute('data-hold', '');
    // Then it all works as usual.
    await walkUp(page, root);
    await curious(root);
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-why', /^befriend\.why\.(glad|streak)$/);
  });

  test('grubble will not eat from the hand: set it down and step back', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, route('shalefall', '&berries=4'));
    const root = meadow(page);
    await expect(root).toHaveAttribute('data-keeper', 'grubble');
    await walkUp(page, root);
    await curious(root);
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.setDown');
    const before = await num(root, 'trust');
    await tap(page, 'KeyE');
    await expect(root).toHaveAttribute('data-laid', '');
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.stepBack');
    await expect(root).toHaveAttribute('data-berries', '3');
    // Step back at once, as the prompt says: the look does not wait for a picture.
    await page.keyboard.down('KeyA');
    await page.screenshot({ path: 'docs/design/screens/local/befriend-set-down.png' });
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

test.describe('befriend by touch, on a small phone, after the Warden', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 667, height: 375 } });

  test('the glade mends, the thumb walks up, and the gold Offer button offers when it is curious', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const road = await wardenFalls(page, 'highDraught', '&berries=4');
    await expect(road).toHaveAttribute('data-status', 'cleared');
    await shot(page, 'befriend-r8/667-1-fall');
    // The fight's buttons go with the fight, the moment the Warden falls.
    for (const gone of ['strike', 'sidestep', 'eat']) {
      await expect(page.locator(`.hw-tb[data-touch="${gone}"]`)).toBeHidden();
    }
    await gameSeconds(page, 0.5);
    await shot(page, 'befriend-r8/667-2-mending');
    const root = meadow(page);
    await expect(root).toBeVisible({ timeout: 20_000 });
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.ring');
    // The fight's buttons are gone with the fight: the one button left is the gold Offer.
    const use = page.locator('.hw-tb[data-touch="interact"]');
    await expect(use).toBeVisible();
    for (const gone of ['strike', 'sidestep', 'eat']) {
      await expect(page.locator(`.hw-tb[data-touch="${gone}"]`)).toBeHidden();
    }
    // Not live while the ring draws: a tap by habit offers nothing.
    await expect(use).not.toHaveAttribute('data-live', '');
    await shot(page, 'befriend-r8/667-3-ring');
    await until(
      page,
      'the creature to step out of the ring',
      async () => (await root.getAttribute('data-arriving')) === null,
    );
    await shot(page, 'befriend-r8/667-4-first-prompt');
    const fingers = await Fingers.on(page);
    // The left thumb leans toward the creature, only while it is looking.
    const ox = Math.round(667 * 0.16);
    const oy = Math.round(375 * 0.7);
    const [sx, sy] = await point(root, 'seat');
    for (let i = 0; i < 8 && (await root.getAttribute('data-near')) === null; i++) {
      await curious(root);
      const [hx, hy] = await point(root, 'hero');
      const d = Math.hypot(sx - hx, sy - hy) || 1;
      await fingers.press(0, ox, oy);
      await fingers.move(0, ox + (50 * (sx - hx)) / d, oy + (50 * (sy - hy)) / d);
      await expect
        .poll(
          async () =>
            (await root.getAttribute('data-near')) !== null ||
            (await root.getAttribute('data-mood')) !== 'curious' ||
            (await root.getAttribute('data-turning')) !== null,
          { intervals: [40] },
        )
        .toBe(true);
      await fingers.lift(0);
    }
    await expect(root).toHaveAttribute('data-near', '');
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
    // While it looks away the Use button is quiet; when it is curious it lights.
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
      expect(box.x + box.width, part).toBeLessThanOrEqual(667);
      expect(box.y + box.height, part).toBeLessThanOrEqual(375);
    }
    await shot(page, 'befriend-touch');
    await shot(page, 'befriend-r8/667-4b-offer');
    const before = await num(root, 'trust');
    await use.tap();
    await expect(root).toHaveAttribute('data-why', 'befriend.why.glad');
    await expect(root).toHaveAttribute('data-berries', '3');
    expect(await num(root, 'trust')).toBeGreaterThan(before);
  });
});

test.describe('arriving by touch, on a small phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 667, height: 375 } });

  test('with no berries, every word fits and nothing sits on anything else', async ({ page }) => {
    await boot(page, route('highDraught', '&berries=0'));
    const root = meadow(page);
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-why', 'befriend.why.noBerries');
    const boxes: { x: number; y: number; width: number; height: number }[] = [];
    for (const part of ['.hwm-pack', '.hwx-prompt .hw-chip', '.hwm-trust', '.hwm-why']) {
      const box = await root.locator(part).boundingBox();
      expect(box, part).not.toBeNull();
      if (!box) continue;
      expect(box.x, part).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, part).toBeLessThanOrEqual(667);
      for (const other of boxes) {
        const apart =
          box.x >= other.x + other.width ||
          other.x >= box.x + box.width ||
          box.y >= other.y + other.height ||
          other.y >= box.y + box.height;
        expect(apart, `${part} overlaps another part`).toBe(true);
      }
      boxes.push(box);
    }
    await shot(page, 'befriend-touch-no-berries');
  });

  test('Use is plainly not live on arrival, and a tap by habit spends no berry', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await boot(page, route('highDraught', '&berries=3'));
    const root = meadow(page);
    await expect(root).toBeVisible();
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-input', 'touch');
    const use = page.locator('.hw-tb[data-touch="interact"]');
    const glow = () =>
      use.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { opacity: Number(cs.opacity), lit: /radial-gradient/.test(cs.backgroundImage) };
      });
    // The arrival beat: it has not looked yet, and Use is there but dim, with no gold on it.
    // (Lit, the button is a round gold glow; not live, it is flat paper.)
    await expect(root).toHaveAttribute('data-prompt', 'befriend.prompt.arriving');
    await expect(use).toBeVisible();
    await expect(use).not.toHaveAttribute('data-live', '');
    await expect.poll(async () => (await glow()).opacity).toBeLessThan(0.5);
    expect((await glow()).lit).toBe(false);
    await shot(page, 'befriend-touch-arrive');
    // The thumb goes where Strike was, by habit, three times. Nothing is spent or lost.
    for (let i = 0; i < 3; i++) await use.tap();
    await expect(root).toHaveAttribute('data-berries', '3');
    await expect(root).toHaveAttribute('data-spent', '0');
    await expect(root).toHaveAttribute('data-startles', '0');
    // Walk up while it looks; then let it look away with the thumb resting.
    const cdp = await page.context().newCDPSession(page);
    const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ id: 0, x, y }],
      });
    const ox = Math.round(667 * 0.16);
    const oy = Math.round(375 * 0.7);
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
    // In reach and looking away: still dim, and a tap is not taken. The berry is kept.
    await expect(root).toHaveAttribute('data-mood', 'wary', { timeout: 20_000 });
    await expect(root).not.toHaveAttribute('data-takes', '');
    await expect(use).not.toHaveAttribute('data-live', '');
    await expect.poll(async () => (await glow()).opacity).toBeLessThan(0.5);
    await use.tap();
    await expect(root).toHaveAttribute('data-why', /^befriend\.why\.(taught|notYet)$/);
    await expect(root).toHaveAttribute('data-berries', '3');
    // Curious: now it is lit, it says what it will do, and a tap gives the berry.
    await curious(root);
    await expect(use).toHaveAttribute('data-live', '');
    await expect.poll(async () => (await glow()).opacity).toBeGreaterThan(0.8);
    expect((await glow()).lit).toBe(true);
    // Everything the meadow says is on the small screen, clear of the corners' controls.
    for (const part of ['.hwx-prompt .hw-chip', '.hwm-trust', '.hwm-streak', '.hwx-caption']) {
      const box = await root.locator(part).boundingBox();
      expect(box, part).not.toBeNull();
      if (!box) continue;
      expect(box.x, part).toBeGreaterThanOrEqual(0);
      expect(box.y, part).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, part).toBeLessThanOrEqual(667);
      expect(box.y + box.height, part).toBeLessThanOrEqual(375);
    }
    await shot(page, 'befriend-touch-live');
    await use.tap();
    await expect(root).toHaveAttribute('data-why', 'befriend.why.glad');
    await expect(root).toHaveAttribute('data-berries', '2');
    await expect(root).toHaveAttribute('data-spent', '1');
  });
});
