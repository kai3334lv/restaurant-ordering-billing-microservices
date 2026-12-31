import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

test('a customer scans, browses and searches the menu', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  await page.goto('/t/demo');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Sample Kitchen' }),
  ).toBeVisible();
  await expect(page.getByText('Table T04')).toBeVisible();
  await expect(page.getByText(/Sample data/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Starters' })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Biryani' }).click();
  await expect(page.getByRole('heading', { name: 'Vegetable Biryani' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Paneer Tikka' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Chicken Biryani' })).toHaveCount(0);

  await page.getByRole('searchbox', { name: 'Search the menu' }).fill('sushi');
  await expect(page.getByRole('heading', { name: 'No dishes match' })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
  expect(errors).toEqual([]);
});

test('dishes sit two to a row and the switch moves to non-veg with a swipe', async ({ page }) => {
  await page.goto('/t/demo');

  const desserts = page.getByRole('region', { name: 'Desserts' }).getByRole('listitem');
  const [first, second] = [
    await desserts.nth(0).boundingBox(),
    await desserts.nth(1).boundingBox(),
  ];
  expect(second!.y).toBe(first!.y);
  expect(second!.x).toBeGreaterThan(first!.x);

  const nonVeg = page.getByRole('switch', { name: 'Non-veg dishes' });
  await expect(nonVeg).not.toBeChecked();
  const box = (await nonVeg.boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();

  await expect(nonVeg).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Chicken Biryani' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Paneer Tikka' })).toHaveCount(0);
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
});

test('an unknown QR code is explained', async ({ page }) => {
  await page.goto('/t/not-a-code');
  await expect(page.getByRole('heading', { name: 'This QR code does not work' })).toBeVisible();
  await expectAccessible(page);
});
