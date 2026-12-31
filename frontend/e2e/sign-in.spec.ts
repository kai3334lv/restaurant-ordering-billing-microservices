import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll, textedCode } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

test('a customer signs in once, gets 5% off and stays signed in', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  await page.setViewportSize({ width: 320, height: 640 });

  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await expect(page.getByText('₹220.50')).toBeVisible();
  await page.getByRole('link', { name: 'Sign in' }).click();

  await page.getByRole('textbox', { name: 'Mobile number' }).fill('98765 43210');
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByRole('textbox', { name: /Code sent to/ }).fill(await textedCode(page));
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Check code' }).click();
  await page.getByRole('button', { name: 'Use this sample Google account' }).click();
  await expect(page.getByText(/You are signed in/)).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);

  // ₹210 less 5%, plus 5% sample tax.
  await page.getByRole('link', { name: 'Go to your cart' }).click();
  await expect(page.getByText('₹209.48')).toBeVisible();
  await expect(page.getByText('5% sign-in discount')).toBeVisible();

  // Opening the site again, as after closing the browser, is still signed in.
  await page.goto('/t/demo');
  await expect(page.getByText(/Signed in: 5% off, 3 of 3 left/)).toBeVisible();
  expect(errors).toEqual([]);
});
