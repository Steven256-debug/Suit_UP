// Vitest setupFiles entry: unmocked outbound requests fail the test (Tech req § 13).
import { afterAll, afterEach, beforeAll } from 'vitest';
import { mswServer } from './msw';

beforeAll(() => {
  // MSW 3 renamed onUnhandledRequest to onUnhandledFrame; the old name is silently ignored.
  mswServer.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  mswServer.resetHandlers();
});
afterAll(() => {
  mswServer.close();
});
