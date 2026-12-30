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

/** name, address, screen size, and anything to do on the page before the picture. */
const shots = [
  ['customer-menu', '/t/demo', phone],
  [
    'customer-search',
    '/t/demo',
    phone,
    (page) => page.getByRole('searchbox', { name: 'Search the menu' }).fill('biryani'),
  ],
  ['customer-invalid-qr', '/t/wrong-code', phone],
  ['kitchen', '/kitchen', desktop],
  ['owner', '/owner', desktop],
  ['tv', '/display', desktop],
  ['components', '/dev/components', desktop],
];

const server = await createServer({ root, mode: 'mock', server: { port, strictPort: true } });
await server.listen();
const browser = await chromium.launch();

try {
  for (const [name, path, options, prepare] of shots) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.goto(`http://localhost:${port}${path}`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    // The menu arrives after the restaurant name.
    if (path === '/t/demo') await page.getByRole('region', { name: 'Menu' }).waitFor();
    await prepare?.(page);
    await page.screenshot({ path: `${folder}/${name}.png` });
    await context.close();
    console.log(`saved docs/screenshots/day-${day}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
