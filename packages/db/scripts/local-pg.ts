// Local Postgres 18 for development and tests (plan D10): embedded-postgres binaries,
// data in <repo>/.pg-data, listening on 127.0.0.1:5433 only.
// Usage: tsx scripts/local-pg.ts start | stop | status
// Local-only credentials (suitup/suitup); never used for any hosted database.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

const PORT = 5433;
const HOST = '127.0.0.1';
const USER = 'suitup';
const PASSWORD = 'suitup';
const DATABASES = ['suitup', 'suitup_test'] as const;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const dataDir = path.join(repoRoot, '.pg-data');
const logFile = path.join(dataDir, 'server.log');

interface Binaries {
  initdb: string;
  pg_ctl: string;
}

async function binaries(): Promise<Binaries> {
  const platform = process.platform === 'win32' ? 'windows' : process.platform;
  const pkg = `@embedded-postgres/${platform}-${process.arch}`;
  // The platform package is an optional dependency of embedded-postgres; resolve it from there.
  const fromMain = createRequire(fileURLToPath(import.meta.resolve('embedded-postgres')));
  let entry: string;
  try {
    entry = fromMain.resolve(pkg);
  } catch {
    throw new Error(`local postgres: no binaries for ${process.platform}-${process.arch} (${pkg})`);
  }
  return (await import(pathToFileURL(entry).href)) as Binaries;
}

function run(cmd: string, args: string[]): number {
  const r = spawnSync(cmd, args, { stdio: 'ignore', windowsHide: true });
  if (r.error) throw r.error;
  return r.status ?? 1;
}

function runOrThrow(cmd: string, args: string[], what: string): void {
  const status = run(cmd, args);
  if (status !== 0)
    throw new Error(`local postgres: ${what} failed (exit ${String(status)}), see ${logFile}`);
}

function isRunning(b: Binaries): boolean {
  if (!existsSync(path.join(dataDir, 'PG_VERSION'))) return false;
  return run(b.pg_ctl, ['status', '-D', dataDir]) === 0;
}

function initCluster(b: Binaries): void {
  const tmp = mkdtempSync(path.join(tmpdir(), 'suitup-pg-'));
  const pwfile = path.join(tmp, 'pw');
  writeFileSync(pwfile, PASSWORD, { mode: 0o600 });
  try {
    runOrThrow(
      b.initdb,
      [
        '-D',
        dataDir,
        '--encoding=UTF8',
        '--locale=C',
        '--auth=scram-sha-256',
        '-U',
        USER,
        `--pwfile=${pwfile}`,
      ],
      'initdb',
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

async function ensureDatabases(): Promise<void> {
  const client = new pg.Client({
    host: HOST,
    port: PORT,
    user: USER,
    password: PASSWORD,
    database: 'postgres',
  });
  await client.connect();
  try {
    for (const db of DATABASES) {
      const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [db]);
      if (found.rowCount === 0) {
        await client.query(`CREATE DATABASE ${db}`);
        console.log(`local postgres: created database ${db}`);
      }
    }
  } finally {
    await client.end();
  }
}

async function start(): Promise<void> {
  const b = await binaries();
  if (isRunning(b)) {
    console.log(`local postgres: running on ${String(PORT)}`);
    return;
  }
  if (!existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('local postgres: initialising .pg-data');
    initCluster(b);
  }
  runOrThrow(
    b.pg_ctl,
    ['start', '-w', '-D', dataDir, '-l', logFile, '-o', `-p ${String(PORT)} -h ${HOST}`],
    'start',
  );
  await ensureDatabases();
  console.log(`local postgres: started on ${HOST}:${String(PORT)}`);
}

async function stop(): Promise<void> {
  const b = await binaries();
  if (!isRunning(b)) {
    console.log('local postgres: not running');
    return;
  }
  runOrThrow(b.pg_ctl, ['stop', '-m', 'fast', '-D', dataDir], 'stop');
  console.log('local postgres: stopped');
}

async function status(): Promise<void> {
  console.log(isRunning(await binaries()) ? 'running' : 'stopped');
}

const commands: Record<string, () => Promise<void>> = { start, stop, status };
const command = commands[process.argv[2] ?? ''];
if (command === undefined) {
  console.error('usage: local-pg start | stop | status');
  process.exit(2);
}
command().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
