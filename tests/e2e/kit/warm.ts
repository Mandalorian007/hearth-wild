/**
 * Before the first test: wait for this run's turn at the browser (kit/queue.ts: one run at a
 * time on a machine), then load the game once from each server. The dev server transforms every
 * module on first request; without this the first tests of a run (several browsers at once,
 * all asking a cold server) spend their boot wait on the server and fail for it. It is also
 * the earliest, plainest place to say "the game does not boot at all".
 */
import { chromium, type FullConfig } from '@playwright/test';
import { DEV_URL, PREVIEW_URL } from '../ports';
import { release, takeTurn } from './queue';

export default async function warm(config: FullConfig): Promise<() => void> {
  await takeTurn(config.rootDir);
  const use = config.projects[0]?.use;
  const browser = await chromium.launch({ args: use?.launchOptions?.args });
  try {
    for (const url of [DEV_URL, PREVIEW_URL]) {
      const page = await browser.newPage();
      const t0 = Date.now();
      try {
        await page.goto(url, { timeout: 60_000 });
        await page.locator('#app[data-ready="true"]').waitFor({ timeout: 60_000 });
      } catch (err) {
        throw new Error(
          `the game did not boot from ${url} in ${Math.round((Date.now() - t0) / 1000)} s, so no test can pass: ` +
            `${String(err).split('\n')[0]}`,
        );
      } finally {
        await page.close();
      }
    }
  } catch (err) {
    release();
    throw err;
  } finally {
    await browser.close();
  }
  // Playwright runs what this returns when the whole run is over.
  return () => release();
}
