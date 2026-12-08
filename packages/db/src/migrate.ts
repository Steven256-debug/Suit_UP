// `pnpm db:migrate`: migrations use the direct (unpooled) URL when present.
import './load-env';
import { serverEnv } from '@suitup/config/env';
import { runMigrations } from './run-migrations';

const env = serverEnv();
await runMigrations(env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL);
console.log('db:migrate: up to date');
