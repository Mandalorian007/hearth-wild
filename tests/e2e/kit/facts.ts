/**
 * What the screen says, read the way a stranger reads it: which place is up, the facts its
 * root publishes (`data-*`), the prompt and the objective chip, any open page with its buttons,
 * toasts. One call, one round trip. The fixture attaches this to every failed test; the
 * whole-story walker decides its next move from it.
 *
 * Nothing here knows a scene by name: a new page, moment or fact shows up without an edit.
 */
import type { Page } from '@playwright/test';
import { type Clock, gameClock } from './clock';

/** Something the screen offers to press. */
export interface Offer {
  /** Its `data-action`, or '' for a plain button. */
  action: string;
  /** Its words, as shown. */
  text: string;
  enabled: boolean;
  /** Marked as the page's main answer (`data-primary`, `.tc-primary`, or the focused one). */
  primary: boolean;
}

export interface OpenPage {
  /** What kind of page: the panel's `hw-*` class, a moment, or the story reader. */
  kind: string;
  title: string;
  /** True while it still ignores presses (`data-settling`, an unarmed moment, a press guard). */
  settling: boolean;
  offers: Offer[];
}

export interface Facts {
  url: string;
  /** The place on top: title, story, hearth, map, expedition, befriend, ending, … or 'none'. */
  screen: string;
  /** Every `data-*` on that place's root. */
  data: Record<string, string>;
  /** The page on top of the place, if any (the last opened). */
  page: OpenPage | null;
  /** Every open page, oldest first. */
  pages: OpenPage[];
  /** The prompt's words ("Hold E: pick"), or ''. */
  prompt: string;
  /** The objective chip's words, or ''. */
  objective: string;
  toasts: string[];
  /** Buttons on the place itself (not in a page). */
  offers: Offer[];
  /** What holds keyboard focus. */
  focus: string;
  clock: Clock;
}

type RawFacts = Omit<Facts, 'clock'>;

/** Read the screen. Never throws: a page mid-load reads as `screen: 'none'`. */
export async function facts(page: Page): Promise<Facts> {
  const clock = await gameClock(page);
  const raw = await page
    .evaluate((): RawFacts => {
      const shown = (el: Element): boolean => {
        const h = el as HTMLElement;
        if (h.hidden || h.closest('[hidden]')) return false;
        const r = h.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        const cs = getComputedStyle(h);
        return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
      };
      const words = (el: Element | null, max = 140): string =>
        (el?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
      const offer = (el: Element): Offer => {
        const b = el as HTMLButtonElement;
        return {
          action: b.dataset.action ?? '',
          text: words(b, 60),
          enabled: !b.disabled && b.getAttribute('aria-disabled') !== 'true',
          primary:
            b.hasAttribute('data-primary') ||
            b.classList.contains('tc-primary') ||
            b.classList.contains('hw-primary') ||
            document.activeElement === b,
        };
      };
      const offersIn = (root: ParentNode, not?: string): Offer[] =>
        [...root.querySelectorAll('button, [data-action]')]
          .filter((el) => shown(el) && !(not && el.closest(not)))
          .slice(0, 24)
          .map(offer);
      const kindOf = (el: Element): string =>
        [...el.classList].find((c) => c.startsWith('hw-') && c !== 'hw-screen') ??
        el.className.toString().split(' ')[0] ??
        '';

      const screens = [...document.querySelectorAll<HTMLElement>('.hw-screen')].filter(shown);
      const top = screens[screens.length - 1] ?? null;
      const data: Record<string, string> = {};
      if (top) for (const [k, v] of Object.entries(top.dataset)) data[k] = v ?? '';

      const pages: OpenPage[] = [];
      for (const el of document.querySelectorAll('.tc-panel')) {
        if (!shown(el)) continue;
        pages.push({
          kind: kindOf(el),
          title: words(el.querySelector('h1, h2, h3, [data-role="headline"], .tc-panel-title'), 80),
          settling:
            el.hasAttribute('data-settling') ||
            el.querySelector('[data-settling]') !== null ||
            el.hasAttribute('data-guard'),
          offers: offersIn(el),
        });
      }
      for (const el of document.querySelectorAll('[data-hw-moment], .hw-moment')) {
        if (!shown(el) || el.closest('.tc-panel')) continue;
        const h = el as HTMLElement;
        pages.push({
          kind: `moment${h.dataset.state ? `:${h.dataset.state}` : ''}`,
          title: words(el.querySelector('.hw-moment-title, h1, h2'), 80) || words(el, 80),
          settling: h.dataset.armed !== undefined && h.dataset.armed !== 'true',
          offers: offersIn(el),
        });
      }
      const name = top?.dataset.screen ?? 'none';
      if (top && (name === 'story' || name === 'ending')) {
        pages.push({
          kind: name,
          title: data.chapter ?? data.phase ?? '',
          settling: top.hasAttribute('data-settling'),
          offers: offersIn(top),
        });
      }

      const firstShown = (sel: string): string => {
        for (const el of document.querySelectorAll(sel)) if (shown(el)) return words(el);
        return '';
      };
      const active = document.activeElement as HTMLElement | null;
      return {
        url: location.href,
        screen: name,
        data,
        page: pages[pages.length - 1] ?? null,
        pages,
        prompt: firstShown('.hw-hearth-prompt, .hw-prompt, .hwx-prompt, [class*="prompt"]'),
        objective: firstShown('.hw-objective, [class*="objective"]'),
        toasts: [...document.querySelectorAll('.tc-toast')].filter(shown).map((el) => words(el)),
        offers: top ? offersIn(top, '.tc-panel, [data-hw-moment], .hw-moment') : [],
        focus: active
          ? `${active.tagName.toLowerCase()}${active.dataset.action ? `[${active.dataset.action}]` : ''}`
          : '',
      };
    })
    .catch(
      (): RawFacts => ({
        url: page.isClosed() ? '(closed)' : page.url(),
        screen: 'none',
        data: {},
        page: null,
        pages: [],
        prompt: '',
        objective: '',
        toasts: [],
        offers: [],
        focus: '',
      }),
    );
  return { ...raw, clock };
}

/** The facts worth a line, in the order a reader wants them. */
const LEAD = ['step', 'prompt', 'status', 'stage', 'destination', 'phase', 'mood', 'chapter'];

/** One line for a person: where the game stood. */
export function sayFacts(f: Facts): string {
  const bits: string[] = [f.screen];
  for (const k of LEAD) if (f.data[k]) bits.push(`${k}=${f.data[k]}`);
  for (const k of ['hero', 'goal', 'tx', 'ty', 'flame', 'hollows', 'placing'])
    if (f.data[k]) bits.push(`${k}=${f.data[k]}`);
  if (f.page) {
    const b = f.page.offers.map((o) => o.action || o.text).slice(0, 4);
    bits.push(
      `page ${f.page.kind}${f.page.settling ? ' (settling)' : ''}${b.length ? ` [${b.join(', ')}]` : ''}`,
    );
  }
  if (f.prompt) bits.push(`prompt "${f.prompt}"`);
  if (f.objective) bits.push(`chip "${f.objective}"`);
  if (f.toasts.length) bits.push(`toast "${f.toasts[f.toasts.length - 1]}"`);
  return bits.join(' · ');
}
