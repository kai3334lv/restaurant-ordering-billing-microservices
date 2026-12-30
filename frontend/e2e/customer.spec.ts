import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from './support';

test('the customer screen fits a phone', async ({ page }) => {
  await page.goto('/t/example');

  await expect(page.getByRole('heading', { level: 1, name: 'Menu' })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
});
