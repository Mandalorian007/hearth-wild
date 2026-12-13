/**
 * The journey: the map's states, the homecoming report, the last page and both endings, and
 * chapter pages that play once. The hearth, the stages and the keeper's meadow are passed on the
 * dev server through the flow (see journey-steps.ts); they have their own specs.
 */
import { readFinale } from './ending-steps';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, openMap, panel, screen, shot } from './helpers';
import {
  clearStage,
  closeHomecoming,
  fallInStage,
  finishBefriend,
  freeRegion,
  REGIONS,
  setOut,
  tap,
  toFirstHearth,
} from './journey-steps';

test.use({ viewport: { width: 1600, height: 900 } });

test.describe('map', () => {
  test('shows the road: what is next, what is closed and why, and what you carry', async ({
    page,
  }) => {
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    await openMap(page);
    const map = screen(page, 'map');
    const detail = map.locator('.hw-map-detail');
    await expect(map.locator('.hw-map-title')).toHaveText('The road to the Ringwright');
    await expect(map.locator('.hw-stop')).toHaveCount(7);

    // The next stop is picked, and Set out is ready under the hand.
    await expect(detail).toHaveAttribute('data-dest', 'highDraught');
    await expect(detail).toHaveAttribute('data-state', 'next');
    await expect(detail.locator('h2')).toHaveText('The High Draught');
    await expect(detail).toContainText('Twigjack');
    await expect(detail).toContainText('stage 1 of 3');
    await expect(action(page, 'embark-highDraught')).toBeFocused();
    await expect(action(page, 'place-highDraught')).toHaveAttribute('data-state', 'next');
    await expect(map.locator('[data-role="carry"]')).toContainText('Flame');
    await shot(page, 'map');

    // A closed stop says why, and cannot be set out for.
    await action(page, 'place-greenwake').click();
    await expect(detail).toHaveAttribute('data-state', 'locked');
    await expect(detail.locator('[data-role="state"]')).toContainText('the High Draught');
    await expect(action(page, 'embark-greenwake')).toBeDisabled();
    await action(page, 'place-ringworks').click();
    await expect(detail.locator('[data-role="state"]')).toContainText('six');
    await expect(action(page, 'embark-ringworks')).toBeDisabled();
    await shot(page, 'map-locked');

    // Picking a stop never sets out.
    await expect(map).toBeVisible();
    await action(page, 'close-map').click();
    await expect(screen(page, 'hearth')).toBeVisible();
  });

  test('the keys walk the road and Backspace goes home', async ({ page }) => {
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    await openMap(page);
    const detail = screen(page, 'map').locator('.hw-map-detail');
    await expect(detail).toHaveAttribute('data-dest', 'highDraught');
    await tap(page, 'ArrowRight');
    await expect(detail).toHaveAttribute('data-dest', 'greenwake');
    await expect(action(page, 'place-greenwake')).toBeFocused();
    await tap(page, 'ArrowRight');
    await expect(detail).toHaveAttribute('data-dest', 'lowFens');
    await tap(page, 'ArrowLeft');
    await tap(page, 'ArrowLeft');
    await expect(detail).toHaveAttribute('data-dest', 'highDraught');
    await tap(page, 'ArrowRight');
    // Enter on a stop the road does not reach yet goes nowhere.
    await page.keyboard.press('Enter');
    await expect(detail).toHaveAttribute('data-dest', 'greenwake');
    await expect(screen(page, 'map')).toBeVisible();
    await tap(page, 'Backspace');
    await expect(screen(page, 'map')).toHaveCount(0);
    await expect(screen(page, 'hearth')).toBeVisible();

    // One Enter on an open stop sets out (no second press on "Set out").
    await openMap(page);
    await tap(page, 'ArrowRight');
    await tap(page, 'ArrowLeft');
    await expect(action(page, 'place-highDraught')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(
      page.locator('.hw-screen[data-screen="story"][data-chapter="chapter.highDraught"]'),
    ).toBeVisible();
  });

  test('a freed region is marked, the next opens, and its chapter page plays once', async ({
    page,
  }) => {
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    await freeRegion(page, 'highDraught');

    await openMap(page);
    const detail = screen(page, 'map').locator('.hw-map-detail');
    await expect(action(page, 'place-highDraught')).toHaveAttribute('data-state', 'freed');
    await expect(action(page, 'place-greenwake')).toHaveAttribute('data-state', 'next');
    await expect(detail).toHaveAttribute('data-dest', 'greenwake');
    // The new blessing is not carried until it is set in a slot at the hearthstone: the map says so.
    await expect(screen(page, 'map').locator('[data-role="carry"]')).toContainText('empty slot');
    await action(page, 'place-highDraught').click();
    await expect(detail).toHaveAttribute('data-state', 'freed');
    await expect(detail).toContainText('Twigjack');
    await shot(page, 'map-freed');

    // Going back to a freed region: no chapter page a second time.
    await action(page, 'embark-highDraught').click();
    await expect(screen(page, 'expedition')).toBeVisible();
    await expect(screen(page, 'story')).toHaveCount(0);
  });
});

test.describe('homecoming', () => {
  test('reports the keeper who came home and what to do next', async ({ page }) => {
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    await setOut(page, 'highDraught');
    for (let i = 0; i < 3; i++) await clearStage(page);
    await finishBefriend(page);

    const report = panel(page, 'hw-homecoming-panel');
    await expect(report).toBeVisible();
    await expect(report.locator('.tc-panel-title, h2').first()).toContainText('When you come home');
    await expect(report.locator('.hw-home')).toHaveAttribute('data-kind', 'keeper');
    await expect(report.locator('[data-role="headline"]')).toHaveText(
      'Twigjack came home with you from the High Draught.',
    );
    await expect(report.locator('[data-role="new-keeper"]')).toContainText('Gale Step');
    await expect(report.locator('[data-role="brought"]')).not.toBeEmpty();
    await expect(report.locator('[data-role="next"] p')).not.toBeEmpty();
    await expect(report.locator('[data-role="next"] p')).not.toContainText('{');
    await expect(action(page, 'close-homecoming')).toBeFocused();
    await shot(page, 'homecoming');

    await closeHomecoming(page, 'highDraught');
    await expect(screen(page, 'hearth')).toBeVisible();
  });

  test('a fall is reported too, and the ground cleared stays cleared', async ({ page }) => {
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    await setOut(page, 'highDraught');
    await clearStage(page);
    await fallInStage(page);

    const report = panel(page, 'hw-homecoming-panel');
    await expect(report.locator('.hw-home')).toHaveAttribute('data-kind', 'fell');
    await expect(report.locator('[data-role="headline"]')).toContainText('guttered');
    await expect(report.locator('[data-role="new-keeper"]')).toHaveCount(0);
    await shot(page, 'homecoming-fell');
    // The report follows a fight: once it has settled its button has the focus, Escape (a
    // fighting hand's key) does not close it, and Enter on the button does.
    await expect(report).not.toHaveAttribute('data-settling', '');
    await expect(action(page, 'close-homecoming')).toBeFocused();
    await tap(page, 'Escape');
    await expect(report).toBeVisible();
    await tap(page, 'Enter');
    await expect(page.locator('.tc-panel')).toHaveCount(0);

    await openMap(page);
    await expect(screen(page, 'map').locator('.hw-map-detail')).toContainText('stage 2 of 3');
    // The chapter page was read on the first road: it does not play again.
    await action(page, 'embark-highDraught').click();
    await expect(screen(page, 'expedition')).toHaveAttribute('data-stage', '2');
  });
});

test.describe('a keeper left waiting', () => {
  test('a walk home from the meadow names the keeper and the way back to it', async ({ page }) => {
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    await setOut(page, 'highDraught');
    for (let i = 0; i < 3; i++) await clearStage(page);
    await expect(screen(page, 'befriend')).toBeVisible();

    await tap(page, 'Escape');
    await panel(page, 'hw-pause-panel')
      .getByRole('button', { name: 'Walk home to the hearth' })
      .click();
    const ask = page.locator('.tc-panel[data-confirm="retreat"]');
    await expect(ask).toHaveCount(1);
    await ask.getByRole('button', { name: 'Walk home', exact: true }).click();

    const report = panel(page, 'hw-homecoming-panel');
    await expect(report.locator('.hw-home')).toHaveAttribute('data-kind', 'retreat');
    const next = report.locator('[data-role="next"]');
    await expect(next).toHaveAttribute('data-next', 'journey.next.keeperWaits');
    await expect(report.locator('[data-role="resume"]')).toHaveText(
      'The Warden stays broken. Twigjack is still waiting in its meadow.',
    );
    await expect(next.locator('p')).toHaveText(
      'Open the map and set out for the High Draught to bring Twigjack home.',
    );
    await shot(page, 'homecoming-keeper-waits');

    // The map says the same, and setting out goes straight back to the meadow.
    await closeHomecoming(page, null);
    await openMap(page);
    await expect(screen(page, 'map').locator('.hw-map-detail')).toHaveAttribute(
      'data-state',
      'keeperWaits',
    );
    await action(page, 'embark-highDraught').click();
    await expect(screen(page, 'befriend')).toBeVisible();
  });
});

test.describe('the last page', () => {
  test('both endings, the choice turned back, and where Continue says you are', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    for (const region of REGIONS) await freeRegion(page, region);

    // The Ringworks: two stages, then the last page.
    await setOut(page, 'ringworks');
    await clearStage(page);
    await clearStage(page);
    const ending = screen(page, 'ending');
    await expect(ending).toBeVisible();
    await expect(action(page, 'ending-mend')).toContainText('Mend it');
    await expect(action(page, 'ending-mend')).toContainText('The Hollow wakes');
    await expect(action(page, 'ending-keep')).toContainText('Keep it');
    await expect(action(page, 'ending-keep')).toContainText('alone');
    await expect(ending).toContainText('turn back this page');
    await shot(page, 'ending-choice');

    // Not yet: home with the road's report; the map then offers the last page again.
    await action(page, 'ending-back').click();
    // The Ringworks is walked: whatever the report advises (here a blessing waits for a slot,
    // which comes first), it no longer sends the traveller up a road that leads nowhere new.
    const next = panel(page, 'hw-homecoming-panel').locator('[data-role="next"]');
    await expect(next).toBeVisible();
    await expect(next).not.toHaveAttribute('data-next', 'journey.next.road');
    await expect(next).not.toContainText('The road leads');
    await closeHomecoming(page, null);
    await openMap(page);
    await expect(screen(page, 'map').locator('.hw-map-detail')).toHaveAttribute(
      'data-state',
      'lastPage',
    );
    await shot(page, 'map-last-page');
    await action(page, 'embark-ringworks').click();
    await expect(ending).toBeVisible();

    // Mend it: the warm ending's pages, the hearth, the numbers and the closed book.
    await action(page, 'ending-mend').click();
    await readFinale(page, 'mend');
    await expect(screen(page, 'hearth')).toBeVisible();

    // The title says where the story stands.
    await page.reload();
    await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
    await expect(screen(page, 'title').locator('[data-role="where"]')).toHaveText(
      'The ring is mended · All six keepers home',
    );
    await shot(page, 'title-continue');
    await action(page, 'continue').click();

    // Turn back the page from the map, and keep it instead: no credits a second time.
    await openMap(page);
    await expect(screen(page, 'map').locator('.hw-map-detail')).toHaveAttribute(
      'data-state',
      'ended',
    );
    await action(page, 'turn-back').click();
    await expect(ending).toBeVisible();
    await action(page, 'ending-keep').click();
    await readFinale(page, 'keep');
    await expect(screen(page, 'story')).toHaveCount(0);
    await expect(screen(page, 'hearth')).toBeVisible();
  });

  test('Continue says the chapter and the keepers home', async ({ page }) => {
    await boot(page, DEV_URL);
    await toFirstHearth(page);
    await freeRegion(page, 'highDraught');
    await page.reload();
    await expect(page.locator('#app[data-ready="true"]')).toBeVisible();
    await expect(screen(page, 'title').locator('[data-role="where"]')).toHaveText(
      'Chapter 2 · The Greenwake · One keeper home',
    );
  });
});
