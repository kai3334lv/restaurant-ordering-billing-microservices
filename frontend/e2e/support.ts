import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))).toEqual(
    [],
  );
}

/**
 * "Place order" and "Pay" ignore a second tap in the same spot for half a second. A person takes
 * longer than that to read the next screen; the test has to wait as long.
 */
export const readTheScreen = (page: Page) => page.waitForTimeout(600);

export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/**
 * Places orders straight into the mock backend, one per table, without tapping through the menu
 * each time. Only for the server started with `npm run dev:mock`, and only after a page is open.
 */
export async function seedOrders(page: Page, tables: number) {
  await page.evaluate(async (count) => {
    const file = '/src/mocks/mockOrders.ts';
    const { createOrder, quote, visitAlreadyConfirmed } = await import(/* @vite-ignore */ file);
    visitAlreadyConfirmed();
    // The first table orders enough to need "+2 more", the tallest a card can get.
    const dishes = ['dal-makhani', 'gulab-jamun', 'palak-paneer', 'spring-rolls', 'lassi'];
    for (let table = 1; table <= count; table += 1) {
      const items = dishes
        .slice(0, table === 1 ? dishes.length : 1)
        .map((menuItemId) => ({ menuItemId, quantity: 1, optionIds: [], note: '' }));
      const visit = { sessionId: 'session-demo', tableLabel: `T${table}`, acceptingOrders: true };
      const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
      createOrder(visit, `seeded-${table}`, JSON.stringify(body));
    }
  }, tables);
}

/**
 * Makes this browser the signed-in owner, a paired kitchen screen and a paired TV, so that a test
 * can start on the screen it is about. Only for the server started with `npm run dev:mock`.
 */
export async function signInStaff(page: Page) {
  await page.goto('/');
  // The banner arrives with the sample backend. Leaving before then cancels its download, which
  // Safari's engine reports as an error.
  await expect(page.getByRole('complementary', { name: 'Development notice' })).toBeVisible();
  await page.evaluate(async () => {
    const file = '/src/mocks/mockStaff.ts';
    const { signInEverywhere } = await import(/* @vite-ignore */ file);
    signInEverywhere();
  });
}

/** Stands in for the member of staff who confirms the first order of a visit. */
export async function staffConfirms(page: Page) {
  await page.getByText('Test controls').click();
  await page.getByRole('button', { name: 'Staff: confirm the waiting order' }).click();
  await page.getByText('Test controls').click();
}

/** Reads the code from the pretend text message that the sample data banner shows. */
export async function textedCode(page: Page): Promise<string> {
  const message = await page.getByText(/your code is \d{4}/).textContent();
  return message!.match(/\d{4}/)![0];
}
