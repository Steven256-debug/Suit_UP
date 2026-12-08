import { defineConfig } from 'vitest/config';

// One Vitest run over every package/app that has tests. Coverage thresholds arrive in Phase 1.
export default defineConfig({
  test: {
    projects: ['packages/*/vitest.config.ts', 'apps/*/vitest.config.ts'],
    coverage: { provider: 'v8' },
  },
});
