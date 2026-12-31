import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { readConfig } from './src/config/env.ts';
import { securityPolicy } from './src/config/securityPolicy.ts';

/**
 * Writes the security policy into the built page. A wrong server address stops the build here,
 * not on a customer's phone. `npm run dev` gets no policy: it needs scripts written into the page.
 */
function contentSecurityPolicy(mode: string): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      const env = loadEnv(mode, process.cwd(), 'VITE_');
      const { apiBaseUrl } = readConfig({ ...env, PROD: true });
      const attrs = {
        'http-equiv': 'Content-Security-Policy',
        content: securityPolicy(apiBaseUrl),
      };
      return [{ tag: 'meta', attrs, injectTo: 'head-prepend' }];
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), contentSecurityPolicy(mode)],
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
