import { getDb, pingDatabase } from '@suitup/db';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };

async function databaseUp(): Promise<boolean> {
  try {
    return (await pingDatabase(getDb())).ok;
  } catch {
    return false; // e.g. missing env: report down, reveal nothing
  }
}

// Public liveness check: no version, host, env or error detail in the body.
export async function GET(): Promise<Response> {
  return (await databaseUp())
    ? Response.json({ status: 'ok', db: 'up' }, { headers })
    : Response.json({ status: 'degraded', db: 'down' }, { status: 503, headers });
}
