import { defineConfig, devices } from '@playwright/test';

// Own ports, so tests never collide with a running `npm run dev`.
const production = 'http://localhost:4174';
const development = 'http://localhost:5174';
/** The customer's screens, the kitchen and the owner's dashboard, run on both kinds of phone. */
const phoneTests = [
  'admin.spec.ts',
  'kitchen.spec.ts',
  'owner.spec.ts',
  'staff.spec.ts',
  'sign-in.spec.ts',
  'customer.spec.ts',
  'menu.spec.ts',
  'ordering.spec.ts',
  'tracking.spec.ts',
  'bill.spec.ts',
  'phone.spec.ts',
  'small-phones.spec.ts',
];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // With one worker per half-core, browsers crashed now and then on a 16-thread Windows machine.
  workers: 2,
  reporter: 'list',
  use: { baseURL: production },
  projects: [
    {
      name: 'desktop',
      testMatch: ['screens.spec.ts', 'components.spec.ts', 'kitchen.spec.ts', 'staff.spec.ts'],
      use: devices['Desktop Chrome'],
    },
    // WebKit on Windows crashes when two copies run at once, so these go one at a time.
    { name: 'iphone', testMatch: phoneTests, workers: 1, use: devices['iPhone 13'] },
    { name: 'android', testMatch: phoneTests, use: devices['Pixel 7'] },
    {
      name: 'tv',
      testMatch: 'tv.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
  ],
  webServer: [
    {
      command: 'npm run build && npm run preview -- --port 4174 --strictPort',
      url: production,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      // The component preview page exists only in development.
      command: 'npm run dev -- --port 5174 --strictPort',
      url: development,
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev:mock -- --port 5175 --strictPort',
      url: 'http://localhost:5175',
      reuseExistingServer: false,
    },
  ],
});
