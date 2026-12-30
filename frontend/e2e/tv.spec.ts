import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from './support';

test('the TV screen is dark, uses large type and fits 1080p', async ({ page }) => {
  await page.goto('/display');
  const theme = page.locator('[data-theme="tv"]');

  await expect(theme).toHaveCSS('background-color', 'rgb(24, 27, 23)');
  await expect(theme).toHaveCSS('font-size', '24px');
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
});
