import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const check = async (page: Page) => {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
};

test('the owner adds a dish with a photo and customers see it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  await page.goto('/owner?tab=Menu');
  await expect(page.getByRole('button', { name: 'Add a dish' })).toBeVisible();
  await check(page);
  await page.getByRole('button', { name: 'Add a dish' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Masala Dosa');
  await page.getByRole('textbox', { name: 'Price in rupees' }).fill('120');
  // A picture of the page itself stands in for a photo from the owner's phone.
  await page.getByLabel('Photo (optional)').setInputFiles({
    name: 'dosa.png',
    mimeType: 'image/png',
    buffer: await page.screenshot(),
  });
  await expect(page.getByRole('img', { name: 'Chosen for this dish' })).toBeVisible();
  await check(page);
  await page.getByRole('button', { name: 'Save dish' }).click();
  await expect(page.getByText('Masala Dosa')).toBeVisible();

  await page.getByRole('switch', { name: 'Gulab Jamun on today’s menu' }).click();
  await expect(page.getByText(/Not on today/)).toBeVisible();

  await page.goto('/t/demo');
  await expect(page.getByRole('heading', { name: 'Masala Dosa' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gulab Jamun' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('every part of the dashboard fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  // One order, so that the order and money lists have a row to fit.
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();

  await page.goto('/owner');
  await expect(page.getByText(/Table T04/)).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Dashboard' });
  // Each tab, with something that shows only once its list has arrived.
  const loaded = {
    Orders: page.getByRole('button', { name: 'Hurry Up order 101' }),
    Menu: page.getByRole('button', { name: 'Add a dish' }),
    Tables: page.getByRole('button', { name: 'Remove table T04' }),
    Money: page.getByText('Still to collect'),
    Settings: page.getByRole('button', { name: 'Add staff member' }),
  };
  for (const [name, content] of Object.entries(loaded)) {
    await tabs.getByRole('button', { name }).click();
    await expect(content).toBeVisible();
    await check(page);
  }
});
