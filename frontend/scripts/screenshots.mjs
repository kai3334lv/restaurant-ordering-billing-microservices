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
const television = { viewport: { width: 1920, height: 1080 } };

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

/** Presses the test button that stands in for the owner accepting an order. */
async function ownerAccepts(page) {
  await page.getByText('Test controls').click();
  await page.getByRole('button', { name: 'Owner: accept the waiting order' }).click();
  await page.getByText('Test controls').click();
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
  const message = await page.getByText(/your code is \d{4}/).textContent();
  await page.getByRole('textbox', { name: /Code sent to/ }).fill(message.match(/\d{4}/)[0]);
  await page.getByRole('button', { name: 'Check code' }).click();
  await page.getByText(/checked/).waitFor();
}

/** Four orders at different stages, one of them with a "Hurry Up" from the owner. */
async function busyKitchen(page) {
  for (let order = 0; order < 4; order += 1) {
    await page.goto(`http://localhost:${port}/t/demo/dish/chicken-biryani`);
    await placeOrder(page);
    await ownerAccepts(page);
  }
  await page.goto(`http://localhost:${port}/owner?tab=Orders`);
  await page.getByRole('button', { name: 'Hurry Up order 103' }).click();
  await page.getByText(/Hurry Up sent/).waitFor();
  await page.goto(`http://localhost:${port}/kitchen`);
  for (const button of [
    'Start cooking, order 101',
    'Ready, order 101',
    'Start cooking, order 102',
  ]) {
    await page.getByRole('button', { name: button }).click();
    await page.waitForTimeout(600);
  }
}

/** Twelve tables' orders at different stages, so that the TV has a second page. */
async function busyTv(page) {
  await page.evaluate(async () => {
    const load = (file) => import(/* @vite-ignore */ `/src/mocks/${file}`);
    const { acceptOrder, createOrder, quote } = await load('mockOrders.ts');
    const { kitchenRequest } = await load('mockKitchen.ts');
    const dishes = ['dal-makhani', 'gulab-jamun', 'palak-paneer', 'spring-rolls', 'lassi'];
    // How many dishes each table has, and how far the kitchen has taken it.
    const tables = [
      [2, 'READY'],
      [1, 'PREPARING'],
      [5, 'PREPARING'],
      [1, 'ACCEPTED'],
      [3, 'READY'],
      [2, 'PREPARING'],
      [1, 'ACCEPTED'],
      [2, 'ACCEPTED'],
      [1, 'ACCEPTED'],
      [2, 'ACCEPTED'],
      [1, 'PLACED'],
      [1, 'PLACED'],
    ];
    // The owner accepts an order; the kitchen takes it from there.
    const steps = ['PREPARING', 'READY'];
    tables.forEach(([count, status], table) => {
      const items = dishes
        .slice(0, count)
        .map((menuItemId) => ({ menuItemId, quantity: 1, optionIds: [], note: '' }));
      const tableLabel = `T${String(table + 1).padStart(2, '0')}`;
      const visit = { sessionId: 'session-demo', tableLabel, acceptingOrders: true };
      const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
      const order = createOrder(visit, `tv-${table}`, JSON.stringify(body));
      // Left waiting for the owner, so not on the TV.
      if (status === 'PLACED') return;
      acceptOrder(order.id);
      steps.slice(0, steps.indexOf(status) + 1).forEach((to, step) => {
        const change = { to, expectedVersion: order.version + 1 + step };
        kitchenRequest('POST', `orders/${order.id}/status`, JSON.stringify(change));
      });
    });
  });
  await page.reload();
  await page.getByText('Page 1 of 2').waitFor();
}

/** Adds two tables to those the sample restaurant starts with. */
async function addTables(page) {
  for (const table of ['T09', 'Garden 2']) {
    await page.getByRole('textbox', { name: 'New table name' }).fill(table);
    await page.getByRole('button', { name: 'Add table' }).click();
    await page.getByRole('img', { name: `QR code for table ${table}` }).waitFor();
  }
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
      await ownerAccepts(page);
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
  [
    'customer-upi-qr',
    '/t/demo/dish/chicken-biryani',
    phone,
    async (page) => {
      await openBill(page);
      await page.getByRole('button', { name: /^Pay / }).click();
      await page.getByRole('img', { name: /^UPI QR code/ }).waitFor();
    },
    'whole page',
  ],
  ['customer-receipt', '/t/demo/dish/chicken-biryani', phone, payInCash],
  [
    'customer-sms-code',
    '/t/demo/sign-in',
    phone,
    async (page) => {
      await page.getByRole('textbox', { name: 'Mobile number' }).fill('98765 43210');
      await page.getByRole('button', { name: 'Send code' }).click();
      await page.getByText(/your code is/).waitFor();
    },
  ],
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
  ['kitchen', '/kitchen', desktop, busyKitchen, 'whole page'],
  ['kitchen-phone', '/kitchen', phone, busyKitchen],
  [
    'kitchen-sold-out',
    '/kitchen?tab=Dishes',
    phone,
    (page) => page.getByRole('switch', { name: 'Paneer Tikka is available' }).click(),
  ],
  [
    'owner-orders',
    '/t/demo/dish/chicken-biryani',
    phone,
    ownerTab('Orders', (page) => page.getByRole('button', { name: /^Accept order/ })),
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
  ['owner-tables', '/owner?tab=Tables', phone, addTables],
  [
    'owner-qr-print',
    '/owner?tab=Tables',
    // About the size of an A4 sheet.
    { viewport: { width: 794, height: 700 } },
    async (page) => {
      await addTables(page);
      await page.evaluate('window.print = () => {}');
      await page.getByRole('button', { name: 'Print all QR codes' }).click();
      await page.emulateMedia({ media: 'print' });
    },
  ],
  [
    'owner-money',
    '/t/demo/dish/chicken-biryani',
    phone,
    ownerTab('Money', (page) => page.getByText('Still to collect')),
  ],
  [
    'platform-admin',
    '/admin',
    phone,
    async (page) => {
      // The pictures start signed in as the owner, who may not open this page.
      await page.getByRole('button', { name: 'Sign out' }).click();
      await page.getByLabel('Email').fill('admin@example.com');
      await page.getByLabel('Password').fill('sample-password');
      await page.getByRole('button', { name: 'Sign in' }).click();
      await page.getByRole('textbox', { name: 'Restaurant name' }).fill('Spice Route');
      await page.getByRole('textbox', { name: 'Owner’s email' }).fill('asha@example.com');
      await page.getByRole('button', { name: 'Add restaurant' }).click();
      await page.getByText('Spice Route').waitFor();
    },
    true,
  ],
  [
    'owner-refund',
    '/t/demo/dish/chicken-biryani',
    phone,
    async (page) => {
      await ownerTab('Money', (screen) => screen.getByText('Still to collect'))(page);
      await page.getByRole('button', { name: /^Mark as paid/ }).click();
      await page.getByRole('button', { name: 'Mark as paid', exact: true }).click();
      await page.getByRole('button', { name: /^Refund table/ }).click();
      await page.getByRole('textbox', { name: 'Amount in rupees' }).fill('50');
      await page.getByRole('textbox', { name: 'Reason' }).fill('Cold food');
    },
  ],
  [
    'owner-upi-qr',
    '/t/demo/dish/chicken-biryani',
    phone,
    async (page) => {
      const show = (screen) => screen.getByRole('button', { name: /^Show UPI QR/ });
      await ownerTab('Money', show)(page);
      await show(page).click();
      await page.getByRole('img', { name: /^UPI QR code/ }).waitFor();
    },
  ],
  [
    'owner-sales',
    '/t/demo/dish/chicken-biryani',
    phone,
    async (page) => {
      await payInCash(page);
      await page.getByText('Test controls').click();
      await page.getByRole('button', { name: 'Sales: add earlier days' }).click();
      await page.goto(`http://localhost:${port}/owner?tab=Sales`);
      await page.getByRole('list', { name: 'Sales by day' }).waitFor();
    },
    'whole page',
  ],
  [
    'phone-app',
    '/t/demo/dish/chicken-biryani',
    // Allowed to notify, as the owner's phone would be.
    { ...phone, permissions: ['notifications'] },
    async (page) => {
      await placeOrder(page);
      await ownerAccepts(page);
      await page.goto(`http://localhost:${port}/t/demo/dish/chicken-biryani`);
      await placeOrder(page);
      await page.goto(`http://localhost:${port}/phone`);
      await page.getByRole('heading', { name: 'Waiting to be accepted (1)' }).waitFor();
    },
    'whole page',
  ],
  ['owner-sign-in', '/owner', phone],
  [
    'owner-settings',
    '/owner?tab=Settings',
    phone,
    (page) => page.getByRole('button', { name: 'Save details' }).waitFor(),
  ],
  [
    'owner-screens',
    '/owner?tab=Settings',
    phone,
    async (page) => {
      await page.getByRole('button', { name: 'Add a kitchen screen' }).click();
      await page.getByText(/^\d{6}$/).waitFor();
    },
    'whole page',
  ],
  ['kitchen-pairing', '/kitchen', desktop],
  ['tv-pairing', '/display', television],
  ['tv', '/display', television, busyTv],
  ['components', '/dev/components', desktop],
];

/** These pictures are of the sign-in and pairing screens themselves. */
const signedOut = ['owner-sign-in', 'kitchen-pairing', 'tv-pairing'];

/** Every other picture starts as the owner, on a paired kitchen screen and TV. */
async function signInStaff(page) {
  await page.evaluate(async () => {
    const file = '/src/mocks/mockStaff.ts';
    (await import(/* @vite-ignore */ file)).signInEverywhere();
  });
  await page.reload();
}

const server = await createServer({ root, mode: 'mock', server: { port, strictPort: true } });
await server.listen();
// The full browser rather than the headless shell, which always refuses notifications.
const browser = await chromium.launch({ channel: 'chromium' });

try {
  for (const [name, path, options, prepare, whole] of shots) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.goto(`http://localhost:${port}${path}`);
    if (!signedOut.includes(name)) await signInStaff(page);
    await page.getByRole('heading', { level: 1 }).waitFor();
    // The menu arrives after the restaurant name.
    if (path === '/t/demo') await page.getByRole('region', { name: 'Menu' }).waitFor();
    await prepare?.(page);
    await page.waitForFunction('Array.from(document.images).every((image) => image.complete)');
    await page.evaluate('window.scrollTo(0, 0)');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${folder}/${name}.png`, fullPage: Boolean(whole) });
    await context.close();
    console.log(`saved docs/screenshots/day-${day}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
