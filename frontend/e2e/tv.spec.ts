import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll, seedOrders, signInStaff } from './support';

test('the TV screen is dark, uses large type and fits 1080p', async ({ page }) => {
  await page.goto('/display');
  const theme = page.locator('[data-theme="tv"]');

  await expect(theme).toHaveCSS('background-color', 'rgb(24, 27, 23)');
  await expect(theme).toHaveCSS('font-size', '24px');
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
});

test('a TV that failed to load tries again by itself, once the website answers', async ({
  page,
}) => {
  await page.clock.install();
  // As after a new release, or a bad moment on the network: part of the screen does not arrive.
  await page.route('**/assets/TvScreen-*.js', (route) => route.abort());
  await page.goto('/display');
  const failed = page.getByRole('alert');
  await expect(failed).toContainText('It will try again by itself.');

  // While the website cannot be reached, it stays put rather than reload into nothing.
  await page.route('**/display', (route) => route.abort());
  const asked = page.waitForEvent('requestfailed', (request) => request.method() === 'HEAD');
  await page.clock.fastForward(30_000);
  await asked;
  await expect(failed).toBeVisible();

  await page.unrouteAll();
  await page.clock.fastForward(30_000);
  await expect(page.locator('[data-theme="tv"]')).toBeVisible();
});

/** How far the page can be scrolled down. A TV has nobody to scroll it. */
const hiddenBelow = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );

test.describe('with sample orders', () => {
  // The server started with `npm run dev:mock`: invented sample data.
  test.use({ baseURL: 'http://localhost:5175' });

  test('nine orders fill the screen and the rest follow on the next page', async ({
    page,
    context,
  }) => {
    // It waits for pages to turn, which takes ten seconds each time.
    test.slow();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });
    await signInStaff(page);
    await page.goto('/display');
    await expect(page.getByRole('heading', { name: 'No orders right now' })).toBeVisible();

    // Orders made in another tab arrive by themselves.
    const table = await context.newPage();
    await table.goto('/t/demo');
    await seedOrders(table, 10);
    await expect(page.getByText(/Page \d of 2/)).toBeVisible({ timeout: 15_000 });

    await expect(page.getByText('Page 1 of 2')).toBeVisible({ timeout: 25_000 });
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(9);
    await expect(page.getByRole('main')).not.toContainText('₹');
    await expectNoSidewaysScroll(page);
    expect(await hiddenBelow(page)).toBe(0);
    await expectAccessible(page);

    // A smaller TV.
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(9);
    await expectNoSidewaysScroll(page);
    expect(await hiddenBelow(page)).toBe(0);

    // The warning about a lost connection must not push orders off a screen nobody can scroll.
    await page.setViewportSize({ width: 1920, height: 1080 });
    await context.setOffline(true);
    await expect(page.getByRole('alert')).toContainText('No internet connection');
    await expectAccessible(page);
    expect(await hiddenBelow(page)).toBe(0);
    await context.setOffline(false);

    await expect(page.getByText('Page 2 of 2')).toBeVisible({ timeout: 25_000 });
    await expect(page.getByRole('heading', { level: 2, name: 'Table T10' })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
