// `pnpm db:migrate`: migrations run on the direct (unpooled) URL only.
import './load-env';
import { serverEnv } from '@suitup/config/env';
import { migrationUrl } from './client';
import { runMigrations } from './run-migrations';

await runMigrations(migrationUrl(serverEnv()));
console.log('db:migrate: up to date');
