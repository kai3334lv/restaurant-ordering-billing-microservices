// Runs the app with sample data for trying on a phone: npm run phone
// It is bundled into a few files first, because the development server's hundred small ones can
// stall a phone. The result goes in dist-phone, never in dist, which is what gets released.

import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// Keeps the sample backend in, which a release build leaves out. Set before Vite is loaded.
process.env.NODE_ENV = 'development';
const { build, preview } = await import('vite');

const { values } = parseArgs({ options: { port: { type: 'string', default: '5173' } } });
const root = fileURLToPath(new URL('..', import.meta.url));
const settings = { root, mode: 'mock', build: { outDir: 'dist-phone' } };

console.log('Getting the app ready. This takes a few seconds.');
await build({
  ...settings,
  logLevel: 'warn',
  // A development build is large, which does not matter here.
  build: { ...settings.build, chunkSizeWarningLimit: 2000 },
});
const server = await preview({
  ...settings,
  preview: { host: true, port: Number(values.port), strictPort: true },
});

const addresses = server.resolvedUrls?.network ?? [];
console.log('\nSample data only. Anyone on your Wi-Fi can open it while this runs.');
if (addresses.length === 0) {
  console.log('This computer is not on a network, so a phone cannot reach it.');
}
for (const address of addresses) {
  console.log('\nOn your phone, on the same Wi-Fi:');
  console.log(`  ${address}phone    the owner's app`);
  console.log(`  ${address}t/demo   the customer menu`);
}
console.log('\nPress Ctrl+C to stop.');
