import { assertTestDatabaseUrl } from './guard';

export const DEFAULT_TEST_DATABASE_URL = 'postgres://suitup:suitup@localhost:5433/suitup_test';

/** The test database URL, guarded. Never falls back to DATABASE_URL. */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL || DEFAULT_TEST_DATABASE_URL;
  assertTestDatabaseUrl(url);
  return url;
}
