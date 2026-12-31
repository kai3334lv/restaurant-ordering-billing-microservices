import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll, readTheScreen } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const check = async (page: Page) => {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
};

test('a customer chooses a dish, orders it and gets a confirmation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  await page.goto('/t/demo');
  await page.getByRole('switch', { name: 'Non-veg dishes' }).click();
  await page.getByRole('link', { name: 'Chicken Biryani' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Chicken Biryani' })).toBeVisible();
  await check(page);

  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Choose a portion.')).toBeVisible();
  await check(page);
  await page.getByRole('radio', { name: /Large/ }).check();
  await page.getByRole('radio', { name: 'Hot' }).check();
  await page.getByRole('button', { name: 'Add to cart' }).click();

  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await expect(page.getByText('₹388.50')).toBeVisible();
  await check(page);

  // The cart is still there after the page is reloaded.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Chicken Biryani' })).toBeVisible();

  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await expect(page.getByRole('button', { name: 'Place order' })).toBeEnabled();
  await check(page);
  await page.getByRole('button', { name: 'Place order' }).dblclick();

  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();
  await check(page);
  await page.reload();
  await expect(page.getByText('Waiting for the restaurant to accept')).toBeVisible();

  // Going back must not return to a checkout that would order again.
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Place order' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('placing an order plays the chime', async ({ page, browserName }) => {
  // The Windows build of Safari's engine has no sound at all. Try this one on a real iPhone.
  test.skip(browserName === 'webkit', 'No Web Audio in this test browser');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Counts the notes this browser is asked to play; a test cannot listen to them.
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      document.documentElement.dataset.notes = String(
        Number(document.documentElement.dataset.notes ?? 0) + 1,
      );
      start.call(this, when);
    };
  });
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-notes');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-notes', '6');
  expect(errors).toEqual([]);
});

test('a price changed while ordering has to be confirmed', async ({ page }) => {
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await expect(page.getByRole('button', { name: 'Place order' })).toBeEnabled();

  await page.getByText('Test controls').click();
  await page.getByRole('button', { name: 'Raise prices by ₹10' }).click();

  // The change is announced, so the customer is told before tapping.
  await expect(page.getByRole('alert')).toContainText('Prices have changed');
  await expect(page.getByText('₹231.00').first()).toBeVisible();
  await check(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();
});

test('double taps add one dish and do not leave the bill', async ({ page }) => {
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).dblclick();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).dblclick();
  await readTheScreen(page);
  await page.getByRole('link', { name: 'View bill and pay' }).click();

  await page.getByRole('radio', { name: 'Cash at the counter' }).check();
  await page.getByRole('button', { name: 'Pay ₹220.50' }).dblclick();
  // Long enough for a second tap to have taken the customer somewhere else.
  await page.waitForTimeout(1000);
  await expect(page.getByRole('heading', { level: 1, name: 'Your bill' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
