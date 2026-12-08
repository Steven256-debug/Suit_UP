import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/client';
import { pingDatabase } from '../src/health';
import { closeTestDb, testDb } from '../src/testing/with-test-tx';

afterAll(closeTestDb);

describe('pingDatabase', () => {
  it('returns ok against the test database', async () => {
    const r = await pingDatabase(testDb());
    expect(r.ok).toBe(true);
    expect(r.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('returns ok: false for an unreachable database within the timeout, without throwing', async () => {
    const pool = new pg.Pool({ connectionString: 'postgres://u:p@localhost:1/none_test' });
    try {
      const started = performance.now();
      const r = await pingDatabase(createDb(pool), 500);
      expect(r.ok).toBe(false);
      expect(performance.now() - started).toBeLessThan(500 + 500);
      expect(Object.keys(r).sort()).toEqual(['latencyMs', 'ok']);
    } finally {
      await pool.end();
    }
  });

  it('times out a hung query and reports ok: false', async () => {
    // A query that outlives the timeout: the ping must give up, not wait.
    const hung = {
      execute: () => new Promise(() => undefined),
    } as unknown as Parameters<typeof pingDatabase>[0];
    const started = performance.now();
    const r = await pingDatabase(hung, 200);
    expect(r.ok).toBe(false);
    expect(performance.now() - started).toBeLessThan(200 + 500);
  });
});
