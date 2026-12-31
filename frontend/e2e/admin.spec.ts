import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const check = async (page: Page) => {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
};

test('the administrator adds a restaurant and switches one off', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 320, height: 640 });

  await page.goto('/admin');
  await page.getByLabel('Email').fill('admin@example.com');
  await page.getByLabel('Password').fill('sample-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('textbox', { name: 'Restaurant name' }).fill('Spice Route');
  await page.getByRole('textbox', { name: 'Owner’s email' }).fill('asha@example.com');
  await page.getByRole('button', { name: 'Add restaurant' }).click();
  await expect(page.getByRole('heading', { name: 'Restaurants (2)' })).toBeVisible();
  await check(page);

  // The first one is the sample restaurant, which has the tables and the menu.
  await page.getByRole('switch').first().click();
  await check(page);
  await page.getByRole('button', { name: 'Switch off' }).click();
  await expect(page.getByText('Switched off')).toBeVisible();

  await page.goto('/t/demo');
  await expect(page.getByRole('heading', { name: 'Ordering is not available here' })).toBeVisible();
  await check(page);
  expect(errors).toEqual([]);
});
