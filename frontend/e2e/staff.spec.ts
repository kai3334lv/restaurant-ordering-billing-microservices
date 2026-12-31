import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const check = async (page: Page) => {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
};

test('the owner signs in, pairs a kitchen screen and can take it away', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  const kitchen = await context.newPage();
  for (const tab of [page, kitchen]) {
    await tab.setViewportSize({ width: 320, height: 640 });
    tab.on('pageerror', (error) => errors.push(error.message));
    tab.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });
  }

  await page.goto('/owner?tab=Settings');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Dashboard' })).toHaveCount(0);
  await check(page);
  await page.getByLabel('Email').fill('owner@example.com');
  await page.getByLabel('Password').fill('sample-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Add a kitchen screen' }).click();
  const code = await page.getByText(/^\d{6}$/).textContent();
  await check(page);

  await kitchen.goto('/kitchen');
  await expect(kitchen.getByRole('heading', { name: 'Pair this kitchen screen' })).toBeVisible();
  await check(kitchen);
  await kitchen.getByLabel('Pairing code').fill(code!);
  await kitchen.getByRole('button', { name: 'Pair this screen' }).click();
  await expect(kitchen.getByRole('navigation', { name: 'Kitchen' })).toBeVisible();

  // The owner's list catches up, and removing the screen closes it again.
  await page.reload();
  await page.getByRole('button', { name: 'Remove Kitchen screen 1' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(kitchen.getByRole('heading', { name: 'Pair this kitchen screen' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a TV asks to be paired, in its own dark colours', async ({ page }) => {
  await page.goto('/display');
  await expect(page.getByRole('heading', { name: 'Pair this TV screen' })).toBeVisible();
  await page.getByLabel('Pairing code').fill('000000');
  await page.getByRole('button', { name: 'Pair this screen' }).click();
  await expect(page.getByText(/That code is wrong or too old/)).toBeVisible();
  await check(page);
});
