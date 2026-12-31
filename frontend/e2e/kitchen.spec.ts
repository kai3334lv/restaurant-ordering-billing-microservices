import { expect, test } from '@playwright/test';
import {
  expectAccessible,
  expectNoSidewaysScroll,
  readTheScreen,
  signInStaff,
  staffConfirms,
} from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

test('the kitchen gets an order and the customer watches it move', async ({ page, context }) => {
  const errors: string[] = [];
  const kitchen = await context.newPage();
  for (const tab of [page, kitchen]) {
    tab.on('pageerror', (error) => errors.push(error.message));
    tab.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });
  }

  await signInStaff(kitchen);
  await kitchen.goto('/kitchen');
  await expect(kitchen.getByRole('heading', { name: 'New (0)' })).toBeVisible();

  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();

  // The first order of a visit: nothing reaches the kitchen until a member of staff confirms it.
  await expect(page.getByRole('status').filter({ hasText: 'our staff to confirm' })).toBeVisible();
  await expect(kitchen.getByRole('heading', { name: 'New (0)' })).toBeVisible();
  const staff = await context.newPage();
  await staff.goto('/owner');
  await expect(staff.getByRole('button', { name: 'Confirm order 101' })).toBeVisible();
  await expectAccessible(staff);
  await staff.getByRole('button', { name: 'Confirm order 101' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'the kitchen to accept' })).toBeVisible();
  await staff.close();

  // It arrives in the other tab by itself, without a price.
  await expect(kitchen.getByRole('button', { name: 'Accept order 101' })).toBeVisible();
  // The sample data banner above has a "Raise prices by ₹10" button, so look at the screen itself.
  await expect(kitchen.getByRole('main')).not.toContainText('₹');
  await expectNoSidewaysScroll(kitchen);
  await expectAccessible(kitchen);

  await kitchen.getByRole('button', { name: 'Accept order 101' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Accepted' })).toBeVisible();
  await readTheScreen(kitchen);
  await kitchen.getByRole('button', { name: 'Start cooking, order 101' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Being prepared' })).toBeVisible();
  await expectNoSidewaysScroll(kitchen);
  await expectAccessible(kitchen);

  await kitchen.getByRole('button', { name: 'Cancel order 101' }).click();
  await expectAccessible(kitchen);
  await kitchen.getByRole('button', { name: 'Keep the order' }).click();

  await kitchen.getByRole('button', { name: 'Dishes' }).click();
  await kitchen.getByRole('switch', { name: 'Dal Makhani is available' }).click();
  await expect(kitchen.getByRole('switch', { name: 'Dal Makhani is available' })).not.toBeChecked();
  await expectNoSidewaysScroll(kitchen);
  await expectAccessible(kitchen);
  await page.goto('/t/demo/dish/dal-makhani');
  await expect(page.getByText('Sold out')).toBeVisible();

  expect(errors).toEqual([]);
});

test('the kitchen fits the smallest phones', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 640 });
  await signInStaff(page);
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();
  await staffConfirms(page);

  await page.goto('/kitchen');
  await expect(page.getByRole('button', { name: 'Accept order 101' })).toBeVisible();
  await expectNoSidewaysScroll(page);
});
