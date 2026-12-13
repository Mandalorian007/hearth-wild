/**
 * The ending (ending-r8): the last choice, then a finale that lands. The answer's pages, this
 * player's own hearth painted from the save, the story in numbers, and the closed book: a
 * thank-you, what can be done next, and one link to the Discord that the game itself never
 * requests. Every page after the choice waits a second before it reads a press, closes only by
 * its own buttons, works by keys, pad and touch, and fits at both sizes and text sizes.
 */
import type { Page } from '@playwright/test';
import { endingPhase, phaseReady, turnToTheEnd } from './ending-steps';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, openMap, panel, SCREENS_DIR, screen, tap } from './helpers';
import {
  clearStage,
  closeHomecoming,
  freeRegion,
  REGIONS,
  setOut,
  toFirstHearth,
} from './journey-steps';

interface DevBuilding {
  uid: number;
  kind: string;
  x: number;
  y: number;
  built: boolean;
}
interface DevData {
  hearth: {
    day: number;
    rank: number;
    keepers: { id: string }[];
    buildings: DevBuilding[];
    gear: Record<string, number>;
  } | null;
  progress: {
    ending: string | null;
    beats: string[];
    freed: string[];
    stats: { timeMs: number; falls: number };
  };
}
interface Dev {
  __hw: {
    save: { get(): DevData; update(fn: (d: DevData) => void): void; flush(): void };
    settings: { set(p: { textScale?: number; reducedMotion?: boolean }): void };
    stormwatch: unknown;
  };
}

/** Every http(s) request that leaves this machine while the page is watched. */
function watchOffsite(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (!/^https?:$/.test(url.protocol)) return;
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') seen.push(r.url());
  });
  return seen;
}

const shoot = (page: Page, name: string) =>
  page.screenshot({ path: `${SCREENS_DIR}/ending-r8/${name}.png` });

/** The light has rolled out over the last picture and its caption is up. */
async function lightRolledOut(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const dark = document.querySelector('.hw-finale-dark');
          const words = document.querySelector('.hw-finale-caption');
          if (!dark || !words) return 'no picture';
          const all = [...dark.getAnimations(), ...words.getAnimations()];
          return all.map((a) => a.playState).join(',') || 'still';
        }),
      { timeout: 20_000 },
    )
    .toBe('still');
}

/** Everything a hand can press on the page lies whole inside the frame. */
async function fits(page: Page, phase: string): Promise<void> {
  const root = endingPhase(page, phase);
  const pressables = root.locator('button:visible, a[href]:visible');
  const n = await pressables.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) await expect(pressables.nth(i)).toBeInViewport({ ratio: 0.99 });
  const out = await root.evaluate((el) => {
    const frame = el.getBoundingClientRect();
    const bad: string[] = [];
    for (const node of el.querySelectorAll<HTMLElement>(
      '.hw-page, .hw-cover, .hw-next, .hw-finale-caption, .hw-numbers > div, p, h2, dt, dd',
    )) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.left < frame.left - 1 || r.right > frame.right + 1)
        bad.push(`${node.className || node.tagName} x`);
      if (r.top < frame.top - 1 || r.bottom > frame.bottom + 1)
        bad.push(`${node.className || node.tagName} y`);
      if (node.scrollWidth > node.clientWidth + 1 && node.tagName !== 'ARTICLE')
        bad.push(`${node.className || node.tagName} clipped`);
    }
    return bad;
  });
  expect(out, `${phase} fits the frame`).toEqual([]);
}

/** The Ringworks walked on a new save with all six keepers home: the last page is open. */
async function toLastPage(page: Page): Promise<void> {
  await boot(page, DEV_URL);
  await toFirstHearth(page);
  for (const region of REGIONS) await freeRegion(page, region);
  await setOut(page, 'ringworks');
  await clearStage(page);
  await clearStage(page);
  await expect(screen(page, 'ending')).toBeVisible();
}

test.describe('the finale, from a played save', () => {
  test('mend: your hearth, your numbers, the end, and home; then kept instead', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const offsite = watchOffsite(page);
    await toLastPage(page);

    // The hearth is at rest in the save here: raise two more buildings and write some history.
    const truth = await page.evaluate(() => {
      const { save } = (window as unknown as Dev).__hw;
      save.update((d) => {
        if (!d.hearth) throw new Error('no hearth in the save');
        const first = d.hearth.buildings.find((b) => b.built);
        if (!first) throw new Error('no building at the hearth');
        d.hearth.buildings.push(
          { ...first, uid: 9001, kind: 'nest', x: first.x - 900, built: true },
          { ...first, uid: 9002, kind: 'forge', x: first.x + 900, built: true },
          { ...first, uid: 9003, kind: 'quarry', built: false },
        );
        d.progress.stats.falls = 3;
        d.progress.stats.timeMs = 75 * 60_000 + 4_000;
      });
      save.flush();
      const d = save.get();
      return {
        day: d.hearth?.day ?? 0,
        rank: d.hearth?.rank ?? 0,
        built: d.hearth?.buildings.filter((b) => b.built).length ?? 0,
        keepers: d.hearth?.keepers.length ?? 0,
      };
    });
    expect(truth.keepers).toBe(6);
    expect(truth.built).toBeGreaterThanOrEqual(3);

    // The answer by keys: nothing starts focused; an arrow moves on, Enter chooses.
    await expect(endingPhase(page, 'choice')).toBeVisible();
    await tap(page, 'ArrowRight');
    await expect(action(page, 'ending-mend')).toBeFocused();
    await tap(page, 'Enter');

    // The answer's own pages. Nothing is written until the book is put down.
    const words = await phaseReady(page, 'words', 0);
    await expect(words).toContainText('The Hollow wakes');
    await expect(action(page, 'ending-next')).toBeFocused();
    expect(
      await page.evaluate(() => (window as unknown as Dev).__hw.save.get().progress.ending),
    ).toBeNull();
    await tap(page, 'Enter');
    await expect((await phaseReady(page, 'words', 1)).locator('h2')).toHaveText('The valley');
    await tap(page, 'Enter');

    // The last picture is this save's hearth: its keepers, its buildings, its freed Wardens.
    const home = await phaseReady(page, 'home');
    const finale = home.locator('.hw-finale');
    await expect(finale).toHaveAttribute('data-keepers', '6');
    await expect(finale).toHaveAttribute('data-freed', '6');
    await expect(finale).toHaveAttribute('data-buildings', String(truth.built));
    await expect(finale.locator('.hw-finale-picture canvas')).toBeVisible();
    await expect(home).toContainText('And home again');
    await expect(home).toContainText('Six keepers are waiting by the fire you built.');
    await lightRolledOut(page);
    await shoot(page, 'played-home');
    // Escape is not one of this page's buttons: it opens the book, as everywhere, and Escape
    // again shuts it on the same page (the key that shut the book did not also turn the page).
    await tap(page, 'Escape');
    await expect(panel(page, 'hw-pause-panel')).toBeVisible();
    await tap(page, 'Escape');
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await phaseReady(page, 'home');
    await tap(page, 'Enter');

    // The numbers are the save's own.
    const numbers = await phaseReady(page, 'numbers');
    await expect(numbers.locator('h2')).toHaveText('Your story');
    const number = (id: string) => numbers.locator(`[data-number="${id}"]`);
    await expect(number('days')).toHaveAttribute('data-value', String(truth.day));
    await expect(number('keepers').locator('dd')).toHaveText('6 of 6');
    await expect(number('buildings')).toHaveAttribute('data-value', String(truth.built));
    await expect(number('level')).toHaveAttribute('data-value', String(truth.rank));
    await expect(number('falls').locator('dd')).toHaveText('3');
    await expect(number('time').locator('dd')).toHaveText('1 h 15 min');
    await expect(numbers.locator('[data-number]')).toHaveCount(9);
    await shoot(page, 'played-numbers');
    await tap(page, 'Enter');

    // The book closes: the end, a thank-you, and what can be done now.
    const thanks = await phaseReady(page, 'thanks');
    await expect(thanks.locator('[data-role="the-end"]')).toHaveText('The end');
    await expect(thanks.locator('[data-role="thanks"]')).toHaveText('Thank you for playing.');
    await expect(action(page, 'ending-tend')).toBeFocused();
    await expect(action(page, 'ending-tend')).toHaveText('Keep tending the hearth');
    await expect(action(page, 'ending-new')).toHaveText('Begin a new story');

    // One link out. It says where it leads; it is the player's to press, never the game's.
    const discord = action(page, 'ending-discord');
    await expect(discord).toBeVisible();
    await expect(discord).toContainText('Join the ThunderClap Discord');
    await expect(discord).toHaveAttribute('href', /^https:\/\/discord\.gg\/[\w-]+$/);
    await expect(discord).toHaveAttribute('target', '_blank');
    await expect(discord).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(thanks.locator('[data-row="discord"] [data-role="leads"]')).toContainText(
      'Opens discord.gg in a new tab.',
    );
    await expect(thanks.locator('a[href]')).toHaveCount(1);
    // The keys reach it like any button (and it is not pressed here: that would leave the page).
    await tap(page, 'ArrowDown');
    await expect(action(page, 'ending-new')).toBeFocused();
    await tap(page, 'ArrowDown');
    await expect(discord).toBeFocused();

    // Stormwatch is off in this build: its place is there, empty, and takes no room.
    expect(await page.evaluate(() => (window as unknown as Dev).__hw.stormwatch)).toBeNull();
    const slot = thanks.locator('[data-slot="stormwatch"]');
    await expect(slot).toHaveCount(1);
    await expect(slot).toBeEmpty();
    expect(await slot.evaluate((el) => el.getBoundingClientRect().height)).toBe(0);

    // A new story asks first, and "Keep my story" keeps it.
    await action(page, 'ending-new').click();
    const confirm = panel(page, 'hw-confirm');
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText('Begin a new story?');
    await confirm.getByRole('button', { name: 'Keep my story' }).click();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    await expect(endingPhase(page, 'thanks')).toBeVisible();

    // Put the book down: the answer is written, the story pages are marked read, and home is next.
    await action(page, 'ending-tend').click();
    await closeHomecoming(page, null);
    await expect(screen(page, 'story')).toHaveCount(0);
    await expect(screen(page, 'hearth')).toBeVisible();
    await expect(screen(page, 'hearth')).toHaveAttribute('data-ended', 'true');
    const after = await page.evaluate(() => (window as unknown as Dev).__hw.save.get().progress);
    expect(after.ending).toBe('mend');
    expect(after.beats).toEqual(expect.arrayContaining(['mend', 'credits']));

    // Turned back from the map and kept instead. The cold page can still be turned back.
    await openMap(page);
    await action(page, 'place-ringworks').click();
    await action(page, 'turn-back').click();
    await expect(endingPhase(page, 'choice')).toBeVisible();
    await action(page, 'ending-keep').click();
    const cold = await phaseReady(page, 'words', 0);
    await expect(cold.locator('h2')).toHaveText('A seventh ring');
    await action(page, 'ending-turn-back').click();
    await expect(endingPhase(page, 'choice')).toBeVisible();
    expect(
      await page.evaluate(() => (window as unknown as Dev).__hw.save.get().progress.ending),
    ).toBeNull();
    await action(page, 'ending-keep').click();
    const kept = await turnToTheEnd(page, 'keep');
    await expect(kept.locator('[data-role="the-end"]')).toHaveText('The end, for now');
    await expect(kept).toContainText('The last page can be turned back from the road map');
    await expect(action(page, 'ending-discord')).toBeVisible();
    await action(page, 'ending-tend').click();
    await expect(screen(page, 'hearth')).toBeVisible();
    await expect(page.locator('.tc-panel')).toHaveCount(0);
    expect(
      await page.evaluate(() => (window as unknown as Dev).__hw.save.get().progress.ending),
    ).toBe('keep');

    // Not one request left this machine, and no other tab was opened.
    expect(offsite).toEqual([]);
    expect(page.context().pages()).toHaveLength(1);
  });
});

test.describe('every page after the choice waits a second', () => {
  test('a press in the first second does nothing; after it, the page reads its own button', async ({
    page,
  }) => {
    await boot(page, `${DEV_URL}?scene=ending`);
    await expect(endingPhase(page, 'choice')).toBeVisible();
    await action(page, 'ending-mend').click();

    // At once: the page is up, held still, and nothing on it has the focus.
    const words = endingPhase(page, 'words');
    await expect(words).toBeVisible();
    const early = await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>('.hw-screen[data-screen="ending"]');
      const stage = root?.firstElementChild as HTMLElement | null;
      const next = document.querySelector<HTMLElement>('[data-action="ending-next"]');
      // Presses that arrive in the first second: a click made by code and a key.
      next?.click();
      document.dispatchEvent(
        new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }),
      );
      document.dispatchEvent(
        new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter', bubbles: true }),
      );
      return {
        settling: root?.hasAttribute('data-settling') ?? false,
        inert: stage?.inert ?? false,
        focusInside: !!root && root.contains(document.activeElement),
      };
    });
    expect(early).toEqual({ settling: true, inert: true, focusInside: false });

    // Settled: still the first page (the early presses were not kept), its button focused.
    await phaseReady(page, 'words', 0);
    await expect(action(page, 'ending-next')).toBeFocused();
    await tap(page, 'Enter');
    await phaseReady(page, 'words', 1);
  });
});

for (const size of [
  { name: '667', width: 667, height: 375, touch: true },
  { name: '1280', width: 1280, height: 720, touch: false },
]) {
  for (const scale of [100, 130]) {
    test.describe(`the finale at ${size.width}x${size.height}, text ${scale}%`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        hasTouch: size.touch,
        isMobile: size.touch,
      });

      test('every page fits and is turned by this hand', async ({ page }) => {
        test.setTimeout(90_000);
        const offsite = watchOffsite(page);
        const tag = `${size.name}-${scale}`;
        await boot(page, `${DEV_URL}?scene=ending`);
        await page.evaluate(
          (s) => (window as unknown as Dev).__hw.settings.set({ textScale: s }),
          scale,
        );
        const press = (id: string) =>
          size.touch ? action(page, id).tap() : action(page, id).click();

        await expect(endingPhase(page, 'choice')).toBeVisible();
        await shoot(page, `1-choice-${tag}`);
        await fits(page, 'choice');
        await press('ending-mend');
        for (const [n, step] of ['words:0', 'words:1', 'home', 'numbers'].entries()) {
          const [phase, at] = step.split(':') as [string, string | undefined];
          await phaseReady(page, phase, at === undefined ? undefined : Number(at));
          if (phase === 'home') {
            // The light has rolled out and the caption is up before the picture is judged.
            await lightRolledOut(page);
          }
          await shoot(page, `${n + 2}-${phase}${at ?? ''}-${tag}`);
          await fits(page, phase);
          await press('ending-next');
        }
        const thanks = await phaseReady(page, 'thanks');
        await expect
          .poll(() =>
            thanks
              .locator('.hw-cover')
              .evaluate((el) => el.getAnimations().every((a) => a.playState === 'finished')),
          )
          .toBe(true);
        await shoot(page, `6-thanks-${tag}`);
        await fits(page, 'thanks');
        await expect(action(page, 'ending-discord')).toBeInViewport({ ratio: 0.99 });
        expect(offsite).toEqual([]);
      });
    });
  }
}

test.describe('reduced motion', () => {
  test('the picture is simply there: no rolling light, no embers, and the book is shut', async ({
    page,
  }) => {
    await boot(page, `${DEV_URL}?scene=ending`);
    await page.evaluate(() =>
      (window as unknown as Dev).__hw.settings.set({ reducedMotion: true }),
    );
    await expect(page.locator('.tc-overlay')).toHaveAttribute('data-reduced-motion', '');
    await action(page, 'ending-mend').click();
    await phaseReady(page, 'words', 0);
    await action(page, 'ending-next').click();
    await phaseReady(page, 'words', 1);
    await action(page, 'ending-next').click();
    const home = endingPhase(page, 'home');
    await expect(home).toBeVisible();
    const still = await home.evaluate((el) => {
      const style = (sel: string) => getComputedStyle(el.querySelector(sel) as Element);
      return {
        dark: style('.hw-finale-dark').opacity,
        darkMoves: style('.hw-finale-dark').animationName,
        ember: style('.hw-finale-embers i').opacity,
        emberMoves: style('.hw-finale-embers i').animationName,
        caption: style('.hw-finale-caption').opacity,
        running: el.getAnimations({ subtree: true }).length,
      };
    });
    expect(still).toEqual({
      dark: '0',
      darkMoves: 'none',
      ember: '0',
      emberMoves: 'none',
      caption: '1',
      running: 0,
    });
    await shoot(page, 'reduced-home');
    await phaseReady(page, 'home');
    await action(page, 'ending-next').click();
    await phaseReady(page, 'numbers');
    await action(page, 'ending-next').click();
    const thanks = await phaseReady(page, 'thanks');
    expect(await thanks.locator('.hw-cover').evaluate((el) => getComputedStyle(el).transform)).toBe(
      'none',
    );
    await shoot(page, 'reduced-thanks');
  });
});

test.describe('the pad', () => {
  test('turns every page of the finale and reaches the link without pressing it', async ({
    page,
  }) => {
    const offsite = watchOffsite(page);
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
      (window as unknown as { __pad: (i: number, on: boolean) => void }).__pad = (i, on) => {
        pad.buttons[i] = button(on);
        pad.timestamp = performance.now();
        seen = true;
      };
      navigator.getGamepads = () =>
        seen ? [pad as unknown as Gamepad, null, null, null] : [null, null, null, null];
    });
    const frames = () =>
      page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
    const pad = async (i: number) => {
      const set = (on: boolean) =>
        page.evaluate(
          ([b, o]) =>
            (window as unknown as { __pad: (i: number, on: boolean) => void }).__pad(b, o),
          [i, on] as const,
        );
      await set(true);
      await frames();
      await set(false);
      await frames();
    };
    const A = 0;
    const DOWN = 13;
    const RIGHT = 15;

    await boot(page, `${DEV_URL}?scene=ending`);
    await expect(endingPhase(page, 'choice')).toBeVisible();
    await pad(RIGHT);
    await expect(action(page, 'ending-mend')).toBeFocused();
    await pad(A);
    for (const [phase, n] of [
      ['words', 0],
      ['words', 1],
      ['home', undefined],
      ['numbers', undefined],
    ] as const) {
      await phaseReady(page, phase, n);
      await expect(action(page, 'ending-next')).toBeFocused();
      await pad(A);
    }
    await phaseReady(page, 'thanks');
    await expect(action(page, 'ending-tend')).toBeFocused();
    await pad(DOWN);
    await expect(action(page, 'ending-new')).toBeFocused();
    await pad(DOWN);
    await expect(action(page, 'ending-discord')).toBeFocused();
    expect(offsite).toEqual([]);
    expect(page.context().pages()).toHaveLength(1);
  });
});
