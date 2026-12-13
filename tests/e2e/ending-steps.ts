/**
 * Steps through the ending scene's pages after the choice (ending-r8). The scene runs in
 * phases (`data-phase` on its root: choice, words, home, numbers, thanks); every phase after the
 * choice reads nothing for its first second (`data-settling`), so each step waits for the page
 * to be ready, not for a time.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { action } from './helpers';

export type Answer = 'mend' | 'keep';

/** The pages each answer turns through before the closed book, in order. */
const PAGES: Record<Answer, readonly string[]> = {
  mend: ['words:0', 'words:1', 'home', 'numbers'],
  keep: ['words:0', 'numbers'],
};

/** The ending's root while it shows `phase` (settling or not). */
export const endingPhase = (page: Page, phase: string): Locator =>
  page.locator(`.hw-screen[data-screen="ending"][data-phase="${phase}"]`);

/** Wait until `phase` (and, for the words, page `n`) is up and reading input. */
export async function phaseReady(page: Page, phase: string, n?: number): Promise<Locator> {
  const root = page.locator(
    `.hw-screen[data-screen="ending"][data-phase="${phase}"]:not([data-settling])`,
  );
  await expect(root).toBeVisible();
  if (n !== undefined)
    await expect(root.locator(`.hw-ending-words[data-page="${n}"]`)).toBeVisible();
  return root;
}

/** After an answer was pressed: turn its pages up to the closed book ("The end"). */
export async function turnToTheEnd(page: Page, answer: Answer): Promise<Locator> {
  for (const step of PAGES[answer]) {
    const [phase, n] = step.split(':');
    await phaseReady(page, phase as string, n === undefined ? undefined : Number(n));
    await action(page, 'ending-next').click();
  }
  return phaseReady(page, 'thanks');
}

/** After an answer was pressed: read the whole finale and put the book down (home again). */
export async function readFinale(page: Page, answer: Answer): Promise<void> {
  await turnToTheEnd(page, answer);
  await action(page, 'ending-tend').click();
  await expect(page.locator('.hw-screen[data-screen="ending"]')).toHaveCount(0);
}
