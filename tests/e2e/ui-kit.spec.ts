import { expect, test } from './fixtures';
import { boot, DEV_URL, panel, screen } from './helpers';

const WIDGETS = [
  'chip',
  'note',
  'button',
  'keyGlyph',
  'promptChip',
  'objectiveChip',
  'meter',
  'toast',
  'panel',
];

test.describe('?scene=ui', () => {
  test('shows every widget of the kit', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=ui`);
    const kit = screen(page, 'kit');
    await expect(kit).toBeVisible();
    for (const name of WIDGETS) await expect(kit.locator(`[data-kit="${name}"]`)).toBeVisible();
    await expect(kit.locator('.hw-meter')).toHaveCount(4);
    await expect(kit.locator('.hw-objective[data-done]')).toHaveCount(1);
  });

  test('glyphs show keys for the keyboard', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=ui`);
    const prompt = screen(page, 'kit').locator('.hw-prompt').first();
    await page.keyboard.press('ArrowDown');
    await expect(prompt.locator('.hw-key[data-for="keys"]')).toBeVisible();
    await expect(prompt.locator('.hw-key[data-for="keys"]')).toHaveText('E');
    await expect(prompt.locator('.hw-key[data-for="pad"]')).toBeHidden();
  });

  test('toasts and panels open from the kit page', async ({ page }) => {
    await boot(page, `${DEV_URL}?scene=ui`);
    const kit = screen(page, 'kit');
    await kit.getByRole('button', { name: 'Success' }).click();
    await expect(page.locator('.tc-toast[data-tone="success"]')).toContainText('came home');
    await kit.getByRole('button', { name: 'Confirm' }).click();
    const confirm = panel(page, 'hw-confirm');
    await expect(confirm.getByRole('button', { name: 'Leave it' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(confirm).toHaveCount(0);
  });
});
