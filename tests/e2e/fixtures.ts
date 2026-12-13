/**
 * The e2e `test`: Playwright's, plus what every test gets without asking.
 *
 * Guards. A test fails when any page in its context logs a console error, throws an uncaught
 * error, or ends with a layout overflow (a widget larger than its region, asked through
 * `window.__hwOverflows`, present in every build).
 *
 * The game's clock. Every page counts game time (kit/clock.ts), and `page.waitForTimeout(ms)`
 * waits that long on the game's clock: never less than `ms` on the wall, longer when the
 * machine is busy and the game is running slow. Waits under half a second stay plain sleeps
 * (a key hold cannot afford the frame it costs to ask the page). A fixed sleep is still a poor
 * way to wait (wait for the fact: kit `until`); a long one no longer runs short under load.
 *
 * Failures that speak. When a test fails, what every page showed is attached (`facts`: the
 * place, its `data-*`, the prompt, the open page and its buttons), with the console and a
 * screenshot, and one line of it goes to the report (`where`). Every test also notes how fast
 * the game ran against the wall (`game-speed`), so a failure on a starved machine says so.
 *
 * Specs import `test` and `expect` from this file instead of '@playwright/test'.
 */
import { writeFile } from 'node:fs/promises';
import { test as base, type Page } from '@playwright/test';
import { facts, gameSeconds, installClock, sayFacts } from './kit';

export * from '@playwright/test';

/** Console errors a spec expects (substring match); set with `allowErrors`. */
const allowed = new WeakMap<Page, string[]>();

/** Let this page log errors containing any of `substrings` without failing the test. */
export function allowErrors(page: Page, ...substrings: string[]): void {
  allowed.set(page, [...(allowed.get(page) ?? []), ...substrings]);
}

/**
 * A thing won is shown as a moment that waits for a press (ui/moment.ts). Most specs are about
 * something else, so by default the page takes each one as soon as it can be taken. A spec about
 * the moments themselves keeps them: `test.use({ takeMoments: false })`; the moment's own dev
 * room (`?scene=moment`) is always left alone.
 */
function takeMomentsScript(): void {
  if (location.search.includes('scene=moment')) return;
  setInterval(() => {
    const go = document.querySelector<HTMLElement>('.hw-moment[data-armed] [data-role="take"]');
    go?.click();
  }, 120);
}

/** Console lines kept per page for a failure's attachment. */
const KEEP = 200;

/** Frames-per-wall of a page since it loaded: the game's speed against real time (0 = none). */
const pace = (page: Page): Promise<number> =>
  page
    .evaluate(() => {
      const c = (window as unknown as { __e2eClock?: { sim: number; t0: number; last: number } })
        .__e2eClock;
      const wall = c ? (c.last - c.t0) / 1000 : 0;
      return c && wall > 1 ? c.sim / wall : 0;
    })
    .catch(() => 0);

export const test = base.extend<{ guards: undefined; takeMoments: boolean }>({
  takeMoments: [true, { option: true }],
  guards: [
    async ({ context, takeMoments }, use, testInfo) => {
      if (takeMoments) await context.addInitScript(takeMomentsScript);
      const problems: string[] = [];
      const consoles = new Map<Page, string[]>();
      await installClock(context);
      const watch = (page: Page) => {
        const lines: string[] = [];
        consoles.set(page, lines);
        const keep = (line: string) => {
          lines.push(line);
          if (lines.length > KEEP) lines.shift();
        };
        const ok = (text: string) => (allowed.get(page) ?? []).some((s) => text.includes(s));
        page.on('console', (msg) => {
          const text = msg.text();
          keep(`${msg.type()}: ${text}`);
          if (msg.type() === 'error' && !ok(text)) problems.push(`console error: ${text}`);
          if (msg.type() === 'warning' && text.startsWith('[layout]')) problems.push(text);
        });
        page.on('pageerror', (err) => {
          keep(`pageerror: ${err.message}`);
          if (!ok(err.message)) problems.push(`page error: ${err.message}`);
        });
        page.on('framenavigated', (frame) => {
          if (frame === page.mainFrame()) keep(`navigated: ${frame.url()}`);
        });
        // A sleep is game time: see the head of this file.
        page.waitForTimeout = (ms: number) => gameSeconds(page, ms / 1000);
      };
      for (const page of context.pages()) watch(page);
      context.on('page', watch);

      await use(undefined);

      const open = context.pages().filter((page) => !page.isClosed());
      for (const page of open) {
        const overflows = await page
          .evaluate(() => {
            const fn = (window as unknown as { __hwOverflows?: () => unknown }).__hwOverflows;
            return fn ? fn() : [];
          })
          .catch(() => []);
        if (Array.isArray(overflows) && overflows.length > 0) {
          problems.push(`layout overflow: ${JSON.stringify(overflows)}`);
        }
      }

      // How fast the game ran (the slowest page that ran one): for the report, pass or fail.
      const speeds = (await Promise.all(open.map(pace))).filter((s) => s > 0);
      if (speeds.length > 0) {
        testInfo.annotations.push({
          type: 'game-speed',
          description: Math.min(...speeds).toFixed(2),
        });
      }

      const failed = testInfo.status !== testInfo.expectedStatus || problems.length > 0;
      if (failed) {
        const where: string[] = [];
        for (const [i, page] of open.entries()) {
          const tag = open.length > 1 ? `-${i + 1}` : '';
          const f = await facts(page);
          where.push(sayFacts(f));
          // Written as files in the test's own folder (test-results/run/<test>/), so they can
          // be read without a report viewer.
          const factsFile = testInfo.outputPath(`facts${tag}.json`);
          await writeFile(factsFile, JSON.stringify(f, null, 2));
          await testInfo.attach(`facts${tag}`, {
            path: factsFile,
            contentType: 'application/json',
          });
          const lines = consoles.get(page) ?? [];
          if (lines.length > 0) {
            const consoleFile = testInfo.outputPath(`console${tag}.txt`);
            await writeFile(consoleFile, lines.join('\n'));
            await testInfo.attach(`console${tag}`, {
              path: consoleFile,
              contentType: 'text/plain',
            });
          }
          const screenFile = testInfo.outputPath(`screen${tag}.png`);
          const png = await page.screenshot({ path: screenFile, timeout: 5000 }).catch(() => null);
          if (png)
            await testInfo.attach(`screen${tag}`, { path: screenFile, contentType: 'image/png' });
        }
        if (where.length > 0) {
          testInfo.annotations.push({ type: 'where', description: where.join('  ||  ') });
        }
      }
      if (problems.length > 0) throw new Error(`Page problems:\n  ${problems.join('\n  ')}`);
    },
    { auto: true },
  ],
});
