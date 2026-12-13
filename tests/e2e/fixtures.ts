/**
 * The e2e `test`: Playwright's, plus automatic guards. A test fails when any page in its context
 * logs a console error, throws an uncaught error, or ends with a layout overflow (a widget
 * larger than its region, asked through `window.__hwOverflows`, present in every build).
 * Specs import `test` and `expect` from this file instead of '@playwright/test'.
 */
import { test as base, type Page } from '@playwright/test';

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

export const test = base.extend<{ guards: undefined; takeMoments: boolean }>({
  takeMoments: [true, { option: true }],
  guards: [
    async ({ context, takeMoments }, use) => {
      if (takeMoments) await context.addInitScript(takeMomentsScript);
      const problems: string[] = [];
      const watch = (page: Page) => {
        const ok = (text: string) => (allowed.get(page) ?? []).some((s) => text.includes(s));
        page.on('console', (msg) => {
          const text = msg.text();
          if (msg.type() === 'error' && !ok(text)) problems.push(`console error: ${text}`);
          if (msg.type() === 'warning' && text.startsWith('[layout]')) problems.push(text);
        });
        page.on('pageerror', (err) => {
          if (!ok(err.message)) problems.push(`page error: ${err.message}`);
        });
      };
      for (const page of context.pages()) watch(page);
      context.on('page', watch);

      await use(undefined);

      for (const page of context.pages()) {
        if (page.isClosed()) continue;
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
      if (problems.length > 0) throw new Error(`Page problems:\n  ${problems.join('\n  ')}`);
    },
    { auto: true },
  ],
});
