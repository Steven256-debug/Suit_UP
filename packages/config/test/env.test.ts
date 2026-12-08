import { describe, expect, it } from 'vitest';
import { EnvError, serverEnv } from '../src/env';

const URL_OK = 'postgres://u:p@h/db';

describe('serverEnv', () => {
  it('returns typed env', () => {
    const env = serverEnv({ DATABASE_URL: URL_OK });
    expect(env.DATABASE_URL).toBe(URL_OK);
    expect(env.DATABASE_URL_UNPOOLED).toBeUndefined();
    expect(env.SENTRY_DSN).toBeUndefined();
    expect(env.ALLOW_INDEXING).toBe(false);
  });

  it('names the missing var and never echoes values', () => {
    const secret = 'postgres://user:SuperSecret@host/db';
    let err: unknown;
    try {
      serverEnv({ DATABASE_URL_UNPOOLED: secret });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(EnvError);
    const msg = String(err);
    expect(msg).toContain('DATABASE_URL');
    expect(msg).not.toContain('SuperSecret');
  });

  it('names an invalid var without echoing its value', () => {
    let msg = '';
    try {
      serverEnv({ DATABASE_URL: URL_OK, DATABASE_URL_UNPOOLED: 'mysql://u:Hunter2@h/db' });
    } catch (e) {
      msg = String(e);
    }
    expect(msg).toContain('DATABASE_URL_UNPOOLED');
    expect(msg).not.toContain('Hunter2');
  });

  it('rejects a non-postgres URL', () => {
    expect(() => serverEnv({ DATABASE_URL: 'https://example.com/db' })).toThrow(EnvError);
  });

  it('accepts postgresql:// as well as postgres://', () => {
    expect(serverEnv({ DATABASE_URL: 'postgresql://u:p@h/db' }).DATABASE_URL).toBe(
      'postgresql://u:p@h/db',
    );
  });

  it('ALLOW_INDEXING is true only for the exact string "true"', () => {
    expect(serverEnv({ DATABASE_URL: URL_OK, ALLOW_INDEXING: 'true' }).ALLOW_INDEXING).toBe(true);
    for (const v of ['TRUE', '1', 'yes', ' true', '']) {
      expect(serverEnv({ DATABASE_URL: URL_OK, ALLOW_INDEXING: v }).ALLOW_INDEXING).toBe(false);
    }
  });

  it('treats empty strings as unset', () => {
    expect(() => serverEnv({ DATABASE_URL: '' })).toThrow(EnvError);
    expect(serverEnv({ DATABASE_URL: URL_OK, SENTRY_DSN: '' }).SENTRY_DSN).toBeUndefined();
  });
});
