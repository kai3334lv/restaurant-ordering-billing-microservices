import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll, readTheScreen } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const check = async (page: Page) => {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
};

async function placeOrder(page: Page) {
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();
  await readTheScreen(page);
}

/** A button among the test controls, which imitate the kitchen. */
async function kitchen(page: Page, button: RegExp) {
  await page.getByText('Test controls').click();
  await page.getByRole('button', { name: button }).click();
  await page.getByText('Test controls').click();
}

test('a customer watches an order move along and finds it again from the menu', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  await placeOrder(page);
  const progress = page.getByRole('list', { name: 'Order progress' });

  await expect(page.getByText(/This is the first order of your visit/)).toBeVisible();
  await check(page);
  await kitchen(page, /confirm the waiting order/);
  await expect(page.getByText(/This is the first order of your visit/)).toHaveCount(0);
  await kitchen(page, /move latest order/);
  await expect(progress.locator('[aria-current="step"]')).toContainText('Accepted');
  await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0);
  await kitchen(page, /move latest order/);
  await expect(progress.locator('[aria-current="step"]')).toContainText('Preparing');
  await check(page);

  await page.getByRole('link', { name: 'Back to the menu' }).click();
  await expect(page.getByRole('region', { name: 'Your orders' })).toContainText('Being prepared');
  await check(page);
  await page.getByRole('link', { name: 'Track order 101' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a customer cancels before the kitchen accepts', async ({ page }) => {
  await placeOrder(page);

  await page.getByRole('button', { name: 'Cancel order' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await check(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Cancel order' }).click();
  await dialog.getByRole('button', { name: 'Yes, cancel it' }).click();

  await expect(page.getByRole('status').filter({ hasText: 'Cancelled' })).toBeVisible();
  await expect(dialog).toBeHidden();
  await check(page);
});
