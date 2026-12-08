import { attachDatabasePool } from '@vercel/functions';
import { serverEnv } from '@suitup/config/env';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema/index';

export type Db = NodePgDatabase<typeof schema>;

export function createPool(url: string): pg.Pool {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  // On Vercel Fluid compute, let the platform close idle clients before a function suspends.
  if (process.env.VERCEL) attachDatabasePool(pool);
  return pool;
}

export function createDb(pool: pg.Pool): Db {
  return drizzle(pool, { schema });
}

let db: Db | undefined;

/** Lazy app-wide database on the pooled URL. */
export function getDb(): Db {
  db ??= createDb(createPool(serverEnv().DATABASE_URL));
  return db;
}
