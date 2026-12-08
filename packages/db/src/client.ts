import { attachDatabasePool } from '@vercel/functions';
import { serverEnv } from '@suitup/config/env';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema/index';

export type Db = NodePgDatabase<typeof schema>;

export function createPool(url: string): pg.Pool {
  const pool = new pg.Pool({
    connectionString: url,
    max: 10,
    // Fail fast instead of hanging a function on a cold or unreachable database.
    connectionTimeoutMillis: 5_000,
    // A stuck query must release its client rather than starve the pool.
    query_timeout: 30_000,
  });
  // An idle client dropped by the server (Neon suspend, network blip) emits 'error' on the pool.
  // Unhandled, that crashes the process; the pool already discards the client, so just note it.
  pool.on('error', (err) => {
    console.error('db pool: idle client error', err.message);
  });
  // On Vercel Fluid compute, let the platform close idle clients before a function suspends.
  if (process.env.VERCEL) attachDatabasePool(pool);
  return pool;
}

export function createDb(pool: pg.Pool): Db {
  return drizzle(pool, { schema });
}

/** The direct URL for migrations. Never the pooled one: DDL and session locks break behind a pooler. */
export function migrationUrl(env: {
  DATABASE_URL?: string | undefined;
  DATABASE_URL_UNPOOLED?: string | undefined;
}): string {
  const url = env.DATABASE_URL_UNPOOLED;
  if (url === undefined || url === '') {
    throw new Error('DATABASE_URL_UNPOOLED is not set; migrations need the direct (unpooled) URL');
  }
  return url;
}

let db: Db | undefined;

/** Lazy app-wide database on the pooled URL. */
export function getDb(): Db {
  db ??= createDb(createPool(serverEnv().DATABASE_URL));
  return db;
}
