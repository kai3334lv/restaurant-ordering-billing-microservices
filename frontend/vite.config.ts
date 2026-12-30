import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // The mock server can run beside `npm run dev`, so it must not share its cache.
  cacheDir: mode === 'mock' ? 'node_modules/.vite-mock' : 'node_modules/.vite',
  // Oldest phone browsers supported: customers order on whatever phone they have.
  build: { target: ['chrome93', 'edge93', 'firefox93', 'safari15.4'] },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    restoreMocks: true,
    testTimeout: 20_000,
  },
}));
