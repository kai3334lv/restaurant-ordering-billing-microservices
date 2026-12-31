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

/** Reads the code from the pretend text message that the sample data banner shows. */
export async function textedCode(page: Page): Promise<string> {
  const message = await page.getByText(/your code is \d{4}/).textContent();
  return message!.match(/\d{4}/)![0];
}
