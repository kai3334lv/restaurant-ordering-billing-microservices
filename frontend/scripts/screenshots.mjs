// Takes the daily screenshots: npm run screenshots -- 1   (the number is the project day)
// The pictures use the mock backend, so everything in them is invented sample data.

import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';
import { createServer } from 'vite';

const day = Number(process.argv[2]);
if (!Number.isInteger(day) || day < 1) {
  console.error('Give the project day, for example: npm run screenshots -- 1');
  process.exit(1);
}

const root = fileURLToPath(new URL('..', import.meta.url));
const folder = `${root}docs/screenshots/day-${day}`;
const port = 5197;
await mkdir(folder, { recursive: true });

const phone = { ...devices['iPhone 13'], deviceScaleFactor: 2 };
const desktop = { viewport: { width: 1280, height: 720 } };

async function chooseBiryani(page) {
  await page.getByRole('radio', { name: /Large/ }).check();
  await page.getByRole('radio', { name: 'Hot' }).check();
  await page.getByRole('checkbox', { name: /Extra raita/ }).check();
}

async function addBiryani(page) {
  await chooseBiryani(page);
  await page.getByRole('button', { name: 'Add to cart' }).click();
}

async function placeOrder(page) {
  await addBiryani(page);
  await page.getByRole('link', { name: /View cart/ }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await page.getByRole('heading', { level: 1, name: /Order \d+/ }).waitFor();
  // Longer than the double tap guard, as a person reading the screen would be.
  await page.waitForTimeout(600);
}

/** Presses the test button that imitates the kitchen moving the order along. */
async function kitchenMovesOn(page) {
  await page.getByText('Test controls').click();
  await page.getByRole('button', { name: /move latest order/ }).click();
  await page.getByText('Test controls').click();
}

async function openBill(page) {
  await placeOrder(page);
  await page.getByRole('link', { name: 'View bill and pay' }).click();
  await page.getByRole('button', { name: /^Pay / }).waitFor();
}

/** Pays in cash and lets the test button stand in for the member of staff. */
async function payInCash(page) {
  await openBill(page);
  await page.getByRole('radio', { name: 'Cash at the counter' }).check();
  await page.getByRole('button', { name: /^Pay / }).click();
  await page.waitForTimeout(600);
  await page.getByText('Test controls').click();
  await page.getByRole('button', { name: 'Payment: confirm it' }).click();
  await page.getByText('Test controls').click();
  await page.getByRole('region', { name: 'Receipt' }).waitFor();
}

/** Orders something, so that there is an order and a bill, then opens one tab of the dashboard. */
const ownerTab = (tab, ready) => async (page) => {
  await placeOrder(page);
  await page.goto(`http://localhost:${port}/owner?tab=${tab}`);
  await ready(page).waitFor();
};

/** Types a number and the pretend code, stopping before the Google account. */
async function checkPhone(page) {
  await page.getByRole('textbox', { name: 'Mobile number' }).fill('98765 43210');
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByRole('textbox', { name: /Code sent to/ }).fill('123456');
  await page.getByRole('button', { name: 'Check code' }).click();
  await page.getByText(/checked/).waitFor();
}

/** name, address, screen size, anything to do before the picture, and how much to take. */
const shots = [
  ['customer-menu', '/t/demo', phone, undefined, 'whole page'],
  [
    'customer-menu-non-veg',
    '/t/demo',
    phone,
    (page) => page.getByRole('switch', { name: 'Non-veg dishes' }).click(),
    'whole page',
  ],
  [
    'customer-search',
    '/t/demo',
    phone,
    (page) => page.getByRole('searchbox', { name: 'Search the menu' }).fill('biryani'),
  ],
  ['customer-invalid-qr', '/t/wrong-code', phone],
  ['customer-dish', '/t/demo/dish/chicken-biryani', phone, chooseBiryani],
  [
    'customer-cart',
    '/t/demo/dish/chicken-biryani',
    phone,
    async (page) => {
      await addBiryani(page);
      await page.getByRole('link', { name: /View cart/ }).click();
      await page.getByRole('link', { name: 'Go to checkout' }).waitFor();
    },
  ],
  [
    'customer-checkout',
    '/t/demo/dish/chicken-biryani',
    phone,
    async (page) => {
      await addBiryani(page);
      await page.getByRole('link', { name: /View cart/ }).click();
      await page.getByRole('link', { name: 'Go to checkout' }).click();
      await page.getByRole('button', { name: 'Place order' }).waitFor();
      await page.getByText('Total', { exact: true }).waitFor();
    },
  ],
  ['customer-order', '/t/demo/dish/chicken-biryani', phone, placeOrder],
  [
    'customer-tracking',
    '/t/demo/dish/chicken-biryani',
    phone,
    async (page) => {
      await placeOrder(page);
      await kitchenMovesOn(page);
      await kitchenMovesOn(page);
      await page.getByRole('status').filter({ hasText: 'Being prepared' }).waitFor();
    },
  ],
  [
    'customer-cancel',
    '/t/demo/dish/chicken-biryani',
    phone,
    async (page) => {
      await placeOrder(page);
      await page.getByRole('button', { name: 'Cancel order' }).click();
      await page.getByRole('dialog').waitFor();
    },
  ],
  ['customer-bill', '/t/demo/dish/chicken-biryani', phone, openBill],
  ['customer-receipt', '/t/demo/dish/chicken-biryani', phone, payInCash],
  ['customer-sign-in', '/t/demo/sign-in', phone, checkPhone],
  [
    'customer-signed-in',
    '/t/demo/sign-in',
    phone,
    async (page) => {
      await checkPhone(page);
      await page.getByRole('button', { name: 'Use this sample Google account' }).click();
      await page.getByText(/You are signed in/).waitFor();
    },
  ],
  ['kitchen', '/kitchen', desktop],
  [
    'owner-orders',
    '/t/demo/dish/chicken-biryani',
    phone,
    ownerTab('Orders', (page) => page.getByRole('button', { name: /^Hurry Up/ })),
  ],
  [
    'owner-menu',
    '/t/demo/dish/chicken-biryani',
    phone,
    ownerTab('Menu', (page) => page.getByRole('button', { name: 'Add a dish' })),
  ],
  [
    'owner-add-dish',
    '/owner?tab=Menu',
    phone,
    (page) => page.getByRole('button', { name: 'Add a dish' }).click(),
  ],
  [
    'owner-tables',
    '/owner?tab=Tables',
    phone,
    (page) => page.getByRole('button', { name: 'Add table' }).waitFor(),
  ],
  [
    'owner-money',
    '/t/demo/dish/chicken-biryani',
    phone,
    ownerTab('Money', (page) => page.getByText('Still to collect')),
  ],
  [
    'owner-settings',
    '/owner?tab=Settings',
    phone,
    (page) => page.getByRole('button', { name: 'Save details' }).waitFor(),
  ],
  ['tv', '/display', desktop],
  ['components', '/dev/components', desktop],
];

const server = await createServer({ root, mode: 'mock', server: { port, strictPort: true } });
await server.listen();
const browser = await chromium.launch();

try {
  for (const [name, path, options, prepare, whole] of shots) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.goto(`http://localhost:${port}${path}`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    // The menu arrives after the restaurant name.
    if (path === '/t/demo') await page.getByRole('region', { name: 'Menu' }).waitFor();
    await prepare?.(page);
    await page.waitForFunction('Array.from(document.images).every((image) => image.complete)');
    await page.evaluate('window.scrollTo(0, 0)');
    await page.screenshot({ path: `${folder}/${name}.png`, fullPage: Boolean(whole) });
    await context.close();
    console.log(`saved docs/screenshots/day-${day}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
