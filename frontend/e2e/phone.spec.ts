import { devices, expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll, signInStaff } from './support';

async function placeOrder(page: Page) {
  await page.goto('/t/demo/dish/dal-makhani');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'View cart · 1 item' }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();
}

test.describe('with sample orders', () => {
  // The server started with `npm run dev:mock`: invented sample data.
  test.use({ baseURL: 'http://localhost:5175' });

  test('a new order shows on the phone app, which can only look', async ({ page, context }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });
    await signInStaff(page);
    await page.goto('/phone');
    await expect(page.getByText('No open orders')).toBeVisible();

    const table = await context.newPage();
    await placeOrder(table);

    // It arrives on the phone by itself, within the time the app takes to load the orders again.
    await expect(page.getByRole('heading', { name: 'Waiting to be accepted (1)' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('button', { name: /accept|cancel|hurry/i })).toHaveCount(0);
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);

    // Accepted on the restaurant's dashboard, which the phone then shows.
    const dashboard = await context.newPage();
    await dashboard.goto('/owner');
    await dashboard.getByRole('button', { name: 'Accept order 101' }).click();
    await expect(page.getByRole('heading', { name: 'Accepted (1)' })).toBeVisible({
      timeout: 20_000,
    });

    await page.setViewportSize({ width: 320, height: 640 });
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);
    expect(errors).toEqual([]);
  });

  test('the phone shows a notification for a new order', async ({ playwright, browserName }) => {
    // The test build of Safari's engine has no notifications. Try this one on a real iPhone.
    test.skip(browserName !== 'chromium', 'Notifications can only be granted in Chromium here');
    // The usual test browser always refuses notifications. The full one can be told to allow them.
    const browser = await playwright.chromium.launch({ channel: 'chromium' });
    const context = await browser.newContext({
      ...devices['Pixel 7'],
      baseURL: 'http://localhost:5175',
      permissions: ['notifications'],
    });
    const page = await context.newPage();
    await signInStaff(page);
    await page.goto('/phone');
    await expect(page.getByRole('button', { name: 'Alerts on' })).toBeVisible();
    await expect(page.getByText('No open orders')).toBeVisible();

    const table = await context.newPage();
    await placeOrder(table);

    const shown = () =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        const notifications = await registration.getNotifications();
        return notifications.map(({ title, body }) => `${title}. ${body}`);
      });
    await expect
      .poll(shown, { timeout: 20_000 })
      .toEqual(['New order: table T04. Order 101 is waiting to be accepted.']);
    await browser.close();
  });
});

test.describe('losing the internet', () => {
  test.use({ baseURL: 'http://localhost:5175' });

  test('the phone app says so, and stops saying so', async ({ page, context }) => {
    await signInStaff(page);
    await page.goto('/phone');
    await expect(page.getByText('No open orders')).toBeVisible();
    const warning = page.getByRole('alert').filter({ hasText: 'No internet connection' });

    await context.setOffline(true);
    await expect(warning).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);

    await context.setOffline(false);
    await expect(warning).toHaveCount(0);
  });
});

// The built website, with its security policy and no sample data.
test('the phone app can be installed, and only the phone app', async ({ page, browserName }) => {
  const blocked: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) =>
      console.error(`blocked by ${event.violatedDirective}: ${event.blockedURI}`),
    );
  });
  page.on('console', (message) => {
    if (message.type() === 'error') blocked.push(message.text());
  });

  for (const path of ['/', '/t/demo', '/owner']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
  }

  await page.goto('/phone');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/phone.webmanifest');
  const app = await page.evaluate(async () => {
    const manifest = await (await fetch('/phone.webmanifest')).json();
    const icons = await Promise.all(
      manifest.icons.map(async ({ src, sizes }: { src: string; sizes: string }) => {
        const picture = new Image();
        picture.src = src;
        await picture.decode();
        return `${picture.naturalWidth}x${picture.naturalHeight}` === sizes;
      }),
    );
    const worker = await navigator.serviceWorker.ready;
    return { icons, scope: new URL(worker.scope).pathname };
  });
  expect(app).toEqual({ icons: [true, true, true], scope: '/phone' });
  await expectAccessible(page);

  if (browserName === 'chromium') {
    // Chrome's own list of what stops it from offering to install. A test window is private,
    // which is the one reason it may give.
    const chrome = await page.context().newCDPSession(page);
    const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors');
    expect(installabilityErrors.map((error) => error.errorId)).toEqual(
      installabilityErrors.length ? ['in-incognito'] : [],
    );
  }
  expect(blocked).toEqual([]);
});
