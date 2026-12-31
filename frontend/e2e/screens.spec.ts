import { expect, test } from '@playwright/test';
import { expectAccessible } from './support';

const screens = [
  ['/', 'Restaurant ordering'],
  ['/t/example', 'Menu'],
  ['/kitchen', 'Kitchen'],
  ['/owner', 'Owner dashboard'],
  ['/phone', 'Live orders'],
  ['/display', 'Order status'],
  ['/nothing-here', 'Page not found'],
] as const;

for (const [path, heading] of screens) {
  test(`${path} opens directly, without errors, and is accessible`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });
    // Nothing the app does may be stopped by its own security policy.
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) =>
        console.error(`blocked by ${event.violatedDirective}: ${event.blockedURI}`),
      );
    });

    await page.goto(path);

    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expectAccessible(page);
    expect(errors).toEqual([]);
  });
}

test('the production build has no developer links or preview page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Development links')).toHaveCount(0);

  await page.goto('/dev/components');
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible();
});

test('the production build contains no mock backend or sample data', async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script') scripts.push(response.text());
  });

  await page.goto('/t/demo');
  await expect(page.getByRole('heading', { name: 'Ordering is not connected yet' })).toBeVisible();
  await expect(page.getByText(/Sample data/)).toHaveCount(0);

  const code = (await Promise.all(scripts)).join('\n');
  expect(code).not.toMatch(/Sample Kitchen|Paneer Tikka|session-demo|Test controls/);
});

test('a script slipped into the production page does not run', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const ran = await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.body.dataset.slippedIn = "yes"';
    document.body.append(script);
    return document.body.dataset.slippedIn ?? 'no';
  });
  expect(ran).toBe('no');
});

test('opening the kitchen does not download the other interfaces', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });

  await page.goto('/kitchen');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(scripts.join(' ')).toContain('KitchenScreen');
  expect(scripts.join(' ')).not.toMatch(/customerPages|OwnerScreen|TvScreen/);
});
