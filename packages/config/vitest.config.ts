import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'config',
    // The first ESLint run with the TypeScript project service starts cold.
    testTimeout: 30_000,
  },
});
