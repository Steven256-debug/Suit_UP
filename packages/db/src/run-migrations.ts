import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { createDb } from './client';
import { migrationsFolder } from './migrations-folder';

// Arbitrary constant key shared by every migration run ("SUITUPMG").
const MIGRATION_LOCK_KEY = 0x5355_4954_5550_4d47n;

/**
 * Apply pending migrations. Already-applied migrations are skipped, so re-runs are no-ops.
 * Concurrent runs on one database are serialised by an advisory lock, so two deploys (or a
 * deploy and a developer) can't apply the same migration twice. Needs the direct URL: the
 * lock is session-scoped because drizzle commits its own transaction.
 */
export async function runMigrations(url: string): Promise<void> {
  const lock = new pg.Client({ connectionString: url });
  await lock.connect();
  try {
    await lock.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_KEY.toString()]);
    const pool = new pg.Pool({ connectionString: url, max: 1 });
    pool.on('error', () => {});
    try {
      await migrate(createDb(pool), { migrationsFolder });
    } finally {
      await pool.end();
    }
  } finally {
    // Closing the session releases the lock even if the unlock query is never reached.
    await lock.end();
  }
}
