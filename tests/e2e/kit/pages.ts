/**
 * Getting past whatever page or moment is up, the way a player does: read it, wait until it
 * takes a press, press its one main button. No page is known by name here, so a new page, a
 * new moment or a renamed button needs no edit: a page with one enabled button is answered
 * with that button; a page with several needs the caller to say which (`choose`).
 */
import type { Page } from '@playwright/test';
import { type Facts, facts, type Offer, type OpenPage, sayFacts } from './facts';
import { until } from './wait';

/** Which button to press on a page with more than one. Return null to leave the page alone. */
export type Choose = (page: OpenPage, f: Facts) => Offer | null;

/** Buttons that only go back or away: never the "main" one when another is offered. */
const AWAY = /^(close|back|cancel|skip|no|stay|not-now)\b/i;

/** The button a stranger would press: the marked one, else the only one, else the only one that is not "away". */
export function mainOffer(p: OpenPage): Offer | null {
  const live = p.offers.filter((o) => o.enabled);
  if (live.length === 0) return null;
  const marked = live.filter((o) => o.primary);
  if (marked.length === 1) return marked[0] as Offer;
  if (live.length === 1) return live[0] as Offer;
  const on = live.filter((o) => !AWAY.test(o.action || o.text));
  return on.length === 1 ? (on[0] as Offer) : null;
}

async function click(page: Page, o: Offer): Promise<void> {
  const target = o.action
    ? page.locator(`[data-action="${o.action}"]:visible`).last()
    : page.getByRole('button', { name: o.text, exact: true }).last();
  await target.click();
}

/**
 * Answer the page on top, once. Returns what was pressed, or null when no page is up.
 * Fails, saying what the page offered, when it cannot tell which button to press.
 */
export async function answerPage(page: Page, choose?: Choose): Promise<Offer | null> {
  let f = await facts(page);
  if (!f.page) return null;
  const kind = f.page.kind;
  await until(page, `the ${kind} page to take a press`, async () => {
    f = await facts(page);
    return !f.page || f.page.kind !== kind || !f.page.settling;
  });
  if (!f.page || f.page.kind !== kind) return null;
  const pick = choose?.(f.page, f) ?? mainOffer(f.page);
  if (!pick) {
    const offered = f.page.offers.map((o) => `${o.action || o.text}${o.enabled ? '' : ' (off)'}`);
    throw new Error(
      `the ${kind} page ("${f.page.title}") has no one button to press: it offers ` +
        `[${offered.join(', ')}]. Say which with \`choose\`.\n  now: ${sayFacts(f)}`,
    );
  }
  const sig = (x: Facts): string =>
    `${x.screen}|${x.pages.length}|${x.page?.kind}|${x.page?.title}|${x.data.page ?? ''}|${x.data.phase ?? ''}`;
  const was = sig(f);
  await click(page, pick);
  await until(page, `the ${kind} page to answer "${pick.action || pick.text}"`, async () => {
    return sig(await facts(page)) !== was;
  });
  return pick;
}

/**
 * Answer pages until none is up (or `stop` says the screen is where the caller wants it).
 * Returns what was pressed, in order. At most `most` pages: a page that opens itself again
 * forever is a failure with the list of what was pressed.
 */
export async function answerPages(
  page: Page,
  opts: { choose?: Choose; stop?: (f: Facts) => boolean; most?: number } = {},
): Promise<string[]> {
  const pressed: string[] = [];
  const most = opts.most ?? 40;
  for (let i = 0; i < most; i++) {
    const f = await facts(page);
    if (opts.stop?.(f) || !f.page) return pressed;
    const o = await answerPage(page, opts.choose);
    if (o) pressed.push(o.action || o.text);
  }
  throw new Error(`still on a page after ${most} answers: ${pressed.join(' > ')}`);
}
