import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'migrations',
);
