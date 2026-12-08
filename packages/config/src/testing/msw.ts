// Shared MSW server for tests. No default handlers: every outbound request must be mocked.
import { setupServer } from 'msw/node';

export const mswServer = setupServer();
