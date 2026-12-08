// CLI scripts only: load the repo-root .env.local when present (never in apps).
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env.local');
if (existsSync(file)) process.loadEnvFile(file);
