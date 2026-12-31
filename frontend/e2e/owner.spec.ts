import { expect, test, type Locator, type Page } from '@playwright/test';
import { scanQr } from '../src/test/scanQr';
import { expectAccessible, expectNoSidewaysScroll, signInStaff } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const check = async (page: Page) => {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
};

test('the owner adds a dish and customers see it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  await signInStaff(page);
  await page.goto('/owner?tab=Menu');
  await expect(page.getByRole('button', { name: 'Add a dish' })).toBeVisible();
  await check(page);
  await page.getByRole('button', { name: 'Add a dish' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Masala Dosa');
  await page.getByRole('textbox', { name: 'Price in rupees' }).fill('120');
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

/** Reads a QR code on the page the way a camera would. */
async function scan(code: Locator) {
  const path = await code.locator('path').getAttribute('d');
  return scanQr((await code.getAttribute('viewBox'))!, path!)!;
}

test('each table has a QR code to print, until the table is removed', async ({ page }) => {
  // The browser's own print box cannot be driven, so only what would be printed is checked.
  await page.addInitScript(() => (window.print = () => {}));
  await signInStaff(page);
  await page.goto('/owner?tab=Tables');
  await page.getByRole('textbox', { name: 'New table name' }).fill('Garden 2');
  await page.getByRole('button', { name: 'Add table' }).click();
  const address = await scan(page.getByRole('img', { name: 'QR code for table Garden 2' }));
  await check(page);

  await page.goto(address);
  await expect(page.getByText('Table Garden 2')).toBeVisible();

  await page.goto('/owner?tab=Tables');
  await page.getByRole('button', { name: 'Print all QR codes' }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('img', { name: /^Printed QR code/ })).toHaveCount(9);
  await expect(page.getByRole('heading', { name: 'Owner dashboard' })).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('button', { name: 'Remove table Garden 2' }).click();
  await page.getByRole('button', { name: 'Remove table', exact: true }).click();
  await expect(page.getByRole('img', { name: 'QR code for table Garden 2' })).toHaveCount(0);
  await page.goto(address);
  await expect(page.getByRole('heading', { name: 'This QR code does not work' })).toBeVisible();
});

test('the owner holds up a UPI QR code and sees when the bill is paid', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signInStaff(page);
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();

  await page.goto('/owner?tab=Money');
  await page.getByRole('button', { name: 'Show UPI QR for table T04, ₹220.50' }).click();
  const code = page.getByRole('img', { name: 'UPI QR code to pay ₹220.50' });
  expect(await scan(code)).toBe('upi://sample-not-a-payment');
  await check(page);

  // The payment is confirmed elsewhere: the code gives way to "paid" without a tap.
  const other = await context.newPage();
  await other.goto('/t/demo');
  await other.getByText('Test controls').click();
  await other.getByRole('button', { name: 'Payment: confirm it' }).click();
  await expect(page.getByText('This bill is paid.')).toBeVisible({ timeout: 15_000 });
  await expect(code).toHaveCount(0);
});

test('the owner gives back part of a bill on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signInStaff(page);
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();

  await page.goto('/owner?tab=Money');
  await page.getByRole('button', { name: 'Mark as paid: table T04, ₹220.50' }).click();
  await page.getByRole('button', { name: 'Mark as paid', exact: true }).click();
  await page.getByRole('button', { name: 'Refund table T04, ₹220.50' }).click();
  await check(page);

  await page.getByRole('textbox', { name: 'Amount in rupees' }).fill('20.50');
  await page.getByRole('textbox', { name: 'Reason' }).fill('Cold food');
  await page.getByRole('button', { name: 'Refund ₹20.50' }).click();
  await expect(page.getByText('Refunded ₹20.50: Cold food')).toBeVisible();
  await expect(page.getByText('Partly refunded')).toBeVisible();
  await check(page);
});

test('the sales report shows each day on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signInStaff(page);
  await page.getByText('Test controls').click();
  await page.getByRole('button', { name: 'Sales: add earlier days' }).click();
  await page.goto('/owner?tab=Sales');
  const days = page.getByRole('list', { name: 'Sales by day' }).getByRole('listitem');
  await expect(days).toHaveCount(7);
  await expect(days.first()).toContainText('Nothing sold');
  await expect(days.nth(1)).toContainText('Yesterday');
  await check(page);
});

test('the dashboard rings twice for an order to accept', async ({ page, context, browserName }) => {
  // The Windows build of Safari's engine has no sound at all. Try this one on a real iPhone.
  test.skip(browserName === 'webkit', 'No Web Audio in this test browser');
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

  // Signed in by tapping, as a person would: that tap is what lets the page make sound.
  await page.goto('/owner');
  await page.getByLabel('Email').fill('owner@example.com');
  await page.getByLabel('Password').fill('sample-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: /Sound on/ })).toBeVisible();
  await expect(page.getByText('No open orders')).toBeVisible();

  const table = await context.newPage();
  await table.goto('/t/demo/dish/dal-makhani');
  await table.getByRole('button', { name: 'Add to cart' }).click();
  await table.getByRole('link', { name: 'View cart · 1 item' }).click();
  await table.getByRole('link', { name: 'Go to checkout' }).click();
  await table.getByRole('button', { name: 'Place order' }).click();
  await expect(table.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();

  // Two chimes of six notes, within the time the dashboard takes to load the orders again.
  await expect(page.locator('html')).toHaveAttribute('data-notes', '12', { timeout: 20_000 });
});

test('the owner adds a logo, which welcomes a customer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signInStaff(page);
  await page.goto('/owner?tab=Settings');
  await expect(page.getByRole('button', { name: 'Change logo' })).toBeVisible();

  // A wide picture, drawn here: it has to come out smaller and the same shape.
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 400;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#d07e42';
    context.fillRect(0, 0, 800, 400);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await page.getByLabel('Logo picture').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(picture, 'base64'),
  });
  const logo = page.getByRole('img', { name: 'Your logo' });
  const size = () =>
    logo.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]);
  await expect.poll(size).toEqual([256, 128]);
  await check(page);

  await page.goto('/t/demo');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Sample Kitchen' }),
  ).toBeVisible();
  // The picture itself: its words are in the title, so it has none of its own.
  const welcome = page.locator('main img[src^="data:image/png"]');
  await expect(welcome).toBeVisible();
  await check(page);
});

test('every part of the dashboard fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signInStaff(page);
  // One order, so that the order and money lists have a row to fit.
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();

  await page.goto('/owner');
  // A row waiting to be accepted is the fullest one there is.
  await expect(page.getByRole('button', { name: 'Accept order 101' })).toBeVisible();
  await check(page);
  await page.getByRole('button', { name: 'Accept order 101' }).click();
  const tabs = page.getByRole('navigation', { name: 'Dashboard' });
  // Each tab, with something that shows only once its list has arrived.
  const loaded = {
    Orders: page.getByRole('button', { name: 'Hurry Up order 101' }),
    Menu: page.getByRole('button', { name: 'Add a dish' }),
    Tables: page.getByRole('button', { name: 'Remove table T04' }),
    Money: page.getByText('Still to collect'),
    Sales: page.getByText('No sales in the last 7 days'),
    Settings: page.getByRole('button', { name: 'Add staff member' }),
  };
  for (const [name, content] of Object.entries(loaded)) {
    await tabs.getByRole('button', { name }).click();
    await expect(content).toBeVisible();
    await check(page);
  }
});
