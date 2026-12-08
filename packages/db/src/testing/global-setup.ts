// Vitest globalSetup: reset the test database and apply every migration once per run.
import pg from 'pg';
import { runMigrations } from '../run-migrations';
import { testDatabaseUrl } from './test-url';

export default async function setup(): Promise<void> {
  const url = testDatabaseUrl();
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS drizzle CASCADE');
    await client.query('DROP SCHEMA public CASCADE');
    await client.query('CREATE SCHEMA public');
    // Extensions live in public, so they go with it and come back through the migration.
  } finally {
    await client.end();
  }
  await runMigrations(url);
}
