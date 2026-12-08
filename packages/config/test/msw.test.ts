import { describe, expect, it } from 'vitest';

// msw-setup.ts (setupFiles) starts the shared server with onUnhandledFrame: 'error'.
describe('msw', () => {
  it('fails on an unmocked outbound request', async () => {
    await expect(fetch('https://api.paystack.co/x')).rejects.toThrow();
  });
});
