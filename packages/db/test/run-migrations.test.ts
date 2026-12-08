import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '../src/run-migrations';
import { testDatabaseUrl } from '../src/testing/test-url';

// A throwaway database so racing migrations can't disturb the shared test schema.
const SCRATCH = 'suitup_migrate_race_test';

function urlFor(database: string): string {
  const u = new URL(testDatabaseUrl());
  u.pathname = `/${database}`;
  return u.toString();
}

async function admin(sqlText: string): Promise<void> {
  const c = new pg.Client({ connectionString: urlFor('postgres') });
  await c.connect();
  try {
    await c.query(sqlText);
  } finally {
    await c.end();
  }
}

beforeAll(async () => {
  await admin(`DROP DATABASE IF EXISTS ${SCRATCH} WITH (FORCE)`);
  await admin(`CREATE DATABASE ${SCRATCH}`);
});
afterAll(async () => {
  await admin(`DROP DATABASE IF EXISTS ${SCRATCH} WITH (FORCE)`);
});

describe('runMigrations', () => {
  it('serialises concurrent runs on one database: all succeed, applied once', async () => {
    const url = urlFor(SCRATCH);
    const results = await Promise.allSettled([1, 2, 3, 4].map(() => runMigrations(url)));
    expect(results.filter((r) => r.status === 'rejected')).toEqual([]);

    const c = new pg.Client({ connectionString: url });
    await c.connect();
    try {
      const r = await c.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations',
      );
      expect(r.rows[0]?.n).toBe(1);
    } finally {
      await c.end();
    }
  });
});
