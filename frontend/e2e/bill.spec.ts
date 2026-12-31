import { expect, test, type Page } from '@playwright/test';
import { scanQr } from '../src/test/scanQr';
import { expectAccessible, expectNoSidewaysScroll, readTheScreen } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const check = async (page: Page) => {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
};

async function orderAndOpenBill(page: Page) {
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await readTheScreen(page);
  await page.getByRole('link', { name: 'View bill and pay' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your bill' })).toBeVisible();
}

/** A button among the test controls, which imitate the payment provider and the staff. */
async function control(page: Page, button: string) {
  await page.getByText('Test controls').click();
  await page.getByRole('button', { name: button }).click();
  await page.getByText('Test controls').click();
}

test('a customer pays in cash and gets a receipt', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  await orderAndOpenBill(page);
  await check(page);

  await page.getByRole('radio', { name: 'Cash at the counter' }).check();
  await page.getByRole('button', { name: 'Pay ₹220.50' }).dblclick();
  await expect(page.getByText(/at the counter\. A member of staff/)).toBeVisible();
  await check(page);

  await control(page, 'Payment: confirm it');
  await expect(page.getByRole('heading', { level: 1, name: 'Receipt' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Receipt' })).toContainText('R-101');
  await check(page);

  // The receipt is still there after a reload, and is listed with this visit's orders.
  await page.reload();
  await expect(page.getByRole('region', { name: 'Receipt' })).toBeVisible();
  await page.getByRole('link', { name: 'All orders and bills' }).click();
  await expect(page.getByRole('region', { name: 'Bills' })).toContainText('Paid');
  await check(page);
  expect(errors).toEqual([]);
});

test('a failed UPI payment can be tried again, or stopped', async ({ page }) => {
  await orderAndOpenBill(page);
  await page.getByRole('button', { name: 'Pay ₹220.50' }).click();
  await expect(page.getByRole('link', { name: 'Open your UPI app' })).toBeVisible();
  // Read the QR code as a camera would.
  const code = page.getByRole('img', { name: 'UPI QR code to pay ₹220.50' });
  const path = await code.locator('path').getAttribute('d');
  expect(scanQr((await code.getAttribute('viewBox'))!, path!)).toBe('upi://sample-not-a-payment');
  await check(page);
  await readTheScreen(page);

  await control(page, 'Payment: make it fail');
  await expect(page.getByText(/did not go through/)).toBeVisible();
  await page.getByRole('button', { name: 'Pay ₹220.50' }).click();

  await page.getByRole('button', { name: 'Choose another way to pay' }).click();
  await check(page);
  await page.getByRole('button', { name: 'Yes, stop it' }).click();
  await expect(page.getByText(/You stopped the last payment/)).toBeVisible();
  await check(page);
});
