import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const check = async (page: Page) => {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
};

test('the owner signs in and pairs a kitchen screen with a code', async ({ page, context }) => {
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
  // Signed out, this browser is like any other device: it needs the code.
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();

  await kitchen.goto('/kitchen');
  await expect(kitchen.getByRole('heading', { name: 'Pair this kitchen screen' })).toBeVisible();
  await check(kitchen);
  await kitchen.getByLabel('Pairing code').fill(code!);
  await kitchen.getByRole('button', { name: 'Pair this screen' }).click();
  await expect(kitchen.getByRole('navigation', { name: 'Kitchen' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('the kitchen and TV open with no code where the owner is signed in', async ({ page }) => {
  await page.goto('/owner');
  await page.getByLabel('Email').fill('owner@example.com');
  await page.getByLabel('Password').fill('sample-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Dashboard' })).toBeVisible();

  await page.goto('/kitchen');
  await expect(page.getByRole('navigation', { name: 'Kitchen' })).toBeVisible();
  await page.goto('/display');
  await expect(page.getByRole('heading', { level: 1, name: 'Order status' })).toBeVisible();
  await expect(page.getByLabel('Pairing code')).toHaveCount(0);

  // Once set up, a screen stays set up, whoever signs out.
  await page.goto('/owner');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.goto('/kitchen');
  await expect(page.getByRole('navigation', { name: 'Kitchen' })).toBeVisible();
});

test('a TV asks to be paired, in its own dark colours', async ({ page }) => {
  await page.goto('/display');
  await expect(page.getByRole('heading', { name: 'Pair this TV screen' })).toBeVisible();
  await page.getByLabel('Pairing code').fill('000000');
  await page.getByRole('button', { name: 'Pair this screen' }).click();
  await expect(page.getByText(/That code is wrong or too old/)).toBeVisible();
  await check(page);
});
