import { sql } from 'drizzle-orm';
import type { Db } from './client';

export interface DbPing {
  ok: boolean;
  latencyMs: number;
}

/** SELECT 1 with a timeout. Never throws and never returns error text. */
export async function pingDatabase(db: Db, timeoutMs = 2000): Promise<DbPing> {
  const started = performance.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
    }, timeoutMs);
  });
  try {
    const ok = await Promise.race([db.execute(sql`SELECT 1`).then(() => true), timeout]);
    return { ok, latencyMs: Math.round(performance.now() - started) };
  } catch {
    return { ok: false, latencyMs: Math.round(performance.now() - started) };
  } finally {
    clearTimeout(timer);
  }
}
