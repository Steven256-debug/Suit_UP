import { TransactionRollbackError } from 'drizzle-orm';
import pg from 'pg';
import { createDb, type Db } from '../client';
import { testDatabaseUrl } from './test-url';

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

let pool: pg.Pool | undefined;
let db: Db | undefined;

/** The test database (guarded). Shared within a test file's worker. */
export function testDb(): Db {
  if (db === undefined) {
    pool = new pg.Pool({ connectionString: testDatabaseUrl(), max: 5 });
    db = createDb(pool);
  }
  return db;
}

export async function closeTestDb(): Promise<void> {
  const p = pool;
  pool = undefined;
  db = undefined;
  await p?.end();
}

/** Run fn in a transaction that is always rolled back. Returns fn's result, rethrows its error. */
export async function withTestTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  let result: { value: T } | undefined;
  try {
    await testDb().transaction(async (tx) => {
      result = { value: await fn(tx) };
      tx.rollback();
    });
  } catch (e) {
    if (!(e instanceof TransactionRollbackError) || result === undefined) throw e;
  }
  if (result === undefined) throw new Error('withTestTx: transaction ended without a result');
  return result.value;
}
