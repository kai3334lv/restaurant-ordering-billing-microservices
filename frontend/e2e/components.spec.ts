import { expect, test } from '@playwright/test';
import { expectAccessible } from './support';

test.use({ baseURL: 'http://localhost:5174' });

test.beforeEach(async ({ page }) => {
  await page.goto('/dev/components');
});

test('components are accessible', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectAccessible(page);
});

test('the pop-up takes focus, closes with Escape and returns focus', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Open pop-up' });
  const dialog = page.getByRole('dialog', { name: 'Sample pop-up' });

  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await expectAccessible(page);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  // It must be able to open again.
  await opener.click();
  await expect(dialog).toBeVisible();
});

test('notifications can be dismissed', async ({ page }) => {
  await page.getByRole('button', { name: 'Show error' }).click();
  await expect(page.getByText('Sample error')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(page.getByText('Sample error')).toBeHidden();
});
