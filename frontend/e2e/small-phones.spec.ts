import { expect, test, type Page } from '@playwright/test';
import { expectNoSidewaysScroll, readTheScreen } from './support';

// The server started with `npm run dev:mock`: invented sample data.
test.use({ baseURL: 'http://localhost:5175' });

const sizes = [
  { name: 'a folding phone', width: 280, text: '100%' },
  { name: 'a small phone', width: 320, text: '100%' },
  { name: 'a small phone with large text', width: 320, text: '200%' },
  { name: 'a folding phone with large text', width: 280, text: '200%' },
];

for (const { name, width, text } of sizes) {
  test(`ordering and paying fits ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    const fits = async (target: Page) => {
      await target.addStyleTag({ content: `html { font-size: ${text} }` });
      await expectNoSidewaysScroll(target);
    };

    await page.goto('/t/demo');
    await expect(page.getByRole('region', { name: 'Menu' })).toBeVisible();
    await fits(page);

    await page.getByRole('switch', { name: 'Non-veg dishes' }).click();
    await page.getByRole('link', { name: 'Chicken Biryani' }).first().click();
    await page.getByRole('radio', { name: /Large/ }).check();
    await page.getByRole('radio', { name: 'Hot' }).check();
    await fits(page);

    await page.getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('link', { name: 'View cart · 1 item' }).click();
    await expect(page.getByText('₹388.50')).toBeVisible();
    await fits(page);

    await page.getByRole('link', { name: 'Go to checkout' }).click();
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Order 101' })).toBeVisible();
    await fits(page);

    await readTheScreen(page);
    await page.getByRole('link', { name: 'View bill and pay' }).click();
    await page.getByRole('button', { name: /^Pay / }).click();
    await expect(page.getByRole('link', { name: 'Open your UPI app' })).toBeVisible();
    await fits(page);

    await readTheScreen(page);
    await page.getByRole('link', { name: 'All orders and bills' }).click();
    await expect(page.getByRole('region', { name: 'Bills' })).toBeVisible();
    await fits(page);
  });
}
