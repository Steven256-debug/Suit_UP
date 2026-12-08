import { describe, expect, it } from 'vitest';
import { createPool, migrationUrl } from '../src/index';

describe('createPool', () => {
  it('survives an idle-client error instead of crashing the process', async () => {
    const pool = createPool('postgres://u:p@localhost:5433/none_test');
    try {
      expect(() => pool.emit('error', new Error('idle client lost'))).not.toThrow();
    } finally {
      await pool.end();
    }
  });

  it('bounds connection and query time so stuck work releases its client', async () => {
    const pool = createPool('postgres://u:p@localhost:5433/none_test');
    try {
      const o = pool.options as { connectionTimeoutMillis?: number; query_timeout?: number };
      expect(o.connectionTimeoutMillis).toBeGreaterThan(0);
      expect(o.connectionTimeoutMillis).toBeLessThanOrEqual(10_000);
      expect(o.query_timeout).toBeGreaterThan(0);
    } finally {
      await pool.end();
    }
  });
});

describe('migrationUrl', () => {
  it('uses the direct URL', () => {
    expect(
      migrationUrl({
        DATABASE_URL: 'postgres://pooled/db',
        DATABASE_URL_UNPOOLED: 'postgres://direct/db',
      }),
    ).toBe('postgres://direct/db');
  });

  it('refuses to fall back to the pooled URL, naming the variable only', () => {
    expect(() => migrationUrl({ DATABASE_URL: 'postgres://u:Secret9@pooled/db' })).toThrow(
      /DATABASE_URL_UNPOOLED/,
    );
    expect(() => migrationUrl({ DATABASE_URL: 'postgres://u:Secret9@pooled/db' })).not.toThrow(
      /Secret9/,
    );
  });
});
