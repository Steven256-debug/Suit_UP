import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { newId } from '../src/id';
import { closeTestDb, testDb, withTestTx } from '../src/testing/with-test-tx';

afterAll(closeTestDb);

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('foundation migration (real Postgres)', () => {
  it('has citext and pg_trgm', async () => {
    const r = await testDb().execute<{ extname: string }>(
      sql`SELECT extname FROM pg_extension ORDER BY extname`,
    );
    const names = r.rows.map((row) => row.extname);
    expect(names).toContain('citext');
    expect(names).toContain('pg_trgm');
  });

  it('server is Postgres 18 with uuidv7()', async () => {
    const r = await testDb().execute<{ v: number; id: string }>(
      sql`SELECT current_setting('server_version_num')::int AS v, uuidv7()::text AS id`,
    );
    expect(r.rows[0]?.v).toBeGreaterThanOrEqual(180000);
    expect(r.rows[0]?.id).toMatch(UUID_V7);
  });

  it('newId() returns time-ordered v7 ids', () => {
    const a = newId();
    const b = newId();
    expect(a).toMatch(UUID_V7);
    expect(b).toMatch(UUID_V7);
    expect(b > a).toBe(true);
  });

  it('set_updated_at trigger function exists', async () => {
    const r = await testDb().execute<{ rettype: string }>(
      sql`SELECT prorettype::regtype::text AS rettype FROM pg_proc WHERE proname = 'set_updated_at'`,
    );
    expect(r.rows[0]?.rettype).toBe('trigger');
  });
});

describe('withTestTx', () => {
  it('rolls back', async () => {
    await withTestTx((tx) => tx.execute(sql`CREATE TABLE t_probe(id int)`));
    const r = await testDb().execute<{ t: string | null }>(
      sql`SELECT to_regclass('t_probe')::text AS t`,
    );
    expect(r.rows[0]?.t).toBeNull();
  });

  it("returns fn's result", async () => {
    const r = await withTestTx(async (tx) => {
      const q = await tx.execute<{ n: number }>(sql`SELECT 41 + 1 AS n`);
      return q.rows[0]?.n;
    });
    expect(r).toBe(42);
  });

  it("rethrows fn's error", async () => {
    await expect(withTestTx(() => Promise.reject(new Error('boom from fn')))).rejects.toThrow(
      'boom from fn',
    );
  });
});
