import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'config',
    include: ['test/**/*.test.ts'],
    setupFiles: ['./src/testing/msw-setup.ts'],
    // The first ESLint run with the TypeScript project service starts cold.
    testTimeout: 30_000,
  },
});
